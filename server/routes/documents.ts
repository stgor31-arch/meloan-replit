import type { Express, RequestHandler } from "express";
import { z } from "zod";
import { assertDocumentAcceptable, type DocumentVersionRecord } from "../domain/documents";
import { buildConsentRecord } from "../domain/consents";

const consentBodySchema = z.object({
  documentVersionId: z.string().min(1),
  loanId: z.string().min(1).nullable().default(null),
  context: z.record(z.string(), z.unknown()).default({}),
});

export interface DocumentRouteRepository {
  findCurrentPublished(type: string): Promise<Record<string, unknown> | undefined>;
  findByTypeAndVersion(type: string, version: string): Promise<Record<string, unknown> | undefined>;
  findById(id: string): Promise<DocumentVersionRecord | undefined>;
  createConsent(
    input: ReturnType<typeof buildConsentRecord>,
  ): Promise<{ id: string }>;
  listConsents(subjectId: string): Promise<Record<string, unknown>[]>;
}

function getAuthenticatedUserId(req: any): string {
  const userId = req.user?.claims?.sub ?? req.user?.userId;
  if (!userId) throw new Error("No user ID found");
  return userId;
}

export interface RegisterDocumentRoutesOptions {
  repository: DocumentRouteRepository;
  requireAuth: RequestHandler;
  getUserId?: (req: any) => string;
}

export function registerDocumentRoutes(
  app: Express,
  options: RegisterDocumentRoutesOptions,
): void {
  const documents = options.repository;
  const requireAuth = options.requireAuth;
  const getUserId = options.getUserId ?? getAuthenticatedUserId;

  app.get("/api/documents/:type/current", async (req, res) => {
    const document = await documents.findCurrentPublished(req.params.type);
    if (!document) {
      return res.status(404).json({ message: "Document not found" });
    }
    res.json(document);
  });

  app.get("/api/documents/:type/:version", async (req, res) => {
    const document = await documents.findByTypeAndVersion(
      req.params.type,
      req.params.version,
    );
    if (!document) {
      return res.status(404).json({ message: "Document not found" });
    }
    res.json(document);
  });

  app.post("/api/consents", requireAuth, async (req: any, res) => {
    try {
      const parsed = consentBodySchema.parse(req.body);
      const document = await documents.findById(parsed.documentVersionId);
      if (!document) {
        return res.status(404).json({ message: "Document version not found" });
      }
      assertDocumentAcceptable(document);

      const consent = buildConsentRecord({
        subjectType: "user",
        subjectId: getUserId(req),
        documentVersionId: parsed.documentVersionId,
        loanId: parsed.loanId,
        context: parsed.context,
        acceptedAt: new Date(),
      });
      const created = await documents.createConsent(consent);
      res.status(201).json(created);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to record consent";
      res.status(400).json({ message });
    }
  });

  app.get("/api/account/consents", requireAuth, async (req: any, res) => {
    const consents = await documents.listConsents(getUserId(req));
    res.json(consents);
  });
}
