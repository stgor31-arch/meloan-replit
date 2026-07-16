import { and, desc, eq } from "drizzle-orm";
import { consentRecords, documentVersions } from "@shared/schema";
import { db } from "../db";
import type { DocumentRouteRepository } from "../routes/documents";

export const documentRepository: DocumentRouteRepository = {
  async findCurrentPublished(type) {
    const [document] = await db
      .select()
      .from(documentVersions)
      .where(
        and(
          eq(documentVersions.type, type),
          eq(documentVersions.status, "published"),
        ),
      )
      .orderBy(desc(documentVersions.publishedAt))
      .limit(1);
    return document;
  },

  async findByTypeAndVersion(type, version) {
    const [document] = await db
      .select()
      .from(documentVersions)
      .where(
        and(
          eq(documentVersions.type, type),
          eq(documentVersions.version, version),
        ),
      )
      .limit(1);
    return document;
  },

  async findById(id) {
    const [document] = await db
      .select({
        id: documentVersions.id,
        type: documentVersions.type,
        version: documentVersions.version,
        status: documentVersions.status,
        contentHash: documentVersions.contentHash,
      })
      .from(documentVersions)
      .where(eq(documentVersions.id, id))
      .limit(1);
    return document;
  },

  async createConsent(input) {
    const [consent] = await db
      .insert(consentRecords)
      .values(input)
      .returning({ id: consentRecords.id });
    return consent;
  },

  async listConsents(subjectId) {
    return db
      .select()
      .from(consentRecords)
      .where(eq(consentRecords.subjectId, subjectId))
      .orderBy(desc(consentRecords.acceptedAt));
  },
};
