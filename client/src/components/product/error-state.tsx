import React from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ErrorState({
  title,
  description,
  retryLabel = "Повторить",
  onRetry,
}: {
  title: string;
  description: string;
  retryLabel?: string;
  onRetry?: () => void;
}) {
  return (
    <section
      role="alert"
      className="rounded-2xl border border-red-200 bg-red-50 p-5"
    >
      <AlertCircle className="h-5 w-5 text-red-600" />
      <h2 className="mt-3 text-base font-semibold text-red-950">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-red-800">{description}</p>
      {onRetry ? (
        <Button variant="outline" className="mt-4 min-h-11" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </section>
  );
}
