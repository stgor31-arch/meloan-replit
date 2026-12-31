import { readFile } from "node:fs/promises";
import pg from "pg";
import { describe,it,expect } from "vitest";
import { createPinVerifier,deviceTokenHash,makeDeviceToken } from "../domain/remembered-borrower";

const enabled=process.env.RUN_BORROWER_DB_TEST==="1";
describe.skipIf(!enabled)("borrower-device migration and atomic PIN verification (isolated PostgreSQL)",()=>{
 it("applies the migration and enforces device rotation, revocation and loan scope",async()=>{
   const address=new URL(process.env.DATABASE_URL!);
   if(!["localhost","127.0.0.1"].includes(address.hostname)||address.pathname!=="/meloan_borrower_test")throw new Error("Isolated test DB is required");
   const client=new pg.Client({connectionString:address.toString()});
   await client.connect();
   const now=new Date();
   try{
     await client.query("CREATE TABLE IF NOT EXISTS loans(id varchar PRIMARY KEY, status varchar NOT NULL); CREATE TABLE IF NOT EXISTS loan_invitations(id varchar PRIMARY KEY, loan_id varchar NOT NULL REFERENCES loans(id) ON DELETE CASCADE)");
     await client.query(await readFile(new URL("../../migrations/0013_add_borrower_devices.sql",import.meta.url),"utf8"));
     await client.query("DELETE FROM loans WHERE id='fixture-loan'; INSERT INTO loans(id,status) VALUES('fixture-loan','active'); INSERT INTO loan_invitations(id,loan_id) VALUES('fixture-invite','fixture-loan')");
     const {borrowerDeviceRepository:repo}=await import("./borrower-device-repository");
     const raw=makeDeviceToken();
     const hash=deviceTokenHash(raw);
     const proof=await createPinVerifier("749263","local-test");
     const row=await repo.create({loanId:"fixture-loan",invitationId:"fixture-invite",tokenHash:hash,pinSalt:proof.salt,pinHash:proof.hash,expiresAt:new Date(now.getTime()+3600000),lastUsedAt:now});
     expect(await repo.validateDeviceGrant(row.id,"fixture-loan",now)).toBe(true);
     expect(await repo.validateDeviceGrant(row.id,"other-loan",now)).toBe(false);
     expect(await repo.verifyAndRotatePin(hash,"749264","local-test",deviceTokenHash(makeDeviceToken()),now)).toBeUndefined();
     expect((await repo.findByTokenHash(hash))?.failedAttempts).toBe(1);
     const replacement=deviceTokenHash(makeDeviceToken());
     expect((await repo.verifyAndRotatePin(hash,"749263","local-test",replacement,now))?.tokenHash).toBe(replacement);
     expect(await repo.findByTokenHash(hash)).toBeUndefined();
     await client.query("UPDATE loans SET status='cancelled' WHERE id='fixture-loan'");
     expect(await repo.validateDeviceGrant(row.id,"fixture-loan",now)).toBe(false);
     await client.query("UPDATE loans SET status='active' WHERE id='fixture-loan'");
     for(let i=0;i<5;i++)await repo.verifyAndRotatePin(replacement,"749264","local-test",deviceTokenHash(makeDeviceToken()),now);
     expect((await repo.findByTokenHash(replacement))?.revokedAt).not.toBeNull();
     expect(await repo.validateDeviceGrant(row.id,"fixture-loan",now)).toBe(false);
   }finally{
     await client.query("DELETE FROM loans WHERE id='fixture-loan'").catch(()=>{});
     await client.end();
   }
 },20000);
});
