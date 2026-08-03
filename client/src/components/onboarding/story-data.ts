export type StoryKind = "product" | "service";

export type StoryVisual =
  | "install"
  | "workflow"
  | "schedule"
  | "documents"
  | "history"
  | "shield";

export type StoryTheme =
  | "indigo"
  | "cyan"
  | "amber"
  | "emerald"
  | "slate";

export interface StoryItem {
  id: string;
  kind: StoryKind;
  title: string;
  summary: string;
  body: string;
  visual: StoryVisual;
  theme: StoryTheme;
  feature?: "pwa-install";
  cta?: {
    label: string;
    href: string;
  };
  priority: number;
}

export const onboardingStories: StoryItem[] = [
  {
    id: "install",
    kind: "product",
    title: "Установите Meloan",
    summary: "Быстрый доступ и уведомления о платежах",
    body: "Добавьте Meloan на экран телефона и открывайте сервис как приложение.",
    visual: "install",
    theme: "indigo",
    feature: "pwa-install",
    priority: 0,
  },
  {
    id: "how-it-works",
    kind: "product",
    title: "Как работает Meloan",
    summary: "Условия → приглашение → общий учёт",
    body: "Займодавец задаёт условия и отправляет приглашение. Заёмщик проверяет их, а после подтверждения обе стороны работают с одной договорённостью.",
    visual: "workflow",
    theme: "indigo",
    priority: 1,
  },
  {
    id: "shared-schedule",
    kind: "product",
    title: "Расчёт и единый график",
    summary: "обе стороны видят одинаковые суммы и даты.",
    body: "Meloan рассчитывает график до подтверждения условий. Займодавец и заёмщик видят одинаковые даты, суммы платежей и остаток.",
    visual: "schedule",
    theme: "cyan",
    priority: 2,
  },
  {
    id: "documents",
    kind: "product",
    title: "Документы и подтверждения",
    summary: "фиксируются согласованные версии и действия сторон.",
    body: "Сервис связывает условия займа с документами и фиксирует, какую версию подтвердили стороны и какие действия совершили.",
    visual: "documents",
    theme: "amber",
    priority: 3,
  },
  {
    id: "payment-history",
    kind: "product",
    title: "История платежей",
    summary: "запросы и подтверждения сохраняются в хронологии.",
    body: "Записи о платежах, подтверждения и изменения статуса сохраняются по порядку, чтобы обе стороны могли сверить историю займа.",
    visual: "history",
    theme: "emerald",
    priority: 4,
  },
  {
    id: "service-role",
    kind: "service",
    title: "Роль сервиса",
    summary: "Meloan не выдаёт деньги и не является кредитором.",
    body: "Meloan помогает оформить условия и вести учёт. Сервис не выдаёт деньги, не подбирает кредитора и не является стороной займа.",
    visual: "shield",
    theme: "slate",
    priority: 5,
  },
];
