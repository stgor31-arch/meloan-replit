import React from "react";
import { MobileLayout } from "@/components/layout";
import { translations } from "@/lib/store";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRoute } from "wouter";
import { Calendar, Bell, Gavel, Star, PartyPopper, Loader2, TrendingDown, Timer, X } from "lucide-react";
import { useRef, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import {
  confirmPayment,
  closeLoan,
  createDisbursement,
  createLoanInvitation,
  getLoan,
  getPaymentRequests,
  getLoanTimeline,
  previewPayment,
  rateLoan,
  type LoanInvitation,
} from "@/lib/api";
import { findPayableScheduleItem, requiresPaymentStrategy } from "@shared/payment-schedule";
import { toLocalCalendarDate } from "@shared/calendar-date";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getLoanStatusPresentation } from "@/lib/loan-status";
import { InvitationShareDialog } from "@/components/loans/invitation-share-dialog";

type OverpaymentStrategy = "reduce_term" | "reduce_payment";

function getInvitationActionLabel(status: string): string | null {
  switch (status) {
    case "draft":
      return "Создать приглашение";
    case "change_requested":
    case "invitation_sent":
    case "invitation_viewed":
    case "awaiting_borrower_confirmation":
      return "Выпустить новую ссылку и код";
    case "active":
      return "Дать заёмщику доступ";
    case "overdue":
      return "Обновить доступ заёмщика";
    default:
      return null;
  }
}

interface StrategySheetProps {
  reqId: string;
  reqAmount: number;
  scheduledAmount: number;
  selectedStrategy?: OverpaymentStrategy;
  preview?: any;
  onPreview: (strategy: OverpaymentStrategy) => void;
  onConfirm: () => void;
  onClose: () => void;
  isPending: boolean;
}

function OverpaymentStrategySheet({ reqAmount, scheduledAmount, selectedStrategy, preview, onPreview, onConfirm, onClose, isPending }: StrategySheetProps) {
  const overpaid = reqAmount - scheduledAmount;
  const isIncreasedPayment = overpaid > 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm flex items-end"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="w-full max-w-md mx-auto bg-white rounded-t-[2rem] p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">
            {isIncreasedPayment ? `Увеличенный платёж: +${overpaid.toLocaleString()} ₽` : "Досрочный платёж"}
          </h3>
          <button onClick={onClose} aria-label="Закрыть выбор стратегии" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-gray-100" data-testid="button-close-strategy-sheet">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        <p className="text-sm text-muted-foreground">
          Заёмщик внёс <strong>{reqAmount.toLocaleString()} ₽</strong>{isIncreasedPayment && <>&nbsp;вместо планового <strong>{scheduledAmount.toLocaleString()} ₽</strong></>}.
          {" "}Как пересчитать график?
        </p>

        <div className="space-y-3">
          <button
            data-testid="button-strategy-reduce-term"
            disabled={isPending}
            onClick={() => onPreview("reduce_term")}
            className="w-full flex items-center gap-4 p-4 rounded-2xl border-2 border-primary bg-primary/5 hover:bg-primary/10 transition-colors text-left disabled:opacity-50"
          >
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Timer className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="font-bold text-primary">Сократить срок</p>
              <p className="text-xs text-muted-foreground mt-0.5">Ежемесячный платёж остаётся прежним, займ закроется раньше</p>
            </div>
          </button>

          <button
            data-testid="button-strategy-reduce-payment"
            disabled={isPending}
            onClick={() => onPreview("reduce_payment")}
            className="w-full flex items-center gap-4 p-4 rounded-2xl border-2 border-border hover:border-gray-300 hover:bg-gray-50 transition-colors text-left disabled:opacity-50"
          >
            <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center flex-shrink-0">
              <TrendingDown className="w-5 h-5 text-gray-500" />
            </div>
            <div>
              <p className="font-bold text-gray-800">Сократить платёж</p>
              <p className="text-xs text-muted-foreground mt-0.5">Срок займа не меняется, ежемесячная сумма уменьшится</p>
            </div>
          </button>
        </div>

        {preview && <div className="rounded-2xl bg-slate-50 p-4 text-sm space-y-2"><h4 className="font-bold">Предварительный расчёт</h4><div className="grid grid-cols-2 gap-2"><span>Срок: {preview.oldTerm} → <strong>{preview.newTerm}</strong></span><span>Платёж: {preview.oldRegularPayment.toLocaleString()} → <strong>{preview.newRegularPayment.toLocaleString()} ₽</strong></span><span className="col-span-2">Экономия процентов: <strong>{preview.interestSavings.toLocaleString()} ₽</strong></span></div><Button className="w-full" disabled={!selectedStrategy || isPending} onClick={onConfirm}>Подтвердить платёж и новый график</Button></div>}

        {isPending && (
          <div className="flex justify-center pt-2">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

export default function MasterLoanDetails() {
  const [, params] = useRoute("/master/loan/:id");
  const loanId = params?.id;
  const { toast } = useToast();
  const [invitation, setInvitation] = useState<LoanInvitation | null>(null);
  const [isInvitationDialogOpen, setIsInvitationDialogOpen] = useState(false);
  const invitationRequestInFlight = useRef(false);
  const [hoverRating, setHoverRating] = useState(0);
  const [strategySheet, setStrategySheet] = useState<{ reqId: string; reqAmount: number; scheduledAmount: number; paidAt: string; strategy?: OverpaymentStrategy; preview?: any } | null>(null);
  const [confirmedAmounts, setConfirmedAmounts] = useState<Record<string, string>>({});
  const [disbursementMethod, setDisbursementMethod] = useState("СБП");
  const [disbursementReference, setDisbursementReference] = useState("");
  const t = translations;

  const { data: loan, isLoading } = useQuery({
    queryKey: ["/api/loans", loanId],
    queryFn: () => getLoan(loanId!),
    enabled: !!loanId,
    refetchInterval: 5000,
  });

  const { data: allRequests = [] } = useQuery({
    queryKey: ["/api/payment-requests", loanId],
    queryFn: () => getPaymentRequests(loanId!),
    enabled: !!loanId,
    refetchInterval: 5000,
  });
  const { data: timeline = [] } = useQuery({ queryKey: ["/api/loans", loanId, "timeline"], queryFn: () => getLoanTimeline(loanId!), enabled: !!loanId });

  const confirmMutation = useMutation({
    mutationFn: ({ requestId, amount, paidAt, strategy }: { requestId: string; amount: number; paidAt: string; strategy?: OverpaymentStrategy }) =>
      confirmPayment(requestId, { amountMinor: amount, paidAt, strategy }),
    onSuccess: () => {
      setStrategySheet(null);
      queryClient.invalidateQueries({ queryKey: ["/api/loans", loanId] });
      queryClient.invalidateQueries({ queryKey: ["/api/payment-requests", loanId] });
      queryClient.invalidateQueries({ queryKey: ["/api/loans"] });
      toast({ title: "Платёж подтверждён", description: "График платежей пересчитан" });
    },
    onError: (error: any) => {
      toast({ title: "Ошибка", description: error.message, variant: "destructive" });
    },
  });

  const previewMutation = useMutation({
    mutationFn: ({ requestId, amount, paidAt, strategy }: { requestId: string; amount: number; paidAt: string; strategy: OverpaymentStrategy }) => previewPayment(requestId, { amountMinor: amount, paidAt, strategy }),
    onSuccess: (preview, variables) => setStrategySheet((current) => current ? { ...current, strategy: variables.strategy, preview } : current),
    onError: () => toast({ title: "Не удалось построить расчёт", variant: "destructive" }),
  });
  const closeMutation = useMutation({ mutationFn: () => closeLoan(loanId!), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/loans", loanId] }); queryClient.invalidateQueries({ queryKey: ["/api/loans", loanId, "timeline"] }); toast({ title: "Займ закрыт", description: "Итоговая история сохранена." }); }, onError: () => toast({ title: "Займ пока нельзя закрыть", description: "Проверьте остаток и незавершённые операции.", variant: "destructive" }) });

  const rateMutation = useMutation({
    mutationFn: (stars: number) => rateLoan(loanId!, "borrower", stars),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/loans", loanId] });
      toast({ title: t.rating_saved });
    },
    onError: (error: any) => {
      toast({ title: "Ошибка", description: error.message, variant: "destructive" });
    },
  });

  const disbursementMutation = useMutation({
    mutationFn: () => createDisbursement(loanId!, {
      amount: loan.amount,
      method: disbursementMethod,
      reference: disbursementReference,
      disbursedAt: new Date().toISOString(),
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/loans", loanId] });
      toast({ title: "Выдача зафиксирована", description: "Ожидаем подтверждение получения заёмщиком." });
    },
    onError: () => toast({ title: "Не удалось зафиксировать выдачу", variant: "destructive" }),
  });

  const invitationMutation = useMutation({
    mutationFn: () => createLoanInvitation(loanId!),
    onSuccess: (createdInvitation) => {
      setInvitation(createdInvitation);
      setIsInvitationDialogOpen(true);
      queryClient.invalidateQueries({ queryKey: ["/api/loans", loanId] });
    },
    onError: (error: Error) => {
      toast({
        title: "Не удалось выпустить приглашение",
        description: error.message,
        variant: "destructive",
      });
    },
    onSettled: () => {
      invitationRequestInFlight.current = false;
    },
  });

  if (isLoading || !loan) {
    return (
      <MobileLayout title={t.loan_details} showBack>
        <div className="flex items-center justify-center h-[50vh]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </MobileLayout>
    );
  }

  const relevantRequests = allRequests.filter((r: any) => r.status === "pending");
  const nextScheduledItem = findPayableScheduleItem<any>(loan.schedule);
  const statusPresentation = getLoanStatusPresentation(loan.status);
  const invitationActionLabel = getInvitationActionLabel(loan.status);
  const invitationActionDescription = loan.status === "draft"
    ? "После создания вы получите ссылку и шестизначный код для заёмщика."
    : "Будет создана новая ссылка и код; прежнее приглашение перестанет действовать";

  const createInvitation = () => {
    if (invitationRequestInFlight.current) return;
    invitationRequestInFlight.current = true;
    invitationMutation.mutate();
  };

  const handleConfirmClick = (req: any) => {
    const confirmedAmount = Number(confirmedAmounts[req.id] ?? req.amount);
    const scheduledAmount = nextScheduledItem?.amount ?? 0;
    const paidAt = toLocalCalendarDate();
    const needsStrategy = nextScheduledItem && requiresPaymentStrategy({
      frequency: loan.frequency,
      paymentAmount: confirmedAmount,
      scheduledAmount,
      paidAt,
      scheduledAt: nextScheduledItem.date,
    });

    if (needsStrategy) {
      setStrategySheet({ reqId: req.id, reqAmount: confirmedAmount, scheduledAmount, paidAt });
    } else {
      confirmMutation.mutate({ requestId: req.id, amount: confirmedAmount, paidAt });
    }
  };

  return (
    <MobileLayout title={t.loan_details} showBack>
      <div className="space-y-6">
        {loan.remainingAmount === 0 && loan.status !== "closed" && <Card className="rounded-2xl border-2 border-emerald-200 bg-emerald-50"><CardContent className="space-y-3 p-5"><h3 className="font-semibold">Остаток погашен</h3><p className="text-sm text-slate-600">Проверьте историю и подтвердите отсутствие задолженности.</p><Button className="w-full" disabled={closeMutation.isPending} onClick={() => closeMutation.mutate()}>{closeMutation.isPending ? "Закрываем…" : "Подтвердить закрытие займа"}</Button></CardContent></Card>}
        {loan.status === "terms_confirmed" && (
          <Card className="rounded-2xl border-2 border-blue-200 bg-blue-50">
            <CardContent className="space-y-4 p-5">
              <div><h3 className="font-semibold">Заёмщик подтвердил условия</h3><p className="mt-1 text-sm text-slate-600">После фактического перевода зафиксируйте выдачу. Займ станет активным только после подтверждения получения.</p></div>
              <div className="space-y-3">
                <Input value={disbursementMethod} onChange={(event) => setDisbursementMethod(event.target.value)} placeholder="Способ выдачи" />
                <Input value={disbursementReference} onChange={(event) => setDisbursementReference(event.target.value)} placeholder="Номер операции или комментарий" />
              </div>
              <Button className="w-full" disabled={!disbursementMethod.trim() || disbursementMutation.isPending} onClick={() => disbursementMutation.mutate()}>
                {disbursementMutation.isPending ? "Сохраняем…" : `Зафиксировать выдачу ${loan.amount.toLocaleString("ru-RU")} ₽`}
              </Button>
            </CardContent>
          </Card>
        )}
        {loan.status === "awaiting_receipt_confirmation" && (
          <Card className="rounded-2xl border-amber-200 bg-amber-50"><CardContent className="p-5"><h3 className="font-semibold">Ожидаем подтверждение получения</h3><p className="mt-1 text-sm text-slate-600">Заёмщик должен подтвердить поступление денег в своём кабинете.</p></CardContent></Card>
        )}
        {loan.status === "closed" && (
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-green-50 border-2 border-green-200 rounded-3xl p-6 text-center space-y-4"
            >
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                    <PartyPopper className="w-8 h-8 text-green-600" />
                </div>
                <h3 className="text-xl font-bold text-green-800">{t.loan_closed}</h3>
                <p className="text-sm text-green-700/80">{t.congrats_lender}</p>

                <div className="pt-4 border-t border-green-200 mt-4">
                    <p className="text-sm font-semibold mb-3">{t.rate_borrower}</p>
                    <div className="flex justify-center gap-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                            <button
                                key={star}
                                aria-label={`Оценить заёмщика на ${star}`}
                                data-testid={`button-rate-${star}`}
                                onMouseEnter={() => setHoverRating(star)}
                                onMouseLeave={() => setHoverRating(0)}
                                onClick={() => rateMutation.mutate(star)}
                                className="flex h-11 w-11 items-center justify-center rounded-full transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-90"
                            >
                                <Star
                                    className={cn(
                                        "w-8 h-8",
                                        (hoverRating || loan.borrowerRating || 0) >= star
                                            ? "fill-yellow-400 text-yellow-400"
                                            : "text-gray-300"
                                    )}
                                />
                            </button>
                        ))}
                    </div>
                </div>
            </motion.div>
        )}

        {relevantRequests.map((req: any) => {
          const scheduledAmount = nextScheduledItem?.amount ?? 0;
          const confirmedAmount = Number(confirmedAmounts[req.id] ?? req.amount);
          const isOverpayment = confirmedAmount > scheduledAmount && scheduledAmount > 0 && loan.frequency !== "once";

          return (
            <Card key={req.id} className={cn(
              "border-2 rounded-2xl",
              isOverpayment
                ? "border-orange-400 bg-orange-50 animate-pulse"
                : "border-primary bg-primary/5 animate-pulse"
            )}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <Bell className={cn("w-5 h-5", isOverpayment ? "text-orange-500" : "text-primary")} />
                    <div>
                      <p className={cn("text-xs font-bold uppercase", isOverpayment ? "text-orange-600" : "text-primary")}>
                        {isOverpayment ? "Переплата!" : t.payment_confirmation}
                      </p>
                      <p className="text-lg font-bold">{req.amount.toLocaleString()} ₽</p>
                    </div>
                  </div>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        data-testid={`button-confirm-${req.id}`}
                        size="sm"
                        onClick={() => handleConfirmClick(req)}
                        className={cn(
                          "rounded-xl shadow-lg",
                          isOverpayment && "bg-orange-500 hover:bg-orange-600"
                        )}
                        disabled={confirmMutation.isPending || confirmedAmount <= 0}
                      >
                        {confirmMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : t.confirm}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      {isOverpayment
                        ? "Выберите способ пересчёта графика"
                        : "Подтвердить получение платежа от заемщика"}
                    </TooltipContent>
                  </Tooltip>
                </div>
                <div className="mb-3"><label className="mb-1 block text-xs font-medium text-slate-600">Фактически получено, ₽</label><Input type="number" min="1" value={confirmedAmounts[req.id] ?? String(req.amount)} onChange={(event) => setConfirmedAmounts((current) => ({ ...current, [req.id]: event.target.value }))} /></div>
                {isOverpayment && (
                  <p className="text-xs text-orange-600/80 bg-orange-100 rounded-xl px-3 py-1.5">
                    Плановый платёж: {scheduledAmount.toLocaleString()} ₽ · Переплата: +{(confirmedAmount - scheduledAmount).toLocaleString()} ₽
                  </p>
                )}
              </CardContent>
            </Card>
          );
        })}

        <Card className="rounded-3xl border-none shadow-lg overflow-hidden">
          <div className="bg-primary p-6 text-white text-center">
             <p className="text-white/80 text-sm">{t.remaining_amount}</p>
             <h2 className="text-3xl font-bold mt-1" data-testid="text-remaining">
                {new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(loan.remainingAmount || 0)}
             </h2>
             <Badge className={cn("mt-4 border-none text-white backdrop-blur-sm", loan.status === "closed" ? "bg-green-500/50" : "bg-white/20")}>
                {statusPresentation.label}
             </Badge>
          </div>
          <CardContent className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <p className="text-xs text-muted-foreground uppercase">{t.amount}</p>
                    <p className="font-semibold">{loan.amount.toLocaleString()} ₽</p>
                </div>
                <div>
                    <p className="text-xs text-muted-foreground uppercase">{t.rate}</p>
                    <p className="font-semibold">{Number(loan.ratePercent)}%</p>
                </div>
                <div>
                    <p className="text-xs text-muted-foreground uppercase">{t.monthly_payment}</p>
                    <p className="font-semibold">{loan.monthlyPayment.toLocaleString()} ₽</p>
                </div>
                <div>
                    <p className="text-xs text-muted-foreground uppercase">{t.total_repayment}</p>
                    <p className="font-semibold">{loan.totalRepayment.toLocaleString()} ₽</p>
                </div>
            </div>

            <div className="pt-4 border-t border-dashed">
                <p className="text-xs text-muted-foreground uppercase mb-2">{t.borrower_details}</p>
                <p className="font-bold">{loan.borrowerName}</p>
                <p className="text-sm text-muted-foreground">{loan.borrowerContact}</p>
            </div>

            {loan.status !== "closed" && (
                <div className="space-y-2 pt-2">
                    {invitationActionLabel && (
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">
                          {invitationActionDescription}
                        </p>
                        <Button
                          className="w-full rounded-2xl"
                          disabled={invitationMutation.isPending}
                          onClick={createInvitation}
                          data-testid="button-create-invitation"
                        >
                          {invitationMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                          {invitationActionLabel}
                        </Button>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                        <Button variant="outline" className="rounded-2xl gap-2 border-orange-200 text-orange-600" onClick={() => toast({ title: "Доступно в Expert" })}>
                            <Gavel className="h-4 w-4" />
                            Претензия
                        </Button>
                    </div>
                </div>
            )}
          </CardContent>
        </Card>

        <div>
            <h3 className="font-display font-semibold text-lg mb-4 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-muted-foreground" />
                {t.schedule}
            </h3>
            <div className="space-y-3">
                {(loan.schedule || []).map((item: any, i: number) => (
                    <div key={item.id || i} className="p-4 bg-white rounded-2xl border border-border/50 shadow-sm" data-testid={`schedule-item-${i}`}>
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className={cn(
                                    "w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm",
                                    item.status === "paid" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                                )}>
                                    {item.status === "paid" ? "✓" : i + 1}
                                </div>
                                <div>
                                    <p className="font-semibold">{t.payment_number} #{i + 1}</p>
                                    <p className="text-xs text-muted-foreground">
                                        {item.status === "paid" && item.paidDate
                                            ? `Оплачено: ${new Date(item.paidDate).toLocaleDateString('ru-RU')}`
                                            : new Date(item.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })}
                                    </p>
                                </div>
                            </div>
                            <div className="text-right">
                                <p className="font-bold text-lg">{item.amount.toLocaleString()} ₽</p>
                                {item.status === "paid" && item.paidAmount && item.paidAmount !== item.amount && (
                                  <p className="text-xs text-orange-500 font-medium">факт: {item.paidAmount.toLocaleString()} ₽</p>
                                )}
                            </div>
                        </div>
                        <div className="mt-2 pt-2 border-t border-dashed border-gray-100 flex justify-between text-xs text-muted-foreground">
                            <span>Основной долг: <span className="font-semibold text-gray-700">{(item.principalPart || 0).toLocaleString()} ₽</span></span>
                            <span>Проценты: <span className="font-semibold text-orange-600">{(item.interestPart || 0).toLocaleString()} ₽</span></span>
                        </div>
                        {item.remainingAfter !== undefined && item.remainingAfter !== null && (
                            <div className="mt-1 text-[10px] text-muted-foreground text-right">
                                Остаток: {item.remainingAfter.toLocaleString()} ₽
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
        {timeline.length > 0 && <section className="space-y-3"><h3 className="text-lg font-semibold">История займа</h3>{timeline.map((event: any) => <div key={event.id} className="rounded-xl border bg-white p-3 text-sm"><strong>{event.type === "payment_confirmed" ? "Платёж подтверждён" : event.type === "loan_closed" ? "Займ закрыт" : event.type === "loan_overdue" ? "Зафиксирована просрочка" : event.type === "discrepancy_reported" ? "Сообщено о расхождении" : "Событие займа"}</strong><p className="text-xs text-slate-500">{new Date(event.createdAt).toLocaleString("ru-RU")}</p></div>)}</section>}
      </div>

      <InvitationShareDialog
        invitation={invitation}
        loan={loan}
        open={isInvitationDialogOpen}
        onOpenChange={setIsInvitationDialogOpen}
      />

      <AnimatePresence>
        {strategySheet && (
          <OverpaymentStrategySheet
            reqId={strategySheet.reqId}
            reqAmount={strategySheet.reqAmount}
            scheduledAmount={strategySheet.scheduledAmount}
            selectedStrategy={strategySheet.strategy}
            preview={strategySheet.preview}
            onPreview={(strategy) => previewMutation.mutate({ requestId: strategySheet.reqId, amount: strategySheet.reqAmount, paidAt: strategySheet.paidAt, strategy })}
            onConfirm={() => confirmMutation.mutate({ requestId: strategySheet.reqId, amount: strategySheet.reqAmount, paidAt: strategySheet.paidAt, strategy: strategySheet.strategy })}
            onClose={() => setStrategySheet(null)}
            isPending={confirmMutation.isPending || previewMutation.isPending}
          />
        )}
      </AnimatePresence>
    </MobileLayout>
  );
}
