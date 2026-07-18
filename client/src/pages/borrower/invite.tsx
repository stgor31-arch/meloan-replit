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

  const { data: invitation, isLoading } = useQuery({
    queryKey: ["/api/invitations", token],
    queryFn: () => getInvitation(token!),
    enabled: !!token,
  });
  const loan = invitation?.loan;

  useEffect(() => {
    if (!token || !invitation) return;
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
      setLocation("/borrower/overview");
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
          <Button className="w-full" onClick={() => setLocation("/borrower/overview")}>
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
