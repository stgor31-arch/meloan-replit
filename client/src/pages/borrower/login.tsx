import React from "react";
import { MobileLayout } from "@/components/layout";
import { useStore, translations } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { PhoneInput } from "@/components/ui/input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useForm, Controller } from "react-hook-form";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { Search, Loader2, Fingerprint } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { AccessTitle, PrivateDeviceNote } from "@/components/brand/borrower-access-presentation";
import { getBorrowerDeviceStatus,unlockBorrowerPin,unlockBorrowerPasskey,canUsePlatformPasskey,revokeBorrowerDevice } from "@/lib/borrower-device-api";
import { queryClient } from "@/lib/queryClient";
import { logout } from "@/lib/auth-session";
import { useState } from "react";
import { lookupInvitationCode } from "@/lib/api";

export default function BorrowerLogin() {
  const { setBorrowerPhone, setCurrentBorrowerLoanId, setCurrentUser } = useStore();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const t = translations;
  const [isSearching, setIsSearching] = useState(false);
  const [showInvitation,setShowInvitation]=useState(false);
  const [pin,setPin]=useState("");
  const [error,setError]=useState("");
  const [platform,setPlatform]=useState(false);
  const device=useQuery({queryKey:["borrower-device-status"],queryFn:getBorrowerDeviceStatus,staleTime:0,retry:false});
  useEffect(()=>{void canUsePlatformPasskey().then(setPlatform);},[]);
  const openLoan=(loanId:string)=>{queryClient.clear();setCurrentBorrowerLoanId(loanId);setCurrentUser("borrower");setLocation("/borrower/overview");};
  const unlock=async(method:"pin"|"passkey")=>{
    setIsSearching(true);setError("");
    try{const response=method==="pin"?await unlockBorrowerPin(pin):await unlockBorrowerPasskey();setPin("");openLoan(response.loanId);}
    catch{setPin("");setError("Не удалось открыть кабинет. Проверьте PIN или воспользуйтесь новым приглашением.");}
    finally{setIsSearching(false);}
  };
  const forget=async()=>{setIsSearching(true);try{await revokeBorrowerDevice();queryClient.clear();setCurrentBorrowerLoanId(null);setShowInvitation(true);await device.refetch();}catch{setError("Не удалось забыть устройство. Повторите попытку.");}finally{setIsSearching(false);}};

  const form = useForm({
    defaultValues: {
      phone: "+7",
      code: "",
    }
  });

  const onSubmit = async (data: { phone: string; code: string }) => {
    setIsSearching(true);
    try {
      const result = await lookupInvitationCode(data.phone, data.code);
      setBorrowerPhone(data.phone);
      setCurrentBorrowerLoanId(result.loan.id);
      setCurrentUser("borrower");
      if(result.rememberedDevicesEnabled && result.purpose==="agreement"){
        toast({title:"Откройте ссылку из приглашения",description:"Условия займа сначала нужно подтвердить по ссылке кредитора."});
        return;
      }
      setLocation(result.rememberedDevicesEnabled ? "/borrower/device/setup" : "/borrower/overview");
    } catch {
      toast({
        variant: "destructive",
        title: t.no_loan_found,
        description: "Заём не найден. Пожалуйста, убедитесь, что ввели тот же номер, который указал Кредитор."
      });
    } finally {
      setIsSearching(false);
    }
  };

  if(device.data?.enabled&&device.data.masterSession) return <MobileLayout title="Вход заёмщика"><div className="mx-auto max-w-sm py-12 space-y-6"><AccessTitle title="Вы вошли как кредитор">Чтобы создать отдельный защищённый вход заёмщика, сначала выйдите из кабинета кредитора. Затем снова откройте приглашение.</AccessTitle><Button className="w-full rounded-full h-14" onClick={()=>void logout(setLocation)}>Выйти из кабинета кредитора</Button><Button variant="ghost" className="w-full" onClick={()=>setLocation("/master/dashboard")}>Вернуться в кабинет кредитора</Button></div></MobileLayout>;
  if(device.data?.enabled && device.data.remembered && !showInvitation) return (
    <MobileLayout title="Meloan">
      <div className="mx-auto max-w-sm py-10 space-y-7">
        <AccessTitle title="С возвращением!" biometric={device.data.hasPasskey}>Введите PIN, чтобы открыть ваш кабинет. Код из приглашения больше не нужен на этом устройстве.</AccessTitle>
        <form className="space-y-4" onSubmit={(e)=>{e.preventDefault();void unlock("pin");}}>
          <Label htmlFor="unlock-pin">PIN из шести цифр</Label>
          <Input id="unlock-pin" type="password" inputMode="numeric" maxLength={6} autoComplete="off" value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,6))} className="h-16 rounded-2xl text-center text-3xl tracking-[.45em]" autoFocus/>
          <Button type="submit" disabled={pin.length!==6||isSearching} className="w-full h-14 rounded-full">{isSearching?"Открываем…":"Войти"}</Button>
        </form>
        {platform&&device.data.hasPasskey&&<Button className="w-full h-14 rounded-full gap-2" variant="outline" disabled={isSearching} onClick={()=>void unlock("passkey")}><Fingerprint className="h-5 w-5"/>Face ID / ключ доступа</Button>}
        <PrivateDeviceNote/>
        {error&&<p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <Button variant="link" className="w-full" onClick={()=>setShowInvitation(true)}>Войти по приглашению</Button>
        <Button variant="ghost" className="w-full text-xs" disabled={isSearching} onClick={()=>void forget()}>Забыть устройство</Button>
      </div>
    </MobileLayout>
  );
  return (
    <MobileLayout title={t.borrower}>
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-8">
        <AccessTitle title="Первый вход">Введите свой телефон и резервный код из приглашения кредитора. Если у вас есть ссылка — просто откройте её.</AccessTitle>

        <form onSubmit={form.handleSubmit(onSubmit)} className="w-full space-y-6">
          <div className="space-y-2">
            <Label htmlFor="phone">{t.email_phone}</Label>
            <Controller
              name="phone"
              control={form.control}
              rules={{ required: true }}
              render={({ field }) => (
                <PhoneInput 
                  id="phone" 
                  data-testid="input-borrower-phone"
                  value={field.value}
                  onChange={field.onChange}
                  className="rounded-xl h-14 text-2xl text-center" 
                  autoFocus
                />
              )}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="code">Код приглашения</Label>
            <Input
              id="code"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              className="h-14 rounded-xl text-center text-2xl tracking-[0.4em]"
              {...form.register("code", {
                required: true,
                pattern: /^\d{6}$/,
              })}
            />
          </div>

          <Button data-testid="button-find-loan" type="submit" className="w-full h-14 rounded-2xl text-lg gap-2" disabled={isSearching}>
            {isSearching ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
            {t.find_loan}
          </Button>
        </form>
        {showInvitation&&device.data?.remembered&&<Button variant="ghost" className="w-full" onClick={()=>setShowInvitation(false)}>Вернуться ко входу по PIN</Button>}
      </div>
    </MobileLayout>
  );
}
