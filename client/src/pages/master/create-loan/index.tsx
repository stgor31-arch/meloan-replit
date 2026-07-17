import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, Loader2, Send } from "lucide-react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { MobileLayout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  createLoan as createLoanRequest,
  createLoanInvitation,
  getMyProfile,
  requestLoanQuote,
} from "@/lib/api";
import {
  clearLocalLoanDraft,
  loadLocalLoanDraft,
  saveLocalLoanDraft,
} from "@/lib/draft-storage";
import { BorrowerStep } from "./borrower-step";
import { TermsStep } from "./terms-step";
import { QuoteStep } from "./quote-step";
import { ScheduleStep } from "./schedule-step";
import { ReviewStep } from "./review-step";
import type {
  CreateLoanWizardData,
  CreateLoanCommand,
  LoanQuote,
  LoanQuoteRequest,
} from "./types";

type WizardStep = "borrower" | "terms" | "quote" | "schedule" | "review";

const STEP_ORDER: WizardStep[] = [
  "borrower",
  "terms",
  "quote",
  "schedule",
  "review",
];

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function CreateLoanWizard({
  lenderProfileId,
  requestQuote,
  createLoan,
  createInvitation,
}: {
  lenderProfileId: string;
  requestQuote: (terms: LoanQuoteRequest) => Promise<LoanQuote>;
  createLoan: (data: CreateLoanCommand, idempotencyKey: string) => Promise<any>;
  createInvitation: (loanId: string) => Promise<{
    token: string;
    shortCode: string;
    expiresAt: string;
  }>;
}) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<WizardStep>("borrower");
  const [data, setData] = useState<CreateLoanWizardData>(() =>
    loadLocalLoanDraft(lenderProfileId) ?? {
      borrowerName: "",
      borrowerContact: "+7",
      borrowerNote: "",
      terms: {
        amount: 100_000,
        termMonths: 12,
        annualRatePercent: "20",
        frequency: "monthly",
        startDate: today(),
      },
    },
  );
  const [quote, setQuote] = useState<LoanQuote | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [createdInvitation, setCreatedInvitation] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const idempotencyKey = useRef(crypto.randomUUID());

  useEffect(() => {
    saveLocalLoanDraft(data, lenderProfileId);
  }, [data, lenderProfileId]);

  useEffect(() => {
    const preserveDraft = () => saveLocalLoanDraft(data, lenderProfileId);
    window.addEventListener("meloan:preserve-draft", preserveDraft);
    return () => window.removeEventListener("meloan:preserve-draft", preserveDraft);
  }, [data, lenderProfileId]);

  const stepIndex = STEP_ORDER.indexOf(step);

  const continueFromBorrower = () => {
    if (!data.borrowerName.trim() || data.borrowerContact.replace(/\D/g, "").length < 10) {
      toast({
        title: "Проверьте данные заёмщика",
        description: "Укажите ФИО и корректный номер телефона.",
        variant: "destructive",
      });
      return;
    }
    setStep("terms");
  };

  const calculate = async () => {
    setIsLoading(true);
    try {
      const result = await requestQuote(data.terms);
      setQuote(result);
      setStep("quote");
    } catch (error) {
      toast({
        title: "Не удалось рассчитать займ",
        description: error instanceof Error ? error.message : "Проверьте условия.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const submit = async () => {
    if (!quote || !accepted) return;
    setIsLoading(true);
    try {
      const loan = await createLoan(
        {
          lenderProfileId,
          borrowerName: data.borrowerName,
          borrowerContact: data.borrowerContact,
          amount: quote.amount,
          termMonths: quote.termMonths,
          ratePercent: Number(quote.annualRatePercent),
          startDate: data.terms.startDate,
          frequency: quote.frequency,
        },
        idempotencyKey.current,
      );
      const invitation = await createInvitation(loan.id);
      clearLocalLoanDraft(lenderProfileId);
      setCreatedInvitation({ ...invitation, loanId: loan.id });
    } catch (error) {
      toast({
        title: "Не удалось создать займ",
        description: error instanceof Error ? error.message : "Попробуйте ещё раз.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (createdInvitation) {
    const inviteLink = `${window.location.origin}/invite/${createdInvitation.token}`;
    const shareText = `Приглашение в Meloan: ${data.borrowerName}, проверьте условия займа.`;
    return (
      <section className="space-y-5 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
          <Check className="h-8 w-8 text-emerald-600" />
        </div>
        <h2 className="text-2xl font-semibold">Приглашение готово</h2>
        <p className="text-sm leading-6 text-slate-600">
          Отправьте ссылку заёмщику. Займ начнёт действовать только после
          подтверждения необходимых шагов.
        </p>
        <Button
          className="min-h-12 w-full gap-2"
          onClick={() =>
            window.open(
              `https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${encodeURIComponent(shareText)}`,
              "_blank",
            )
          }
        >
          <Send className="h-5 w-5" />
          Отправить через Telegram
        </Button>
        <Button
          variant="outline"
          className="min-h-12 w-full gap-2"
          onClick={async () => {
            await navigator.clipboard.writeText(inviteLink);
            setCopied(true);
          }}
        >
          {copied ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
          {copied ? "Ссылка скопирована" : "Скопировать ссылку"}
        </Button>
        <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
          Резервный код: <strong>{createdInvitation.shortCode}</strong>
        </p>
        <Button
          variant="ghost"
          className="min-h-11 w-full"
          onClick={() => setLocation("/master/dashboard")}
        >
          Вернуться к займам
        </Button>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-2" aria-label={`Шаг ${stepIndex + 1} из 5`}>
        {STEP_ORDER.map((item, index) => (
          <span
            key={item}
            className={`h-1.5 flex-1 rounded-full ${
              index <= stepIndex ? "bg-primary" : "bg-slate-200"
            }`}
          />
        ))}
      </div>

      {step === "borrower" ? (
        <BorrowerStep
          name={data.borrowerName}
          phone={data.borrowerContact}
          note={data.borrowerNote}
          onChange={(patch) => setData((current) => ({ ...current, ...patch }))}
        />
      ) : null}
      {step === "terms" ? (
        <TermsStep
          terms={data.terms}
          onChange={(patch) =>
            setData((current) => ({
              ...current,
              terms: { ...current.terms, ...patch },
            }))
          }
        />
      ) : null}
      {step === "quote" && quote ? <QuoteStep quote={quote} /> : null}
      {step === "schedule" && quote ? <ScheduleStep quote={quote} /> : null}
      {step === "review" && quote ? (
        <ReviewStep
          data={data}
          quote={quote}
          accepted={accepted}
          onAcceptedChange={setAccepted}
        />
      ) : null}

      <div className="flex gap-3">
        {stepIndex > 0 ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-12 flex-1"
            onClick={() => setStep(STEP_ORDER[stepIndex - 1])}
          >
            Назад
          </Button>
        ) : null}

        {step === "borrower" ? (
          <Button className="min-h-12 flex-1" onClick={continueFromBorrower}>
            Продолжить
          </Button>
        ) : null}
        {step === "terms" ? (
          <Button
            className="min-h-12 flex-1"
            disabled={isLoading}
            onClick={() => void calculate()}
          >
            {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Рассчитать займ
          </Button>
        ) : null}
        {step === "quote" ? (
          <Button
            className="min-h-12 flex-1"
            onClick={() => setStep("schedule")}
          >
            Посмотреть график платежей
          </Button>
        ) : null}
        {step === "schedule" ? (
          <Button
            className="min-h-12 flex-1"
            onClick={() => setStep("review")}
          >
            Проверить условия
          </Button>
        ) : null}
        {step === "review" ? (
          <Button
            className="min-h-12 flex-1"
            disabled={!accepted || isLoading}
            onClick={() => void submit()}
          >
            {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Создать приглашение
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export default function MasterCreateLoanPage() {
  const { data: profile, isLoading } = useQuery({
    queryKey: ["/api/my-profile"],
    queryFn: getMyProfile,
  });

  if (isLoading) {
    return (
      <MobileLayout title="Новый заём" showBack>
        <div className="flex h-[50vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </MobileLayout>
    );
  }

  if (!profile) {
    return (
      <MobileLayout title="Новый заём" showBack>
        <section className="rounded-2xl border border-blue-100 bg-blue-50 p-5">
          <h2 className="text-lg font-semibold">Сначала заполните профиль</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Данные кредитора нужны для документов займа.
          </p>
          <Button
            className="mt-4 min-h-11"
            onClick={() => window.location.assign("/master/profile")}
          >
            Заполнить профиль
          </Button>
        </section>
      </MobileLayout>
    );
  }

  return (
    <MobileLayout title="Новый заём" showBack>
      <CreateLoanWizard
        lenderProfileId={profile.id}
        requestQuote={requestLoanQuote}
        createLoan={createLoanRequest}
        createInvitation={createLoanInvitation}
      />
    </MobileLayout>
  );
}
