import React from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Loader2, Plus } from "lucide-react";
import { useLocation } from "wouter";
import { MobileLayout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getLenderDashboard } from "@/lib/api";

export default function MasterLoans() {
  const [, setLocation] = useLocation();
  const { data, isLoading } = useQuery({ queryKey: ["/api/dashboard/lender"], queryFn: getLenderDashboard });
  return <MobileLayout title="Займы"><div className="space-y-4"><div className="flex items-center justify-between"><div><h2 className="text-2xl font-bold">Все займы</h2><p className="text-sm text-slate-500">Текущие договорённости и их остатки</p></div><Button size="icon" onClick={() => setLocation("/master/create-loan")}><Plus className="h-5 w-5" /></Button></div>{isLoading ? <Loader2 className="mx-auto mt-16 h-8 w-8 animate-spin text-primary" /> : data?.activeLoans?.length ? <div className="space-y-3">{data.activeLoans.map((loan: any) => <Card key={loan.id} className="cursor-pointer rounded-2xl" onClick={() => setLocation(`/master/loan/${loan.id}`)}><CardContent className="flex items-center justify-between p-4"><div><strong>{loan.borrowerName}</strong><p className="text-sm text-slate-500">Остаток {loan.remainingAmount.toLocaleString("ru-RU")} ₽</p></div><ArrowRight className="h-4 w-4 text-slate-400" /></CardContent></Card>)}</div> : <div className="rounded-3xl border-2 border-dashed p-8 text-center"><p className="font-semibold">Займов пока нет</p><Button className="mt-4" onClick={() => setLocation("/master/create-loan")}>Создать первый займ</Button></div>}</div></MobileLayout>;
}
