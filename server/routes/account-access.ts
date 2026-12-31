import type {Express,Request} from "express";
import {createHash,randomUUID} from "node:crypto";
import {generateAuthenticationOptions,generateRegistrationOptions,verifyAuthenticationResponse,verifyRegistrationResponse} from "@simplewebauthn/server";
import type {AccountAccessRepository} from "../repositories/account-access-repository";
import {EMAIL_CODE_TTL_MS,emailCode,emailCodeHash,identifierHash,normalizeLoginEmail,sessionBinding} from "../domain/account-email";
import type {FixedWindowRateLimiter} from "../middleware/rate-limit";
export interface EmailCodeSender {sendCode(email:string,code:string):Promise<void>}
interface Dependencies {
 repository:AccountAccessRepository;pepper:string;origin:string;now?:()=>Date;
 emailSender?:EmailCodeSender;passkeysEnabled:boolean;
 requestLimiter:FixedWindowRateLimiter;rateLimiter:FixedWindowRateLimiter;
 login(req:Request,userId:string,provider:"email"|"passkey"):Promise<void>;
 getUserId(req:Request):string|null;
}
const PASSKEY_CHALLENGE_MS=2*60_000,FRESH_AUTH_MS=10*60_000;
const invalid={message:"Unable to sign in"};
function session(req:Request){return req.session as any;}
function save(req:Request):Promise<void>{return new Promise((ok,fail)=>req.session.save(e=>e?fail(e):ok()));}
function accountHandle(userId:string){return new Uint8Array(createHash("sha256").update("meloan-account-passkey-v1\0"+userId).digest());}
export function registerAccountAccessRoutes(app:Express,d:Dependencies) {
 const now=d.now??(()=>new Date()),repo=d.repository,rpID=new URL(d.origin).hostname;
 const binding=(req:Request)=>sessionBinding(req.sessionID,d.pepper);
 const mayUse=(req:Request,key:string)=>d.rateLimiter.consume("account-access:"+key+":"+req.ip);
 const fresh=(req:Request)=>{const at=session(req).accountAuthAt;const age=now().getTime()-Number(at);return d.getUserId(req)&&Number.isFinite(age)&&age>=0&&age<FRESH_AUTH_MS;};
 const failOrigin=(req:Request)=>req.method==="POST"&&d.origin.startsWith("https:")&&req.get("origin")!==d.origin;
 for(const base of ["/api/auth/email","/api/auth/passkey"]){
   app.use(base,(req,res,next)=>{res.setHeader("Cache-Control","no-store, private");if(failOrigin(req))return res.status(403).json(invalid);next();});
 }
 app.get("/api/auth/account-methods",(_req,res)=>res.json({email:!!d.emailSender,passkey:d.passkeysEnabled}));
 app.post("/api/auth/email/request",async(req,res)=>{
   if(!d.emailSender)return res.status(404).json(invalid);
   const email=normalizeLoginEmail(req.body?.email);
   if(!email||d.getUserId(req))return res.status(400).json(invalid);
   let id:string|undefined;
   try{
     if(!(await d.requestLimiter.consume("email-request-ip:"+req.ip))||!(await d.requestLimiter.consume("email-request-target:"+identifierHash(email,d.pepper))))return res.status(429).json({message:"Too many requests"});
     id=randomUUID();const code=emailCode(),at=now();
     await repo.createEmailChallenge({id,email,sessionHash:binding(req),codeHash:emailCodeHash(id,code,d.pepper),expiresAt:new Date(at.getTime()+EMAIL_CODE_TTL_MS)},at);
     session(req).emailLoginChallengeId=id;await save(req);
     await d.emailSender.sendCode(email,code);
     return res.status(202).json({expiresInMinutes:10});
   }catch{
     if(id)await repo.cancelEmailChallenge(id,now()).catch(()=>{});
     return res.status(503).json({message:"Email delivery unavailable"});
   }
 });
 app.post("/api/auth/email/verify",async(req,res)=>{
   if(!d.emailSender)return res.status(404).json(invalid);
   try{
     const code=req.body?.code,id=session(req).emailLoginChallengeId;
     if(d.getUserId(req)||typeof code!=="string"||!/^\d{6}$/.test(code)||typeof id!=="string")return res.status(401).json(invalid);
     if(!(await mayUse(req,"email-verify")))return res.status(429).json(invalid);
     const email=await repo.consumeEmailChallenge(id,binding(req),emailCodeHash(id,code,d.pepper),now());
     if(!email)return res.status(401).json(invalid);
     delete session(req).emailLoginChallengeId;await save(req);
     const userId=await repo.resolveEmailUser(email,now());
     if(!userId)return res.status(409).json({message:"Account must be linked by its owner"});
     await d.login(req,userId,"email");
     res.json({success:true});
   }catch{res.status(503).json(invalid);}
 });
 app.use("/api/auth/passkey",(req,res,next)=>{if(!d.passkeysEnabled)return res.status(404).json(invalid);next();});
 async function makeChallenge(req:Request,kind:"register"|"authenticate",expected:string,userId:string|null){
   const id=randomUUID(),at=now();
   await repo.createPasskeyChallenge({id,kind,sessionHash:binding(req),userId,expected,expiresAt:new Date(at.getTime()+PASSKEY_CHALLENGE_MS)},at);
   session(req).accountPasskeyChallengeId=id;await save(req);
 }
 async function takeChallenge(req:Request,kind:"register"|"authenticate"){
   const id=session(req).accountPasskeyChallengeId;
   if(typeof id!=="string")return undefined;
   delete session(req).accountPasskeyChallengeId;await save(req);
   return repo.consumePasskeyChallenge(id,kind,binding(req),now());
 }
 app.get("/api/auth/passkey/list",async(req,res)=>{
   const userId=d.getUserId(req);if(!userId)return res.status(401).json(invalid);
   try{const rows=await repo.listPasskeys(userId);res.json(rows.map(x=>({id:x.credentialId,createdAt:x.createdAt,lastUsedAt:x.lastUsedAt})));}catch{res.status(503).json(invalid);}
 });
 app.post("/api/auth/passkey/register-options",async(req,res)=>{
   try{
     const userId=d.getUserId(req);
     if(!userId||!fresh(req))return res.status(403).json(invalid);
     if(!(await mayUse(req,"key-register-options")))return res.status(429).json(invalid);
     const known=await repo.listPasskeys(userId);
     if(known.length>=8)return res.status(409).json(invalid);
     const options=await generateRegistrationOptions({rpName:"Meloan",rpID,userID:accountHandle(userId),
       userName:"meloan-"+Buffer.from(accountHandle(userId)).toString("hex").slice(0,12),userDisplayName:"Meloan · Аккаунт",
       attestationType:"none",authenticatorSelection:{residentKey:"required",userVerification:"required",authenticatorAttachment:"platform"},
       excludeCredentials:known.map(x=>({id:x.credentialId})),timeout:60_000});
     await makeChallenge(req,"register",options.challenge,userId);res.json(options);
   }catch{res.status(403).json(invalid);}
 });
 app.post("/api/auth/passkey/register-verify",async(req,res)=>{
   try{
     const userId=d.getUserId(req);
     if(!userId||!fresh(req))return res.status(403).json(invalid);
     if(!(await mayUse(req,"key-register-verify")))return res.status(429).json(invalid);
     const c=await takeChallenge(req,"register");
     if(!c||c.userId!==userId)return res.status(403).json(invalid);
     const v=await verifyRegistrationResponse({response:req.body,expectedChallenge:c.expected,expectedOrigin:d.origin,expectedRPID:rpID,requireUserVerification:true});
     if(!v.verified||!v.registrationInfo.userVerified)return res.status(403).json(invalid);
     const credential=v.registrationInfo.credential;
     if(!(await repo.addPasskey({userId,credentialId:credential.id,publicKey:Buffer.from(credential.publicKey).toString("base64url"),counter:credential.counter})))return res.status(409).json(invalid);
     res.json({success:true});
   }catch{res.status(403).json(invalid);}
 });
 app.post("/api/auth/passkey/auth-options",async(req,res)=>{
   try{
     if(d.getUserId(req))return res.status(409).json(invalid);
     if(!(await mayUse(req,"key-auth-options")))return res.status(429).json(invalid);
     const options=await generateAuthenticationOptions({rpID,userVerification:"required",timeout:60_000});
     await makeChallenge(req,"authenticate",options.challenge,null);res.json(options);
   }catch{res.status(401).json(invalid);}
 });
 app.post("/api/auth/passkey/auth-verify",async(req,res)=>{
   try{
     if(d.getUserId(req)||typeof req.body?.id!=="string")return res.status(401).json(invalid);
     if(!(await mayUse(req,"key-auth-verify")))return res.status(429).json(invalid);
     const c=await takeChallenge(req,"authenticate");
     if(!c||c.userId!==null)return res.status(401).json(invalid);
     const key=await repo.findPasskey(req.body.id);
     if(!key)return res.status(401).json(invalid);
     const handle=req.body?.response?.userHandle;
     if(handle&&handle!==Buffer.from(accountHandle(key.userId)).toString("base64url"))return res.status(401).json(invalid);
     const v=await verifyAuthenticationResponse({response:req.body,expectedChallenge:c.expected,expectedOrigin:d.origin,expectedRPID:rpID,requireUserVerification:true,
       credential:{id:key.credentialId,publicKey:new Uint8Array(Buffer.from(key.publicKey,"base64url")),counter:key.counter}});
     if(!v.verified||!v.authenticationInfo.userVerified||!(await repo.usePasskey(key.credentialId,key.counter,v.authenticationInfo.newCounter,now())))return res.status(401).json(invalid);
     await d.login(req,key.userId,"passkey");res.json({success:true});
   }catch{res.status(401).json(invalid);}
 });
 app.post("/api/auth/passkey/revoke",async(req,res)=>{
   try{const userId=d.getUserId(req);if(!userId||!fresh(req)||typeof req.body?.id!=="string")return res.status(403).json(invalid);
     if(!(await repo.revokePasskey(userId,req.body.id,now())))return res.status(404).json(invalid);res.status(204).end();}catch{res.status(503).json(invalid);}
 });
}
