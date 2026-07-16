import React from "react";
import content from "@/content/legal/electronic-interaction.md?raw";
import { LegalDocumentPage } from "./legal-document-page";

export default function ElectronicInteractionPage() {
  return <LegalDocumentPage title="Электронное взаимодействие" content={content} />;
}
