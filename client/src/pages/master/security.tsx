import React,{useEffect,useState} from "react";
import {useLocation} from "wouter";
import {useQuery} from "@tanstack/react-query";
import {Fingerprint,ShieldCheck} from "lucide-react";
import {useAuth} from "@/hooks/use-auth";
import {MobileLayout} from "@/components/layout";
import {Button} from "@/components/ui/button";
import {getAccountMethods,getVkStatus,listAccountPasskeys,registerAccountPasskey,revokeAccountPasskey,startVkLink,supportsAccountPasskeys} from "@/lib/account-access-api";
import {queryClient} from "@/lib/queryClient";
import {useStore} from "@/lib/store";
export default function MasterSecurity(){
 const {user,isLoading}=useAuth(),[,go]=useLocation();
 const [busy,setBusy]=useState(false),[note,setNote]=useState("");
 const methods=useQuery({queryKey:["account-methods"],queryFn:getAccountMethods,enabled:!!user,retry:false});
 const vk=useQuery({queryKey:["vk-link-status"],queryFn:getVkStatus,enabled:!!user,retry:false});
 const keys=useQuery({queryKey:["account-passkeys"],queryFn:listAccountPasskeys,enabled:!!user&&!!methods.data?.passkey,retry:false});
 useEffect(()=>{if(!isLoading&&!user)go("/login");if(user)useStore.getState().setCurrentUser("master");},[user,isLoading,go]);
 useEffect(()=>{const q=new URLSearchParams(window.location.search);if(q.get("vk")==="linked")setNote("VK ID подключён к этому аккаунту.");else if(q.get("error"))setNote("Не удалось подключить VK ID. Убедитесь, что этот аккаунт не связан с другим профилем.");},[]);
 async function addKey(){setBusy(true);setNote("");try{await registerAccountPasskey();await queryClient.invalidateQueries({queryKey:["account-passkeys"]});setNote("Ключ доступа добавлен. Теперь можно входить без кода.");}catch{setNote("Не удалось добавить ключ. Повторите вход по e-mail и попробуйте снова.");}finally{setBusy(false);}}
 async function linkVk(){setBusy(true);try{const {url}=await startVkLink();if(new URL(url).origin!=="https://id.vk.ru")throw Error("Invalid destination");window.location.assign(url);}catch{setNote("Для подключения VK сначала повторите вход по e-mail.");setBusy(false);}}
 async function removeKey(id:string){if(!window.confirm("Удалить этот ключ доступа? Вы сможете войти по e-mail."))return;setBusy(true);try{await revokeAccountPasskey(id);await queryClient.invalidateQueries({queryKey:["account-passkeys"]});setNote("Ключ доступа удалён.");}catch{setNote("Не удалось удалить ключ. Повторите вход по e-mail.");}finally{setBusy(false);}}
 if(!user)return null;
 return <MobileLayout title="Вход и безопасность"><div className="space-y-5">
  <div className="rounded-3xl border bg-white/80 p-5 space-y-3"><ShieldCheck className="h-7 w-7 text-primary"/><h2 className="text-xl font-bold">Ваш аккаунт</h2><p className="text-sm text-slate-600">{user.email||"Подтверждённая учётная запись"}</p><p className="text-sm text-slate-500">Способы входа связаны с одним аккаунтом. Займы и документы не меняются.</p></div>
  {methods.data?.passkey&&<section className="rounded-3xl border bg-white/80 p-5 space-y-3"><h2 className="font-bold text-lg">Ключи доступа</h2><p className="text-sm text-slate-600">Face ID, Touch ID или код устройства. Биометрические данные не передаются в Meloan.</p>
   {supportsAccountPasskeys()&&<Button className="rounded-full h-12 w-full gap-2" onClick={()=>void addKey()} disabled={busy}><Fingerprint className="h-5 w-5"/>Добавить ключ доступа</Button>}
   {keys.data?.map((key,i)=><div key={key.id} className="flex justify-between items-center py-2 gap-3"><div className="text-sm"><p>Ключ {i+1}</p><p className="text-xs text-slate-500">{new Date(key.createdAt).toLocaleDateString("ru-RU")}</p></div><Button variant="ghost" disabled={busy} className="text-red-600" onClick={()=>void removeKey(key.id)}>Удалить</Button></div>)}
   {!vk.data?.fresh&&<p className="text-xs text-slate-500">При необходимости повторите вход по e-mail для изменения способов доступа.</p>}
  </section>}
  {vk.data?.configured&&<section className="rounded-3xl border bg-white/80 p-5 space-y-3"><h2 className="font-bold text-lg">VK ID</h2><p className="text-sm text-slate-600">{vk.data.linked?"VK ID уже подключён к этому аккаунту.":"Подключите VK к текущему аккаунту после входа по e-mail."}</p>{!vk.data.linked&&<Button variant="outline" className="w-full rounded-full h-12" disabled={busy} onClick={()=>void linkVk()}>Подключить VK ID</Button>}</section>}
  {note&&<p role="status" className="rounded-2xl bg-sky-50 p-4 text-sm">{note}</p>}
  <Button className="w-full h-14 rounded-full" onClick={()=>go("/master/dashboard")}>Продолжить в кабинет</Button>
 </div></MobileLayout>;
}
