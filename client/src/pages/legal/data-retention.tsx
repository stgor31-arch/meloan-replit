import React from "react";
import content from "@/content/legal/data-retention.md?raw";
import { LegalDocumentPage } from "./legal-document-page";

export default function DataRetentionPage() {
  return <LegalDocumentPage title="Хранение и удаление данных" content={content} />;
}
