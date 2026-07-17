import React, { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { MobileLayout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { createPaymentRequest, getLoan } from "@/lib/api";
import { useStore } from "@/lib/store";

export default function BorrowerPayments() {
  const { currentBorrowerLoanId } = useStore();
  const { toast } = useToast();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("СБП");
  const [comment, setComment] = useState("");
  const { data: loan, isLoading } = useQuery({ queryKey: ["/api/loans", currentBorrowerLoanId], queryFn: () => getLoan(currentBorrowerLoanId!), enabled: Boolean(currentBorrowerLoanId) });
  const report = useMutation({
    mutationFn: () => createPaymentRequest({ loanId: currentBorrowerLoanId!, amount: Number(amount), reportedAt: new Date().toISOString(), paymentMethod: method, comment }),
    onSuccess: () => { setAmount(""); setComment(""); toast({ title: "Платёж отправлен на подтверждение", description: "Это сообщение о переводе, а не онлайн-оплата через Meloan." }); },
    onError: () => toast({ title: "Не удалось сообщить о платеже", variant: "destructive" }),
  });
  return <MobileLayout title="Платежи">{isLoading ? <Loader2 className="mx-auto mt-20 h-8 w-8 animate-spin text-primary" /> : <div className="space-y-6"><section className="space-y-3 rounded-3xl border bg-white p-5"><div><h2 className="text-xl font-bold">Сообщить о платеже</h2><p className="text-sm text-slate-500">Meloan не принимает деньги. Укажите уже выполненный перевод для подтверждения кредитором.</p></div><Input type="number" min="1" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Сумма, ₽" /><Input value={method} onChange={(event) => setMethod(event.target.value)} placeholder="Способ перевода" /><textarea className="min-h-20 w-full rounded-xl border p-3 text-sm" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Комментарий (необязательно)" /><Button className="w-full" disabled={!Number(amount) || !method.trim() || report.isPending} onClick={() => report.mutate()}>{report.isPending ? "Отправляем…" : "Сообщить о платеже"}</Button></section><section className="space-y-3"><div><h2 className="text-2xl font-bold">График платежей</h2><p className="text-sm text-slate-500">Плановые и подтверждённые платежи</p></div>{(loan?.schedule ?? []).map((item: any, index: number) => <div key={item.id} className="flex justify-between rounded-2xl border bg-white p-4 text-sm"><span>{index + 1}. {new Date(item.date).toLocaleDateString("ru-RU")}</span><strong>{item.amount.toLocaleString("ru-RU")} ₽</strong></div>)}</section></div>}</MobileLayout>;
}
