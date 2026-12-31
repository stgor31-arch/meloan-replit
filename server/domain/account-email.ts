import {createHmac,randomInt,timingSafeEqual} from "node:crypto";
import {z} from "zod";
export const EMAIL_CODE_TTL_MS=10*60_000;
export const EMAIL_CODE_MAX_ATTEMPTS=5;
const emailSchema=z.string().trim().max(254).email();
export function normalizeLoginEmail(input:unknown):string|null {
 const parsed=emailSchema.safeParse(input);
 return parsed.success?parsed.data.toLowerCase():null;
}
export function emailCode():string{return randomInt(0,1_000_000).toString().padStart(6,"0");}
function digest(pepper:string,...parts:string[]):string{
 if(!pepper)throw new Error("Missing authentication secret");
 return createHmac("sha256",pepper).update(parts.join("\0")).digest("hex");
}
export function emailCodeHash(id:string,code:string,pepper:string):string{return digest(pepper,"meloan-email-code-v1",id,code);}
export function sessionBinding(id:string,pepper:string):string{return digest(pepper,"meloan-account-session-v1",id);}
export function identifierHash(value:string,pepper:string):string{return digest(pepper,"meloan-account-identifier-v1",value);}
export function matchDigest(a:string,b:string):boolean{
 return /^[a-f0-9]{64}$/.test(a)&&/^[a-f0-9]{64}$/.test(b)&&timingSafeEqual(Buffer.from(a,"hex"),Buffer.from(b,"hex"));
}
export function isLegacyEmailEligible(user:{yandexId:string|null;email:string|null}):boolean{
 return !!user.yandexId&&normalizeLoginEmail(user.email)!==null;
}
