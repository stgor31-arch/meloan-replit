import { describe, expect, it } from "vitest";
import { makeDeviceToken, deviceTokenHash, createPinVerifier, verifyPin, isValidPin, eligibleEnrollment, isDeviceUsable, rememberGrant, parseDeviceCookie, DEVICE_COOKIE } from "./remembered-borrower";

const now = new Date("2026-12-31T10:00:00Z");
describe("remembered borrower security policy", () => {
  it("uses a high entropy token and stores only its hash", () => {
    const t = makeDeviceToken();
    expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(deviceTokenHash(t)).not.toBe(t);
    expect(deviceTokenHash(t)).toHaveLength(64);
    expect(makeDeviceToken()).not.toBe(t);
    expect(parseDeviceCookie(`${DEVICE_COOKIE}=${t}; x=1`)).toBe(t);
    expect(parseDeviceCookie(`${DEVICE_COOKIE}=12345`)).toBeNull();
  });
  it("rejects short pins and memorizes a salted peppered verifier only", async () => {
    expect(isValidPin("1234")).toBe(false);
    expect(isValidPin("123456")).toBe(false);
    expect(isValidPin("010101")).toBe(false);
    expect(isValidPin("749263")).toBe(true);
    const verifier = await createPinVerifier("749263","test-pepper");
    expect(verifier.hash).not.toContain("749263");
    expect((await createPinVerifier("749263","test-pepper")).hash).not.toBe(verifier.hash);
    expect(await verifyPin("749263",verifier,"test-pepper")).toBe(true);
    expect(await verifyPin("749264",verifier,"test-pepper")).toBe(false);
    expect(await verifyPin("749263",verifier,"wrong-pepper")).toBe(false);
  });
  it("requires a fresh verified proof for the same full loan grant", () => {
    const proof = { loanId:"loan-1", invitationId:"invite-1", verifiedAt:now.getTime()-1000 };
    const grant = { loanId:"loan-1", invitationId:"invite-1", kind:"loan" as const };
    expect(eligibleEnrollment(proof,grant,now)).toBe(true);
    expect(eligibleEnrollment(proof,{...grant,kind:"invitation"},now)).toBe(false);
    expect(eligibleEnrollment(proof,{...grant,loanId:"loan-2"},now)).toBe(false);
    expect(eligibleEnrollment({...proof,verifiedAt:now.getTime()-16*60_000},grant,now)).toBe(false);
    expect(eligibleEnrollment(undefined,grant,now)).toBe(false);
  });
  it("denies expired, revoked and too-many-failed device credentials", () => {
    const active = { expiresAt:new Date(now.getTime()+1000), revokedAt:null, failedAttempts:0 };
    expect(isDeviceUsable(active,now)).toBe(true);
    expect(isDeviceUsable({...active,failedAttempts:5},now)).toBe(false);
    expect(isDeviceUsable({...active,revokedAt:now},now)).toBe(false);
    expect(isDeviceUsable({...active,expiresAt:now},now)).toBe(false);
  });
  it("creates only a short-lived grant scoped to the remembered loan", () => {
    expect(rememberGrant({id:"device",loanId:"loan",invitationId:"invite"},now)).toEqual({
      loanId:"loan",invitationId:"invite",kind:"loan",deviceId:"device",expiresAt:now.getTime()+15*60_000
    });
  });
});
