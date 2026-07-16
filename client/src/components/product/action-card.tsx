import React from "react";
import { Button } from "@/components/ui/button";

export function ActionCard({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <section className="rounded-2xl border border-blue-100 bg-blue-50/60 p-5">
      <h2 className="text-base font-semibold text-slate-950">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-slate-600">{description}</p>
      <Button className="mt-4 min-h-11" onClick={onAction}>
        {actionLabel}
      </Button>
    </section>
  );
}
