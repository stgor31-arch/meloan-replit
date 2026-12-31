import express, { type Express } from "express";
import fs from "fs";
import path from "path";
import { publicPath, SITE_ORIGIN } from "../shared/public-seo-content";
import { renderPage, ROBOTS_TXT, SITEMAP_XML, LLMS_TXT } from "./public-seo";

// Keep this allowlist in sync with client/src/App.tsx. API handling remains
// ahead of this fallback; authenticated data routes are unchanged.
const appRoutes = new Set([
  "/login", "/offline", "/master/dashboard", "/master/create-loan", "/master/profile",
  "/master/loans", "/master/documents", "/master/settings", "/master/security", "/master/plans",
  "/borrower/login", "/borrower/device/setup", "/borrower/dashboard", "/borrower/overview", "/borrower/payments", "/borrower/documents",
  "/notifications", "/notification-settings", "/support", "/legal/terms", "/legal/privacy",
  "/legal/personal-data-consent", "/legal/electronic-interaction", "/legal/data-retention",
  "/legal/cookies", "/legal/support-policy", "/legal/service-role",
]);
function isAppRoute(url: string): boolean {
  const normalized=url.replace(/\/+$/, "");
  return appRoutes.has(normalized) || /^\/(?:master\/loan|invite)\/[^/]+$/.test(normalized);
}

export function serveStatic(app: Express) {
  const distPath = path.resolve(__dirname, "public");
  if (!fs.existsSync(distPath)) throw new Error(`Could not find the build directory: ${distPath}, make sure to build the client first`);
  const index = fs.readFileSync(path.resolve(distPath,"index.html"), "utf8");
  app.use((req,res,next)=>{
    // Canonicalize only safe navigation/asset methods, never OAuth/API mutations.
    if ((req.method === "GET" || req.method === "HEAD") && /^(?:www\.meloan\.ru)(?::\d+)?$/i.test(req.headers.host || "") && !/^\/api(?:\/|$)/i.test(req.path)) {
      res.redirect(301, SITE_ORIGIN + req.originalUrl);return;
    }
    next();
  });
  app.get("/robots.txt", (_req,res)=>{res.type("text/plain").send(ROBOTS_TXT);});
  app.get("/sitemap.xml", (_req,res)=>{res.type("application/xml").send(SITEMAP_XML);});
  app.get("/llms.txt", (_req,res)=>{res.type("text/plain").send(LLMS_TXT);});
  app.get("/index.html",(req,res)=>res.redirect(301, SITE_ORIGIN + "/"+(req.originalUrl.includes("?")?req.originalUrl.slice(req.originalUrl.indexOf("?")):"")));
  app.use(express.static(distPath,{index:false,redirect:false}));
  app.use((req,res)=>{
    if(/^\/api(?:\/|$)/i.test(req.path)) {res.set("Cache-Control","no-store").status(404).json({message:"Not found"});return;}
    if(req.method!=="GET" && req.method!=="HEAD") {res.status(404).type("text/plain").send("Страница не найдена");return;}
    const canonical=publicPath(req.path);
    if(canonical){
      if(req.path!==canonical){const query=req.originalUrl.includes("?")?req.originalUrl.slice(req.originalUrl.indexOf("?")):"";res.redirect(301,SITE_ORIGIN+canonical+query);return;}
      res.set("Cache-Control","no-cache").type("html").send(renderPage(index,canonical));return;
    }
    if(isAppRoute(req.path)){
      res.set({"X-Robots-Tag":"noindex, follow","Cache-Control":"no-store, private"}).type("html").send(renderPage(index));return;
    }
    res.set("X-Robots-Tag","noindex").status(404).type("html").send('<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Страница не найдена — Meloan</title></head><body><main><h1>Страница не найдена</h1><p><a href="/">На главную Meloan</a></p><p><a href="/how-it-works">Как работает сервис</a></p></main></body></html>');
  });
}
