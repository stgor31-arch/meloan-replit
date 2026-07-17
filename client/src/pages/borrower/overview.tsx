import React, { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Loader2 } from "lucide-react";
import { useLocation } from "wouter";
import { MobileLayout } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { getBorrowerDashboard } from "@/lib/api";
import { useStore } from "@/lib/store";

export default function BorrowerOverview() {
  const [, setLocation] = useLocation();
  const { currentBorrowerLoanId } = useStore();
  const { data, isLoading } = useQuery({ queryKey: ["/api/dashboard/borrower", currentBorrowerLoanId], queryFn: () => getBorrowerDashboard(currentBorrowerLoanId!), enabled: Boolean(currentBorrowerLoanId) });
  useEffect(() => { if (!currentBorrowerLoanId) setLocation("/borrower/login"); }, [currentBorrowerLoanId, setLocation]);
  if (!currentBorrowerLoanId) return null;
  return <MobileLayout title="Обзор">{isLoading || !data ? <Loader2 className="mx-auto mt-20 h-8 w-8 animate-spin text-primary" /> : <div className="space-y-5"><section className="space-y-3"><h2 className="text-xl font-bold">Требуют внимания</h2>{data.requiredActions.length ? data.requiredActions.map((action: any) => <button key={action.id} onClick={() => setLocation(action.href)} className="flex w-full items-start gap-3 rounded-2xl bg-amber-50 p-4 text-left"><AlertTriangle className="mt-0.5 h-5 w-5 text-amber-600" /><span><strong className="block">{action.title}</strong><span className="text-sm text-slate-600">{action.description}</span></span></button>) : <p className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">Обязательных действий сейчас нет.</p>}</section><section><h2 className="mb-3 text-xl font-bold">Мой займ</h2>{data.activeLoans.map((loan: any) => <Card key={loan.id} className="rounded-3xl"><CardContent className="p-5"><p className="text-sm text-slate-500">Остаток</p><p className="text-3xl font-bold">{loan.remainingAmount.toLocaleString("ru-RU")} ₽</p><p className="mt-2 text-sm">Сумма займа: {loan.amount.toLocaleString("ru-RU")} ₽</p></CardContent></Card>)}</section></div>}</MobileLayout>;
}
