"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";

import { type RecoveryVault } from "../../sync/crypto.ts";
import { parseRecoveryPayload, serializeRecoveryPayload, SyncVaultStore } from "../../storage/sync-vault.ts";
import type { SyncStatus } from "../../sync/types.ts";
import { DEFAULT_LANG, useLanguage, type Lang } from "../i18n/lang.ts";
import { getMessages } from "../i18n/messages.ts";
import { RecoveryDialog } from "./RecoveryDialog.tsx";

interface SyncSettingsProps {
  vaultStore?: SyncVaultStore;
  createVault?: () => Promise<RecoveryVault>;
  heading?: boolean;
  syncBaseUrl?: string;
  syncStatus?: SyncStatus;
  onSyncNow?: () => void;
  onVaultChange?: (vault: RecoveryVault | null) => void;
  lang?: Lang;
}

export function SyncSettings({ vaultStore: providedVaultStore, createVault, heading = true, syncBaseUrl = "", syncStatus = "disabled", onSyncNow, onVaultChange, lang: providedLang }: SyncSettingsProps) {
  const { lang } = useLanguage(providedLang ?? DEFAULT_LANG, providedLang !== undefined);
  const m = getMessages(lang);
  const joiner = lang === "en" ? " " : "";
  const vaultStore = useMemo(() => providedVaultStore ?? new SyncVaultStore(), [providedVaultStore]);
  const [showRecovery, setShowRecovery] = useState(false);
  const [showConnection, setShowConnection] = useState(false);
  const [localVault, setLocalVault] = useState<RecoveryVault | null>(null);
  const [hydrationState, setHydrationState] = useState<"loading" | "ready">("loading");
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [hasStorageError, setHasStorageError] = useState(false);

  useEffect(() => {
    let active = true;
    void vaultStore.load().then((vault) => {
      if (!active) return;
      setLocalVault(vault);
      onVaultChange?.(vault);
      setHydrationState("ready");
    });
    return () => { active = false; };
  }, [onVaultChange, vaultStore]);
  const saveVault = async (vault: RecoveryVault) => {
    vaultStore.save(vault);
    setLocalVault(vault);
    onVaultChange?.(vault);
  };
  const disconnect = () => {
    try {
      vaultStore.clear();
      setLocalVault(null);
      onVaultChange?.(null);
      setConfirmDisconnect(false);
      setHasStorageError(false);
    } catch {
      setHasStorageError(true);
    }
  };

  return <section className="sync-settings" aria-label={m.sync.sectionAria}>
    {heading && <h2>{m.sync.heading}</h2>}
    {hydrationState === "loading" ? <p role="status">{m.sync.checkingVault}</p> : localVault ? <>
      <p>{m.sync.activeIntro}{joiner}{syncBaseUrl ? m.sync.activeCloudConnected : m.sync.activeCloudDisabled}</p>
      {syncBaseUrl && <SyncStatusRow status={syncStatus} onSyncNow={onSyncNow} lang={lang} />}
      <SyncSharePanel vault={localVault} lang={lang} />
      {confirmDisconnect ? <div className="disconnect-warning" role="alert"><p>{m.sync.disconnectWarning}</p><button type="button" onClick={disconnect}>{m.sync.confirmDisconnect}</button><button type="button" onClick={() => setConfirmDisconnect(false)}>{m.sync.cancel}</button></div> : <button type="button" onClick={() => setConfirmDisconnect(true)}>{m.sync.disconnectButton}</button>}
      {hasStorageError && <p role="status">{m.sync.disconnectError}</p>}
    </> : <>
    <p>{m.sync.inactiveIntro}{joiner}{syncBaseUrl ? m.sync.inactiveCloudConnected : m.sync.inactiveCloudDisabled}{joiner}{m.sync.inactiveWarning}</p>
    <div className="sync-choice-actions"><button type="button" onClick={() => { setShowRecovery(true); setShowConnection(false); }}>{m.sync.createVault}</button><button type="button" onClick={() => { setShowConnection(true); setShowRecovery(false); }}>{m.sync.connectVault}</button></div>
    {showConnection && <SyncConnectionForm lang={lang} onImported={async (vault) => { await saveVault(vault); setShowConnection(false); }} onCancel={() => setShowConnection(false)} />}
    {showRecovery && <RecoveryDialog lang={lang} onClose={() => setShowRecovery(false)} onContinue={saveVault} createVault={createVault} />}
    </>}
  </section>;
}

function SyncStatusRow({ status, onSyncNow, lang }: { status: SyncStatus; onSyncNow?: () => void; lang: Lang }) {
  const m = getMessages(lang);
  const copy = status === "syncing" ? m.sync.statusSyncing : status === "synced" ? m.sync.statusSynced : status === "error" ? m.sync.statusError : m.sync.statusIdle;
  return <div className="sync-status-row"><p role="status" aria-live="polite">{copy}</p><button type="button" onClick={onSyncNow} disabled={status === "syncing"}>{m.sync.syncNow}</button></div>;
}

function SyncSharePanel({ vault, lang }: { vault: RecoveryVault; lang: Lang }) {
  const m = getMessages(lang);
  const syncKey = serializeRecoveryPayload(vault);
  const [showQr, setShowQr] = useState(false);
  const [copyStatusKey, setCopyStatusKey] = useState<"" | "copiedKey" | "copyKeyFailed">("");
  const copySyncKey = async () => {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard is unavailable");
      await navigator.clipboard.writeText(syncKey);
      setCopyStatusKey("copiedKey");
    } catch {
      setCopyStatusKey("copyKeyFailed");
    }
  };
  const copyStatus = copyStatusKey ? m.sync[copyStatusKey] : "";

  return <section className="sync-share-panel" aria-label={m.sync.shareAria}>
    <div className="sync-share-heading"><h3>{m.sync.shareHeading}</h3><span>{m.sync.shareBadge}</span></div>
    <p>{m.sync.shareDescription}</p>
    <label htmlFor="sync-key">{m.sync.keyLabel}</label>
    <textarea id="sync-key" readOnly spellCheck={false} value={syncKey} onFocus={(event) => event.currentTarget.select()} />
    <div className="sync-share-actions"><button type="button" onClick={() => void copySyncKey()}>{m.sync.copyKey}</button><button type="button" onClick={() => setShowQr((visible) => !visible)}>{showQr ? m.sync.hideQr : m.sync.showQr}</button></div>
    <p className="sync-copy-status" role="status" aria-live="polite">{copyStatus}</p>
    {showQr && <PairingQr vault={vault} lang={lang} />}
  </section>;
}

function PairingQr({ vault, lang }: { vault: RecoveryVault; lang: Lang }) {
  const m = getMessages(lang);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) void QRCode.toCanvas(canvas, serializeRecoveryPayload(vault), { errorCorrectionLevel: "M", margin: 1, width: 180 });
  }, [vault]);

  return <section className="pairing-panel" aria-label={m.sync.qrAria}>
    <h3>{m.sync.qrHeading}</h3>
    <p>{m.sync.qrDescription}</p>
    <canvas ref={canvasRef} width="180" height="180" aria-label={m.sync.qrCanvasAria} />
  </section>;
}

function SyncConnectionForm({ onImported, onCancel, lang }: { onImported: (vault: RecoveryVault) => Promise<void>; onCancel: () => void; lang: Lang }) {
  const m = getMessages(lang);
  const [payload, setPayload] = useState("");
  const [statusKey, setStatusKey] = useState<"" | "connectInvalidKey" | "connectSaveError">("");
  const connect = async () => {
    const vault = await parseRecoveryPayload(payload.trim());
    if (!vault) {
      setStatusKey("connectInvalidKey");
      return;
    }
    try {
      await onImported(vault);
      setPayload("");
      setStatusKey("");
    } catch {
      setStatusKey("connectSaveError");
    }
  };
  const status = statusKey ? m.sync[statusKey] : "";

  return <section className="sync-connection-form" aria-label={m.sync.connectAria}>
    <h3>{m.sync.connectHeading}</h3>
    <p>{m.sync.connectDescription}</p>
    <label htmlFor="sync-key-payload">{m.sync.keyLabel}</label>
    <textarea id="sync-key-payload" value={payload} spellCheck={false} placeholder={m.sync.connectKeyPlaceholder} onInput={(event) => setPayload(event.currentTarget.value)} />
    <div className="sync-connection-actions"><button type="button" onClick={() => void connect()}>{m.sync.connectSubmit}</button><button type="button" onClick={onCancel}>{m.sync.cancel}</button></div>
    <p role="status">{status}</p>
  </section>;
}
