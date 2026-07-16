import React from "react";
import content from "@/content/legal/terms.md?raw";
import { LegalDocumentPage } from "./legal-document-page";

export default function TermsPage() {
  return <LegalDocumentPage title="Условия использования" content={content} />;
}
