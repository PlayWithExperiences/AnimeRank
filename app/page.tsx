import type { Metadata } from "next";
import rankingData from "../src/data/ranking.json";
import { parseRankingSnapshot } from "../src/data/schema.ts";
import { RankingWorkspace } from "../src/features/ranking/RankingWorkspace.tsx";
import { AppStatus } from "../src/features/app/AppStatus.tsx";
import { DEFAULT_LANG, getPageMetadata, parseLangParam, type Lang } from "../src/features/i18n/config.ts";

interface HomePageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>> | Record<string, string | string[] | undefined>;
}

async function resolveInitialLang(searchParams?: HomePageProps["searchParams"]): Promise<Lang> {
  const params = searchParams ? await searchParams : undefined;
  const raw = Array.isArray(params?.lang) ? params.lang[0] : params?.lang;
  return parseLangParam(raw) ?? DEFAULT_LANG;
}

export async function generateMetadata({ searchParams }: HomePageProps): Promise<Metadata> {
  const lang = await resolveInitialLang(searchParams);
  const meta = getPageMetadata(lang);
  return {
    title: { absolute: meta.title },
    description: meta.description,
  };
}

export default async function Home({ searchParams }: HomePageProps) {
  const initialLang = await resolveInitialLang(searchParams);
  const snapshot = parseRankingSnapshot(rankingData);
  const syncBaseUrl = import.meta.env.VITE_SYNC_BASE_URL ?? "";

  return <main><AppStatus syncBaseUrl={syncBaseUrl} initialLang={initialLang} /><RankingWorkspace works={snapshot.works} methodologyVersion={snapshot.methodologyVersion} sourceSnapshotVersion={snapshot.version} syncBaseUrl={syncBaseUrl} initialLang={initialLang} /></main>;
}
