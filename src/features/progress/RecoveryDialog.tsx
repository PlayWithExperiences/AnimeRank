"use client";

import { useEffect, useRef, useState } from "react";

import { createRecoveryVault, type RecoveryVault } from "../../sync/crypto.ts";
import { DEFAULT_LANG, useLanguage, type Lang } from "../i18n/lang.ts";
import { getMessages } from "../i18n/messages.ts";

interface RecoveryDialogProps {
  onClose: () => void;
  onContinue: (vault: RecoveryVault) => Promise<void>;
  createVault?: () => Promise<RecoveryVault>;
  lang?: Lang;
}

type RecoveryStatusKey = "" | "generateError" | "copied" | "copyFailed" | "saveError";

export function RecoveryDialog({ onClose, onContinue, createVault = createRecoveryVault, lang: providedLang }: RecoveryDialogProps) {
  const { lang } = useLanguage(providedLang ?? DEFAULT_LANG, providedLang !== undefined);
  const m = getMessages(lang);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [vault, setVault] = useState<RecoveryVault | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [copyStatusKey, setCopyStatusKey] = useState<RecoveryStatusKey>("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  useEffect(() => {
    let active = true;
    void createVault().then(
      (nextVault) => { if (active) setVault(nextVault); },
      () => { if (active) setCopyStatusKey("generateError"); },
    );
    return () => { active = false; };
  }, [createVault]);

  const close = () => dialogRef.current?.close();
  const copyPhrase = async () => {
    if (!vault) return;
    try {
      if (!navigator.clipboard) throw new Error("Clipboard is unavailable");
      await navigator.clipboard.writeText(vault.phrase);
      setCopyStatusKey("copied");
    } catch {
      setCopyStatusKey("copyFailed");
    }
  };
  const downloadPhrase = () => {
    if (!vault) return;
    const blob = new Blob([`${m.recovery.downloadHeader}\n\n${vault.phrase}\n`], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "anime-rank-recovery.txt";
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const continueWithVault = async () => {
    if (!vault) return;
    setIsSaving(true);
    try {
      await onContinue(vault);
      close();
    } catch {
      setCopyStatusKey("saveError");
    } finally {
      setIsSaving(false);
    }
  };

  const copyStatus = copyStatusKey ? m.recovery[copyStatusKey] : "";

  return <dialog ref={dialogRef} aria-labelledby="recovery-dialog-title" onCancel={(event) => { event.preventDefault(); close(); }} onClose={onClose}>
    <div className="dialog-heading"><h2 id="recovery-dialog-title">{m.recovery.heading}</h2><button type="button" aria-label={m.recovery.closeAria} onClick={close}>×</button></div>
    <p className="recovery-warning">{m.recovery.warning}</p>
    <p className="recovery-copy">{m.recovery.description}</p>
    {vault ? <><output className="recovery-phrase" data-recovery-phrase>{vault.phrase}</output><div className="recovery-actions"><button type="button" onClick={() => void copyPhrase()}>{m.recovery.copyButton}</button><button type="button" onClick={downloadPhrase}>{m.recovery.downloadButton}</button></div></> : <p className="recovery-copy">{m.recovery.generating}</p>}
    <p className="copy-status" role="status" aria-live="polite">{copyStatus}</p>
    <label className="recovery-acknowledgement"><input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} />{m.recovery.acknowledgeLabel}</label>
    <button type="button" disabled={!vault || !acknowledged || isSaving} onClick={() => void continueWithVault()}>{m.recovery.continueButton}</button>
  </dialog>;
}
