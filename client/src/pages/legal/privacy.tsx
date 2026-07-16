import React from "react";
import content from "@/content/legal/privacy.md?raw";
import { LegalDocumentPage } from "./legal-document-page";

export default function PrivacyPage() {
  return <LegalDocumentPage title="Обработка данных" content={content} />;
}
