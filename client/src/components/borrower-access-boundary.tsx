import React,{useEffect,useState} from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, LockKeyhole } from "lucide-react";
import { useLocation } from "wouter";
import { getBorrowerDeviceStatus } from "@/lib/borrower-device-api";
import { queryClient } from "@/lib/queryClient";
import { useStore } from "@/lib/store";
import { BrandCanvas } from "@/components/brand/brand-canvas";
import { Button } from "@/components/ui/button";

export function BorrowerAccessBoundary({children}:{children:React.ReactNode}){
 const [,go]=useLocation();
 const loanId=useStore(s=>s.currentBorrowerLoanId);
 const setLoanId=useStore(s=>s.setCurrentBorrowerLoanId);
 const setUser=useStore(s=>s.setCurrentUser);
 const status=useQuery({queryKey:["borrower-device-status"],queryFn:getBorrowerDeviceStatus,staleTime:0,retry:false,refetchOnWindowFocus:true,refetchInterval:query=>query.state.data?.enabled?30_000:false});
 const [expired,setExpired]=useState(false);
 const blocked=!!status.data?.enabled&&(!status.data.authenticated||expired||!!(status.data.expiresAt&&status.data.expiresAt<=Date.now())||(!!loanId&&status.data.loanId!==loanId));
 useEffect(()=>{
  setExpired(false);
  const end=status.data?.expiresAt;
  if(!end)return;
  const remaining=end-Date.now();
  if(remaining<=0){setExpired(true);return;}
  const timeout=window.setTimeout(()=>setExpired(true),remaining);
  return ()=>window.clearTimeout(timeout);
 },[status.data?.expiresAt]);
 useEffect(()=>{
  if(blocked){
    queryClient.clear();
    setLoanId(null);
    setUser("borrower");
    go("/borrower/login");
  } else if(status.data?.enabled&&status.data.authenticated&&!loanId&&status.data.loanId){
    setLoanId(status.data.loanId); setUser("borrower");
  }
 },[blocked,status.data,loanId,go,setLoanId,setUser]);
 if(status.isLoading||blocked||(!loanId&&status.data?.enabled&&status.data.authenticated)){
  return <div className="meloan-shell mx-auto flex items-center justify-center"><BrandCanvas/><div className="text-center text-slate-600"><Loader2 className="h-7 w-7 animate-spin text-primary mx-auto"/><p className="mt-3 text-sm">Проверяем доступ</p></div></div>;
 }
 if(status.isError){
  return <div className="meloan-shell mx-auto flex items-center justify-center p-6"><BrandCanvas/><div className="text-center space-y-4"><LockKeyhole className="h-8 w-8 text-primary mx-auto"/><p>Не удалось проверить защищённый доступ. Данные займа пока скрыты.</p><Button onClick={()=>void status.refetch()} className="rounded-full">Повторить</Button></div></div>;
 }
 return <>{children}</>;
}
