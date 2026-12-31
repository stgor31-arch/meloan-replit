import pg from "pg";
import {readFile} from "node:fs/promises";
import {describe,it,expect} from "vitest";
import {emailCodeHash,sessionBinding} from "../domain/account-email";
const enabled=process.env.RUN_BORROWER_DB_TEST==="1";
describe.skipIf(!enabled)("account access database migration and one-use proofs",()=>{
 it("binds legacy Yandex email to its existing account and consumes code/challenges atomically",async()=>{
  const address=new URL(process.env.DATABASE_URL!);
  if(!["localhost","127.0.0.1"].includes(address.hostname)||address.pathname!=="/meloan_borrower_test")throw Error("Isolated test DB is required");
  const client=new pg.Client({connectionString:address.toString()});await client.connect();
  const schema="account_access_test";const original=process.env.DATABASE_URL!;
  try{
   await client.query("CREATE SCHEMA account_access_test; SET search_path TO account_access_test; CREATE TABLE users(id varchar PRIMARY KEY DEFAULT gen_random_uuid()::text,email varchar UNIQUE,first_name varchar,last_name varchar,profile_image_url varchar,telegram_id varchar UNIQUE,yandex_id varchar UNIQUE,vk_id varchar UNIQUE,created_at timestamp DEFAULT now(),updated_at timestamp DEFAULT now())");
   await client.query(await readFile(new URL("../../migrations/0014_add_account_access.sql",import.meta.url),"utf8"));
   await client.query("INSERT INTO users (id,email,yandex_id) VALUES ('old-lender','Owner@example.ru','yandex-1'); INSERT INTO users (id,email) VALUES ('other','other@example.ru')");
   const url=new URL(address);url.searchParams.set("options","-c search_path="+schema);process.env.DATABASE_URL=url.toString();
   const {accountAccessRepository:repo}=await import("./account-access-repository");
   const now=new Date(),hash=emailCodeHash("challenge","891234","pepper"),bound=sessionBinding("browser","pepper");
   await repo.createEmailChallenge({id:"challenge",email:"owner@example.ru",sessionHash:bound,codeHash:hash,expiresAt:new Date(now.getTime()+60000)},now);
   expect(await repo.consumeEmailChallenge("challenge","other",hash,now)).toBeUndefined();
   expect(await repo.consumeEmailChallenge("challenge",bound,emailCodeHash("challenge","111111","pepper"),now)).toBeUndefined();
   const results=await Promise.all([repo.consumeEmailChallenge("challenge",bound,hash,now),repo.consumeEmailChallenge("challenge",bound,hash,now)]);
   expect(results.filter(x=>x==="owner@example.ru")).toHaveLength(1);
   expect(await repo.resolveEmailUser("owner@example.ru",now)).toBe("old-lender");
   expect(await repo.resolveEmailUser("owner@example.ru",now)).toBe("old-lender");
   expect(await repo.resolveEmailUser("other@example.ru",now)).toBeUndefined();
   const newId=await repo.resolveEmailUser("new@example.ru",now);expect(newId).toBeTruthy();
   expect(await repo.resolveEmailUser("new@example.ru",now)).toBe(newId);
   expect((await client.query("SELECT count(*)::int AS n FROM users")).rows[0].n).toBe(3);
   await repo.createEmailChallenge({id:"blocked",email:"owner@example.ru",sessionHash:bound,codeHash:emailCodeHash("blocked","000111","pepper"),expiresAt:new Date(now.getTime()+60000)},now);
   for(let i=0;i<5;i++)expect(await repo.consumeEmailChallenge("blocked",bound,emailCodeHash("blocked","999888","pepper"),now)).toBeUndefined();
   expect(await repo.consumeEmailChallenge("blocked",bound,emailCodeHash("blocked","000111","pepper"),now)).toBeUndefined();
   await repo.createPasskeyChallenge({id:"challenge-key",kind:"authenticate",userId:null,sessionHash:bound,expected:"nonce",expiresAt:new Date(now.getTime()+60000)},now);
   const attempts=await Promise.all([repo.consumePasskeyChallenge("challenge-key","authenticate",bound,now),repo.consumePasskeyChallenge("challenge-key","authenticate",bound,now)]);
   expect(attempts.filter(Boolean)).toHaveLength(1);
   expect(await repo.addPasskey({credentialId:"cred",userId:"old-lender",publicKey:"key",counter:1})).toBe(true);
   expect(await repo.usePasskey("cred",1,2,now)).toBe(true);
   expect(await repo.usePasskey("cred",1,3,now)).toBe(false);
   expect(await repo.revokePasskey("other","cred",now)).toBe(false);
   expect(await repo.revokePasskey("old-lender","cred",now)).toBe(true);
   expect(await repo.findPasskey("cred")).toBeUndefined();
  }finally{process.env.DATABASE_URL=original;await client.query("DROP SCHEMA IF EXISTS account_access_test CASCADE").catch(()=>{});await client.end();}
 },20000);
});
