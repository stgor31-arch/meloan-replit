import request from "supertest";
import session from "express-session";
import { describe, expect, it, vi } from "vitest";
import { createTestApp } from "../test/app-factory";
import { registerBorrowerDeviceRoutes } from "./borrower-devices";
import { deviceTokenHash, verifyPin } from "../domain/remembered-borrower";
import type { BorrowerDevice } from "@shared/schema";
import type { BorrowerDeviceRepository, DeviceCreate } from "../repositories/borrower-device-repository";
const now=new Date("2026-12-31T10:00:00Z");
function setup(proof=true) {
 let row:BorrowerDevice|undefined;
 const repository:BorrowerDeviceRepository={
  findByTokenHash:async h=>row?.tokenHash===h?row:undefined,
  create:async(input:DeviceCreate)=>row={id:"device",createdAt:now,revokedAt:null,failedAttempts:0,pinSalt:null,pinHash:null,passkeyId:null,passkeyPublicKey:null,passkeyCounter:0,...input},
  verifyAndRotatePin:async(h,pin,pepper,newHash)=>{if(!row||row.tokenHash!==h||!row.pinHash||!row.pinSalt||row.revokedAt||row.failedAttempts>=5)return undefined;if(!(await verifyPin(pin,{hash:row.pinHash,salt:row.pinSalt},pepper))){row.failedAttempts++;return undefined;}row.tokenHash=newHash;return row;},
  rotatePasskey:vi.fn(async()=>undefined),addPasskey:vi.fn(async()=>false),
  revoke:async h=>{if(row?.tokenHash===h)row.revokedAt=now;},
  validateDeviceGrant:async(id,loan)=>!!row&&row.id===id&&row.loanId===loan&&!row.revokedAt&&row.failedAttempts<5,
 };
 const {app}=createTestApp(app=>{
  app.use(session({secret:"tests",resave:false,saveUninitialized:false,cookie:{secure:false}}));
  app.post("/test-proof",(req:any,res)=>{req.session.borrowerAccess=[{loanId:"loan",invitationId:"invite",kind:"loan"}];if(proof)req.session.borrowerEnrollment={loanId:"loan",invitationId:"invite",verifiedAt:now.getTime()};res.end();});
  app.get("/test-grants",(req:any,res)=>res.json(req.session.borrowerAccess??[]));
  registerBorrowerDeviceRoutes(app,{enabled:true,repository,now:()=>now,pepper:"pepper",secureCookies:false,origin:"http://localhost",rateLimiter:{consume:async()=>true},validateLoan:async()=>true});
 });
 return {app,getRow:()=>row};
}
describe("borrower device routes",()=>{
 it("won't enroll without fresh invitation proof, even with a legacy full grant",async()=>{
  const {app}=setup(false);const agent=request.agent(app);await agent.post("/test-proof");
  await agent.post("/api/borrower/device/enroll").send({pin:"749263"}).expect(403);
 });
 it("enrolls a hashed PIN with HttpOnly cookie; status after locking discloses no loan id; correct PIN rotates credential",async()=>{
  const {app,getRow}=setup();const agent=request.agent(app);await agent.post("/test-proof");
  const enroll=await agent.post("/api/borrower/device/enroll").send({pin:"749263"}).expect(201);
  const c=enroll.headers["set-cookie"] as string[];const device=c.find(x=>x.startsWith("meloan-device-dev="))!;
  expect(device).toContain("HttpOnly");expect(device).toContain("SameSite=Strict");expect(device).not.toContain("749263");
  const raw=device.split(";")[0].split("=")[1];expect(getRow()?.tokenHash).toBe(deviceTokenHash(raw));
  expect(JSON.stringify(getRow())).not.toContain(raw);expect(JSON.stringify(getRow())).not.toContain("749263");
  await agent.post("/api/borrower/device/lock").send({}).expect(204);
  const status=await agent.get("/api/borrower/device/status").expect(200);
  expect(status.body).toMatchObject({remembered:true,authenticated:false});expect(status.body).not.toHaveProperty("loanId");
  await agent.post("/api/borrower/device/unlock").send({pin:"749264"}).expect(401);
  expect((await agent.get("/test-grants")).body).toEqual([]);
  const unlock=await agent.post("/api/borrower/device/unlock").send({pin:"749263"}).expect(200);
  expect(unlock.body.loanId).toBe("loan");expect(getRow()?.tokenHash).not.toBe(deviceTokenHash(raw));
  expect((await agent.get("/test-grants")).body[0]).toMatchObject({loanId:"loan",deviceId:"device",expiresAt:now.getTime()+15*60_000});
  await agent.post("/api/borrower/device/revoke").send({}).expect(204);
  expect(getRow()?.revokedAt).not.toBeNull();
  expect((await agent.get("/test-grants")).body).toEqual([]);
 });
});

describe("passkey enrollment guard",()=>{
 it("requires a verified device, generates a challenge with required user verification, and rejects an invalid assertion",async()=>{
  const {app,getRow}=setup();const agent=request.agent(app);
  await agent.post("/api/borrower/device/passkey/register-options").send({}).expect(403);
  await agent.post("/test-proof");await agent.post("/api/borrower/device/enroll").send({pin:"749263"}).expect(201);
  const options=await agent.post("/api/borrower/device/passkey/register-options").send({}).expect(200);
  expect(options.body.rp.id).toBe("localhost");
  expect(options.body.authenticatorSelection.userVerification).toBe("required");
  expect(options.body.challenge).toBeTruthy();
  await agent.post("/api/borrower/device/passkey/register-verify").send({id:"forged",response:{}}).expect(403);
  expect(getRow()?.passkeyId).toBeNull();
  await agent.post("/api/borrower/device/passkey/register-verify").send({id:"forged",response:{}}).expect(403);
 });
});
