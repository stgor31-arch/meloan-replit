import React from "react";
import { MobileLayout } from "@/components/layout";

export function LegalDocumentPage({
  title,
  content,
}: {
  title: string;
  content: string;
}) {
  return (
    <MobileLayout title={title} showBack>
      <article className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-amber-900">
          Рабочий проект. Требует проверки российским юристом перед публикацией.
        </div>
        <div className="whitespace-pre-wrap text-sm leading-7 text-slate-700">
          {content}
        </div>
      </article>
    </MobileLayout>
  );
}
