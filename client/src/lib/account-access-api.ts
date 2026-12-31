import {apiRequest} from "./queryClient";
import type {PublicKeyCredentialCreationOptionsJSON,PublicKeyCredentialRequestOptionsJSON} from "@simplewebauthn/browser";
async function get<T>(url:string):Promise<T>{const r=await fetch(url,{credentials:"include",cache:"no-store"});if(!r.ok)throw Error("Unavailable");return r.json();}
async function post<T>(url:string,data:unknown):Promise<T>{return (await apiRequest("POST",url,data)).json();}
export const getAccountMethods=()=>get<{email:boolean;passkey:boolean}>("/api/auth/account-methods");
export const getAuthProviders=()=>get<{yandex:boolean;vk:boolean}>("/api/auth/providers");
export const requestEmailCode=(email:string)=>post<{expiresInMinutes:number}>("/api/auth/email/request",{email});
export const verifyEmailCode=(code:string)=>post<{success:boolean}>("/api/auth/email/verify",{code});
export const getVkStatus=()=>get<{configured:boolean;linked:boolean;fresh:boolean}>("/api/auth/vk/link/status");
export const startVkLink=()=>post<{url:string}>("/api/auth/vk/link/start",{});
export const listAccountPasskeys=()=>get<Array<{id:string;createdAt:string;lastUsedAt:string|null}>>("/api/auth/passkey/list");
export async function registerAccountPasskey(){
 const {startRegistration}=await import("@simplewebauthn/browser");
 const optionsJSON=await post<PublicKeyCredentialCreationOptionsJSON>("/api/auth/passkey/register-options",{});
 return post<{success:boolean}>("/api/auth/passkey/register-verify",await startRegistration({optionsJSON}));
}
export async function authenticateAccountPasskey(){
 const {startAuthentication}=await import("@simplewebauthn/browser");
 const optionsJSON=await post<PublicKeyCredentialRequestOptionsJSON>("/api/auth/passkey/auth-options",{});
 return post<{success:boolean}>("/api/auth/passkey/auth-verify",await startAuthentication({optionsJSON}));
}
export async function revokeAccountPasskey(id:string){await apiRequest("POST","/api/auth/passkey/revoke",{id});}
export function supportsAccountPasskeys(){return typeof window!=="undefined"&&window.isSecureContext&&typeof window.PublicKeyCredential!=="undefined";}
