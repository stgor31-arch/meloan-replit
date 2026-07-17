import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { MobileLayout } from "@/components/layout";
import { getLoan } from "@/lib/api";
import { useStore } from "@/lib/store";
export default function BorrowerPayments() { const { currentBorrowerLoanId } = useStore(); const { data: loan, isLoading } = useQuery({ queryKey: ["/api/loans", currentBorrowerLoanId], queryFn: () => getLoan(currentBorrowerLoanId!), enabled: Boolean(currentBorrowerLoanId) }); return <MobileLayout title="Платежи">{isLoading ? <Loader2 className="mx-auto mt-20 h-8 w-8 animate-spin text-primary" /> : <div className="space-y-4"><div><h2 className="text-2xl font-bold">График платежей</h2><p className="text-sm text-slate-500">Плановые и выполненные платежи</p></div>{(loan?.schedule ?? []).map((item: any, index: number) => <div key={item.id} className="flex justify-between rounded-2xl border bg-white p-4 text-sm"><span>{index + 1}. {new Date(item.date).toLocaleDateString("ru-RU")}</span><strong>{item.amount.toLocaleString("ru-RU")} ₽</strong></div>)}</div>}</MobileLayout>; }
