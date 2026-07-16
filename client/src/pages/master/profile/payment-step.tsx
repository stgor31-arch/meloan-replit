import React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ProfileFormData } from "./types";

export function PaymentStep({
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
          Реквизиты возврата
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Заёмщик увидит их при подготовке платежа.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="profile-payment-method">Предпочтительный способ</Label>
        <select
          id="profile-payment-method"
          value={data.paymentMethod}
          onChange={(event) => onChange({ paymentMethod: event.target.value })}
          className="h-12 w-full rounded-xl border border-input bg-white px-3 text-sm"
        >
          <option value="sbp">СБП</option>
          <option value="bank">Банковские реквизиты</option>
          <option value="other">По договорённости</option>
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="profile-sbp-phone">Телефон СБП</Label>
        <Input
          id="profile-sbp-phone"
          value={data.sbpPhone}
          onChange={(event) => onChange({ sbpPhone: event.target.value })}
          inputMode="tel"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="profile-bank-details">Банковские реквизиты</Label>
        <Textarea
          id="profile-bank-details"
          value={data.bankDetails}
          onChange={(event) => onChange({ bankDetails: event.target.value })}
          className="min-h-24"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="profile-payment-comment">Комментарий заёмщику</Label>
        <Textarea
          id="profile-payment-comment"
          value={data.paymentComment}
          onChange={(event) => onChange({ paymentComment: event.target.value })}
        />
      </div>
    </div>
  );
}
