import React from "react";
import { HOME_HEADING, HOME_INTRO, HOME_PURPOSE } from "@shared/public-seo-content";
import { useLocation } from "wouter";
import {
  ArrowRight,
  FileCheck2,
  HandCoins,
  LogOut,
  WalletCards,
} from "lucide-react";
import { onboardingStories } from "@/components/onboarding/story-data";
import { StoryCarousel } from "@/components/onboarding/story-carousel";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { logout } from "@/lib/auth-session";
import { useStore } from "@/lib/store";

export default function Welcome() {
  const [, setLocation] = useLocation();
  const { setCurrentUser } = useStore();
  const { user, isAuthenticated } = useAuth();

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
      <header className="flex items-center justify-between px-5 py-3">
        <div className="flex items-center gap-3">
          <img
            src="/logo-shield.png"
            alt="Meloan"
            className="h-[54px] w-[54px]"
          />
          <div>
            <p className="text-[30px] font-bold leading-none tracking-tight text-primary">
              Meloan
            </p>
            <p className="mt-1 text-sm text-slate-500">simple agreements</p>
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

      <main className="px-5 pb-52">
        <section
          aria-label="О Meloan"
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-700 via-indigo-700 to-violet-800 p-5 text-white shadow-lg shadow-indigo-950/15"
        >
          <div
            aria-hidden="true"
            className="absolute -right-5 -top-5 flex h-24 w-24 items-center justify-center rounded-full bg-white/10"
          >
            <FileCheck2 className="h-10 w-10 text-white/70" />
          </div>
          <h1 className="relative max-w-[18rem] text-[1.35rem] font-bold leading-tight tracking-[-0.02em]">
            {HOME_HEADING}
          </h1>
          <p className="relative mt-3 max-w-[20rem] text-sm leading-5 text-blue-50">
            {HOME_INTRO}
          </p>
          <p className="relative mt-2 max-w-[20rem] text-sm leading-5 text-blue-50">{HOME_PURPOSE}</p>
          <a
            href="/demo-loan"
            className="relative mt-5 inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-indigo-800 shadow-sm outline-none transition-transform active:translate-y-px focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-indigo-700"
          >
            Посмотреть пример графика
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </section>

        <section aria-label="Обзор Meloan" className="mt-4">
          <StoryCarousel stories={onboardingStories} />
        </section>

        {user ? (
          <p className="mt-6 text-center text-xs text-slate-500">
            Вы вошли как {user.firstName || user.email || "пользователь"}.
          </p>
        ) : null}

        <footer className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs">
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

      <section
        aria-label="Выберите роль"
        className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md space-y-2 border-t border-slate-200 bg-white/95 px-5 pt-3 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur"
        style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
      >
        <p className="text-center text-[11px] leading-4 text-slate-500">
          Регистрация понадобится только при создании или подключении к реальному
          займу
        </p>
        <button
          type="button"
          onClick={handleLender}
          className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-primary px-4 text-left text-white shadow-sm outline-none transition-[transform,background-color,opacity] active:translate-y-px active:bg-blue-800 active:opacity-95 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15">
            <HandCoins className="h-5 w-5" />
          </span>
          <span className="flex-1 font-semibold">Я даю деньги</span>
          <ArrowRight className="h-5 w-5 shrink-0" />
        </button>

        <button
          type="button"
          onClick={handleBorrower}
          className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-slate-300 bg-white px-4 text-left text-slate-950 outline-none transition-[transform,background-color,opacity] active:translate-y-px active:bg-slate-100 active:opacity-90 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50">
            <WalletCards className="h-5 w-5 text-primary" />
          </span>
          <span className="flex-1 font-semibold">Я беру деньги</span>
          <ArrowRight className="h-5 w-5 shrink-0 text-slate-400" />
        </button>
      </section>
    </div>
  );
}
