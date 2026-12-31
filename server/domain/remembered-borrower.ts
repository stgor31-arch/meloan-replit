import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { BorrowerAccessGrant } from "./borrower-session";

export const DEVICE_COOKIE = "__Host-meloan-device";
export const DEVICE_TTL_MS = 90 * 24 * 60 * 60_000;
export const UNLOCK_TTL_MS = 15 * 60_000;
export const ENROLLMENT_TTL_MS = 15 * 60_000;
export const MAX_PIN_ATTEMPTS = 5;
export interface EnrollmentProof { loanId: string; invitationId: string; verifiedAt: number }
export interface PinVerifier { salt: string; hash: string }
export interface DeviceValidity { expiresAt: Date; revokedAt: Date | null; failedAttempts: number }

export function makeDeviceToken(): string {
  return randomBytes(32).toString("base64url");
}
export function deviceTokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
export function parseDeviceCookie(header: string | undefined, cookieName = DEVICE_COOKIE): string | null {
  const values = (header ?? "").split(";").map(item => item.trim()).filter(item => item.startsWith(cookieName + "=")).map(item => item.slice(cookieName.length + 1));
  return values.length === 1 && /^[A-Za-z0-9_-]{43}$/.test(values[0]) ? values[0] : null;
}
export function isValidPin(pin: string): boolean {
  if (!/^\d{6}$/.test(pin)) return false;
  const weak = new Set(["123456","654321","012345","987654","121212","111222","123123","112233","010101","101010","000000","123000"]);
  return !weak.has(pin) && !/^(\d)\1{5}$/.test(pin) && pin.slice(0,2).repeat(3) !== pin;
}
async function pinDigest(pin: string, salt: string, pepper: string): Promise<Buffer> {
  const input = createHmac("sha256", pepper).update("meloan-borrower-pin-v1\0").update(pin).digest();
  return new Promise<Buffer>((resolve,reject)=>scrypt(input, Buffer.from(salt,"hex"),32,{N:16384,r:8,p:1,maxmem:64*1024*1024},(err,key)=>err?reject(err):resolve(key)));
}
export async function createPinVerifier(pin: string, pepper: string): Promise<PinVerifier> {
  if (!isValidPin(pin) || !pepper) throw new Error("Invalid PIN");
  const salt = randomBytes(16).toString("hex");
  return { salt, hash: (await pinDigest(pin, salt, pepper)).toString("hex") };
}
export async function verifyPin(pin: string, verifier: PinVerifier, pepper: string): Promise<boolean> {
  if (!/^\d{6}$/.test(pin) || !/^[a-f0-9]{32}$/.test(verifier.salt) || !/^[a-f0-9]{64}$/.test(verifier.hash)) return false;
  const actual = await pinDigest(pin, verifier.salt, pepper);
  return timingSafeEqual(actual, Buffer.from(verifier.hash, "hex"));
}
export function eligibleEnrollment(proof: EnrollmentProof | undefined, grant: BorrowerAccessGrant | undefined, now: Date): boolean {
  if (!proof || !grant || grant.kind !== "loan" || grant.deviceId) return false;
  const age = now.getTime() - proof.verifiedAt;
  return age >= 0 && age < ENROLLMENT_TTL_MS && proof.loanId === grant.loanId && proof.invitationId === grant.invitationId;
}
export function isDeviceUsable(device: DeviceValidity, now: Date): boolean {
  return device.revokedAt === null && device.expiresAt.getTime() > now.getTime() && device.failedAttempts < MAX_PIN_ATTEMPTS;
}
export function rememberGrant(device: { id: string; loanId: string; invitationId: string }, now: Date): BorrowerAccessGrant {
  return { loanId: device.loanId, invitationId: device.invitationId, kind: "loan", deviceId: device.id, expiresAt: now.getTime() + UNLOCK_TTL_MS };
}
