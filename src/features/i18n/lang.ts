"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  DEFAULT_LANG,
  getPageMetadata,
  LANG_STORAGE_KEY,
  parseLangParam,
  type Lang,
} from "./config.ts";

export { DEFAULT_LANG, getPageMetadata, LANG_STORAGE_KEY, parseLangParam, type Lang } from "./config.ts";

const LANG_CHANGE_EVENT = "animerank:lang-change";

export function readUrlLang(): Lang | null {
  if (typeof window === "undefined") return null;
  try {
    return parseLangParam(new URLSearchParams(window.location.search).get("lang"));
  } catch {
    return null;
  }
}

export function readStoredLang(): Lang | null {
  if (typeof window === "undefined") return null;
  try {
    return parseLangParam(window.localStorage.getItem(LANG_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function resolveClientLang(): Lang {
  return readUrlLang() ?? readStoredLang() ?? DEFAULT_LANG;
}

function saveStoredLang(lang: Lang): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {}
}

function updateUrlLang(lang: Lang): void {
  if (typeof window === "undefined" || typeof window.history?.replaceState !== "function") return;
  try {
    const url = new URL(window.location.href);
    if (lang === "en") {
      url.searchParams.set("lang", "en");
    } else if (url.searchParams.has("lang")) {
      url.searchParams.delete("lang");
    }
    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(window.history.state, "", nextUrl);
    }
  } catch {}
}

export function applyDocumentLang(lang: Lang): void {
  if (typeof document === "undefined") return;
  const meta = getPageMetadata(lang);
  document.documentElement.lang = meta.htmlLang;
  document.title = meta.title;
  const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (description) description.content = meta.description;
}

function dispatchLangChange(lang: Lang): void {
  if (typeof window === "undefined") return;
  const event = typeof window.CustomEvent === "function"
    ? new window.CustomEvent<Lang>(LANG_CHANGE_EVENT, { detail: lang })
    : new window.Event(LANG_CHANGE_EVENT);
  window.dispatchEvent(event);
}

export function setGlobalLang(lang: Lang): void {
  saveStoredLang(lang);
  updateUrlLang(lang);
  applyDocumentLang(lang);
  dispatchLangChange(lang);
}

export function useLanguage(initialLang: Lang = DEFAULT_LANG, controlled = false) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (controlled) return;

    const urlLang = readUrlLang();
    const resolved = urlLang ?? readStoredLang() ?? initialLang;
    if (urlLang) saveStoredLang(urlLang);
    applyDocumentLang(resolved);

    let timer: number | undefined;
    if (resolved !== initialLang) {
      timer = window.setTimeout(() => {
        initializedRef.current = true;
        setLangState(resolved);
      }, 0);
    } else {
      initializedRef.current = true;
    }

    const onLangEvent = (event: Event) => {
      const detail = (event as CustomEvent<Lang>).detail;
      const next = parseLangParam(typeof detail === "string" ? detail : null) ?? resolveClientLang();
      initializedRef.current = true;
      setLangState(next);
    };
    const onExternalChange = () => {
      const next = resolveClientLang();
      initializedRef.current = true;
      applyDocumentLang(next);
      setLangState(next);
    };

    window.addEventListener(LANG_CHANGE_EVENT, onLangEvent);
    window.addEventListener("popstate", onExternalChange);
    window.addEventListener("storage", onExternalChange);

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener(LANG_CHANGE_EVENT, onLangEvent);
      window.removeEventListener("popstate", onExternalChange);
      window.removeEventListener("storage", onExternalChange);
    };
  }, [controlled, initialLang]);

  useEffect(() => {
    if (controlled || !initializedRef.current) return;
    applyDocumentLang(lang);
  }, [controlled, lang]);

  const setLang = useCallback((next: Lang) => {
    initializedRef.current = true;
    setLangState(next);
    setGlobalLang(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === "zh" ? "en" : "zh");
  }, [lang, setLang]);

  return { lang: controlled ? initialLang : lang, setLang, toggleLang };
}
