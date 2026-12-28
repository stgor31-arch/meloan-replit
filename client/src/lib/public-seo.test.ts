// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { updatePublicMetadata } from "./public-seo";

describe("SPA metadata",()=>{
  it("sets public canonical and clears stale public metadata for private routes, then restores it",()=>{
    document.head.innerHTML='<title>old</title><link rel="canonical" href="https://meloan.ru/"><meta name="robots" content="index,follow">';
    updatePublicMetadata("/loan-checklist");
    expect(document.title).toContain("Что согласовать");
    expect(document.querySelector('link[rel=canonical]')?.getAttribute("href")).toBe("https://meloan.ru/loan-checklist");
    updatePublicMetadata("/master/dashboard");
    expect(document.querySelector('meta[name=robots]')?.getAttribute("content")).toContain("noindex");
    expect(document.querySelector('link[rel=canonical]')).toBeNull();
    updatePublicMetadata("/");
    expect(document.querySelector('meta[name=robots]')?.getAttribute("content")).toBe("index,follow");
    expect(document.querySelector('link[rel=canonical]')?.getAttribute("href")).toBe("https://meloan.ru/");
  });
});
