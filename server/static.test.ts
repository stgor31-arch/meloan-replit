import express from "express";
import request from "supertest";
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { serveStatic } from "./static";

const dir = path.resolve(__dirname, "public");
const index = '<!doctype html><html lang="ru"><head><title>Meloan</title><meta name="description" content="old"><meta property="og:title" content="old"><meta property="og:description" content="old"><meta property="og:image" content="/missing.png"><meta name="twitter:site" content="@replit"><meta name="twitter:title" content="old"><meta name="twitter:description" content="old"><meta name="twitter:image" content="/missing.png"></head><body><div id="root"></div><script src="/assets/index-test.js"></script></body></html>';
const app = express();
beforeAll(() => {
  if (fs.existsSync(dir)) throw new Error("fixture directory already exists");
  fs.mkdirSync(path.join(dir, "assets"), { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), index);
  fs.writeFileSync(path.join(dir, "assets/index-test.js"), "console.log('test')");
  fs.writeFileSync(path.join(dir, "sw.js"), "// service worker");
  fs.writeFileSync(path.join(dir, "opengraph.jpg"), "fixture image");
  app.get("/api/demo-loan", (_req,res) => res.json({isDemo:true}));
  serveStatic(app);
});
afterAll(() => { if (fs.existsSync(path.join(dir,"assets/index-test.js"))) fs.rmSync(dir,{recursive:true}); });
describe("public SEO and SPA routes",()=>{
  it("returns a real robots.txt and sitemap",async()=>{
    const r=await request(app).get("/robots.txt").expect(200).expect("Content-Type",/text\/plain/);
    expect(r.text).toContain("Sitemap: https://meloan.ru/sitemap.xml");
    const s=await request(app).get("/sitemap.xml").expect(200).expect("Content-Type",/xml/);
    expect(s.text).toContain("<loc>https://meloan.ru/how-it-works</loc>");
    expect(s.text).not.toContain("/legal/");expect(s.text).not.toContain("/login");
  });
  it("returns 404 for nonexistent pages and static files, preserves assets",async()=>{
    await request(app).get("/seo-test-404").expect(404);
    await request(app).get("/assets/nonexistent.js").expect(404);
    await request(app).get("/missing.png").expect(404);
    await request(app).get("/assets/index-test.js").expect(200).expect("Content-Type",/javascript/);
    await request(app).get("/sw.js").expect(200);
  });
  it("retains existing private navigation and suppresses indexing",async()=>{
    for (const url of ["/login","/borrower/login","/borrower/device/setup","/master/security","/master/dashboard","/master/loan/123","/invite/abc123","/legal/privacy","/legal/terms","/offline","/notification-settings"]){
      const r=await request(app).get(url).expect(200).expect("X-Robots-Tag",/noindex/);
      expect(r.text).toContain('id="root"');
      expect(r.text).not.toContain("<main");
    }
    await request(app).get("/api/demo-loan").expect(200,{isDemo:true});
    await request(app).get("/api/unknown").expect(404).expect("Content-Type",/json/);
  });
  it("renders distinct canonical metadata and public text in raw HTML",async()=>{
    const root=await request(app).get("/").expect(200);
    expect(root.text).toContain('rel="canonical" href="https://meloan.ru/"');
    expect(root.text).toContain("Учёт частного займа");
    expect(root.text).toContain('href="/how-it-works"');
    const check=await request(app).get("/loan-checklist?utm_source=x").expect(200);
    expect(check.text).toContain('rel="canonical" href="https://meloan.ru/loan-checklist"');
    expect(check.text).toContain("Что согласовать перед частным займом");
    expect(check.text).not.toContain("@replit");
    expect(check.text).not.toContain("/missing.png");
    expect(root.text.match(/<title>(.*?)<\/title>/)?.[1]).not.toEqual(check.text.match(/<title>(.*?)<\/title>/)?.[1]);
  });
  it("redirects the www mirror with the original safe path and query",async()=>{
    await request(app).get("/how-it-works?utm_source=x").set("Host","www.meloan.ru").expect(301).expect("Location","https://meloan.ru/how-it-works?utm_source=x");
  });
  it("serves a truthful optional AI-readable guide",async()=>{
    const r=await request(app).get("/llms.txt").expect(200).expect("Content-Type",/text\/plain/);
    expect(r.text).toContain("между физическими лицами");expect(r.text).toContain("не выдаёт займы");expect(r.text).not.toContain("/invite/");
  });
});
