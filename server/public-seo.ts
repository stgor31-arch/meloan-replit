import { SITE_ORIGIN, SHARE_IMAGE, PUBLIC_PAGES, HOME_HEADING, HOME_INTRO, HOME_PURPOSE, WORKFLOW_STEPS, CHECKLIST_ITEMS, type PublicPath } from "../shared/public-seo-content";
import { buildDemoLoan } from "./routes/demo-loan";

export const ROBOTS_TXT = `User-agent: *\nAllow: /\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`;
export const SITEMAP_XML = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.keys(PUBLIC_PAGES).map((path) => `  <url><loc>${SITE_ORIGIN}${path}</loc></url>`).join("\n")}\n</urlset>\n`;
export const LLMS_TXT = `# Meloan\n\n> Сервис учёта уже согласованных займов между физическими лицами. Meloan не выдаёт займы, не подбирает участников и не является стороной договора.\n\nЗаймодавец и заёмщик могут зафиксировать условия, вести общий график, отслеживать остаток долга и подтверждать платежи. Денежные расчёты осуществляются сторонами самостоятельно.\n\n## Публичные материалы\n- [Главная](${SITE_ORIGIN}/): назначение сервиса.\n- [Как работает Meloan](${SITE_ORIGIN}/how-it-works): четыре шага.\n- [Чек-лист перед частным займом](${SITE_ORIGIN}/loan-checklist): информационные вопросы, не юридическая консультация.\n- [Пример графика](${SITE_ORIGIN}/demo-loan): демонстрация, не реальный заём.\n- [Поддержка](${SITE_ORIGIN}/support): помощь с использованием.\n`;

function escapeHtml(value: string | number): string {
  return String(value).replace(/[&<>"']/g, (char) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]!));
}
function anchor(path: PublicPath | "/login" | "/borrower/login", text: string) {return `<a class="text-primary underline" href="${path}">${escapeHtml(text)}</a>`;}
const commonNav = `<nav aria-label="Разделы Meloan" class="mt-6 grid gap-3">${anchor("/", "На главную")}${anchor("/how-it-works", "Как работает Meloan")}${anchor("/loan-checklist", "Что согласовать перед частным займом")}${anchor("/demo-loan", "Посмотреть пример графика")}${anchor("/support", "Поддержка")}</nav>`;
const h1 = (text: string) => `<h1 class="text-3xl font-bold">${escapeHtml(text)}</h1>`;
const para = (text: string) => `<p class="mt-4 leading-7">${escapeHtml(text)}</p>`;

function initialPublicContent(path: PublicPath): string {
  let body: string;
  switch(path){
    case "/": body = `${h1(HOME_HEADING)}${para(HOME_INTRO)}${para(HOME_PURPOSE)}<h2 class="mt-4 text-xl font-bold">Возможности Meloan</h2><ul class="list-disc pl-5"><li>Расчёт и единый график: обе стороны видят одинаковые суммы и даты.</li><li>Документы и подтверждения: фиксируются согласованные версии и действия сторон.</li><li>История платежей: запросы и подтверждения сохраняются в хронологии.</li></ul>${para("Регистрация понадобится только при создании или подключении к реальному займу")}<div class="mt-4 grid gap-3">${anchor("/login","Я даю деньги")}${anchor("/borrower/login","Я беру деньги")}</div>`;break;
    case "/how-it-works": body = `${h1("Как работает Meloan")}${para("От самостоятельной договорённости до одинакового графика и истории у обеих сторон.")}<ol class="mt-4 space-y-3">${WORKFLOW_STEPS.map((s,i)=>`<li><h2 class="font-bold">${i+1}. ${escapeHtml(s.title)}</h2>${para(s.description)}</li>`).join("")}</ol><h2 class="mt-4 font-bold">Роль сервиса</h2>${para("Meloan не выдаёт деньги, не ищет займодавца или заёмщика и не является стороной договора.")}`;break;
    case "/loan-checklist": body = `${h1("Что согласовать перед частным займом")}${para("Обсудите эти пункты до передачи денег, чтобы обе стороны одинаково понимали договорённость.")}<ul class="mt-4 list-disc pl-5">${CHECKLIST_ITEMS.map(item=>`<li>${escapeHtml(item)}</li>`).join("")}</ul>${para("Чек-лист носит информационный характер и не заменяет юридическую консультацию.")}`;break;
    case "/demo-loan": {
      body = `${h1("Пример графика платежей")}${para("Демонстрационный пример — не реальный заём")}`;
      try {
        const demo=buildDemoLoan();const money=(n:number)=>`${n.toLocaleString("ru-RU")} ₽`;
        body += para(`Сумма: ${money(demo.principal)}. Ставка: ${demo.annualRatePercent}% годовых. Срок: ${demo.termMonths} месяцев. Платёж: ${money(demo.regularPayment)}. Всего процентов: ${money(demo.totalInterest)}. Всего к возврату: ${money(demo.totalRepayment)}.`);
        body += `<h2 class="mt-4 font-bold">График на 12 месяцев</h2><div class="overflow-x-auto"><table class="mt-3 text-sm"><thead><tr><th>Дата</th><th>Платёж</th><th>Основной долг</th><th>Проценты</th><th>Остаток</th></tr></thead><tbody>${demo.schedule.map(row=>`<tr><td>${escapeHtml(row.date)}</td><td>${escapeHtml(money(row.amount))}</td><td>${escapeHtml(money(row.principal))}</td><td>${escapeHtml(money(row.interest))}</td><td>${escapeHtml(money(row.remaining))}</td></tr>`).join("")}</tbody></table></div>`;
      } catch {body += para("Демонстрационный график временно недоступен");}
      break;
    }
    case "/support": body = `${h1("Поддержка Meloan")}<h2 class="mt-4 font-bold">Чем мы можем помочь?</h2>${para("Опишите проблему и укажите, на каком шаге она возникла. Не отправляйте паспортные данные, пароли и полные банковские реквизиты в сообщении поддержки.")}<p class="mt-4"><a class="text-primary underline" href="https://t.me/Meloan_support_bot">Написать в поддержку</a></p>`;break;
  }
  // The same HTML is sent to every visitor. React replaces this public initial
  // view when it mounts; no private data or bot-specific presentation.
  return `<main class="mx-auto min-h-screen max-w-md bg-white p-5 text-slate-950">${body}${commonNav}</main>`;
}

export function renderPage(template: string, publicPath?: PublicPath): string {
  let html = template.replace(/<title\b[^>]*>[^<]*<\/title>/i, "")
    .replace(/<meta\b[^>]*\b(?:name|property)\s*=\s*["'](?:description|robots|og:[^"']+|twitter:[^"']+)["'][^>]*>/gi, "")
    .replace(/<link\b[^>]*\brel\s*=\s*["']canonical["'][^>]*>/gi, "");
  const meta = publicPath ? PUBLIC_PAGES[publicPath] : {title:"Meloan — учёт частных займов",description:"Инструмент для учёта согласованных займов между физическими лицами."};
  const title = escapeHtml(meta.title), description = escapeHtml(meta.description);
  let head = `<title>${title}</title><meta name="description" content="${description}" /><meta name="robots" content="${publicPath ? "index,follow" : "noindex,follow"}" />`;
  if(publicPath){
    const canonical=SITE_ORIGIN+publicPath;
    head+=`<link rel="canonical" href="${canonical}" /><meta property="og:title" content="${title}" /><meta property="og:description" content="${description}" /><meta property="og:type" content="website" /><meta property="og:url" content="${canonical}" /><meta property="og:image" content="${SHARE_IMAGE}" /><meta name="twitter:card" content="summary_large_image" /><meta name="twitter:title" content="${title}" /><meta name="twitter:description" content="${description}" /><meta name="twitter:image" content="${SHARE_IMAGE}" />`;
    if(publicPath==="/"){
      head+=`<script type="application/ld+json" data-meloan-website="true">${JSON.stringify({"@context":"https://schema.org","@type":"WebSite",name:"Meloan",url:SITE_ORIGIN+"/",inLanguage:"ru",description:meta.description}).replace(/</g,"\\u003c")}</script>`;
    }
    html=html.replace(/<div\s+id=["']root["']\s*>\s*<\/div>/i,()=>`<div id="root">${initialPublicContent(publicPath)}</div>`);
  }
  return html.replace(/<\/head>/i,()=>`${head}</head>`);
}
