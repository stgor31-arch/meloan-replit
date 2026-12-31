import React from "react";
import { Card,CardContent } from "@/components/ui/card";
function money(n:number){return Number.isFinite(n)?n.toLocaleString("ru-RU")+" ₽":"Не указан";}
export function NativeLoanSummary({amount,remainingAmount,annualRate,termMonths,children}:{amount:number;remainingAmount:number;annualRate?:string|number|null;termMonths?:number;children?:React.ReactNode}){
 const rate=annualRate===undefined||annualRate===null||annualRate===""?NaN:Number(annualRate);
 return <Card className="rounded-3xl border-0 shadow-[0_8px_24px_rgba(27,65,112,.08)]"><CardContent className="p-5 space-y-5">
  <div><p className="text-sm text-slate-500">Остаток к возврату</p><p className="mt-1 text-[2rem] font-bold leading-tight tracking-tight tabular-nums">{money(remainingAmount)}</p></div>
  <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
    <div><p className="text-sm text-slate-500">Процентная ставка</p><p className="mt-1 text-xl font-bold tabular-nums text-primary">{Number.isFinite(rate)?rate.toLocaleString("ru-RU",{maximumFractionDigits:4})+"%":"Не указана"}</p>{Number.isFinite(rate)&&<p className="text-xs text-slate-500">годовых</p>}</div>
    <div><p className="text-sm text-slate-500">Сумма займа</p><p className="mt-1 text-xl font-semibold tabular-nums">{money(amount)}</p>{Number.isFinite(termMonths)&&<p className="text-xs text-slate-500">Срок: {termMonths} мес.</p>}</div>
  </div>{children}
 </CardContent></Card>;
}
