export type Lang = "zh" | "en";

export const DEFAULT_LANG: Lang = "zh";
export const LANG_STORAGE_KEY = "animerank-lang";

export interface PageMetadataCopy {
  htmlLang: "zh-CN" | "en";
  title: string;
  description: string;
}

export function getPageMetadata(lang: Lang): PageMetadataCopy {
  if (lang === "en") {
    return {
      htmlLang: "en",
      title: "AnimeRank — Auditable Anime Ranking",
      description: "Auditable anime ranking from AniList, MyAnimeList, and Bangumi. Personal progress stays on your device.",
    };
  }

  return {
    htmlLang: "zh-CN",
    title: "AnimeRank",
    description: "可复核排序的动画作品排行榜，个人进度保存在本机。",
  };
}

export function parseLangParam(value: string | null | undefined): Lang | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === "en" || normalized.startsWith("en-")) return "en";
  if (normalized === "zh" || normalized.startsWith("zh-")) return "zh";
  return null;
}
