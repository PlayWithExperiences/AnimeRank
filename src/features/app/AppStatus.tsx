"use client";

import { useEffect, useState } from "react";

import { DEFAULT_LANG, useLanguage, type Lang } from "../i18n/lang.ts";
import { getMessages } from "../i18n/messages.ts";

interface AppStatusProps {
  syncBaseUrl: string;
  initialLang?: Lang;
}

export function AppStatus({ syncBaseUrl, initialLang = DEFAULT_LANG }: AppStatusProps) {
  const { lang } = useLanguage(initialLang);
  const m = getMessages(lang);
  const [online, setOnline] = useState(true);
  const [offlineShell, setOfflineShell] = useState<"checking" | "ready">("checking");
  const remoteSyncConfigured = syncBaseUrl.trim() !== "";

  useEffect(() => {
    const updateNetworkStatus = () => setOnline(navigator.onLine);
    updateNetworkStatus();
    window.addEventListener("online", updateNetworkStatus);
    window.addEventListener("offline", updateNetworkStatus);

    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").then(
        () => setOfflineShell("ready"),
        () => {},
      );
    }

    return () => {
      window.removeEventListener("online", updateNetworkStatus);
      window.removeEventListener("offline", updateNetworkStatus);
    };
  }, []);

  return <p className="app-status" role="status" aria-live="polite">
    {m.appStatus.format(online, offlineShell === "ready", remoteSyncConfigured)}
  </p>;
}
