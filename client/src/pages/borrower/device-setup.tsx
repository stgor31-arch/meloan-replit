import React,{useEffect,useState} from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Fingerprint, Loader2 } from "lucide-react";
import { MobileLayout } from "@/components/layout";
import { AccessTitle, PrivateDeviceNote } from "@/components/brand/borrower-access-presentation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getBorrowerDeviceStatus,enrollBorrowerPin,canUsePlatformPasskey,registerBorrowerPasskey } from "@/lib/borrower-device-api";
import { useStore } from "@/lib/store";
import { queryClient } from "@/lib/queryClient";
export default function BorrowerDeviceSetup(){
 const [,go]=useLocation();
 const {setCurrentBorrowerLoanId,setCurrentUser}=useStore();
 const [pin,setPin]=useState(""),[again,setAgain]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[enrolled,setEnrolled]=useState(false),[canPasskey,setCanPasskey]=useState(false),[passkeyAdded,setPasskeyAdded]=useState(false);
 const status=useQuery({queryKey:["borrower-device-status"],queryFn:getBorrowerDeviceStatus,staleTime:0});
 useEffect(()=>{void canUsePlatformPasskey().then(setCanPasskey);},[]);
 useEffect(()=>{if(status.data&&!status.data.enabled)go("/borrower/overview");},[status.data,go]);
 async function createPin(e:React.FormEvent){e.preventDefault();setError("");if(!/^\d{6}$/.test(pin)||pin!==again){setError("Введите одинаковый PIN из шести цифр.");return;}setBusy(true);try{const result=await enrollBorrowerPin(pin);setCurrentBorrowerLoanId(result.loanId);setCurrentUser("borrower");setPin("");setAgain("");setEnrolled(true);await queryClient.invalidateQueries({queryKey:["borrower-device-status"]});}catch{setError("Не удалось сохранить PIN. Избегайте простых комбинаций; если приглашение истекло, запросите новое.");}finally{setBusy(false);}}
 async function addPasskey(){setBusy(true);setError("");try{await registerBorrowerPasskey();setPasskeyAdded(true);await queryClient.invalidateQueries({queryKey:["borrower-device-status"]});}catch{setError("Ключ доступа не добавлен. Вы можете продолжать использовать PIN.");}finally{setBusy(false);}}
 return <MobileLayout title="Безопасный вход"><div className="mx-auto max-w-sm py-7 space-y-6">
 {status.isLoading?<Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" aria-label="Проверяем доступ"/>:status.isError?<div role="alert" className="space-y-3"><p>Не удалось проверить доступ.</p><Button onClick={()=>void status.refetch()} className="w-full">Повторить</Button></div>:(enrolled||(status.data?.remembered&&status.data?.authenticated))?<><AccessTitle title={passkeyAdded?"Ключ доступа включён":"Устройство запомнено"} biometric>{passkeyAdded?"Теперь можно входить через системный ключ доступа.":"PIN готов. При желании добавьте вход по Face ID, Touch ID или коду устройства."}</AccessTitle>
 {canPasskey&&!passkeyAdded&&!status.data?.hasPasskey&&<Button disabled={busy} onClick={()=>void addPasskey()} className="w-full h-14 rounded-full gap-2"><Fingerprint className="h-5 w-5"/> Добавить ключ доступа</Button>}
 <Button variant="outline" className="w-full h-14 rounded-full" onClick={()=>go("/borrower/overview")}>{passkeyAdded?"Открыть займ":"Продолжить"}</Button></>:status.data?.enrollmentAvailable?<><AccessTitle title="Придумайте PIN">Только один раз. В следующий визит не понадобится искать сообщение кредитора.</AccessTitle>
 <form onSubmit={createPin} className="space-y-4"><div className="space-y-2"><Label htmlFor="device-pin">Новый PIN</Label><Input id="device-pin" type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,6))} className="h-14 rounded-2xl text-center text-2xl tracking-[.45em]"/></div><div className="space-y-2"><Label htmlFor="device-pin-confirm">Повторите PIN</Label><Input id="device-pin-confirm" type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={again} onChange={e=>setAgain(e.target.value.replace(/\D/g,"").slice(0,6))} className="h-14 rounded-2xl text-center text-2xl tracking-[.45em]"/></div><Button disabled={busy||pin.length!==6||again.length!==6} type="submit" className="w-full h-14 rounded-full">Сохранить PIN</Button></form>
 <PrivateDeviceNote/><Button variant="ghost" className="w-full" onClick={()=>go("/borrower/overview")}>Настроить позже</Button></>:<><AccessTitle title="Нужно подтвердить приглашение">Для запоминания устройства требуется свежая проверка приглашения кредитора.</AccessTitle><Button className="w-full rounded-full" onClick={()=>go("/borrower/login")}>Войти по приглашению</Button><Button variant="ghost" className="w-full" onClick={()=>go("/borrower/overview")}>Продолжить без PIN</Button></>}
 {error&&<p role="alert" className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
 </div></MobileLayout>;
}
