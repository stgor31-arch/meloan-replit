import { apiRequest } from "./queryClient";
import type { PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/browser";

export interface BorrowerDeviceStatus {
  enabled:boolean; remembered:boolean; authenticated:boolean; enrollmentAvailable:boolean; hasPasskey:boolean;
  loanId?:string; expiresAt?:number; masterSession?:boolean;
}
export async function getBorrowerDeviceStatus():Promise<BorrowerDeviceStatus>{
  const r=await fetch("/api/borrower/device/status",{credentials:"include",cache:"no-store"});
  if(!r.ok)throw new Error("Не удалось проверить доступ");
  return r.json();
}
async function postJson<T>(path:string,data:unknown):Promise<T>{
  return (await apiRequest("POST",path,data)).json() as Promise<T>;
}
export function enrollBorrowerPin(pin:string){return postJson<{loanId:string}>("/api/borrower/device/enroll",{pin});}
export function unlockBorrowerPin(pin:string){return postJson<{loanId:string}>("/api/borrower/device/unlock",{pin});}
export async function lockBorrowerDevice(){await apiRequest("POST","/api/borrower/device/lock",{});}
export async function revokeBorrowerDevice(){await apiRequest("POST","/api/borrower/device/revoke",{});}
export function verifyInvitationDevice(token:string,phone:string,code:string){return postJson<{success:boolean}>(`/api/invitations/${encodeURIComponent(token)}/verify`,{phone,code});}
export async function canUsePlatformPasskey():Promise<boolean>{
  if(typeof window==="undefined"||!window.isSecureContext||typeof window.PublicKeyCredential==="undefined")return false;
  try{return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();}catch{return false;}
}
export async function registerBorrowerPasskey(){
  const {startRegistration}=await import("@simplewebauthn/browser");
  const options=await postJson<PublicKeyCredentialCreationOptionsJSON>("/api/borrower/device/passkey/register-options",{});
  const response=await startRegistration({optionsJSON:options});
  return postJson<{success:boolean}>("/api/borrower/device/passkey/register-verify",response);
}
export async function unlockBorrowerPasskey(){
  const {startAuthentication}=await import("@simplewebauthn/browser");
  const options=await postJson<PublicKeyCredentialRequestOptionsJSON>("/api/borrower/device/passkey/auth-options",{});
  const response=await startAuthentication({optionsJSON:options});
  return postJson<{loanId:string}>("/api/borrower/device/passkey/auth-verify",response);
}
