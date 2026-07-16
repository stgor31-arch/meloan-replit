import React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TrustBlock } from "@/components/product/trust-block";
import type { ProfileFormData } from "./types";

export function DocumentStep({
  data,
  onChange,
}: {
  data: ProfileFormData;
  onChange: (patch: Partial<ProfileFormData>) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-950">
          Данные для документов
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Проверьте сведения так же внимательно, как в бумажном документе.
        </p>
      </div>
      <TrustBlock title="Почему Meloan запрашивает эти сведения">
        Эти данные нужны для формирования документов займа. Другая сторона
        увидит их только в рамках конкретной сделки. Вы сможете исправить
        сведения до подтверждения условий.
      </TrustBlock>
      <div className="space-y-2">
        <Label htmlFor="profile-passport">Паспортные данные</Label>
        <Textarea
          id="profile-passport"
          value={data.passport}
          onChange={(event) => onChange({ passport: event.target.value })}
          className="min-h-24"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="profile-address">Адрес регистрации</Label>
        <Input
          id="profile-address"
          value={data.address}
          onChange={(event) => onChange({ address: event.target.value })}
          autoComplete="street-address"
        />
      </div>
      <a
        href="/legal/privacy"
        className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline"
      >
        Кто видит мои данные
      </a>
    </div>
  );
}
