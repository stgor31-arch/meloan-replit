import request from "supertest";
import type { Response } from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createTestApp } from "../test/app-factory";
import {
  hashInvitationSecret,
  hashInvitationShortCode,
} from "../domain/invitations";
import { createFixedWindowRateLimiter } from "../middleware/rate-limit";
import {
  registerInvitationRoutes,
  type InvitationRepository,
  type StoredInvitation,
} from "./invitations";

function createRepository(): InvitationRepository & {
  rows: StoredInvitation[];
} {
  const rows: StoredInvitation[] = [];
  return {
    rows,
    create: vi.fn(async (input) => {
      const row = {
        id: `invitation-${rows.length + 1}`,
        loanVersionId: "version-1",
        purpose: "agreement" as const,
        viewedAt: null,
        revokedAt: null,
        createdAt: new Date("2026-07-16T12:00:00.000Z"),
        ...input,
      };
      rows.push(row);
      return row;
    }),
    findByTokenHash: vi.fn(async (tokenHash) =>
      rows.find((row) => row.tokenHash === tokenHash),
    ),
    findById: vi.fn(async (id) => rows.find((row) => row.id === id)),
    findByPhoneAndCodeHash: vi.fn(async (phone, shortCodeHash) =>
      phone === "+79990000000"
        ? rows.find((row) => row.shortCodeHash === shortCodeHash)
        : undefined,
    ),
    markViewed: vi.fn(async (id, viewedAt) => {
      const row = rows.find((item) => item.id === id);
      if (row) row.viewedAt = viewedAt;
      return row;
    }),
    revoke: vi.fn(async (id, revokedAt) => {
      const row = rows.find((item) => item.id === id);
      if (row) row.revokedAt = revokedAt;
      return row;
    }),
    getPublicLoan: vi.fn(async (loanId) => ({
      id: loanId,
      borrowerName: "Иван Иванов",
      amount: 100_000,
      termMonths: 12,
      ratePercent: "20",
      schedule: [],
    })),
  };
}

function register(
  repository: InvitationRepository,
  options: {
    now?: () => Date;
    rateLimiter?: ReturnType<typeof createFixedWindowRateLimiter>;
  } = {},
) {
  const grantBorrowerAccess = vi.fn();
  const promoteBorrowerAccess = vi.fn();
  const testApp = createTestApp((app) => {
    registerInvitationRoutes(app, {
      repository,
      requireAuth: (_req, _res, next) => next(),
      getUserId: () => "user-1",
      verifyLoanOwner: async () => true,
      now: options.now ?? (() => new Date("2026-07-16T12:00:00.000Z")),
      lookupRateLimiter: options.rateLimiter,
      shortCodePepper: "test-pepper",
      grantBorrowerAccess,
      promoteBorrowerAccess,
    });
  });
  return { ...testApp, grantBorrowerAccess, promoteBorrowerAccess };
}

function expectNoStore(response: Response): void {
  expect(response.headers["cache-control"]).toBe("no-store, private");
}

describe("invitation routes", () => {
  it("returns raw secrets once but stores only their hashes", async () => {
    const repository = createRepository();
    const { app } = register(repository);

    const response = await request(app)
      .post("/api/loans/loan-1/invitations")
      .send({ expiresInHours: 24 })
      .expect(201);

    expectNoStore(response);
    expect(response.body.token).toBeTruthy();
    expect(response.body.shortCode).toMatch(/^\d{6}$/);
    expect(response.body.purpose).toBe("agreement");
    expect(repository.rows[0].tokenHash).toBe(
      hashInvitationSecret(response.body.token),
    );
    expect(repository.rows[0].shortCodeHash).not.toBe(
      hashInvitationSecret(response.body.shortCode),
    );
    expect(repository.rows[0]).not.toHaveProperty("token");
    expect(repository.rows[0]).not.toHaveProperty("shortCode");
  });

  it("grants borrower session access after a valid magic link", async () => {
    const repository = createRepository();
    repository.rows.push({
      id: "invitation-1",
      loanId: "loan-1",
      loanVersionId: "version-1",
      purpose: "agreement",
      tokenHash: hashInvitationSecret("valid-token"),
      shortCodeHash: "short-code-hash",
      expiresAt: new Date("2026-07-17T12:00:00.000Z"),
      revokedAt: null,
      viewedAt: null,
      createdAt: new Date("2026-07-16T12:00:00.000Z"),
    });
    const { app, grantBorrowerAccess, promoteBorrowerAccess } = register(repository);

    const response = await request(app).get("/api/invitations/valid-token").expect(200);
    expectNoStore(response);
    expect(response.body.purpose).toBe("agreement");
    expect(grantBorrowerAccess).toHaveBeenCalledWith(
      expect.anything(),
      "loan-1",
      "invitation-1",
    );
    expect(promoteBorrowerAccess).not.toHaveBeenCalled();
  });

  it("promotes loan access immediately after a valid magic link", async () => {
    const repository = createRepository();
    repository.rows.push({
      id: "invitation-1",
      loanId: "loan-1",
      loanVersionId: "version-1",
      purpose: "loan_access",
      tokenHash: hashInvitationSecret("access-token"),
      shortCodeHash: "short-code-hash",
      expiresAt: new Date("2026-07-17T12:00:00.000Z"),
      revokedAt: null,
      viewedAt: null,
      createdAt: new Date("2026-07-16T12:00:00.000Z"),
    });
    const { app, promoteBorrowerAccess } = register(repository);

    const response = await request(app).get("/api/invitations/access-token").expect(200);

    expect(response.body.purpose).toBe("loan_access");
    expect(promoteBorrowerAccess).toHaveBeenCalledWith(
      expect.anything(),
      "loan-1",
    );
  });

  it("promotes loan access immediately after a valid short-code lookup", async () => {
    const repository = createRepository();
    repository.rows.push({
      id: "invitation-1",
      loanId: "loan-1",
      loanVersionId: "version-1",
      purpose: "loan_access",
      tokenHash: hashInvitationSecret("access-token"),
      shortCodeHash: hashInvitationShortCode("123456", "test-pepper"),
      expiresAt: new Date("2026-07-17T12:00:00.000Z"),
      revokedAt: null,
      viewedAt: null,
      createdAt: new Date("2026-07-16T12:00:00.000Z"),
    });
    const { app, promoteBorrowerAccess } = register(repository);

    const response = await request(app)
      .post("/api/invitations/lookup-code")
      .send({ phone: "+79990000000", code: "123456" })
      .expect(200);

    expectNoStore(response);
    expect(response.body.purpose).toBe("loan_access");
    expect(promoteBorrowerAccess).toHaveBeenCalledWith(
      expect.anything(),
      "loan-1",
    );
  });

  it("returns 410 for expired and revoked invitations", async () => {
    const repository = createRepository();
    repository.rows.push(
      {
        id: "expired",
        loanId: "loan-1",
        loanVersionId: "version-1",
        purpose: "agreement",
        tokenHash: hashInvitationSecret("expired-token"),
        shortCodeHash: hashInvitationSecret("111111"),
        expiresAt: new Date("2026-07-15T12:00:00.000Z"),
        revokedAt: null,
        viewedAt: null,
        createdAt: new Date("2026-07-14T12:00:00.000Z"),
      },
      {
        id: "revoked",
        loanId: "loan-1",
        loanVersionId: "version-1",
        purpose: "agreement",
        tokenHash: hashInvitationSecret("revoked-token"),
        shortCodeHash: hashInvitationSecret("222222"),
        expiresAt: new Date("2026-07-17T12:00:00.000Z"),
        revokedAt: new Date("2026-07-16T10:00:00.000Z"),
        viewedAt: null,
        createdAt: new Date("2026-07-14T12:00:00.000Z"),
      },
    );
    const { app } = register(repository, {
      now: () => new Date("2026-07-16T12:00:00.000Z"),
    });

    const expired = await request(app)
      .get("/api/invitations/expired-token")
      .expect(410);
    const revoked = await request(app)
      .get("/api/invitations/revoked-token")
      .expect(410);
    expect(expired.body).toEqual(revoked.body);
  });

  it("uses the same public response for unknown tokens", async () => {
    const { app } = register(createRepository());

    const first = await request(app).get("/api/invitations/unknown-a").expect(404);
    const second = await request(app).get("/api/invitations/unknown-b").expect(404);
    expectNoStore(first);
    expectNoStore(second);
    expect(first.body).toEqual(second.body);
  });

  it("prevents caching invalid creation and code-lookup errors", async () => {
    const { app } = register(createRepository());

    const creation = await request(app)
      .post("/api/loans/loan-1/invitations")
      .send({ expiresInHours: 0 })
      .expect(400);
    const lookup = await request(app)
      .post("/api/invitations/lookup-code")
      .send({ phone: "invalid", code: "secret" })
      .expect(400);

    expectNoStore(creation);
    expectNoStore(lookup);
  });

  it("rate limits phone and short-code lookup", async () => {
    const repository = createRepository();
    repository.rows.push({
      id: "invitation-1",
      loanId: "loan-1",
      loanVersionId: "version-1",
      purpose: "agreement",
      tokenHash: hashInvitationSecret("token"),
      shortCodeHash: hashInvitationShortCode("123456", "test-pepper"),
      expiresAt: new Date("2026-07-17T12:00:00.000Z"),
      revokedAt: null,
      viewedAt: null,
      createdAt: new Date("2026-07-16T12:00:00.000Z"),
    });
    const { app } = register(repository, {
      rateLimiter: createFixedWindowRateLimiter({ limit: 1, windowMs: 60_000 }),
    });

    await request(app)
      .post("/api/invitations/lookup-code")
      .set("X-Forwarded-For", "203.0.113.10")
      .send({ phone: "+79990000000", code: "123456" })
      .expect(200);
    await request(app)
      .post("/api/invitations/lookup-code")
      .set("X-Forwarded-For", "203.0.113.10")
      .send({ phone: "+79990000000", code: "123456" })
      .expect(429);
  });

  it("does not return loan data from a phone-only lookup", async () => {
    const { app } = register(createRepository());
    const response = await request(app)
      .get("/api/loans/by-phone/+79990000000")
      .expect(404);
    expect(response.body).toEqual({ message: "Invitation code required" });
  });
});

describe("device enrollment mode", () => {
  it("does not grant access or return loan details before one-time code verification", async () => {
    const row = { id:"invite", loanId:"loan", loanVersionId:"version", purpose:"loan_access", tokenHash:hashInvitationSecret("valid"),shortCodeHash:hashInvitationShortCode("749263","pepper"),expiresAt:new Date("2026-07-17T12:00Z"),revokedAt:null,viewedAt:null,createdAt:new Date("2026-07-16T12:00Z") } as StoredInvitation;
    const repository = createRepository();
    repository.rows.push(row);
    const grant = vi.fn();
    const promote = vi.fn();
    const session: any = {};
    const {app} = createTestApp(app => {
      app.use((req:any,_res,next)=>{ req.session=session; next(); });
      registerInvitationRoutes(app,{repository,requireAuth:(_req,_res,next)=>next(),getUserId:()=>"owner",verifyLoanOwner:async()=>true,shortCodePepper:"pepper",grantBorrowerAccess:grant,promoteBorrowerAccess:promote,now:()=>new Date("2026-07-16T12:00Z"),rememberedDevicesEnabled:true});
    });
    let r = await request(app).get("/api/invitations/valid").expect(200);
    expect(r.body.requiresVerification).toBe(true);
    expect(r.body).not.toHaveProperty("loan");
    expect(grant).not.toHaveBeenCalled();
    await request(app).post("/api/invitations/valid/verify").send({phone:"+79990000000",code:"000000"}).expect(404);
    await request(app).post("/api/invitations/valid/verify").send({phone:"+79990000000",code:"749263"}).expect(200);
    expect(session.borrowerEnrollment).toMatchObject({loanId:"loan",invitationId:"invite"});
    r = await request(app).get("/api/invitations/valid").expect(200);
    expect(r.body.loan.id).toBe("loan");
    expect(grant).toHaveBeenCalled();
    expect(promote).toHaveBeenCalled();
  });
});
