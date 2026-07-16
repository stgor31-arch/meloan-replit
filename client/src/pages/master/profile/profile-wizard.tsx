import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BasicStep } from "./basic-step";
import { DocumentStep } from "./document-step";
import { PaymentStep } from "./payment-step";
import type { ProfileFormData, ProfileSection } from "./types";
import { SecurityPanel } from "./security-panel";

const SECTIONS: ProfileSection[] = ["basic", "documents", "payment"];

export function ProfileWizard({
  initialData,
  onSave,
}: {
  initialData: ProfileFormData;
  onSave: (section: ProfileSection, data: ProfileFormData) => Promise<void>;
}) {
  const [data, setData] = useState(initialData);
  const [sectionIndex, setSectionIndex] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const section = SECTIONS[sectionIndex];

  const update = (patch: Partial<ProfileFormData>) => {
    setData((current) => ({ ...current, ...patch }));
  };

  const saveAndContinue = async () => {
    setIsSaving(true);
    try {
      await onSave(section, data);
      if (sectionIndex < SECTIONS.length - 1) {
        setSectionIndex((current) => current + 1);
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex gap-2" aria-label={`Шаг ${sectionIndex + 1} из 3`}>
        {SECTIONS.map((item, index) => (
          <span
            key={item}
            className={`h-1.5 flex-1 rounded-full ${
              index <= sectionIndex ? "bg-primary" : "bg-slate-200"
            }`}
          />
        ))}
      </div>

      {section === "basic" ? <BasicStep data={data} onChange={update} /> : null}
      {section === "documents" ? (
        <DocumentStep data={data} onChange={update} />
      ) : null}
      {section === "payment" ? (
        <PaymentStep data={data} onChange={update} />
      ) : null}

      <div className="flex gap-3">
        {sectionIndex > 0 ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-12 flex-1"
            onClick={() => setSectionIndex((current) => current - 1)}
          >
            Назад
          </Button>
        ) : null}
        <Button
          type="button"
          className="min-h-12 flex-1"
          disabled={isSaving}
          onClick={() => void saveAndContinue()}
        >
          {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          {section === "payment" ? "Сохранить профиль" : "Сохранить и продолжить"}
        </Button>
      </div>

      <SecurityPanel />
    </div>
  );
}
