import request from "supertest";
import session from "express-session";
import {describe,it,expect,vi} from "vitest";
import {createTestApp} from "../test/app-factory";
import {registerAccountAccessRoutes} from "./account-access";
import type {AccountAccessRepository} from "../repositories/account-access-repository";
import {matchDigest} from "../domain/account-email";
import type {AccountEmailChallenge, AccountPasskeyChallenge} from "@shared/schema";
function setup(enabled=true){
 let now=new Date("2026-12-31T12:00:00Z");
 let row:AccountEmailChallenge|undefined;
 let keyChallenge:AccountPasskeyChallenge|undefined;
 let sent:{email:string;code:string}|undefined;
 const login=vi.fn(async(req:any,id:string)=>{req.session.userId=id;req.session.accountAuthAt=now.getTime();await new Promise<void>((ok,fail)=>req.session.save((e:any)=>e?fail(e):ok()));});
 const repository:AccountAccessRepository={
  createEmailChallenge:async value=>{row={...value,failedAttempts:0,consumedAt:null,createdAt:now}},
  consumeEmailChallenge:async(id,binding,hash,at)=>{
    if(!row||row.id!==id||row.sessionHash!==binding||row.consumedAt||row.expiresAt<=at||row.failedAttempts>=5)return undefined;
    if(!matchDigest(row.codeHash,hash)){row.failedAttempts++;return undefined;}
    row.consumedAt=at;return row.email;
  },
  cancelEmailChallenge:async()=>{if(row)row.consumedAt=now},
  resolveEmailUser:async()=> "existing-user",
  listPasskeys:async()=>[],findPasskey:async()=>undefined,addPasskey:async()=>false,usePasskey:async()=>false,revokePasskey:async()=>false,
  createPasskeyChallenge:async input=>{keyChallenge={...input,consumedAt:null}},
  consumePasskeyChallenge:async(id,kind,binding,at)=>{if(!keyChallenge||keyChallenge.id!==id||keyChallenge.kind!==kind||keyChallenge.sessionHash!==binding||keyChallenge.consumedAt||keyChallenge.expiresAt<=at)return undefined;keyChallenge.consumedAt=at;return keyChallenge},
 };
 const {app}=createTestApp(app=>{
  app.use(session({secret:"test",resave:false,saveUninitialized:false,cookie:{secure:false}}));
  app.get("/test-user",(req:any,res)=>res.json({id:req.session.userId??null}));
  registerAccountAccessRoutes(app,{repository,pepper:"test-pepper",origin:"http://localhost",now:()=>now,emailSender:enabled?{sendCode:async(email,code)=>{sent={email,code}}}:undefined,passkeysEnabled:true,rateLimiter:{consume:async()=>true},requestLimiter:{consume:async()=>true},login,getUserId:req=>(req as any).session.userId??null});
 });
 return {app,getSent:()=>sent,getRow:()=>row,login,advance:(ms:number)=>now=new Date(now.getTime()+ms)};
}
describe("email login route",()=>{
 it("hides unavailable methods and never returns a code",async()=>{const {app}=setup(false);const result=await request(app).get("/api/auth/account-methods").expect(200);expect(result.body.email).toBe(false);await request(app).post("/api/auth/email/request").send({email:"a@b.ru"}).expect(404)});
 it("delivers a single-use code and signs into the same user only after verification",async()=>{
  const {app,getSent,getRow,login}=setup();const agent=request.agent(app);
  const started=await agent.post("/api/auth/email/request").send({email:" Test@Example.ru "}).expect(202);
  expect(started.body).not.toHaveProperty("code");expect(getSent()?.email).toBe("test@example.ru");expect(getRow()?.codeHash).not.toBe(getSent()?.code);
  await request(app).post("/api/auth/email/verify").send({code:getSent()!.code}).expect(401);
  const wrong=getSent()!.code==="000000"?"111111":"000000";
  await agent.post("/api/auth/email/verify").send({code:wrong}).expect(401);
  expect(login).not.toHaveBeenCalled();
  await agent.post("/api/auth/email/verify").send({code:getSent()!.code}).expect(200);
  expect((await agent.get("/test-user")).body.id).toBe("existing-user");
  await agent.post("/api/auth/email/verify").send({code:getSent()!.code}).expect(401);
  expect(login).toHaveBeenCalledTimes(1);
 });
 it("rejects expired OTP",async()=>{const {app,getSent,advance}=setup();const agent=request.agent(app);await agent.post("/api/auth/email/request").send({email:"a@b.ru"}).expect(202);advance(600001);await agent.post("/api/auth/email/verify").send({code:getSent()!.code}).expect(401)});
 it("guards passkey enrollment and rejects forged assertion",async()=>{const {app,getSent}=setup();const agent=request.agent(app);await agent.post("/api/auth/passkey/register-options").send({}).expect(403);await agent.post("/api/auth/email/request").send({email:"a@b.ru"}).expect(202);await agent.post("/api/auth/email/verify").send({code:getSent()!.code}).expect(200);const opts=await agent.post("/api/auth/passkey/register-options").send({}).expect(200);expect(opts.body.authenticatorSelection.userVerification).toBe("required");expect(opts.body.authenticatorSelection.residentKey).toBe("required");await agent.post("/api/auth/passkey/register-verify").send({id:"forged"}).expect(403)});
});
