import { useStore } from "@/lib/store";
import React, { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, FilePlus2, Loader2, Plus, WalletCards } from "lucide-react";
import { useLocation } from "wouter";
import { MobileLayout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { getLenderDashboard, getMyProfile, getPlanUsage } from "@/lib/api";

export interface LenderDashboardProjection {
  requiredActions: Array<{ id: string; loanId: string; title: string; description: string; href: string }>;
  upcomingPayments: Array<{ id: string; loanId: string; date: string; amount: number; borrowerName: string }>;
  activeLoans: Array<{ id: string; borrowerName: string; amount: number; remainingAmount: number }>;
  summary: { totalOutstanding: number; activeCount: number; overdueCount: number };
}

export function LenderDashboardContent({ projection, onCreate, planUsage }: { projection: LenderDashboardProjection; onCreate(): void; planUsage?: { activeLoans: number; indicativeLimit: number; enforcementEnabled: boolean } }) {
  const [, setLocation] = useLocation();
  return (
    <div className="space-y-6">
      <section className="space-y-3" aria-labelledby="required-actions-title">
        <div className="flex items-center justify-between">
          <h2 id="required-actions-title" className="text-xl font-bold">Требуют внимания</h2>
          {projection.requiredActions.length > 0 && <span className="rounded-full bg-red-50 px-2 py-1 text-xs font-bold text-red-700">{projection.requiredActions.length}</span>}
        </div>
        {projection.requiredActions.length > 0 ? projection.requiredActions.map((action) => (
          <button key={action.id} onClick={() => setLocation(action.href)} className="flex w-full items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left">
            <AlertTriangle className="h-5 w-5 flex-none text-amber-600" />
            <span className="min-w-0 flex-1"><strong className="block text-sm">{action.title}</strong><span className="block text-xs text-slate-600">{action.description}</span></span>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </button>
        )) : <p className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">Сейчас обязательных действий нет.</p>}
      </section>

      <section className="space-y-3" aria-labelledby="portfolio-title">
        <div className="flex items-center justify-between"><h2 id="portfolio-title" className="text-xl font-bold">Портфель</h2><Button size="icon" className="rounded-xl" onClick={onCreate} aria-label="Создать займ"><Plus className="h-5 w-5" /></Button></div>
        <div className="grid grid-cols-2 gap-3">
          <Card className="rounded-2xl"><CardContent className="p-4"><p className="text-xs text-slate-500">Остаток</p><p className="mt-1 text-xl font-bold">{projection.summary.totalOutstanding.toLocaleString("ru-RU")} ₽</p></CardContent></Card>
          <Card className="rounded-2xl"><CardContent className="p-4"><p className="text-xs text-slate-500">Текущие займы</p><p className="mt-1 text-xl font-bold">{projection.summary.activeCount}</p></CardContent></Card>
        </div>
        {projection.activeLoans.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed p-7 text-center"><FilePlus2 className="mx-auto h-10 w-10 text-slate-300" /><h3 className="mt-3 font-semibold">Портфель пока пуст</h3><p className="mt-1 text-sm text-slate-500">Создайте займ и отправьте безопасное приглашение заёмщику.</p><Button className="mt-4" onClick={onCreate}>Создать первый займ</Button></div>
        ) : (
          <Button variant="outline" className="w-full justify-between" onClick={() => setLocation("/master/loans")}><span className="flex items-center gap-2"><WalletCards className="h-4 w-4" />Все займы</span><ArrowRight className="h-4 w-4" /></Button>
        )}
      </section>

      {projection.upcomingPayments.length > 0 && <section className="space-y-2"><h2 className="text-lg font-bold">Ближайшие платежи</h2>{projection.upcomingPayments.slice(0, 3).map((payment) => <div key={`${payment.loanId}:${payment.id}`} className="flex justify-between rounded-xl bg-white p-3 text-sm"><span>{payment.borrowerName} · {new Date(payment.date).toLocaleDateString("ru-RU")}</span><strong>{payment.amount.toLocaleString("ru-RU")} ₽</strong></div>)}</section>}
      {planUsage && planUsage.activeLoans >= planUsage.indicativeLimit && <section className="rounded-2xl border bg-white p-4"><p className="font-semibold">Вы используете Free активно</p><p className="mt-1 text-sm text-muted-foreground">Ориентир Free достигнут, но функции не ограничены. Платные тарифы пока не подключаются.</p><Button variant="link" className="mt-2 h-auto p-0" onClick={() => setLocation("/master/plans")}>Узнать о будущих тарифах</Button></section>}
    </div>
  );
}

export default function MasterDashboard() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { isLoading: authLoading, isAuthenticated } = useAuth();
  useEffect(() => { if (!authLoading && !isAuthenticated) window.location.href = "/login"; if(isAuthenticated) useStore.getState().setCurrentUser("master"); }, [authLoading, isAuthenticated]);
  const { data: profile } = useQuery({ queryKey: ["/api/my-profile"], queryFn: getMyProfile, enabled: isAuthenticated });
  const { data, isLoading } = useQuery({ queryKey: ["/api/dashboard/lender"], queryFn: getLenderDashboard, enabled: isAuthenticated });
  const { data: planUsage } = useQuery({ queryKey: ["/api/account/plan-usage"], queryFn: getPlanUsage, enabled: isAuthenticated });
  const create = () => {
    if (!profile) { toast({ title: "Сначала заполните профиль", description: "Данные кредитора нужны для документов.", variant: "destructive" }); setLocation("/master/profile"); return; }
    setLocation("/master/create-loan");
  };
  if (authLoading || isLoading || !data) return <MobileLayout title="Обзор"><div className="flex h-[50vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div></MobileLayout>;
  return <MobileLayout title="Обзор"><LenderDashboardContent projection={data} onCreate={create} planUsage={planUsage} /></MobileLayout>;
}
