import React from "react";
import { Copy, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { copyText } from "@/lib/clipboard";
import type { LoanInvitation } from "@/lib/api";

interface InvitationLoan {
  id: string;
  borrowerName: string;
  amount: number;
}

interface InvitationShareDialogProps {
  invitation: LoanInvitation | null;
  loan: InvitationLoan;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function InvitationShareDialog({
  invitation,
  loan,
  open,
  onOpenChange,
}: InvitationShareDialogProps) {
  const { toast } = useToast();

  if (!invitation) return null;

  const inviteUrl = `${window.location.origin}/invite/${invitation.token}`;
  const expiresAt = new Date(invitation.expiresAt).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const shareText = invitation.purpose === "agreement"
    ? `Приглашение в Meloan: заём на ${loan.amount.toLocaleString("ru-RU")} ₽ для ${loan.borrowerName}.`
    : `Доступ к займу в Meloan для ${loan.borrowerName}.`;
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(inviteUrl)}&text=${encodeURIComponent(shareText)}`;

  const copy = async (value: string, successTitle: string) => {
    try {
      await copyText(value);
      toast({ title: successTitle });
    } catch {
      toast({
        title: "Не удалось скопировать",
        description: "Выделите значение и скопируйте его вручную.",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-2rem)] rounded-3xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Приглашение готово</DialogTitle>
          <DialogDescription>
            Передайте заёмщику ссылку или шестизначный код. Они действуют до {expiresAt}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <section className="space-y-2 rounded-2xl bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase text-slate-500">Ссылка</p>
            <p className="break-all text-sm font-medium">{inviteUrl}</p>
            <Button
              className="w-full"
              variant="secondary"
              onClick={() => void copy(inviteUrl, "Ссылка скопирована")}
            >
              <Copy />
              Скопировать ссылку
            </Button>
          </section>

          <section className="space-y-2 rounded-2xl bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase text-slate-500">Код</p>
            <p className="font-mono text-3xl font-bold tracking-[0.25em]">
              {invitation.shortCode}
            </p>
            <Button
              className="w-full"
              variant="outline"
              onClick={() => void copy(invitation.shortCode, "Код скопирован")}
            >
              <Copy />
              Скопировать код
            </Button>
          </section>

          <Button asChild className="w-full" variant="outline">
            <a href={telegramHref} target="_blank" rel="noopener noreferrer">
              <Send />
              Отправить в Telegram
            </a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
