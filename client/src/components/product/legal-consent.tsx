import React from "react";

export function LegalConsent({
  id,
  checked,
  onCheckedChange,
  label,
  documentHref,
  documentLabel,
}: {
  id: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  documentHref: string;
  documentLabel: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start gap-3">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(event) => onCheckedChange(event.target.checked)}
          className="mt-0.5 h-5 w-5 rounded border-slate-300"
        />
        <div className="text-sm leading-6">
          <label htmlFor={id} className="text-slate-800">
            {label}
          </label>{" "}
          <a className="font-medium text-primary underline" href={documentHref}>
            {documentLabel}
          </a>
        </div>
      </div>
    </div>
  );
}
