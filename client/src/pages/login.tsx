import React,{useEffect,useState} from "react";
import {useLocation} from "wouter";
import {useQuery} from "@tanstack/react-query";
import {useAuth} from "@/hooks/use-auth";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {ArrowLeft,Fingerprint,Mail,Loader2} from "lucide-react";
import {BrandCanvas} from "@/components/brand/brand-canvas";
import {getAccountMethods,getAuthProviders,requestEmailCode,verifyEmailCode,authenticateAccountPasskey,supportsAccountPasskeys} from "@/lib/account-access-api";
import {queryClient} from "@/lib/queryClient";
import {useStore} from "@/lib/store";
export default function LoginPage(){
 const [,navigate]=useLocation();
 const {user,isLoading}=useAuth();
 const methods=useQuery({queryKey:["account-methods"],queryFn:getAccountMethods,retry:false});
 const providers=useQuery({queryKey:["auth-providers"],queryFn:getAuthProviders,retry:false});
 const [email,setEmail]=useState(""),[code,setCode]=useState(""),[sent,setSent]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const supports=supportsAccountPasskeys();
 useEffect(()=>{if(user&&!isLoading){useStore.getState().resetSession();useStore.getState().setCurrentUser("master");navigate("/master/dashboard");}},[user,isLoading,navigate]);
 useEffect(()=>{
  const err=new URLSearchParams(window.location.search).get("error");if(!err)return;
  window.history.replaceState({},"","/login");
  setError(err==="vk_link_required"?"Сначала войдите по e-mail и подключите VK ID в разделе «Вход и безопасность».":err.startsWith("yandex")?"Яндекс ID сейчас недоступен. Попробуйте другой способ входа.":"Не удалось войти. Попробуйте ещё раз.");
 },[]);
 async function finish(setup:boolean){queryClient.clear();useStore.getState().resetSession();useStore.getState().setCurrentUser("master");window.location.assign(setup?"/master/security?setup=1":"/master/dashboard");}
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setError("");try{
    if(!sent){await requestEmailCode(email.trim());setSent(true);setCode("");}
    else{await verifyEmailCode(code);setCode("");await finish(!!methods.data?.passkey&&supports);}
  }catch{setError(sent?"Код неверный или срок его действия истёк. Запросите новый код.":"Не удалось отправить письмо. Проверьте e-mail или попробуйте другой способ.");}finally{setBusy(false);}}
 async function useKey(){setBusy(true);setError("");try{await authenticateAccountPasskey();await finish(false);}catch{setError("Не удалось войти по ключу доступа. Используйте e-mail.");}finally{setBusy(false);}}
 if(isLoading)return <div className="meloan-shell mx-auto flex items-center justify-center"><Loader2 className="animate-spin text-primary h-8 w-8"/></div>;
 return <div className="meloan-shell mx-auto min-h-screen"><BrandCanvas/><div className="meloan-content mx-auto max-w-sm px-6 pt-10 pb-16 space-y-6">
  <button onClick={()=>navigate("/")} className="flex items-center gap-1 text-sm text-slate-600"><ArrowLeft className="h-4 w-4"/>Назад</button>
  <div className="text-center space-y-3"><img src="/logo-shield.png" alt="Meloan" className="mx-auto h-20 w-20 rounded-3xl shadow-sm"/><h1 className="text-3xl font-bold text-primary">Meloan</h1><p className="text-slate-600">Войдите или создайте аккаунт, чтобы управлять займами.</p></div>
  {methods.data?.passkey&&supports&&<Button onClick={()=>void useKey()} disabled={busy} className="h-14 w-full rounded-full gap-2"><Fingerprint className="h-5 w-5"/>Face ID / ключ доступа</Button>}
  {methods.data?.email&&<form className="space-y-4 rounded-3xl border border-white bg-white/80 p-5 shadow-sm" onSubmit={submit}>
    {sent?<><p className="text-sm text-slate-600">Отправили код на {email}. Код действует 10 минут.</p><Label htmlFor="email-code">Код из письма</Label><Input autoFocus id="email-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,6))} className="h-14 rounded-2xl text-center text-2xl tracking-[.4em]"/><Button className="h-14 w-full rounded-full" disabled={busy||code.length!==6}>Войти</Button><Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={()=>{setSent(false);setCode("");setError("");}}>Изменить e-mail или запросить новый код</Button></>:
    <><Label htmlFor="login-email">E-mail</Label><Input id="login-email" type="email" autoComplete="email" maxLength={254} placeholder="name@example.ru" value={email} onChange={e=>setEmail(e.target.value)} className="h-14 rounded-2xl" required/><Button className="h-14 w-full gap-2 rounded-full" disabled={busy||!email.trim()}><Mail className="h-5 w-5"/>Получить код</Button><p className="text-xs text-slate-500 text-center">Пароль не нужен. Используйте подтверждённый адрес для восстановления доступа.</p></>}
  </form>}
  {providers.data?.vk&&<Button disabled={busy} variant="outline" className="h-14 w-full gap-2 rounded-full" onClick={()=>window.location.assign("/api/auth/vk")}><span className="font-bold text-blue-600">VK</span>Войти через VK ID</Button>}
  {providers.data?.yandex&&<Button disabled={busy} variant="outline" className="h-14 w-full gap-2 rounded-full" onClick={()=>window.location.assign("/api/auth/yandex")} data-testid="button-yandex-login"><span className="font-bold text-red-600">Я</span>Войти с Яндекс ID</Button>}
  {error&&<p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
  {methods.isLoading||providers.isLoading?<Loader2 aria-label="Загрузка способов входа" className="mx-auto h-6 w-6 animate-spin text-primary"/>:!methods.data?.email&&!methods.data?.passkey&&!providers.data?.vk&&!providers.data?.yandex?<p className="text-center text-sm text-slate-600">Способы входа временно недоступны. Попробуйте позже.</p>:null}
  <p className="text-center text-xs text-slate-500">Продолжая, вы соглашаетесь с <a className="underline" href="/legal/terms">условиями</a> и <a className="underline" href="/legal/privacy">политикой обработки данных</a>.</p>
 </div></div>;
}
