import type { Express, RequestHandler } from "express";
import { z } from "zod";

const basicSchema = z.object({
  name: z.string().trim().min(3),
  phone: z.string().trim().min(10),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")),
});

const documentsSchema = z.object({
  passport: z.string().trim().min(5),
  address: z.string().trim().min(3),
});

const paymentSchema = z.object({
  paymentMethod: z.enum(["sbp", "bank", "other"]),
  sbpPhone: z.string().trim().default(""),
  bankDetails: z.string().trim().default(""),
  paymentComment: z.string().trim().default(""),
});

const legacyProfileSchema = z.object({
  name: z.string().trim().min(3),
  phone: z.string().trim().min(10),
  passport: z.string().trim().min(5),
  address: z.string().trim().min(3),
  paymentInfo: z.string().trim().min(1),
});

export interface ProfileRepository {
  findByUserId(userId: string): Promise<Record<string, any> | undefined>;
  findById(id: string): Promise<Record<string, any> | undefined>;
  create(input: Record<string, any>): Promise<Record<string, any>>;
  update(id: string, patch: Record<string, any>): Promise<Record<string, any> | undefined>;
}

export interface RegisterProfileRoutesOptions {
  repository: ProfileRepository;
  requireAuth: RequestHandler;
  getUserId: (req: any) => string;
}

function withCompletion(profile: Record<string, any> | undefined) {
  if (!profile) return null;
  return {
    ...profile,
    profileCompletion: {
      basic: Boolean(profile.name && profile.phone),
      documents: Boolean(profile.passport && profile.address),
      payment: Boolean(
        profile.paymentMethod ||
          profile.sbpPhone ||
          profile.bankDetails ||
          profile.paymentInfo,
      ),
    },
  };
}

export function registerProfileRoutes(
  app: Express,
  options: RegisterProfileRoutesOptions,
): void {
  const { repository, requireAuth, getUserId } = options;

  app.get("/api/my-profile", requireAuth, async (req: any, res) => {
    const profile = await repository.findByUserId(getUserId(req));
    res.json(withCompletion(profile));
  });

  app.patch("/api/my-profile/basic", requireAuth, async (req: any, res) => {
    try {
      const parsed = basicSchema.parse(req.body);
      const userId = getUserId(req);
      const existing = await repository.findByUserId(userId);
      const profile = existing
        ? await repository.update(existing.id, parsed)
        : await repository.create({
            userId,
            ...parsed,
            passport: null,
            address: null,
            paymentInfo: null,
            paymentMethod: null,
            sbpPhone: null,
            bankDetails: null,
            paymentComment: null,
          });
      res.json(withCompletion(profile));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid profile";
      res.status(400).json({ message });
    }
  });

  app.patch("/api/my-profile/documents", requireAuth, async (req: any, res) => {
    try {
      const parsed = documentsSchema.parse(req.body);
      const existing = await repository.findByUserId(getUserId(req));
      if (!existing) {
        return res.status(404).json({ message: "Complete basic profile first" });
      }
      const profile = await repository.update(existing.id, parsed);
      res.json(withCompletion(profile));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid profile";
      res.status(400).json({ message });
    }
  });

  app.patch("/api/my-profile/payment", requireAuth, async (req: any, res) => {
    try {
      const parsed = paymentSchema.parse(req.body);
      const existing = await repository.findByUserId(getUserId(req));
      if (!existing) {
        return res.status(404).json({ message: "Complete basic profile first" });
      }
      const paymentInfo = [
        parsed.paymentMethod === "sbp" && parsed.sbpPhone
          ? `СБП: ${parsed.sbpPhone}`
          : "",
        parsed.bankDetails,
        parsed.paymentComment,
      ]
        .filter(Boolean)
        .join("\n");
      const profile = await repository.update(existing.id, {
        ...parsed,
        paymentInfo,
      });
      res.json(withCompletion(profile));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid profile";
      res.status(400).json({ message });
    }
  });

  app.post("/api/lender-profile", requireAuth, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const existing = await repository.findByUserId(userId);
      if (existing) {
        return res.status(400).json({ message: "Profile already exists" });
      }
      const parsed = legacyProfileSchema.parse(req.body);
      const profile = await repository.create({ ...parsed, userId });
      res.json(withCompletion(profile));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid profile";
      res.status(400).json({ message });
    }
  });

  app.get("/api/lender-profile/:id", requireAuth, async (req, res) => {
    const profile = await repository.findById(req.params.id);
    if (!profile) return res.status(404).json({ message: "Not found" });
    if (profile.userId !== getUserId(req)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    res.json(profile);
  });

  app.put("/api/lender-profile/:id", requireAuth, async (req: any, res) => {
    try {
      const profile = await repository.findById(req.params.id);
      if (!profile || profile.userId !== getUserId(req)) {
        return res.status(403).json({ message: "Forbidden" });
      }
      const parsed = legacyProfileSchema.partial().parse(req.body);
      const updated = await repository.update(req.params.id, parsed);
      if (!updated) return res.status(404).json({ message: "Not found" });
      res.json(withCompletion(updated));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid profile";
      res.status(400).json({ message });
    }
  });
}
