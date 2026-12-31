import React from "react";
import { Fingerprint, LockKeyhole, ShieldCheck } from "lucide-react";
export function AccessTitle({ title, children, biometric=false }:{title:string;children:React.ReactNode;biometric?:boolean}){
  const Icon=biometric?Fingerprint:LockKeyhole;
  return <div className="space-y-4 text-center">
    <div className="mx-auto flex h-[68px] w-[68px] items-center justify-center rounded-[23px] border border-blue-100 bg-white shadow-sm text-primary">
      <Icon className="h-9 w-9" strokeWidth={1.5} aria-hidden="true"/>
    </div>
    <div className="space-y-2"><h1 className="text-[1.8rem] leading-tight font-bold">{title}</h1><p className="text-sm text-slate-600 leading-relaxed">{children}</p></div>
  </div>;
}
export function PrivateDeviceNote(){return <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500"><ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true"/>Код проверяется сервером. PIN не сохраняется в браузере. Биометрические данные остаются на устройстве.</p>;}
