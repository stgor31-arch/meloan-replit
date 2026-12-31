import React from "react";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useLocation, useRoute } from "wouter";
import { MobileLayout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  acceptInvitationTerms,
  getInvitation,
  markInvitationViewed,
  rejectInvitation,
  requestInvitationChange,
} from "@/lib/api";
import { useStore } from "@/lib/store";
import { verifyInvitationDevice } from "@/lib/borrower-device-api";
import { logout } from "@/lib/auth-session";
import { AccessTitle } from "@/components/brand/borrower-access-presentation";
import { Input, PhoneInput } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InvitationTermsStep } from "./invite/terms";
import { InvitationScheduleStep } from "./invite/schedule";
import { InvitationDocumentsStep } from "./invite/documents";
import { InvitationConfirmationStep } from "./invite/confirmation";

type Step = "terms" | "schedule" | "documents" | "confirmation";

export default function BorrowerInvite() {
  const [, params] = useRoute("/invite/:token");
  const token = params?.token;
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { setCurrentBorrowerLoanId, setCurrentUser } = useStore();
  const [step, setStep] = useState<Step>("terms");
  const [acceptedDocumentIds, setAcceptedDocumentIds] = useState<string[]>([]);
  const [phone,setPhone]=useState("+7"),[code,setCode]=useState(""),[verifying,setVerifying]=useState(false),[verificationError,setVerificationError]=useState("");

  const { data: invitation, isLoading, refetch } = useQuery({
    queryKey: ["/api/invitations", token],
    queryFn: () => getInvitation(token!),
    enabled: !!token,
  });
  const loan = invitation?.loan;

  useEffect(() => {
    if (!token || !invitation || invitation.requiresVerification || !invitation.loan) return;
    void markInvitationViewed(token);
    if (invitation.purpose === "loan_access" && invitation.loan?.id) {
      setCurrentBorrowerLoanId(invitation.loan.id);
      setCurrentUser("borrower");
    }
  }, [token, invitation, setCurrentBorrowerLoanId, setCurrentUser]);

  const acceptMutation = useMutation({
    mutationFn: (borrower: { borrowerPassport: string; borrowerAddress: string }) =>
      acceptInvitationTerms(token!, {
        loanVersionId: loan.loanVersion.id,
        acceptedDocumentVersionIds: acceptedDocumentIds,
        ...borrower,
      }),
    onSuccess: () => {
      setCurrentBorrowerLoanId(loan.id);
      setCurrentUser("borrower");
      toast({
        title: "Условия подтверждены",
        description: "Ожидайте, пока кредитор зафиксирует выдачу денег.",
      });
      setLocation(invitation?.rememberedDevicesEnabled?"/borrower/device/setup":"/borrower/overview");
    },
    onError: () =>
      toast({
        title: "Не удалось подтвердить условия",
        description: "Обновите приглашение или свяжитесь с кредитором.",
        variant: "destructive",
      }),
  });

  if (isLoading) {
    return <MobileLayout><div className="flex h-[55vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div></MobileLayout>;
  }
  if (invitation?.requiresSignOut) return <MobileLayout title="Приглашение Meloan"><div className="mx-auto max-w-sm py-12 space-y-6"><AccessTitle title="Вы вошли как кредитор">Для защищённого входа заёмщика сначала выйдите из кабинета кредитора и повторно откройте приглашение.</AccessTitle><Button className="w-full h-14 rounded-full" onClick={()=>void logout(setLocation)}>Выйти из кабинета кредитора</Button></div></MobileLayout>;
  if (invitation?.requiresVerification) {
    return <MobileLayout title="Приглашение Meloan"><div className="mx-auto max-w-sm py-9 space-y-6">
      <AccessTitle title="Подтвердите приглашение">Введите номер телефона и одноразовый код из сообщения кредитора. Это нужно только при первом подключении или восстановлении доступа.</AccessTitle>
      <form className="space-y-4" onSubmit={async(e)=>{e.preventDefault();setVerifying(true);setVerificationError("");try{await verifyInvitationDevice(token!,phone,code);setCode("");await refetch();}catch{setVerificationError("Не удалось подтвердить код. Проверьте номер и код из приглашения.");}finally{setVerifying(false);}}}>
      <div className="space-y-2"><Label htmlFor="verify-phone">Телефон</Label><PhoneInput id="verify-phone" className="h-14 rounded-2xl" value={phone} onChange={e=>setPhone(e.target.value)}/></div>
      <div className="space-y-2"><Label htmlFor="verify-code">Код приглашения</Label><Input id="verify-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,6))} className="h-14 rounded-2xl text-center text-2xl tracking-[.45em]"/></div>
      <Button type="submit" className="w-full h-14 rounded-full" disabled={verifying||code.length!==6}>{verifying?"Проверяем…":"Продолжить"}</Button>
      </form>{verificationError&&<p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{verificationError}</p>}
    </div></MobileLayout>;
  }
  if (!loan) {
    return (
      <MobileLayout title="Приглашение недоступно">
        <section className="space-y-4 py-16 text-center"><p className="text-sm text-slate-600">Ссылка недействительна, истекла или была отозвана.</p><Button onClick={() => setLocation("/")}>На главную</Button></section>
      </MobileLayout>
    );
  }

  if (invitation.purpose === "loan_access") {
    return (
      <MobileLayout title="Доступ к займу">
        <section className="space-y-5 py-16 text-center">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold">Доступ к займу открыт</h1>
            <p className="text-sm text-slate-600">
              Займ добавлен в кабинет заёмщика. Условия повторно подтверждать не нужно.
            </p>
          </div>
          <Button className="w-full" onClick={() => setLocation(invitation?.rememberedDevicesEnabled?"/borrower/device/setup":"/borrower/overview")}>
            Открыть займ
          </Button>
        </section>
      </MobileLayout>
    );
  }

  const requestChange = async () => {
    const reason = window.prompt("Что нужно изменить в условиях?");
    if (!reason?.trim()) return;
    await requestInvitationChange(token!, reason);
    toast({ title: "Запрос отправлен", description: "Старое приглашение больше не действует." });
    setLocation("/");
  };
  const reject = async () => {
    if (!window.confirm("Отказаться от этого предложения займа?")) return;
    await rejectInvitation(token!);
    setLocation("/");
  };

  return (
    <MobileLayout>
      <div className="mx-auto max-w-md py-4">
        {step === "terms" && <InvitationTermsStep loan={loan} onContinue={() => setStep("schedule")} onRequestChange={() => void requestChange()} onReject={() => void reject()} />}
        {step === "schedule" && <InvitationScheduleStep schedule={loan.schedule ?? []} onBack={() => setStep("terms")} onContinue={() => setStep("documents")} />}
        {step === "documents" && <InvitationDocumentsStep documents={loan.documents ?? []} acceptedIds={acceptedDocumentIds} onAcceptedIdsChange={setAcceptedDocumentIds} onBack={() => setStep("schedule")} onContinue={() => setStep("confirmation")} />}
        {step === "confirmation" && <InvitationConfirmationStep borrowerName={loan.borrowerName} isPending={acceptMutation.isPending} onBack={() => setStep("documents")} onAccept={(data) => acceptMutation.mutate(data)} />}
      </div>
    </MobileLayout>
  );
}
