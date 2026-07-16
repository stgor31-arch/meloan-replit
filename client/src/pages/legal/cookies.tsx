import React from "react";
import content from "@/content/legal/cookies.md?raw";
import { LegalDocumentPage } from "./legal-document-page";

export default function CookiesPage() {
  return <LegalDocumentPage title="Cookies и идентификаторы" content={content} />;
}
