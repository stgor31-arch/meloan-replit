import React from "react";
import content from "@/content/legal/support-policy.md?raw";
import { LegalDocumentPage } from "./legal-document-page";

export default function SupportPolicyPage() {
  return <LegalDocumentPage title="Политика поддержки" content={content} />;
}
