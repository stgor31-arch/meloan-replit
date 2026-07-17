import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function InvitationConfirmationStep({
  borrowerName,
  isPending,
  onBack,
  onAccept,
}: {
  borrowerName: string;
  isPending: boolean;
  onBack(): void;
  onAccept(data: { borrowerPassport: string; borrowerAddress: string }): void;
}) {
  const [passport, setPassport] = useState("");
  const [address, setAddress] = useState("");
  return (
    <section className="space-y-5">
      <div><p className="text-sm font-medium text-primary">Шаг 4 из 4</p><h1 className="mt-1 text-2xl font-semibold">Подтверждение условий</h1><p className="mt-2 text-sm text-slate-600">{borrowerName}, после подтверждения кредитор должен зафиксировать выдачу денег. Займ ещё не станет активным.</p></div>
      <div className="space-y-4">
        <div><Label htmlFor="borrower-passport">Паспортные данные</Label><Input id="borrower-passport" value={passport} onChange={(event) => setPassport(event.target.value)} /></div>
        <div><Label htmlFor="borrower-address">Адрес проживания</Label><Input id="borrower-address" value={address} onChange={(event) => setAddress(event.target.value)} /></div>
      </div>
      <div className="grid grid-cols-2 gap-3"><Button variant="outline" onClick={onBack}>Назад</Button><Button disabled={!passport.trim() || !address.trim() || isPending} onClick={() => onAccept({ borrowerPassport: passport, borrowerAddress: address })}>{isPending ? "Сохраняем…" : "Подтвердить условия"}</Button></div>
    </section>
  );
}
