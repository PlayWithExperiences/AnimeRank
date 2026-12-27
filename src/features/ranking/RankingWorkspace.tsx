"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type Ref } from "react";

import type { RankedWork } from "../../data/schema.ts";
import { applyProgressPatch, type ProgressPatch, type ProgressRecord } from "../../domain/progress.ts";
import { applyProgressBackup, exportProgressBackup, parseProgressBackup, type ProgressBackup } from "../../storage/backup.ts";
import { ProgressRepository } from "../../storage/progress-db.ts";
import { HttpSyncTransport, SyncClient } from "../../sync/client.ts";
import type { RecoveryVault } from "../../sync/crypto.ts";
import type { SyncStatus } from "../../sync/types.ts";
import { DEFAULT_LANG, useLanguage, type Lang } from "../i18n/lang.ts";
import { getMessages, type Messages } from "../i18n/messages.ts";
import { SyncSettings } from "../progress/SyncSettings.tsx";
import { deriveProgressInsights } from "./insights.ts";
import { createRankingWorkspaceState, reduceRankingWorkspaceState, visibleRankingWorks } from "./workspace.ts";
import type { PrivateStatusFilter, RankingSortField, SortDirection } from "./query.ts";

type ProgressStore = Pick<ProgressRepository, "loadAll" | "save" | "replaceAll">;
type Theme = "light" | "dark";

interface PWEMatrixController {
  setLang?: (lang: Lang | "auto") => void;
}

declare global {
  interface Window {
    PWEMatrix?: {
      init: (root?: ParentNode) => PWEMatrixController | undefined;
    };
  }
}
type InsightStatusKey = Exclude<PrivateStatusFilter, "all" | "watchedUnreviewed">;
type FilterNoticeState =
  | { kind: "status"; status: InsightStatusKey }
  | { kind: "genre"; value: string }
  | { kind: "studio"; value: string }
  | { kind: "resetLastOp" }
  | null;
type SaveStatusState =
  | { kind: "saved" }
  | { kind: "saveFailed" }
  | { kind: "backupVerified" }
  | { kind: "backupError"; error: unknown }
  | null;

const THEME_STORAGE_KEY = "ai-anim-rank-theme";

interface RankingWorkspaceProps {
  works: readonly RankedWork[];
  methodologyVersion?: string;
  sourceSnapshotVersion?: string;
  progressRepository?: ProgressStore;
  syncBaseUrl?: string;
  initialLang?: Lang;
}

export function RankingWorkspace({ works, methodologyVersion, sourceSnapshotVersion, progressRepository, syncBaseUrl, initialLang = DEFAULT_LANG }: RankingWorkspaceProps) {
  const { lang, toggleLang } = useLanguage(initialLang);
  const isEmpty = works.length === 0;

  useEffect(() => {
    const controller = window.PWEMatrix?.init();
    controller?.setLang?.(lang);
  }, [lang, isEmpty]);

  if (isEmpty) return <EmptyRankingWorkspace lang={lang} onToggleLang={toggleLang} />;

  return <PopulatedRankingWorkspace works={works} methodologyVersion={methodologyVersion} sourceSnapshotVersion={sourceSnapshotVersion} progressRepository={progressRepository} syncBaseUrl={syncBaseUrl} lang={lang} onToggleLang={toggleLang} />;
}

function SubBrandLockup({ lang }: { lang: Lang }) {
  const m = getMessages(lang);
  return <div className="pwe-subbrand pwe-subbrand-split">
    <a className="pwe-subbrand-hub-trigger" href="https://playwithexperiences.github.io/" data-pwe-matrix-trigger="anime-rank" aria-label={m.masthead.hubAria}>
      <img className="pwe-subbrand-mark is-light" src="/brand/compact-on-light.svg" alt="" aria-hidden="true" />
      <img className="pwe-subbrand-mark is-dark" src="/brand/compact-on-dark.svg" alt="" aria-hidden="true" />
      <span className="pwe-subbrand-parent">PWE</span>
      <span className="pwe-subbrand-caret" aria-hidden="true"><svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 4.5L6 8l3.5-3.5" /></svg></span>
    </a>
    <span className="pwe-subbrand-sep" aria-hidden="true" />
    <a className="pwe-subbrand-home" href={lang === "en" ? "/?lang=en" : "/"}><span className="pwe-subbrand-name">AnimeRank</span></a>
  </div>;
}

function EmptyRankingWorkspace({ lang, onToggleLang }: { lang: Lang; onToggleLang: () => void }) {
  const m = getMessages(lang);
  return <section className="ranking-workspace" aria-label="AnimeRank">
    <header className="ranking-masthead"><div className="masthead-utility"><SubBrandLockup lang={lang} /><div className="masthead-actions"><LanguageToggle lang={lang} onToggle={onToggleLang} /></div></div><h1>AnimeRank</h1><p>{m.masthead.subtitle}</p></header>
    <p className="ranking-empty" role="status">{m.masthead.emptyState}</p>
  </section>;
}

function PopulatedRankingWorkspace({ works, methodologyVersion = "v1-auditable-three-source", sourceSnapshotVersion = "2026-07-12", progressRepository, syncBaseUrl = "", lang, onToggleLang }: Omit<RankingWorkspaceProps, "initialLang"> & { lang: Lang; onToggleLang: () => void }) {
  const m = getMessages(lang);
  const [state, dispatch] = useReducer(reduceRankingWorkspaceState, undefined, createRankingWorkspaceState);
  const [records, setRecords] = useState<ProgressRecord[]>([]);
  const [theme, setTheme] = useState<Theme>("light");
  const [saveStatusState, setSaveStatusState] = useState<SaveStatusState>(null);
  const [filterNoticeState, setFilterNoticeState] = useState<FilterNoticeState>(null);
  const [pendingBackup, setPendingBackup] = useState<ProgressBackup | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(syncBaseUrl.trim() ? "idle" : "disabled");
  const detailTriggerRef = useRef<HTMLElement | null>(null);
  const rankingControlsRef = useRef<HTMLFormElement>(null);
  const workspaceRef = useRef<HTMLElement>(null);
  const resultsEndRef = useRef<HTMLDivElement>(null);
  const lastOperationDesktopRef = useRef<HTMLTableRowElement>(null);
  const lastOperationMobileRef = useRef<HTMLDivElement>(null);
  const pendingLastOperationWorkIdRef = useRef<string | null>(null);
  const recordsRef = useRef<ProgressRecord[]>([]);
  const pendingSavesRef = useRef<Promise<void>>(Promise.resolve());
  const syncQueueRef = useRef<Promise<void>>(Promise.resolve());
  const syncClientRef = useRef<SyncClient | null>(null);
  const progressReadyRef = useRef(false);
  const repository = useMemo<ProgressStore>(() => progressRepository ?? new ProgressRepository(), [progressRepository]);

  const runSync = useCallback((localRecords: readonly ProgressRecord[]) => {
    const client = syncClientRef.current;
    if (!client) return Promise.resolve();
    setSyncStatus("syncing");
    const operation = syncQueueRef.current.then(async () => {
      const result = await client.sync(localRecords);
      if (result.state !== "synced") {
        setSyncStatus("error");
        return;
      }
      await repository.replaceAll(result.records);
      recordsRef.current = result.records;
      setRecords(result.records);
      setSyncStatus("synced");
    });
    syncQueueRef.current = operation.catch(() => { setSyncStatus("error"); });
    return syncQueueRef.current;
  }, [repository]);

  useEffect(() => {
    let active = true;
    void repository.loadAll().then(
      (loaded) => {
        if (active) {
          recordsRef.current = loaded;
          setRecords(loaded);
          progressReadyRef.current = true;
          if (syncClientRef.current) void runSync(loaded);
        }
      },
      () => { progressReadyRef.current = true; },
    );
    return () => { active = false; };
  }, [repository, runSync]);

  const handleVaultChange = useCallback((vault: RecoveryVault | null) => {
    syncClientRef.current = vault && syncBaseUrl.trim() ? new SyncClient(new HttpSyncTransport(syncBaseUrl), vault) : null;
    setSyncStatus(vault && syncBaseUrl.trim() ? "idle" : "disabled");
    if (vault && syncBaseUrl.trim() && progressReadyRef.current) void runSync(recordsRef.current);
  }, [runSync, syncBaseUrl]);

  useEffect(() => {
    if (readThemePreference() !== "dark") return;
    const timer = window.setTimeout(() => setTheme("dark"), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveThemePreference(theme);
  }, [theme]);

  const visibleWorks = useMemo(() => visibleRankingWorks(works, records, state), [works, records, state]);
  const lastOperationWorkId = useMemo(() => records.reduce<ProgressRecord | undefined>((latest, record) => {
    if (!latest || record.updatedAt > latest.updatedAt || record.updatedAt === latest.updatedAt && record.revision > latest.revision) return record;
    return latest;
  }, undefined)?.workId, [records]);
  const selectedWork = works.find((work) => work.workId === state.selectedWorkId) ?? null;
  const selectedRecord = selectedWork ? records.find((record) => record.workId === selectedWork.workId) : undefined;
  const genres = useMemo(() => [...new Set(works.flatMap((work) => work.genres))].sort((a, b) => a.localeCompare(b, lang === "en" ? "en" : "zh-CN")), [works, lang]);
  const studios = useMemo(() => [...new Set(works.flatMap((work) => work.studios))].sort((a, b) => a.localeCompare(b, "en")), [works]);

  const saveStatus = formatSaveStatus(saveStatusState, m);
  const filterNotice = formatFilterNotice(filterNoticeState, m);

  const savePatch = (workId: string, patch: ProgressPatch) => {
    const existing = recordsRef.current.find((record) => record.workId === workId) ?? emptyProgress(workId);
    const next = applyProgressPatch(existing, patch, new Date().toISOString());
    if (next === existing) return Promise.resolve();

    const updatedRecords = [...recordsRef.current.filter((record) => record.workId !== workId), next];
    recordsRef.current = updatedRecords;
    setRecords(updatedRecords);
    const save = pendingSavesRef.current.then(() => repository.save(next));
    pendingSavesRef.current = save.catch(() => {});
    return save.then(
      () => {
        setSaveStatusState({ kind: "saved" });
        void runSync(updatedRecords);
      },
      () => { setSaveStatusState({ kind: "saveFailed" }); },
    );
  };
  const importBackup = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setPendingBackup(parseProgressBackup(await file.text(), new Set(works.map((work) => work.workId))));
      setSaveStatusState({ kind: "backupVerified" });
    } catch (error) {
      setPendingBackup(null);
      setSaveStatusState({ kind: "backupError", error });
    } finally {
      event.target.value = "";
    }
  };
  const confirmImport = async (mode: "merge" | "replace") => {
    if (!pendingBackup) return;
    const next = applyProgressBackup(records, pendingBackup, mode);
    try {
      await repository.replaceAll(next);
      recordsRef.current = next;
      setRecords(next);
      setPendingBackup(null);
      setSaveStatusState({ kind: "saved" });
      void runSync(next);
    } catch {
      setSaveStatusState({ kind: "saveFailed" });
    }
  };
  const downloadBackup = () => {
    const blob = new Blob([JSON.stringify(exportProgressBackup(records), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "ai-anim-rank-progress.json";
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const openDetail = (workId: string, trigger: HTMLElement) => { detailTriggerRef.current = trigger; dispatch({ type: "openDetail", workId }); };
  const closeDetail = () => { dispatch({ type: "closeDetail" }); detailTriggerRef.current?.focus(); };
  const applyInsightStatus = (status: InsightStatusKey) => {
    dispatch({ type: "reset" });
    dispatch({ type: "status", value: status });
    setFilterNoticeState({ kind: "status", status });
    scrollTo(rankingControlsRef.current, "start");
  };
  const applyInsightGenre = (genre: string) => {
    dispatch({ type: "reset" });
    dispatch({ type: "genre", value: genre });
    setFilterNoticeState({ kind: "genre", value: genre });
    scrollTo(rankingControlsRef.current, "start");
  };
  const applyStudioFilter = (studio: string) => {
    dispatch({ type: "reset" });
    dispatch({ type: "studio", value: studio });
    setFilterNoticeState({ kind: "studio", value: studio });
    scrollTo(rankingControlsRef.current, "start");
  };
  const scrollTo = (element: HTMLElement | null, block: ScrollLogicalPosition) => {
    if (!element || typeof element.scrollIntoView !== "function") return;
    element.scrollIntoView({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block });
  };
  const isMobileViewport = () => window.matchMedia?.("(max-width: 700px)").matches ?? false;
  const scrollToLastOperation = () => scrollTo(isMobileViewport() ? lastOperationMobileRef.current : lastOperationDesktopRef.current, "center");
  const settleLastOperationTarget = (element: HTMLElement | null, mobile: boolean) => {
    if (!element || pendingLastOperationWorkIdRef.current !== element.dataset.pageJumpTarget || isMobileViewport() !== mobile) return;
    scrollTo(element, "center");
    pendingLastOperationWorkIdRef.current = null;
  };
  const setLastOperationDesktopRef = (element: HTMLTableRowElement | null) => {
    lastOperationDesktopRef.current = element;
    settleLastOperationTarget(element, false);
  };
  const setLastOperationMobileRef = (element: HTMLDivElement | null) => {
    lastOperationMobileRef.current = element;
    settleLastOperationTarget(element, true);
  };
  const jumpToLastOperation = () => {
    if (!lastOperationWorkId) return;
    if (!visibleWorks.some((work) => work.workId === lastOperationWorkId)) {
      setFilterNoticeState({ kind: "resetLastOp" });
      pendingLastOperationWorkIdRef.current = lastOperationWorkId;
      dispatch({ type: "reset" });
      return;
    }
    scrollToLastOperation();
  };

  return <section ref={workspaceRef} className="ranking-workspace" data-page-jump-target="page-start" aria-label="AnimeRank">
    <header className="ranking-masthead"><div className="masthead-utility"><SubBrandLockup lang={lang} /><div className="masthead-actions"><LanguageToggle lang={lang} onToggle={onToggleLang} /><ThemeToggle theme={theme} lang={lang} onToggle={() => setTheme((current) => current === "light" ? "dark" : "light")} /></div></div><h1>AnimeRank</h1><p>{m.masthead.subtitle}</p></header>
    <PrivateSummary works={works} records={records} lang={lang} onStatusSelect={applyInsightStatus} onGenreSelect={applyInsightGenre} onStudioSelect={applyStudioFilter} />
    <section className="data-tools" aria-label={m.dataTools.sectionAria}><div className="section-heading"><div><h2>{m.dataTools.heading}</h2><p>{m.dataTools.subtitle}</p></div><span>{m.dataTools.ownershipTag}</span></div><div className="data-tools-grid"><section className="data-tool data-tool-backup" aria-label={m.dataTools.backupAria}><div className="data-tool-copy"><h3>{m.dataTools.backupHeading}</h3><p>{m.dataTools.backupDescription}</p></div><div className="backup-actions"><button type="button" onClick={downloadBackup}>{m.dataTools.exportBackup}</button><label>{m.dataTools.importBackup}<input type="file" accept="application/json,.json" onChange={importBackup} /></label></div>{pendingBackup && <div className="backup-confirm" role="group" aria-label={m.dataTools.confirmImportAria}><p>{m.dataTools.confirmImportPrompt}</p><button type="button" onClick={() => void confirmImport("merge")}>{m.dataTools.mergeImport}</button><button type="button" onClick={() => void confirmImport("replace")}>{m.dataTools.replaceImport}</button></div>}</section><section className="data-tool data-tool-sync" aria-label={m.dataTools.syncAria}><div className="data-tool-copy"><h3>{m.dataTools.syncHeading} <small>{m.dataTools.syncOptionalTag}</small></h3></div><SyncSettings heading={false} lang={lang} syncBaseUrl={syncBaseUrl} syncStatus={syncStatus} onSyncNow={() => void runSync(recordsRef.current)} onVaultChange={handleVaultChange} /></section></div></section>
    <p className="save-status" role="status" aria-live="polite">{saveStatus}</p>
    <section className="ranking-methodology" aria-label={m.methodology.sectionAria}><div className="section-heading"><h2>{m.methodology.heading}</h2><span>{m.methodology.badge}</span></div><div><p>{m.methodology.introPrefix}<a href="https://anilist.co/" target="_blank" rel="noreferrer">AniList</a>{m.methodology.introMid}<a href="https://myanimelist.net/" target="_blank" rel="noreferrer">{m.methodology.malName}</a>{m.methodology.introAnd}<a href="https://bgm.tv/" target="_blank" rel="noreferrer">Bangumi</a>{m.methodology.introSuffix}</p><p>{m.methodology.normalization}</p><p>{m.methodology.mapping}</p><p>{m.methodology.snapshotDatePrefix}{sourceSnapshotVersion}{m.methodology.methodologyVersionPrefix}{methodologyVersion}{m.methodology.snapshotDisclaimer}</p></div></section>
    <p className="filter-status" role="status" aria-live="polite">{filterNotice}</p>
    <form ref={rankingControlsRef} className="ranking-controls" role="search" onSubmit={(event) => event.preventDefault()}>
      <label className="filter-field filter-search" htmlFor="work-search"><span>{m.filters.searchLabel}</span><input id="work-search" type="search" value={state.search} onChange={(event) => { setFilterNoticeState(null); dispatch({ type: "search", value: event.target.value }); }} placeholder={m.filters.searchPlaceholder} /></label>
      <label className="filter-field" htmlFor="genre-filter"><span>{m.filters.genreLabel}</span><select id="genre-filter" value={state.genre} onChange={(event) => { setFilterNoticeState(null); dispatch({ type: "genre", value: event.target.value }); }}><option value="">{m.filters.allGenres}</option>{genres.map((genre) => <option key={genre} value={genre}>{genre}</option>)}</select></label>
      <label className="filter-field" htmlFor="studio-filter"><span>{m.filters.studioLabel}</span><select id="studio-filter" value={state.studio} onChange={(event) => { setFilterNoticeState(null); dispatch({ type: "studio", value: event.target.value }); }}><option value="">{m.filters.allStudios}</option>{studios.map((studio) => <option key={studio} value={studio}>{studio}</option>)}</select></label>
      <label className="filter-field" htmlFor="status-filter"><span>{m.filters.statusLabel}</span><select id="status-filter" value={state.status} onChange={(event) => { setFilterNoticeState(null); dispatch({ type: "status", value: event.target.value as PrivateStatusFilter }); }}>{m.filters.statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
      <label className="filter-field" htmlFor="sort-field"><span>{m.filters.sortFieldLabel}</span><select id="sort-field" value={state.sortField} onChange={(event) => { setFilterNoticeState(null); dispatch({ type: "sortField", value: event.target.value as RankingSortField }); }}>{m.filters.sortOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
      <label className="filter-field" htmlFor="sort-direction"><span>{m.filters.sortDirectionLabel}</span><select id="sort-direction" value={state.sortDirection} onChange={(event) => { setFilterNoticeState(null); dispatch({ type: "sortDirection", value: event.target.value as SortDirection }); }}><option value="asc">{m.filters.asc}</option><option value="desc">{m.filters.desc}</option></select></label><button type="button" className="text-button" onClick={() => { setFilterNoticeState(null); dispatch({ type: "reset" }); }}>{m.filters.reset}</button>
    </form>
    <><p className="ranking-result" aria-live="polite">{m.results.showingCount(visibleWorks.length)}</p><div className="ranking-table-region" aria-label={m.results.tableAria}><table><colgroup><col className="rank-column" /><col className="work-column" /><col className="year-column" /><col className="genre-column" /><col className="score-column" /><col className="marks-column" /></colgroup><thead><tr><th>{m.results.colRank}</th><th>{m.results.colTitle}</th><th>{m.results.colYear}</th><th>{m.results.colGenres}</th><th>{m.results.colScore}</th><th>{m.results.colMarks}</th></tr></thead><tbody>{visibleWorks.map((work) => <DesktopRow key={work.workId} work={work} record={records.find((record) => record.workId === work.workId)} lang={lang} jumpTargetRef={work.workId === lastOperationWorkId ? setLastOperationDesktopRef : undefined} onPatch={savePatch} onOpen={(trigger) => openDetail(work.workId, trigger)} onGenreSelect={applyInsightGenre} onStudioSelect={applyStudioFilter} />)}</tbody></table></div><div className="ranking-mobile-list" aria-label={m.results.mobileAria}>{visibleWorks.map((work) => <MobileRow key={work.workId} work={work} record={records.find((record) => record.workId === work.workId)} lang={lang} jumpTargetRef={work.workId === lastOperationWorkId ? setLastOperationMobileRef : undefined} onPatch={savePatch} onOpen={(trigger) => openDetail(work.workId, trigger)} onGenreSelect={applyInsightGenre} onStudioSelect={applyStudioFilter} />)}</div>{visibleWorks.length === 0 && <p className="ranking-empty">{m.results.emptyFiltered}</p>}<div ref={resultsEndRef} data-page-jump-target="results-end" /></>
    <nav className="page-jump-controls" aria-label={m.pageJump.navAria}><button type="button" onClick={() => scrollTo(workspaceRef.current, "start")}>{m.pageJump.top}</button><button type="button" onClick={() => scrollTo(resultsEndRef.current, "end")}>{m.pageJump.bottom}</button><button type="button" disabled={!lastOperationWorkId} title={lastOperationWorkId ? m.pageJump.lastOpTitle : m.pageJump.lastOpDisabledTitle} onClick={jumpToLastOperation}>{m.pageJump.lastOp}</button></nav>
    {selectedWork && <WorkDialog work={selectedWork} record={selectedRecord} lang={lang} onPatch={savePatch} onClose={closeDetail} onGenreSelect={applyInsightGenre} onStudioSelect={applyStudioFilter} />}
  </section>;
}

function formatSaveStatus(state: SaveStatusState, m: Messages): string {
  if (!state) return "";
  switch (state.kind) {
    case "saved": return m.saveStatus.saved;
    case "saveFailed": return m.saveStatus.saveFailed;
    case "backupVerified": return m.saveStatus.backupVerified;
    case "backupError": return m.saveStatus.formatBackupError(state.error);
  }
}

function formatFilterNotice(state: FilterNoticeState, m: Messages): string {
  if (!state) return "";
  switch (state.kind) {
    case "status": return m.filters.noticeStatus(m.summary.filterLabel[state.status]);
    case "genre": return m.filters.noticeGenre(state.value);
    case "studio": return m.filters.noticeStudio(state.value);
    case "resetLastOp": return m.filters.noticeResetLastOp;
  }
}

function getDisplayTitles(work: RankedWork, lang: Lang): { primaryTitle: string; secondaryTitle: string | null } {
  if (lang === "en") {
    return {
      primaryTitle: work.titleOriginal,
      secondaryTitle: work.titleZh !== work.titleOriginal ? work.titleZh : null,
    };
  }
  return {
    primaryTitle: work.titleZh,
    secondaryTitle: work.titleOriginal,
  };
}

function PrivateSummary({ works, records, lang, onStatusSelect, onGenreSelect, onStudioSelect }: { works: readonly RankedWork[]; records: readonly ProgressRecord[]; lang: Lang; onStatusSelect: (status: InsightStatusKey) => void; onGenreSelect: (genre: string) => void; onStudioSelect: (studio: string) => void }) {
  const m = getMessages(lang);
  const watched = records.filter((record) => record.watched).length;
  const reviewed = records.filter((record) => record.reviewed).length;
  const recommended = records.filter((record) => record.recommended).length;
  const notInterested = records.filter((record) => record.notInterested).length;
  const insights = deriveProgressInsights(works, records);
  return <section className="private-summary" aria-label={m.summary.sectionAria}><div className="summary-heading"><h2>{m.summary.heading}</h2><p>{m.summary.localNote}</p></div><div className="summary-stats"><div className="summary-stat"><span>{m.summary.total}</span><strong>{works.length}<small>{m.summary.unitSuffix(works.length)}</small></strong></div><button type="button" className="summary-stat" onClick={() => onStatusSelect("watched")}><span>{m.summary.watched}</span><strong>{watched}<small>{m.summary.unitSuffix(watched)}</small></strong></button><button type="button" className="summary-stat" onClick={() => onStatusSelect("reviewed")}><span>{m.summary.reviewed}</span><strong>{reviewed}<small>{m.summary.unitSuffix(reviewed)}</small></strong></button><button type="button" className="summary-stat" onClick={() => onStatusSelect("recommended")}><span>{m.summary.recommended}</span><strong>{recommended}<small>{m.summary.unitSuffix(recommended)}</small></strong></button><button type="button" className="summary-stat" onClick={() => onStatusSelect("notInterested")}><span>{m.summary.notInterested}</span><strong>{notInterested}<small>{m.summary.unitSuffix(notInterested)}</small></strong></button></div><section className="progress-insights" aria-label={m.summary.insightsAria}><section className="completion-insight" data-progress-insight="completion"><button type="button" className="completion-ring" aria-label={m.summary.completionRingAria(works.length - watched)} onClick={() => onStatusSelect("unwatched")} style={{ background: `conic-gradient(var(--accent) ${insights.completion * 3.6}deg, var(--surface-hover) 0deg)` }}><span>{insights.completion}%</span><small>{m.summary.ringDone}</small></button><div><h3>{m.summary.completionHeading}</h3><p>{m.summary.watchedOf(insights.watchedCount, works.length)}</p><button type="button" className="insight-link" onClick={() => onStatusSelect("unwatched")}>{m.summary.viewUnwatched}</button></div></section><section className="preference-insight" data-progress-insight="genres"><div className="insight-heading"><h3>{m.summary.preferencesHeading}</h3><span>{insights.watchedCount === 0 ? m.summary.unlockHint : m.summary.basedOnWatched}</span></div>{insights.topGenres.length > 0 ? <div className="genre-insights">{insights.topGenres.map((genre) => <button key={genre.label} type="button" className="genre-insight" onClick={() => onGenreSelect(genre.label)}><span>{genre.label}</span><i><b style={{ width: `${genre.percentage}%` }} /></i><em>{m.summary.countWithUnit(genre.count)}</em></button>)}</div> : <p className="insight-empty">{m.summary.emptyWatched}</p>}<div className="insight-footer"><span>{m.summary.topStudio}</span>{insights.topStudio ? <button type="button" className="insight-studio-link" data-progress-insight="favorite-studio" onClick={() => onStudioSelect(insights.topStudio!.label)}>{m.summary.studioWithCount(insights.topStudio.label, insights.topStudio.count)}</button> : <strong data-progress-insight="favorite-studio">—</strong>}</div></section></section></section>;
}

function LanguageToggle({ lang, onToggle }: { lang: Lang; onToggle: () => void }) {
  const m = getMessages(lang);
  return <button type="button" className="lang-toggle" data-lang-toggle lang={m.masthead.langToggleHtmlLang} aria-label={m.masthead.langToggleAria} onClick={onToggle}>{m.masthead.langToggleLabel}</button>;
}

function ThemeToggle({ theme, lang, onToggle }: { theme: Theme; lang: Lang; onToggle: () => void }) {
  const m = getMessages(lang);
  return <button type="button" className="theme-toggle" data-theme-toggle aria-label={theme === "light" ? m.masthead.themeToDarkAria : m.masthead.themeToLightAria} onClick={onToggle}>{theme === "light" ? m.masthead.themeToDark : m.masthead.themeToLight}</button>;
}

function DesktopRow({ work, record, lang, jumpTargetRef, onPatch, onOpen, onGenreSelect, onStudioSelect }: { work: RankedWork; record?: ProgressRecord; lang: Lang; jumpTargetRef?: Ref<HTMLTableRowElement>; onPatch: (workId: string, patch: ProgressPatch) => Promise<void>; onOpen: (trigger: HTMLElement) => void; onGenreSelect: (genre: string) => void; onStudioSelect: (studio: string) => void }) {
  const { primaryTitle, secondaryTitle } = getDisplayTitles(work, lang);
  return <tr ref={jumpTargetRef} data-page-jump-target={jumpTargetRef ? work.workId : undefined} tabIndex={0} onClick={(event) => onOpen(event.currentTarget)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpen(event.currentTarget); } }}><td>{work.rank}</td><td><button type="button" className="work-title" onClick={(event) => { event.stopPropagation(); onOpen(event.currentTarget); }}><strong>{primaryTitle}</strong>{secondaryTitle && <span lang={lang === "en" ? "zh-Hans" : undefined}>{secondaryTitle}</span>}</button><StudioLinks studios={work.studios} lang={lang} onSelect={onStudioSelect} /></td><td>{work.year}</td><td><GenreTags genres={work.genres} onSelect={onGenreSelect} /></td><td><ScoreBreakdown work={work} lang={lang} /></td><td><ProgressControls workId={work.workId} record={record} lang={lang} onPatch={onPatch} /></td></tr>;
}

function MobileRow({ work, record, lang, jumpTargetRef, onPatch, onOpen, onGenreSelect, onStudioSelect }: { work: RankedWork; record?: ProgressRecord; lang: Lang; jumpTargetRef?: Ref<HTMLDivElement>; onPatch: (workId: string, patch: ProgressPatch) => Promise<void>; onOpen: (trigger: HTMLElement) => void; onGenreSelect: (genre: string) => void; onStudioSelect: (studio: string) => void }) {
  const m = getMessages(lang);
  const { primaryTitle, secondaryTitle } = getDisplayTitles(work, lang);
  return <div ref={jumpTargetRef} data-page-jump-target={jumpTargetRef ? work.workId : undefined} className="mobile-work-row"><button type="button" className="mobile-work-title" onClick={(event) => onOpen(event.currentTarget)}><span>#{work.rank}</span><strong>{primaryTitle}</strong><span>{work.year}</span></button><ProgressControls workId={work.workId} record={record} lang={lang} onPatch={onPatch} /><details><summary>{m.results.expandPublicDetails}</summary><div className="mobile-work-detail">{secondaryTitle && <p lang={lang === "en" ? "zh-Hans" : undefined}>{secondaryTitle}</p>}<StudioLinks studios={work.studios} lang={lang} onSelect={onStudioSelect} /><GenreTags genres={work.genres} onSelect={onGenreSelect} /><ScoreBreakdown work={work} lang={lang} /></div></details></div>;
}

function StudioLinks({ studios, lang, onSelect }: { studios: readonly string[]; lang: Lang; onSelect: (studio: string) => void }) {
  const m = getMessages(lang);
  return <span className="studio-links" aria-label={m.results.studiosAria}>{studios.map((studio) => <button key={studio} type="button" onClick={(event) => { event.stopPropagation(); onSelect(studio); }}>{studio}</button>)}</span>;
}

function GenreTags({ genres, onSelect }: { genres: readonly string[]; onSelect: (genre: string) => void }) { return <span className="genre-tags">{genres.map((genre) => <button key={genre} type="button" onClick={(event) => { event.stopPropagation(); onSelect(genre); }}>{genre}</button>)}</span>; }

function ScoreBreakdown({ work, lang }: { work: RankedWork; lang: Lang }) {
  const m = getMessages(lang);
  const { anilist, mal, bangumi } = work.sourceScores;
  return <span className="score-breakdown" title={m.results.scoreTooltip(anilist.score, mal.score, bangumi.score)}><strong>{work.compositeScore.toFixed(1)}</strong><small><span>Ani {anilist.score.toFixed(0)}</span><span>MAL {mal.score.toFixed(2)}</span><span>Bgm {bangumi.score.toFixed(1)}</span></small></span>;
}

function ProgressControls({ workId, record, lang, onPatch }: { workId: string; record?: ProgressRecord; lang: Lang; onPatch: (workId: string, patch: ProgressPatch) => Promise<void> }) {
  const m = getMessages(lang);
  const progress = record ?? emptyProgress(workId);
  const controls: ReadonlyArray<readonly [keyof Pick<ProgressRecord, "watched" | "reviewed" | "recommended" | "notInterested">, string]> = [
    ["watched", m.marks.watched],
    ["reviewed", m.marks.reviewed],
    ["recommended", m.marks.recommended],
    ["notInterested", m.marks.notInterested],
  ];
  return <span className="progress-controls" aria-label={m.marks.ariaLabel}>{controls.map(([key, label]) => <button key={key} type="button" className={progress[key] ? `progress-control is-active progress-control-${key}` : "progress-control"} data-progress-action={key} aria-pressed={progress[key]} onClick={(event) => { event.stopPropagation(); void onPatch(workId, { [key]: !progress[key] }); }}>{label}</button>)}</span>;
}

function WorkDialog({ work, record, lang, onPatch, onClose, onGenreSelect, onStudioSelect }: { work: RankedWork; record?: ProgressRecord; lang: Lang; onPatch: (workId: string, patch: ProgressPatch) => Promise<void>; onClose: () => void; onGenreSelect: (genre: string) => void; onStudioSelect: (studio: string) => void }) {
  const m = getMessages(lang);
  const { primaryTitle, secondaryTitle } = getDisplayTitles(work, lang);
  const labelId = `work-detail-${work.workId}`;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const progress = record ?? emptyProgress(work.workId);
  const controls: ReadonlyArray<readonly [keyof Pick<ProgressRecord, "watched" | "reviewed" | "recommended" | "notInterested">, string]> = [
    ["watched", m.marks.watched],
    ["reviewed", m.marks.reviewed],
    ["recommended", m.marks.recommended],
    ["notInterested", m.marks.notInterested],
  ];
  useEffect(() => { const dialog = dialogRef.current; dialog?.showModal(); return () => { if (dialog?.open) dialog.close(); }; }, []);
  return <dialog ref={dialogRef} aria-labelledby={labelId} onCancel={(event) => { event.preventDefault(); dialogRef.current?.close(); }} onClick={(event) => { if (event.target === event.currentTarget) dialogRef.current?.close(); }} onClose={onClose}><div className="dialog-heading"><h2 id={labelId}>{m.dialog.heading(primaryTitle)}</h2><button type="button" aria-label={m.dialog.closeAria} onClick={() => dialogRef.current?.close()}>×</button></div>{secondaryTitle && <p className="original-title" lang={lang === "en" ? "zh-Hans" : undefined}>{secondaryTitle}</p>}<dl className="work-facts"><div><dt>{m.dialog.rank}</dt><dd>{work.rank}</dd></div><div><dt>{m.dialog.year}</dt><dd>{work.year}</dd></div><div><dt>{m.dialog.studio}</dt><dd><StudioLinks studios={work.studios} lang={lang} onSelect={onStudioSelect} /></dd></div><div><dt>{m.dialog.genres}</dt><dd><GenreTags genres={work.genres} onSelect={onGenreSelect} /></dd></div><div><dt>{m.dialog.score}</dt><dd><ScoreBreakdown work={work} lang={lang} /></dd></div></dl><fieldset className="private-progress"><legend>{m.dialog.progressLegend}</legend>{controls.map(([key, label]) => <label key={key}><input type="checkbox" checked={progress[key]} onChange={(event) => void onPatch(work.workId, { [key]: event.target.checked })} />{label}</label>)}<label className="progress-note">{m.dialog.noteLabel}<textarea value={progress.note ?? ""} onChange={(event) => void onPatch(work.workId, { note: event.target.value })} /></label></fieldset></dialog>;
}

function emptyProgress(workId: string): ProgressRecord { return { workId, watched: false, reviewed: false, recommended: false, notInterested: false, updatedAt: "", revision: 0 }; }

function readThemePreference(): Theme {
  try { return window.localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light"; } catch { return "light"; }
}

function saveThemePreference(theme: Theme) {
  try { window.localStorage.setItem(THEME_STORAGE_KEY, theme); } catch {}
}
