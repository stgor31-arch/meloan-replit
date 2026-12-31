import crypto from "crypto";
import type { Express } from "express";
import { db } from "./db";
import { users } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import { isFreshAccountAuth, mayLinkVk, vkEndpoints } from "./domain/account-link";

interface ProviderProfile {
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  profileImageUrl: string | null;
}

async function upsertProviderUser(
  provider: "yandex" | "vk",
  providerId: string,
  profile: ProviderProfile
): Promise<{ id: string }> {
  const column = provider === "yandex" ? users.yandexId : users.vkId;

  const [existing] = await db.select().from(users).where(eq(column, providerId));

  if (existing) {
    await db
      .update(users)
      .set({
        firstName: profile.firstName || existing.firstName,
        lastName: profile.lastName || existing.lastName,
        profileImageUrl: profile.profileImageUrl || existing.profileImageUrl,
        updatedAt: new Date(),
      })
      .where(eq(users.id, existing.id));
    return { id: existing.id };
  }

  let email: string | null = profile.email?.trim().toLowerCase() || null;
  if (email) {
    const [emailTaken] = await db.select({ id: users.id }).from(users).where(sql`lower(${users.email})=${email}`);
    if (emailTaken) throw new Error("Existing account must be linked explicitly");
  }

  const values: Record<string, any> = {
    firstName: profile.firstName,
    lastName: profile.lastName,
    email,
    profileImageUrl: profile.profileImageUrl,
  };
  if (provider === "yandex") values.yandexId = providerId;
  else values.vkId = providerId;

  const [newUser] = await db.insert(users).values(values as any).returning({ id: users.id });
  return { id: newUser.id };
}

export function loginWithRegeneratedSession(
  req: any,
  sessionUser: { userId: string; authProvider: string },
  cb: (err?: any) => void
) {
  req.session.regenerate((regenErr: any) => {
    if (regenErr) return cb(regenErr);
    req.login(sessionUser, cb);
  });
}

type OAuthProvider = "yandex" | "vk";

type OAuthCallbackRequest = {
  protocol?: string;
  hostname: string;
};

function getConfiguredPublicAppUrl(): string | undefined {
  const publicAppUrl = process.env.PUBLIC_APP_URL?.trim();
  if (!publicAppUrl) return undefined;

  let url: URL;
  try {
    url = new URL(publicAppUrl);
  } catch {
    throw new Error("PUBLIC_APP_URL must be a valid URL.");
  }

  if (
    process.env.NODE_ENV === "production" &&
    (
      url.origin !== "https://meloan.ru" ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    )
  ) {
    throw new Error("PUBLIC_APP_URL must be exactly https://meloan.ru in production.");
  }

  return url.toString().replace(/\/$/, "");
}

export function validateOAuthPublicAppUrl(): void {
  const publicAppUrl = getConfiguredPublicAppUrl();
  if (process.env.NODE_ENV === "production" && !publicAppUrl) {
    throw new Error("PUBLIC_APP_URL must be set in production.");
  }
}

export function getOAuthCallbackUrl(req: OAuthCallbackRequest, provider: OAuthProvider): string {
  const publicAppUrl = getConfiguredPublicAppUrl();
  if (publicAppUrl) return `${publicAppUrl}/api/auth/${provider}/callback`;

  validateOAuthPublicAppUrl();
  return `${req.protocol ?? "https"}://${req.hostname}/api/auth/${provider}/callback`;
}

function randomString(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function registerOAuthProviderRoutes(app: Express) {
  validateOAuthPublicAppUrl();

  app.get("/api/auth/providers", (_req, res) => {
    res.json({
      yandex: process.env.YANDEX_LOGIN_ENABLED!=="false" && !!(process.env.YANDEX_CLIENT_ID && process.env.YANDEX_CLIENT_SECRET),
      vk: vkConfigured(),
    });
  });

  // ---------- Yandex ID ----------

  app.get("/api/auth/yandex", (req: any, res) => {
    const clientId = process.env.YANDEX_CLIENT_ID;
    if (process.env.YANDEX_LOGIN_ENABLED==="false" || !clientId || !process.env.YANDEX_CLIENT_SECRET) {
      return res.redirect("/login?error=yandex_not_configured");
    }
    const state = randomString(16);
    req.session.yandexState = state;

    const redirectUri = getOAuthCallbackUrl(req, "yandex");
    const url = new URL("https://oauth.yandex.ru/authorize");
    url.searchParams.set("response_type", "code");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("state", state);
    res.redirect(url.href);
  });

  app.get("/api/auth/yandex/callback", async (req: any, res) => {
    try {
      if(process.env.YANDEX_LOGIN_ENABLED==="false")return res.redirect("/login?error=yandex_not_configured");
      const { code, state, error } = req.query;
      if (error || !code) {
        return res.redirect("/login?error=yandex_denied");
      }
      if (!state || state !== req.session.yandexState) {
        return res.redirect("/login?error=yandex_state");
      }
      delete req.session.yandexState;

      const redirectUri = getOAuthCallbackUrl(req, "yandex");
      const tokenRes = await fetch("https://oauth.yandex.ru/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code: String(code),
          client_id: process.env.YANDEX_CLIENT_ID!,
          client_secret: process.env.YANDEX_CLIENT_SECRET!,
          redirect_uri: redirectUri,
        }),
      });

      if (!tokenRes.ok) {
        console.error(`Yandex token exchange failed; status=${tokenRes.status}`);
        return res.redirect("/login?error=yandex_token");
      }

      const tokens = await tokenRes.json();
      const infoRes = await fetch("https://login.yandex.ru/info?format=json", {
        headers: { Authorization: `OAuth ${tokens.access_token}` },
      });

      if (!infoRes.ok) {
        console.error(`Yandex userinfo failed; status=${infoRes.status}`);
        return res.redirect("/login?error=yandex_profile");
      }

      const info = await infoRes.json();
      if (!info.id) {
        return res.redirect("/login?error=yandex_profile");
      }

      const avatar =
        info.default_avatar_id && info.is_avatar_empty === false
          ? `https://avatars.yandex.net/get-yapic/${info.default_avatar_id}/islands-200`
          : null;

      const user = await upsertProviderUser("yandex", String(info.id), {
        firstName: info.first_name || null,
        lastName: info.last_name || null,
        email: info.default_email || null,
        profileImageUrl: avatar,
      });

      loginWithRegeneratedSession(req, { userId: user.id, authProvider: "yandex" }, (err: any) => {
        if (err) {
          console.error("Yandex session creation failed");
          return res.redirect("/login?error=session");
        }
        res.redirect("/master/dashboard");
      });
    } catch {
      console.error("Yandex auth failed");
      res.redirect("/login?error=yandex_failed");
    }
  });

  // ---------- VK ID (OAuth 2.1 + PKCE) ----------
  // VK is intentionally a linked sign-in method; initial account ownership is verified by e-mail.
  function vkConfigured(){return process.env.VK_AUTH_ENABLED==="true"&&/^\d+$/.test(process.env.VK_CLIENT_ID||"");}
  function currentUserId(req:any):string|null{return req.isAuthenticated?.()?(req.user?.userId||req.user?.claims?.sub||null):null;}
  function saveSession(req:any):Promise<void>{return new Promise((ok,fail)=>req.session.save((e:any)=>e?fail(e):ok()));}
  async function beginVk(req:any,linkUserId:string|null){
    const state=randomString(16),codeVerifier=randomString(48);
    const codeChallenge=crypto.createHash("sha256").update(codeVerifier).digest("base64url");
    req.session.vkState=state;req.session.vkCodeVerifier=codeVerifier;req.session.vkLinkUserId=linkUserId;req.session.vkStartedAt=Date.now();
    await saveSession(req);
    const url=new URL(vkEndpoints.authorize);
    for(const [key,value] of Object.entries({response_type:"code",client_id:process.env.VK_CLIENT_ID!,redirect_uri:getOAuthCallbackUrl(req,"vk"),state,code_challenge:codeChallenge,code_challenge_method:"S256"}))url.searchParams.set(key,value);
    return url.href;
  }
  app.get("/api/auth/vk/link/status",async(req:any,res)=>{
    const userId=currentUserId(req);
    if(!userId)return res.status(401).json({message:"Unauthorized"});
    try{const [account]=await db.select({vkId:users.vkId}).from(users).where(eq(users.id,userId));
      res.json({configured:vkConfigured(),linked:!!account?.vkId,fresh:isFreshAccountAuth(req.session.accountAuthAt)});
    }catch{res.status(503).json({message:"Unavailable"});}
  });
  app.post("/api/auth/vk/link/start",async(req:any,res)=>{
    const userId=currentUserId(req);
    if(!vkConfigured())return res.status(404).json({message:"Unavailable"});
    if(!userId||!isFreshAccountAuth(req.session.accountAuthAt))return res.status(403).json({message:"Fresh login required"});
    try{res.json({url:await beginVk(req,userId)});}catch{res.status(503).json({message:"Unavailable"});}
  });
  app.get("/api/auth/vk",async(req:any,res)=>{
    if(!vkConfigured())return res.redirect("/login?error=vk_not_configured");
    if(currentUserId(req))return res.redirect("/master/settings");
    try{res.redirect(await beginVk(req,null));}catch{res.redirect("/login?error=vk_failed");}
  });
  app.get("/api/auth/vk/callback",async(req:any,res)=>{
    const linkUserId=typeof req.session.vkLinkUserId==="string"?req.session.vkLinkUserId:null;
    const failure=(reason:string)=>res.redirect((linkUserId?"/master/security":"/login")+"?error="+reason);
    try{
      const {code,state,device_id,error}=req.query;
      if(!vkConfigured()||error||typeof code!=="string"||typeof device_id!=="string"||!device_id)return failure("vk_denied");
      if(typeof state!=="string"||state!==req.session.vkState||!isFreshAccountAuth(req.session.vkStartedAt))return failure("vk_state");
      const codeVerifier=req.session.vkCodeVerifier;
      delete req.session.vkState;delete req.session.vkCodeVerifier;delete req.session.vkLinkUserId;delete req.session.vkStartedAt;
      await saveSession(req);
      if(!codeVerifier)return failure("vk_state");
      if(linkUserId&&(currentUserId(req)!==linkUserId||!isFreshAccountAuth(req.session.accountAuthAt)))return failure("vk_link_required");
      const tokenRes=await fetch(vkEndpoints.token,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
        body:new URLSearchParams({grant_type:"authorization_code",code,code_verifier:codeVerifier,client_id:process.env.VK_CLIENT_ID!,device_id,redirect_uri:getOAuthCallbackUrl(req,"vk"),state}),signal:AbortSignal.timeout(12_000)});
      if(!tokenRes.ok)return failure("vk_token");
      const tokens=await tokenRes.json();
      if(typeof tokens.access_token!=="string"||!tokens.access_token)return failure("vk_token");
      const infoRes=await fetch(vkEndpoints.userInfo,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
        body:new URLSearchParams({access_token:tokens.access_token,client_id:process.env.VK_CLIENT_ID!}),signal:AbortSignal.timeout(12_000)});
      if(!infoRes.ok)return failure("vk_profile");
      const profile=(await infoRes.json()).user;
      const vkId=String(profile?.user_id??"");
      if(!/^\d+$/.test(vkId)||(tokens.user_id!=null&&String(tokens.user_id)!==vkId))return failure("vk_profile");
      if(linkUserId){
        const linked=await db.transaction(async tx=>{
          await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"vk-link:"+vkId}))`);
          const [current]=await tx.select({id:users.id,vkId:users.vkId}).from(users).where(eq(users.id,linkUserId)).for("update");
          const [owner]=await tx.select({id:users.id}).from(users).where(eq(users.vkId,vkId));
          if(!current||!mayLinkVk(linkUserId,current.vkId,owner?.id,vkId))return false;
          await tx.update(users).set({vkId,updatedAt:new Date()}).where(eq(users.id,linkUserId));
          return true;
        });
        if(!linked)return failure("vk_already_linked");
        return res.redirect("/master/security?vk=linked");
      }
      const [account]=await db.select({id:users.id}).from(users).where(eq(users.vkId,vkId));
      if(!account)return failure("vk_link_required");
      loginWithRegeneratedSession(req,{userId:account.id,authProvider:"vk"},err=>{
        if(err)return failure("session");
        req.session.accountAuthAt=Date.now();
        req.session.save((saveError:any)=>saveError?failure("session"):res.redirect("/master/dashboard"));
      });
    }catch{console.error("VK auth failed");failure("vk_failed");}
  });
}
