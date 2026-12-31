import { and, eq, isNull } from "drizzle-orm";
import { borrowerDevices, loans, type BorrowerDevice } from "@shared/schema";
import { db } from "../db";
import { DEVICE_TTL_MS, MAX_PIN_ATTEMPTS, isDeviceUsable, verifyPin, type PinVerifier } from "../domain/remembered-borrower";

export type DeviceCreate = {
  loanId: string; invitationId: string; tokenHash: string;
  pinSalt?: string; pinHash?: string;
  passkeyId?: string; passkeyPublicKey?: string; passkeyCounter?: number;
  expiresAt: Date; lastUsedAt: Date;
};
export interface BorrowerDeviceRepository {
  findByTokenHash(tokenHash: string): Promise<BorrowerDevice | undefined>;
  create(input: DeviceCreate, replaceTokenHash?: string): Promise<BorrowerDevice>;
  verifyAndRotatePin(tokenHash: string, pin: string, pepper: string, newTokenHash: string, now: Date): Promise<BorrowerDevice | undefined>;
  rotatePasskey(tokenHash: string, credentialId: string, expectedCounter: number, newCounter: number, newTokenHash: string, now: Date): Promise<BorrowerDevice | undefined>;
  addPasskey(deviceId: string, loanId: string, tokenHash: string, credential: {id:string;publicKey:string;counter:number}, now: Date): Promise<boolean>;
  revoke(tokenHash: string, now: Date): Promise<void>;
  validateDeviceGrant(deviceId: string, loanId: string, now: Date): Promise<boolean>;
}
function validPinVerifier(row: BorrowerDevice): PinVerifier | undefined {
  return row.pinSalt && row.pinHash ? { salt: row.pinSalt, hash: row.pinHash } : undefined;
}
export const borrowerDeviceRepository: BorrowerDeviceRepository = {
  async findByTokenHash(tokenHash) {
    const [row] = await db.select().from(borrowerDevices).where(eq(borrowerDevices.tokenHash,tokenHash));
    return row;
  },
  async create(input, replaceTokenHash) {
    return db.transaction(async tx => {
      if (replaceTokenHash) {
        await tx.update(borrowerDevices).set({revokedAt: input.lastUsedAt})
          .where(and(eq(borrowerDevices.tokenHash,replaceTokenHash),isNull(borrowerDevices.revokedAt)));
      }
      const [row] = await tx.insert(borrowerDevices).values(input).returning();
      return row;
    });
  },
  async verifyAndRotatePin(tokenHash,pin,pepper,newTokenHash,now) {
    return db.transaction(async tx=>{
      const [row] = await tx.select().from(borrowerDevices).where(eq(borrowerDevices.tokenHash,tokenHash)).for("update");
      if (!row || !isDeviceUsable(row,now)) return undefined;
      const verifier = validPinVerifier(row);
      if (!verifier) return undefined;
      if (!(await verifyPin(pin,verifier,pepper))) {
        const failedAttempts = row.failedAttempts + 1;
        await tx.update(borrowerDevices).set({ failedAttempts, ...(failedAttempts >= MAX_PIN_ATTEMPTS ? {revokedAt:now} : {}) }).where(eq(borrowerDevices.id,row.id));
        return undefined;
      }
      const [updated] = await tx.update(borrowerDevices).set({tokenHash:newTokenHash,failedAttempts:0,lastUsedAt:now,expiresAt:new Date(now.getTime()+DEVICE_TTL_MS)}).where(eq(borrowerDevices.id,row.id)).returning();
      return updated;
    });
  },
  async rotatePasskey(tokenHash,credentialId,expectedCounter,newCounter,newTokenHash,now) {
    return db.transaction(async tx=>{
      const [row] = await tx.select().from(borrowerDevices).where(eq(borrowerDevices.tokenHash,tokenHash)).for("update");
      if(!row || !isDeviceUsable(row,now) || row.passkeyId!==credentialId || row.passkeyCounter!==expectedCounter) return undefined;
      if (newCounter < expectedCounter || (expectedCounter > 0 && newCounter === expectedCounter)) return undefined;
      const [updated] = await tx.update(borrowerDevices).set({tokenHash:newTokenHash,passkeyCounter:newCounter,failedAttempts:0,lastUsedAt:now,expiresAt:new Date(now.getTime()+DEVICE_TTL_MS)}).where(eq(borrowerDevices.id,row.id)).returning();
      return updated;
    });
  },
  async addPasskey(deviceId,loanId,tokenHash,credential,now) {
    return db.transaction(async tx=>{
      const [row] = await tx.select().from(borrowerDevices).where(and(eq(borrowerDevices.id,deviceId),eq(borrowerDevices.loanId,loanId),eq(borrowerDevices.tokenHash,tokenHash))).for("update");
      if(!row || !isDeviceUsable(row,now) || row.passkeyId) return false;
      await tx.update(borrowerDevices).set({passkeyId:credential.id,passkeyPublicKey:credential.publicKey,passkeyCounter:credential.counter}).where(eq(borrowerDevices.id,row.id));
      return true;
    });
  },
  async revoke(tokenHash,now) {
    await db.update(borrowerDevices).set({revokedAt:now}).where(and(eq(borrowerDevices.tokenHash,tokenHash),isNull(borrowerDevices.revokedAt)));
  },
  async validateDeviceGrant(deviceId,loanId,now) {
    const [row] = await db.select().from(borrowerDevices).where(and(eq(borrowerDevices.id,deviceId),eq(borrowerDevices.loanId,loanId)));
    if(!row || !isDeviceUsable(row,now)) return false;
    const [loan] = await db.select({status:loans.status}).from(loans).where(eq(loans.id,loanId));
    return !!loan && ["terms_confirmed","awaiting_disbursement","awaiting_receipt_confirmation","active","overdue","closed"].includes(loan.status);
  },
};
