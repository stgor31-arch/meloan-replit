import React from "react";
import content from "@/content/legal/service-role.md?raw";
import { LegalDocumentPage } from "./legal-document-page";

export default function ServiceRolePage() {
  return <LegalDocumentPage title="Роль Meloan" content={content} />;
}
