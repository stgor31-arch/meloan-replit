import React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ProfileFormData } from "./types";

export function BasicStep({
  data,
  onChange,
}: {
  data: ProfileFormData;
  onChange: (patch: Partial<ProfileFormData>) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-950">Основные данные</h2>
        <p className="mt-1 text-sm text-slate-600">
          Используются для связи и подготовки документов.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="profile-name">ФИО полностью</Label>
        <Input
          id="profile-name"
          value={data.name}
          onChange={(event) => onChange({ name: event.target.value })}
          autoComplete="name"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="profile-phone">Телефон</Label>
        <Input
          id="profile-phone"
          value={data.phone}
          onChange={(event) => onChange({ phone: event.target.value })}
          inputMode="tel"
          autoComplete="tel"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="profile-birth-date">Дата рождения</Label>
        <Input
          id="profile-birth-date"
          type="date"
          value={data.birthDate}
          onChange={(event) => onChange({ birthDate: event.target.value })}
        />
      </div>
    </div>
  );
}
