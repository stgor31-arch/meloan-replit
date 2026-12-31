import {and,eq,gt,isNull,lt,sql} from "drizzle-orm";
import {db} from "../db";
import {accountEmailIdentities,accountEmailChallenges,accountPasskeys,accountPasskeyChallenges,users,type AccountEmailChallenge,type AccountPasskey,type AccountPasskeyChallenge} from "@shared/schema";
import {EMAIL_CODE_MAX_ATTEMPTS,isLegacyEmailEligible,matchDigest} from "../domain/account-email";
export interface AccountAccessRepository {
 createEmailChallenge(row:Pick<AccountEmailChallenge,"id"|"email"|"sessionHash"|"codeHash"|"expiresAt">,now:Date):Promise<void>;
 consumeEmailChallenge(id:string,binding:string,hash:string,now:Date):Promise<string|undefined>;
 cancelEmailChallenge(id:string,now:Date):Promise<void>;
 resolveEmailUser(email:string,now:Date):Promise<string|undefined>;
 listPasskeys(userId:string):Promise<AccountPasskey[]>;
 findPasskey(id:string):Promise<AccountPasskey|undefined>;
 addPasskey(row:Pick<AccountPasskey,"credentialId"|"userId"|"publicKey"|"counter">):Promise<boolean>;
 usePasskey(id:string,counter:number,newCounter:number,now:Date):Promise<boolean>;
 revokePasskey(userId:string,id:string,now:Date):Promise<boolean>;
 createPasskeyChallenge(row:Pick<AccountPasskeyChallenge,"id"|"kind"|"sessionHash"|"userId"|"expected"|"expiresAt">,now:Date):Promise<void>;
 consumePasskeyChallenge(id:string,kind:"register"|"authenticate",binding:string,now:Date):Promise<AccountPasskeyChallenge|undefined>;
}
export const accountAccessRepository:AccountAccessRepository={
 async createEmailChallenge(row,now){
   await db.transaction(async tx=>{
     // Invalidate prior codes for the same browser; purge expired challenges promptly.
     await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"email-session:"+row.sessionHash}))`);
     await tx.delete(accountEmailChallenges).where(lt(accountEmailChallenges.expiresAt,new Date(now.getTime()-10*60_000)));
     await tx.update(accountEmailChallenges).set({consumedAt:now}).where(and(eq(accountEmailChallenges.sessionHash,row.sessionHash),isNull(accountEmailChallenges.consumedAt)));
     await tx.insert(accountEmailChallenges).values(row);
   });
 },
 async consumeEmailChallenge(id,binding,hash,now){
   return db.transaction(async tx=>{
     const [row]=await tx.select().from(accountEmailChallenges).where(and(eq(accountEmailChallenges.id,id),eq(accountEmailChallenges.sessionHash,binding))).for("update");
     if(!row||row.consumedAt||row.expiresAt<=now||row.failedAttempts>=EMAIL_CODE_MAX_ATTEMPTS)return undefined;
     if(!matchDigest(row.codeHash,hash)){
       const failedAttempts=row.failedAttempts+1;
       await tx.update(accountEmailChallenges).set({failedAttempts,...(failedAttempts>=EMAIL_CODE_MAX_ATTEMPTS?{consumedAt:now}:{})}).where(eq(accountEmailChallenges.id,id));
       return undefined;
     }
     await tx.update(accountEmailChallenges).set({consumedAt:now}).where(eq(accountEmailChallenges.id,id));
     return row.email;
   });
 },
 async cancelEmailChallenge(id,now){ await db.update(accountEmailChallenges).set({consumedAt:now}).where(and(eq(accountEmailChallenges.id,id),isNull(accountEmailChallenges.consumedAt))); },
 async resolveEmailUser(email,now){
   return db.transaction(async tx=>{
     await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"account-email:"+email}))`);
     const [identity]=await tx.select().from(accountEmailIdentities).where(eq(accountEmailIdentities.email,email));
     if(identity)return identity.userId;
     const existing=await tx.select({id:users.id,email:users.email,yandexId:users.yandexId}).from(users).where(sql`lower(${users.email})=${email}`).limit(2);
     if(existing.length>1)return undefined;
     let userId:string;
     if(existing.length===1){
       if(!isLegacyEmailEligible(existing[0]))return undefined;
       userId=existing[0].id;
       const prior=await tx.select().from(accountEmailIdentities).where(eq(accountEmailIdentities.userId,userId));
       if(prior.length)return undefined;
     }else{
       const [newUser]=await tx.insert(users).values({email}).returning({id:users.id});
       userId=newUser.id;
     }
     await tx.insert(accountEmailIdentities).values({email,userId,verifiedAt:now});
     return userId;
   });
 },
 async listPasskeys(userId){return db.select().from(accountPasskeys).where(and(eq(accountPasskeys.userId,userId),isNull(accountPasskeys.revokedAt)));},
 async findPasskey(id){const [row]=await db.select().from(accountPasskeys).where(and(eq(accountPasskeys.credentialId,id),isNull(accountPasskeys.revokedAt)));return row;},
 async addPasskey(row){const out=await db.insert(accountPasskeys).values(row).onConflictDoNothing().returning({id:accountPasskeys.credentialId});return out.length===1;},
 async usePasskey(id,counter,newCounter,now){
   if(newCounter<counter||(counter>0&&newCounter===counter))return false;
   const out=await db.update(accountPasskeys).set({counter:newCounter,lastUsedAt:now}).where(and(eq(accountPasskeys.credentialId,id),eq(accountPasskeys.counter,counter),isNull(accountPasskeys.revokedAt))).returning({id:accountPasskeys.credentialId});return out.length===1;
 },
 async revokePasskey(userId,id,now){const out=await db.update(accountPasskeys).set({revokedAt:now}).where(and(eq(accountPasskeys.userId,userId),eq(accountPasskeys.credentialId,id),isNull(accountPasskeys.revokedAt))).returning({id:accountPasskeys.credentialId});return out.length===1;},
 async createPasskeyChallenge(row,now){
   await db.transaction(async tx=>{
     await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"passkey-session:"+row.sessionHash}))`);
     await tx.delete(accountPasskeyChallenges).where(lt(accountPasskeyChallenges.expiresAt,new Date(now.getTime()-10*60_000)));
     await tx.update(accountPasskeyChallenges).set({consumedAt:now}).where(and(eq(accountPasskeyChallenges.sessionHash,row.sessionHash),isNull(accountPasskeyChallenges.consumedAt)));
     await tx.insert(accountPasskeyChallenges).values(row);
   });
 },
 async consumePasskeyChallenge(id,kind,binding,now){
   const [row]=await db.update(accountPasskeyChallenges).set({consumedAt:now}).where(and(eq(accountPasskeyChallenges.id,id),eq(accountPasskeyChallenges.kind,kind),eq(accountPasskeyChallenges.sessionHash,binding),isNull(accountPasskeyChallenges.consumedAt),gt(accountPasskeyChallenges.expiresAt,now))).returning();
   return row;
 },
};
