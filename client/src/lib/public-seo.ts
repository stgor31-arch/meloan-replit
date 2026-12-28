import { publicPath, PUBLIC_PAGES, SITE_ORIGIN, SHARE_IMAGE } from "@shared/public-seo-content";

function setMeta(attribute: "name" | "property", key: string, value: string | null) {
  const selector = `meta[${attribute}="${key}"]`;
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (value === null) { element?.remove(); return; }
  if (!element) { element=document.createElement("meta");element.setAttribute(attribute,key);document.head.append(element); }
  element.content=value;
}

// Wouter navigation can change the URL without a request for fresh HTML.
// Keep the metadata consistent with the server's per-route response.
export function updatePublicMetadata(location: string) {
  const path=publicPath(location.split("?")[0]);
  const meta=path?PUBLIC_PAGES[path]:{title:"Meloan — учёт частных займов",description:"Инструмент для учёта согласованных займов между физическими лицами."};
  document.title=meta.title;
  setMeta("name","description",meta.description);
  setMeta("name","robots",path?"index,follow":"noindex,follow");
  const canonical=document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (path) {
    const link=canonical??document.createElement("link");link.rel="canonical";link.href=SITE_ORIGIN+path;if(!canonical)document.head.append(link);
  } else canonical?.remove();
  for(const [key,value] of Object.entries({title:meta.title,description:meta.description,type:"website",url:path?SITE_ORIGIN+path:null,image:SHARE_IMAGE})) setMeta("property",`og:${key}`,path?value:null);
  for(const [key,value] of Object.entries({card:"summary_large_image",title:meta.title,description:meta.description,image:SHARE_IMAGE})) setMeta("name",`twitter:${key}`,path?value:null);
  setMeta("name","twitter:site",null);
  // Website JSON-LD belongs on the homepage only; child views must not inherit it.
  const schema=document.head.querySelector<HTMLScriptElement>('script[type="application/ld+json"][data-meloan-website]');
  if(path==="/") {
    const script=schema??document.createElement("script");script.type="application/ld+json";script.dataset.meloanWebsite="true";script.textContent=JSON.stringify({"@context":"https://schema.org","@type":"WebSite",name:"Meloan",url:SITE_ORIGIN+"/",inLanguage:"ru",description:meta.description});if(!schema)document.head.append(script);
  } else if (schema?.hasAttribute("data-meloan-website")) schema.remove();
}
