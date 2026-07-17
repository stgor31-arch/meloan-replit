import React from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Check, Loader2 } from "lucide-react";
import { MobileLayout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { getPlans, getPlanUsage, recordPlanInterest } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

type Plan = { code: "free" | "expert" | "pro"; name: string; availability: "available" | "coming_soon"; checkoutEnabled: false; indicativeActiveLoanLimit: number | null; features: string[] };

export default function PlansPage() {
  const { toast } = useToast();
  const { data: plans = [], isLoading, isError, refetch } = useQuery<Plan[]>({ queryKey: ["/api/plans"], queryFn: getPlans });
  const { data: usage } = useQuery({ queryKey: ["/api/account/plan-usage"], queryFn: getPlanUsage });
  const interest = useMutation({
    mutationFn: recordPlanInterest,
    onSuccess: () => toast({ title: "Запрос принят", description: "Сообщим, когда платные тарифы станут доступны. Текущий тариф не изменился." }),
    onError: () => toast({ title: "Не удалось сохранить запрос", description: "Попробуйте ещё раз позже.", variant: "destructive" }),
  });

  return <MobileLayout title="Тарифы" showBack><div className="space-y-5">
    <header><h2 className="text-2xl font-bold">Тарифы Meloan</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Сейчас все пользователи работают на Free. Подключение оплаты и автоматическая смена тарифа отключены.</p></header>
    {usage && <section className="rounded-2xl border border-blue-100 bg-blue-50 p-4"><p className="font-semibold">Ваш тариф: Free</p><p className="mt-1 text-sm text-slate-600">Активных займов: {usage.activeLoans}. Ориентир Free — до {usage.indicativeLimit}, но существующие функции остаются доступны и после его достижения.</p></section>}
    {isLoading ? <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" /> : isError ? <section className="rounded-2xl border border-red-100 bg-red-50 p-5 text-center"><p className="font-semibold">Не удалось загрузить тарифы</p><p className="mt-1 text-sm text-muted-foreground">Проверьте подключение и попробуйте ещё раз.</p><Button variant="outline" className="mt-4" onClick={() => void refetch()}>Повторить</Button></section> : plans.map((plan) => <section key={plan.code} className={`rounded-3xl border bg-white p-5 ${plan.code === "free" ? "border-primary/30" : ""}`}>
      <div className="flex items-start justify-between gap-3"><div><h3 className="text-xl font-bold">{plan.name}</h3><p className="mt-1 text-sm font-medium text-primary">{plan.code === "free" ? "Текущий тариф" : "Платные тарифы скоро"}</p></div>{plan.code === "free" && <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">Активен</span>}</div>
      <ul className="mt-4 space-y-2">{plan.features.map((feature) => <li key={feature} className="flex gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{feature}</li>)}</ul>
      {plan.code !== "free" && <Button variant="outline" className="mt-5 w-full" disabled={interest.isPending} onClick={() => interest.mutate(plan.code as "expert" | "pro")}>Сообщить о запуске</Button>}
    </section>)}
    <p className="text-xs leading-5 text-muted-foreground">Описание будущих возможностей предварительное. До запуска платного продукта условия и состав тарифов могут измениться.</p>
  </div></MobileLayout>;
}
