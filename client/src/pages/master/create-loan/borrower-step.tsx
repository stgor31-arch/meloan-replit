import React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function BorrowerStep({
  name,
  phone,
  note,
  onChange,
}: {
  name: string;
  phone: string;
  note: string;
  onChange: (patch: {
    borrowerName?: string;
    borrowerContact?: string;
    borrowerNote?: string;
  }) => void;
}) {
  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">Заёмщик</h2>
        <p className="mt-1 text-sm text-slate-600">
          Укажите сведения, по которым заёмщик узнает своё приглашение.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="borrower-name">ФИО заёмщика</Label>
        <Input
          id="borrower-name"
          value={name}
          onChange={(event) => onChange({ borrowerName: event.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="borrower-phone">Телефон заёмщика</Label>
        <Input
          id="borrower-phone"
          value={phone}
          onChange={(event) =>
            onChange({ borrowerContact: event.target.value })
          }
          inputMode="tel"
        />
        <p className="text-xs leading-5 text-slate-500">
          Номер должен совпадать с номером, который сможет подтвердить
          заёмщик.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="borrower-note">Комментарий</Label>
        <Textarea
          id="borrower-note"
          value={note}
          onChange={(event) => onChange({ borrowerNote: event.target.value })}
        />
      </div>
    </section>
  );
}
