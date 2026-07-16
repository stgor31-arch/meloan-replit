import React, { useState } from "react";
import { useLocation } from "wouter";
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  FileCheck2,
  HandCoins,
  History,
  LogOut,
  ShieldCheck,
  WalletCards,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { logout } from "@/lib/auth-session";
import { useStore } from "@/lib/store";

const TRUST_ITEMS = [
  {
    icon: Calculator,
    title: "Расчёт до подтверждения",
    text: "Сумма платежа, переплата и график видны заранее.",
  },
  {
    icon: WalletCards,
    title: "Единый график для обеих сторон",
    text: "Кредитор и заёмщик видят одинаковые суммы и даты.",
  },
  {
    icon: History,
    title: "История подтверждённых платежей",
    text: "Каждая подтверждённая операция остаётся в истории займа.",
  },
] as const;

const STEPS = [
  "Кредитор задаёт условия и проверяет расчёт.",
  "Заёмщик открывает приглашение и подтверждает условия.",
  "Обе стороны отслеживают график и историю платежей.",
] as const;

export default function Welcome() {
  const [, setLocation] = useLocation();
  const { setCurrentUser } = useStore();
  const { user, isAuthenticated } = useAuth();
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  const handleLender = () => {
    if (!isAuthenticated) {
      setLocation("/login");
      return;
    }

    setCurrentUser("master");
    setLocation("/master/dashboard");
  };

  const handleBorrower = () => {
    setCurrentUser("borrower");
    setLocation("/borrower/login");
  };

  return (
    <div className="mx-auto min-h-screen max-w-md bg-white">
      <header className="flex items-center justify-between px-5 py-5">
        <div className="flex items-center gap-3">
          <img src="/logo-shield.png" alt="" className="h-11 w-11" />
          <div>
            <p className="text-2xl font-bold tracking-tight text-primary">
              Meloan
            </p>
            <p className="text-xs text-slate-500">simple agreements</p>
          </div>
        </div>

        {isAuthenticated ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Выйти"
            onClick={() => void logout(setLocation)}
          >
            <LogOut className="h-5 w-5" />
          </Button>
        ) : null}
      </header>

      <main className="px-5 pb-12">
        <section className="pt-8">
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
            <ShieldCheck className="h-4 w-4" />
            Понятные договорённости между людьми
          </div>

          <h1 className="mt-5 text-4xl font-bold leading-tight text-slate-950">
            Частные займы с понятными условиями и историей платежей
          </h1>
          <p className="mt-4 text-base leading-7 text-slate-600">
            Создайте условия займа, сформируйте график и зафиксируйте
            договорённости между сторонами.
          </p>
        </section>

        <section aria-label="Преимущества Meloan" className="mt-8 space-y-3">
          {TRUST_ITEMS.map(({ icon: Icon, title, text }) => (
            <div
              key={title}
              className="flex gap-3 rounded-2xl border border-slate-200 p-4"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50">
                <Icon className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-950">
                  {title}
                </h2>
                <p className="mt-1 text-sm leading-5 text-slate-600">{text}</p>
              </div>
            </div>
          ))}
        </section>

        <section aria-label="Выберите роль" className="mt-8 space-y-3">
          <button
            type="button"
            onClick={handleLender}
            className="flex min-h-24 w-full items-center gap-4 rounded-2xl bg-primary p-5 text-left text-white shadow-sm"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <HandCoins className="h-6 w-6" />
            </span>
            <span className="flex-1">
              <span className="block text-lg font-semibold">Я даю деньги</span>
              <span className="mt-1 block text-sm text-white/80">
                Создам условия, проверю расчёт и отправлю приглашение.
              </span>
            </span>
            <ArrowRight className="h-5 w-5 shrink-0" />
          </button>

          <button
            type="button"
            onClick={handleBorrower}
            className="flex min-h-24 w-full items-center gap-4 rounded-2xl border border-slate-300 bg-white p-5 text-left text-slate-950"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50">
              <WalletCards className="h-6 w-6 text-primary" />
            </span>
            <span className="flex-1">
              <span className="block text-lg font-semibold">Я беру деньги</span>
              <span className="mt-1 block text-sm text-slate-600">
                Открою приглашение, проверю условия и график.
              </span>
            </span>
            <ArrowRight className="h-5 w-5 shrink-0 text-slate-400" />
          </button>
        </section>

        <Button
          variant="ghost"
          className="mt-4 min-h-11 w-full"
          onClick={() => setShowHowItWorks((visible) => !visible)}
        >
          Как работает Meloan
        </Button>

        {showHowItWorks ? (
          <section className="mt-4 rounded-2xl bg-slate-50 p-5">
            <h2 className="text-lg font-semibold text-slate-950">
              Три шага
            </h2>
            <ol className="mt-4 space-y-4">
              {STEPS.map((step, index) => (
                <li key={step} className="flex gap-3 text-sm text-slate-700">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
                  <span>
                    <strong>{index + 1}.</strong> {step}
                  </span>
                </li>
              ))}
            </ol>
            <p className="mt-5 border-t border-slate-200 pt-4 text-xs leading-5 text-slate-500">
              Meloan помогает рассчитать условия и вести историю. Сервис не
              заменяет юридическую консультацию.
            </p>
          </section>
        ) : null}

        {user ? (
          <p className="mt-8 text-center text-xs text-slate-500">
            Вы вошли как {user.firstName || user.email || "пользователь"}.
          </p>
        ) : null}

        <footer className="mt-10 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs">
          <a href="/legal/privacy" className="text-slate-500 underline">
            Обработка данных
          </a>
          <a href="/support" className="text-slate-500 underline">
            Поддержка
          </a>
          <span className="inline-flex items-center gap-1 text-slate-400">
            <FileCheck2 className="h-3.5 w-3.5" />
            Документы появятся после проверки
          </span>
        </footer>
      </main>
    </div>
  );
}
