import React from "react";
import { ArrowLeft } from "lucide-react";

interface PublicContentLayoutProps {
  title: string;
  eyebrow?: string;
  children: React.ReactNode;
}

export function PublicContentLayout({
  title,
  eyebrow,
  children,
}: PublicContentLayoutProps) {
  return (
    <div className="mx-auto min-h-screen max-w-md bg-slate-50 shadow-sm">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-5 py-3 backdrop-blur">
        <div className="flex items-center justify-between gap-4">
          <a
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl text-sm font-semibold text-slate-700 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            На главную
          </a>
          <div className="flex items-center gap-2">
            <img src="/logo-shield.png" alt="" className="h-8 w-8" />
            <span className="font-bold text-primary">Meloan</span>
          </div>
        </div>
      </header>

      <main className="px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-6">
        {eyebrow ? (
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-2 text-3xl font-bold leading-tight tracking-tight text-slate-950">
          {title}
        </h1>
        {children}
      </main>
    </div>
  );
}
