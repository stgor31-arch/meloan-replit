import type { Express, Request, Response } from "express";
import { z } from "zod";
import { createHash } from "node:crypto";
import { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } from "@simplewebauthn/server";
import type { BorrowerDevice } from "@shared/schema";
import type { BorrowerDeviceRepository } from "../repositories/borrower-device-repository";
import { DEVICE_COOKIE, DEVICE_TTL_MS, createPinVerifier, deviceTokenHash, eligibleEnrollment, isDeviceUsable, isValidPin, makeDeviceToken, parseDeviceCookie, rememberGrant, type EnrollmentProof } from "../domain/remembered-borrower";
import type { BorrowerAccessGrant } from "../domain/borrower-session";
import type { FixedWindowRateLimiter } from "../middleware/rate-limit";

interface Dependencies {
  enabled: boolean;
  repository: BorrowerDeviceRepository;
  now?: () => Date;
  pepper: string;
  secureCookies: boolean;
  origin: string;
  rateLimiter: FixedWindowRateLimiter;
  validateLoan(loanId: string): Promise<boolean>;
}
type Challenge = { type: "register"|"authenticate"; deviceId:string; expected:string; expiresAt:number };
type BorrowerSession = { borrowerAccess?: BorrowerAccessGrant[]; borrowerEnrollment?: EnrollmentProof; borrowerWebAuthn?: Challenge; regenerate(cb:(err?:unknown)=>void):void; save(cb:(err?:unknown)=>void):void; };
function sess(req: Request): BorrowerSession { return req.session as unknown as BorrowerSession; }
function save(req: Request): Promise<void> { return new Promise((ok,fail)=>sess(req).save(err=>err?fail(err):ok())); }
function regenerate(req: Request): Promise<void> { return new Promise((ok,fail)=>sess(req).regenerate(err=>err?fail(err):ok())); }
const pinSchema=z.object({pin:z.string().regex(/^\d{6}$/)});
const enrollSchema=z.object({pin:z.string().refine(isValidPin)});
const unavailable={message:"Unable to unlock device"};
const CHALLENGE_TTL=2*60_000;

export function registerBorrowerDeviceRoutes(app:Express, d:Dependencies):void {
  const repository=d.repository;
  const now=d.now??(()=>new Date());
  const cookieName=d.secureCookies?DEVICE_COOKIE:"meloan-device-dev";
  const cookieOptions={httpOnly:true,secure:d.secureCookies,sameSite:"strict" as const,path:"/"};
  const rpID=new URL(d.origin).hostname;
  function token(req:Request){return parseDeviceCookie(req.get("cookie"),cookieName);}
  function setCookie(res:Response,raw:string){res.cookie(cookieName,raw,{...cookieOptions,maxAge:DEVICE_TTL_MS});}
  function clearCookie(res:Response){res.clearCookie(cookieName,cookieOptions);}
  function limiter(req:Request, action:string){return d.rateLimiter.consume(`borrower-device:${action}:${req.ip}`);}
  function fullGrant(req:Request):BorrowerAccessGrant|undefined{
    const proof=sess(req).borrowerEnrollment;
    return sess(req).borrowerAccess?.find(g=>g.kind==="loan"&&proof?.loanId===g.loanId&&proof?.invitationId===g.invitationId);
  }
  async function currentDevice(req:Request):Promise<BorrowerDevice|undefined>{
    const raw=token(req);
    if (!raw) return undefined;
    const row=await repository.findByTokenHash(deviceTokenHash(raw));
    if(!row||!isDeviceUsable(row,now())||!(await d.validateLoan(row.loanId))) return undefined;
    return row;
  }
  async function currentGrant(req:Request,device?:BorrowerDevice):Promise<BorrowerAccessGrant|undefined>{
    for(const g of sess(req).borrowerAccess??[]){
      if(g.kind!=="loan"||!(await d.validateLoan(g.loanId)))continue;
      if(g.deviceId){
        if(!device||device.id!==g.deviceId||device.loanId!==g.loanId||!g.expiresAt||g.expiresAt<=now().getTime()) continue;
      }
      return g;
    }
  }
  async function establish(req:Request,res:Response,row:BorrowerDevice,newRaw:string){
    // Lender and borrower identities are never merged. Regeneration closes session fixation paths and clears old grants.
    await regenerate(req);
    sess(req).borrowerAccess=[rememberGrant(row,now())];
    await save(req);
    setCookie(res,newRaw);
  }
  function secureReset(req:Request){delete sess(req).borrowerAccess;delete sess(req).borrowerEnrollment;delete sess(req).borrowerWebAuthn;}
  function challenge(req:Request,c:Challenge){sess(req).borrowerWebAuthn=c;}
  async function takeChallenge(req:Request,type:Challenge["type"],id:string){
    const c=sess(req).borrowerWebAuthn;
    delete sess(req).borrowerWebAuthn;
    await save(req);
    return c?.type===type&&c.deviceId===id&&c.expiresAt>now().getTime()?c:undefined;
  }
  app.use("/api/borrower/device",(_req,res,next)=>{res.setHeader("Cache-Control","no-store, private");res.setHeader("Pragma","no-cache");next();});
  app.get("/api/borrower/device/status",async(req,res)=>{
    if(!d.enabled || req.isAuthenticated?.())return res.json({enabled:d.enabled,remembered:false,authenticated:false,enrollmentAvailable:false,hasPasskey:false,masterSession:!!req.isAuthenticated?.()});
    try{
      const device=await currentDevice(req);
      const grant=await currentGrant(req,device);
      const enrollmentAvailable=eligibleEnrollment(sess(req).borrowerEnrollment,fullGrant(req),now());
      res.json({enabled:true,remembered:!!device,authenticated:!!grant,enrollmentAvailable,hasPasskey:!!device?.passkeyId,
        ...(grant?{loanId:grant.loanId}:{}),...(grant?.expiresAt?{expiresAt:grant.expiresAt}:{})});
    }catch{res.status(503).json({message:"Access unavailable"});}
  });
  // Status is read-only. All write actions fail closed if the feature is not enabled.
  app.use("/api/borrower/device",(req,res,next)=>{
    if(!d.enabled)return res.status(404).json(unavailable);
    if(req.isAuthenticated?.())return res.status(403).json(unavailable);
    next();
  });
  app.post("/api/borrower/device/enroll",async(req,res)=>{
    try{
      const {pin}=enrollSchema.parse(req.body);
      if(!(await limiter(req,"enroll")))return res.status(429).json(unavailable);
      const grant=fullGrant(req);
      if(!grant||!eligibleEnrollment(sess(req).borrowerEnrollment,grant,now())||!(await d.validateLoan(grant.loanId)))return res.status(403).json(unavailable);
      const verifier=await createPinVerifier(pin,d.pepper);
      const raw=makeDeviceToken(), previous=token(req), at=now();
      const row=await repository.create({loanId:grant.loanId,invitationId:grant.invitationId,tokenHash:deviceTokenHash(raw),pinSalt:verifier.salt,pinHash:verifier.hash,expiresAt:new Date(at.getTime()+DEVICE_TTL_MS),lastUsedAt:at},previous?deviceTokenHash(previous):undefined);
      await establish(req,res,row,raw);
      res.status(201).json({loanId:row.loanId});
    }catch(e){if(e instanceof z.ZodError)return res.status(400).json({message:"Invalid PIN"});res.status(503).json({message:"Access unavailable"});}
  });
  app.post("/api/borrower/device/unlock",async(req,res)=>{
    try{
      const {pin}=pinSchema.parse(req.body);
      if(!(await limiter(req,"unlock")))return res.status(429).json(unavailable);
      const raw=token(req), fresh=makeDeviceToken();
      if(!raw)return res.status(401).json(unavailable);
      const old=await currentDevice(req);
      if(!old)return res.status(401).json(unavailable);
      const row=await repository.verifyAndRotatePin(deviceTokenHash(raw),pin,d.pepper,deviceTokenHash(fresh),now());
      if(!row)return res.status(401).json(unavailable);
      await establish(req,res,row,fresh);
      res.json({loanId:row.loanId});
    }catch{res.status(401).json(unavailable);}
  });
  app.post("/api/borrower/device/lock",async(req,res)=>{
    try{secureReset(req);await save(req);res.status(204).end();}catch{res.status(503).json({message:"Access unavailable"});}
  });
  app.post("/api/borrower/device/revoke",async(req,res)=>{
    try{const raw=token(req);if(raw)await repository.revoke(deviceTokenHash(raw),now());secureReset(req);await save(req);clearCookie(res);res.status(204).end();}
    catch{res.status(503).json({message:"Access unavailable"});}
  });
  app.post("/api/borrower/device/passkey/register-options",async(req,res)=>{
    try{
      if(!(await limiter(req,"passkey-register")))return res.status(429).json(unavailable);
      const device=await currentDevice(req);
      const grant=await currentGrant(req,device);
      if(!device||!grant||grant.deviceId!==device.id||device.passkeyId)return res.status(403).json(unavailable);
      const options=await generateRegistrationOptions({rpName:"Meloan",rpID,userName:`borrower-${createHash("sha256").update(device.id).digest("hex").slice(0,12)}`,userID:new Uint8Array(createHash("sha256").update(device.id).digest()),userDisplayName:"Meloan · Заёмщик",attestationType:"none",authenticatorSelection:{authenticatorAttachment:"platform",residentKey:"preferred",userVerification:"required"},timeout:60000});
      challenge(req,{type:"register",deviceId:device.id,expected:options.challenge,expiresAt:now().getTime()+CHALLENGE_TTL});
      await save(req);res.json(options);
    }catch{res.status(403).json(unavailable);}
  });
  app.post("/api/borrower/device/passkey/register-verify",async(req,res)=>{
    try{
      if(!(await limiter(req,"passkey-register-verify")))return res.status(429).json(unavailable);
      const device=await currentDevice(req), grant=await currentGrant(req,device),raw=token(req);
      if(!device||!grant||grant.deviceId!==device.id||!raw||device.passkeyId)return res.status(403).json(unavailable);
      const c=await takeChallenge(req,"register",device.id);
      if(!c)return res.status(403).json(unavailable);
      const verification=await verifyRegistrationResponse({response:req.body,expectedChallenge:c.expected,expectedOrigin:d.origin,expectedRPID:rpID,requireUserVerification:true});
      if(!verification.verified||!verification.registrationInfo.userVerified)return res.status(403).json(unavailable);
      const credential=verification.registrationInfo.credential;
      const saved=await repository.addPasskey(device.id,device.loanId,deviceTokenHash(raw),{id:credential.id,publicKey:Buffer.from(credential.publicKey).toString("base64url"),counter:credential.counter},now());
      if(!saved)return res.status(409).json(unavailable);
      res.json({success:true});
    }catch{res.status(403).json(unavailable);}
  });
  app.post("/api/borrower/device/passkey/auth-options",async(req,res)=>{
    try{
      if(!(await limiter(req,"passkey-auth-options")))return res.status(429).json(unavailable);
      const device=await currentDevice(req);
      if(!device?.passkeyId||!device.passkeyPublicKey)return res.status(401).json(unavailable);
      const options=await generateAuthenticationOptions({rpID,allowCredentials:[{id:device.passkeyId}],userVerification:"required",timeout:60000});
      challenge(req,{type:"authenticate",deviceId:device.id,expected:options.challenge,expiresAt:now().getTime()+CHALLENGE_TTL});
      await save(req);res.json(options);
    }catch{res.status(401).json(unavailable);}
  });
  app.post("/api/borrower/device/passkey/auth-verify",async(req,res)=>{
    try{
      if(!(await limiter(req,"passkey-auth-verify")))return res.status(429).json(unavailable);
      const device=await currentDevice(req),raw=token(req);
      if(!device?.passkeyId||!device.passkeyPublicKey||!raw||req.body?.id!==device.passkeyId)return res.status(401).json(unavailable);
      const c=await takeChallenge(req,"authenticate",device.id);
      if(!c)return res.status(401).json(unavailable);
      const verification=await verifyAuthenticationResponse({response:req.body,expectedChallenge:c.expected,expectedOrigin:d.origin,expectedRPID:rpID,requireUserVerification:true,credential:{id:device.passkeyId,publicKey:new Uint8Array(Buffer.from(device.passkeyPublicKey,"base64url")),counter:device.passkeyCounter}});
      if(!verification.verified||!verification.authenticationInfo.userVerified)return res.status(401).json(unavailable);
      const fresh=makeDeviceToken();
      const updated=await repository.rotatePasskey(deviceTokenHash(raw),device.passkeyId,device.passkeyCounter,verification.authenticationInfo.newCounter,deviceTokenHash(fresh),now());
      if(!updated)return res.status(401).json(unavailable);
      await establish(req,res,updated,fresh);
      res.json({loanId:updated.loanId});
    }catch{res.status(401).json(unavailable);}
  });
}
