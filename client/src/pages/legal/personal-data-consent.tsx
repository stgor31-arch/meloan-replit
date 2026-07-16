import React from "react";
import content from "@/content/legal/personal-data-consent.md?raw";
import { LegalDocumentPage } from "./legal-document-page";

export default function PersonalDataConsentPage() {
  return <LegalDocumentPage title="Согласие на обработку данных" content={content} />;
}
