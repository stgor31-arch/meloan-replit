import React from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

export function InvitationDocumentsStep({
  documents,
  acceptedIds,
  onAcceptedIdsChange,
  onBack,
  onContinue,
}: {
  documents: any[];
  acceptedIds: string[];
  onAcceptedIdsChange(ids: string[]): void;
  onBack(): void;
  onContinue(): void;
}) {
  const allAccepted = documents.length > 0 && acceptedIds.length === documents.length;
  return (
    <section className="space-y-5">
      <div><p className="text-sm font-medium text-primary">Шаг 3 из 4</p><h1 className="mt-1 text-2xl font-semibold">Документы и согласия</h1></div>
      {documents.length === 0 ? (
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">Документы ещё не опубликованы. Подтверждение временно недоступно.</p>
      ) : documents.map((document) => {
        const checked = acceptedIds.includes(document.id);
        return (
          <article key={document.id} className="space-y-3 rounded-xl border p-4">
            <div><strong className="block text-sm">{document.title}</strong><span className="text-xs text-slate-500">Версия {document.version}</span></div>
            <details className="rounded-lg bg-slate-50 p-3 text-sm">
              <summary className="cursor-pointer font-medium">Открыть документ</summary>
              <div className="mt-3 whitespace-pre-wrap text-slate-700">{document.content}</div>
            </details>
            <label className="flex items-start gap-3 text-sm">
              <Checkbox checked={checked} onCheckedChange={(value) => onAcceptedIdsChange(value ? [...acceptedIds, document.id] : acceptedIds.filter((id) => id !== document.id))} />
              <span>Я прочитал(а) документ и принимаю его условия</span>
            </label>
          </article>
        );
      })}
      <div className="grid grid-cols-2 gap-3"><Button variant="outline" onClick={onBack}>Назад</Button><Button disabled={!allAccepted} onClick={onContinue}>Подтверждение</Button></div>
    </section>
  );
}
