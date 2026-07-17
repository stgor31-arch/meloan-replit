import React, { useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertTriangle, Loader2 } from "lucide-react";
import { useLocation } from "wouter";
import { MobileLayout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { getBorrowerDashboard, getLoan, getLoanTimeline, reportLoanDiscrepancy } from "@/lib/api";
import { useStore } from "@/lib/store";

export default function BorrowerOverview() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { currentBorrowerLoanId } = useStore();
  const { data, isLoading } = useQuery({ queryKey: ["/api/dashboard/borrower", currentBorrowerLoanId], queryFn: () => getBorrowerDashboard(currentBorrowerLoanId!), enabled: Boolean(currentBorrowerLoanId) });
  const { data: loan } = useQuery({ queryKey: ["/api/loans", currentBorrowerLoanId], queryFn: () => getLoan(currentBorrowerLoanId!), enabled: Boolean(currentBorrowerLoanId) });
  const { data: timeline = [] } = useQuery({ queryKey: ["/api/loans", currentBorrowerLoanId, "timeline"], queryFn: () => getLoanTimeline(currentBorrowerLoanId!), enabled: Boolean(currentBorrowerLoanId) });
  const discrepancy = useMutation({ mutationFn: (reason: string) => reportLoanDiscrepancy(currentBorrowerLoanId!, reason), onSuccess: () => toast({ title: "Расхождение зафиксировано" }), onError: () => toast({ title: "Сообщить о расхождении уже нельзя", description: "Семидневное окно закрыто или доступ недействителен.", variant: "destructive" }) });
  useEffect(() => { if (!currentBorrowerLoanId) setLocation("/borrower/login"); }, [currentBorrowerLoanId, setLocation]);
  if (!currentBorrowerLoanId) return null;
  const report = () => { const reason = window.prompt("Опишите расхождение в итоговой истории"); if (reason?.trim()) discrepancy.mutate(reason.trim()); };
  return <MobileLayout title="Обзор">{isLoading || !data ? <Loader2 className="mx-auto mt-20 h-8 w-8 animate-spin text-primary" /> : <div className="space-y-5">
    <section className="space-y-3"><h2 className="text-xl font-bold">Требуют внимания</h2>{data.requiredActions.length ? data.requiredActions.map((action: any) => <button key={action.id} onClick={() => setLocation(action.href)} className="flex w-full items-start gap-3 rounded-2xl bg-amber-50 p-4 text-left"><AlertTriangle className="mt-0.5 h-5 w-5 text-amber-600" /><span><strong className="block">{action.title}</strong><span className="text-sm text-slate-600">{action.description}</span></span></button>) : <p className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">Обязательных действий сейчас нет.</p>}</section>
    {loan && <section><h2 className="mb-3 text-xl font-bold">Мой займ</h2><Card className="rounded-3xl"><CardContent className="p-5"><p className="text-sm text-slate-500">Остаток</p><p className="text-3xl font-bold">{loan.remainingAmount.toLocaleString("ru-RU")} ₽</p><p className="mt-2 text-sm">Сумма займа: {loan.amount.toLocaleString("ru-RU")} ₽</p>{loan.status === "closed" && <Button variant="outline" className="mt-4 w-full" onClick={report}>Сообщить о расхождении</Button>}</CardContent></Card></section>}
    {timeline.length > 0 && <section className="space-y-2"><h2 className="text-xl font-bold">История</h2>{timeline.map((event: any) => <div key={event.id} className="rounded-xl border bg-white p-3 text-sm"><strong>{event.type === "payment_confirmed" ? "Платёж подтверждён" : event.type === "loan_closed" ? "Займ закрыт" : event.type === "loan_overdue" ? "Зафиксирована просрочка" : event.type === "discrepancy_reported" ? "Расхождение отправлено" : "Событие займа"}</strong><p className="text-xs text-slate-500">{new Date(event.createdAt).toLocaleString("ru-RU")}</p></div>)}</section>}
  </div>}</MobileLayout>;
}
