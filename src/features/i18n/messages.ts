import type { PrivateStatusFilter, RankingSortField } from "../ranking/query.ts";
import type { Lang } from "./lang.ts";

export interface Messages {
  appStatus: {
    format: (online: boolean, offlineReady: boolean, remoteSyncConfigured: boolean) => string;
  };
  masthead: {
    hubAria: string;
    subtitle: string;
    emptyState: string;
    langToggleLabel: string;
    langToggleAria: string;
    langToggleHtmlLang: string;
    themeToDark: string;
    themeToDarkAria: string;
    themeToLight: string;
    themeToLightAria: string;
  };
  summary: {
    sectionAria: string;
    heading: string;
    localNote: string;
    total: string;
    watched: string;
    reviewed: string;
    recommended: string;
    notInterested: string;
    unitSuffix: (count: number) => string;
    filterLabel: Record<Exclude<PrivateStatusFilter, "all" | "watchedUnreviewed">, string>;
    insightsAria: string;
    completionRingAria: (unwatchedCount: number) => string;
    ringDone: string;
    completionHeading: string;
    watchedOf: (watchedCount: number, totalCount: number) => string;
    viewUnwatched: string;
    preferencesHeading: string;
    unlockHint: string;
    basedOnWatched: string;
    countWithUnit: (count: number) => string;
    emptyWatched: string;
    topStudio: string;
    studioWithCount: (studio: string, count: number) => string;
  };
  dataTools: {
    sectionAria: string;
    heading: string;
    subtitle: string;
    ownershipTag: string;
    backupAria: string;
    backupHeading: string;
    backupDescription: string;
    exportBackup: string;
    importBackup: string;
    confirmImportAria: string;
    confirmImportPrompt: string;
    mergeImport: string;
    replaceImport: string;
    syncAria: string;
    syncHeading: string;
    syncOptionalTag: string;
  };
  saveStatus: {
    saved: string;
    saveFailed: string;
    backupVerified: string;
    backupImportFailed: string;
    formatBackupError: (error: unknown) => string;
  };
  methodology: {
    sectionAria: string;
    heading: string;
    badge: string;
    introPrefix: string;
    introMid: string;
    introAnd: string;
    introSuffix: string;
    malName: string;
    normalization: string;
    mapping: string;
    snapshotDatePrefix: string;
    methodologyVersionPrefix: string;
    snapshotDisclaimer: string;
  };
  filters: {
    searchLabel: string;
    searchPlaceholder: string;
    genreLabel: string;
    allGenres: string;
    studioLabel: string;
    allStudios: string;
    statusLabel: string;
    statusOptions: ReadonlyArray<{ value: PrivateStatusFilter; label: string }>;
    sortFieldLabel: string;
    sortOptions: ReadonlyArray<{ value: RankingSortField; label: string }>;
    sortDirectionLabel: string;
    asc: string;
    desc: string;
    reset: string;
    noticeStatus: (label: string) => string;
    noticeGenre: (genre: string) => string;
    noticeStudio: (studio: string) => string;
    noticeResetLastOp: string;
  };
  results: {
    showingCount: (count: number) => string;
    tableAria: string;
    mobileAria: string;
    emptyFiltered: string;
    colRank: string;
    colTitle: string;
    colYear: string;
    colGenres: string;
    colScore: string;
    colMarks: string;
    expandPublicDetails: string;
    studiosAria: string;
    scoreTooltip: (anilist: number, mal: number, bangumi: number) => string;
  };
  marks: {
    ariaLabel: string;
    watched: string;
    reviewed: string;
    recommended: string;
    notInterested: string;
  };
  pageJump: {
    navAria: string;
    top: string;
    bottom: string;
    lastOp: string;
    lastOpTitle: string;
    lastOpDisabledTitle: string;
  };
  dialog: {
    heading: (primaryTitle: string) => string;
    closeAria: string;
    rank: string;
    year: string;
    studio: string;
    genres: string;
    score: string;
    progressLegend: string;
    noteLabel: string;
  };
  sync: {
    sectionAria: string;
    heading: string;
    checkingVault: string;
    activeIntro: string;
    activeCloudConnected: string;
    activeCloudDisabled: string;
    disconnectWarning: string;
    confirmDisconnect: string;
    cancel: string;
    disconnectButton: string;
    disconnectError: string;
    inactiveIntro: string;
    inactiveCloudConnected: string;
    inactiveCloudDisabled: string;
    inactiveWarning: string;
    createVault: string;
    connectVault: string;
    statusSyncing: string;
    statusSynced: string;
    statusError: string;
    statusIdle: string;
    syncNow: string;
    shareAria: string;
    shareHeading: string;
    shareBadge: string;
    shareDescription: string;
    keyLabel: string;
    copyKey: string;
    copiedKey: string;
    copyKeyFailed: string;
    showQr: string;
    hideQr: string;
    qrAria: string;
    qrHeading: string;
    qrDescription: string;
    qrCanvasAria: string;
    connectAria: string;
    connectHeading: string;
    connectDescription: string;
    connectKeyPlaceholder: string;
    connectSubmit: string;
    connectInvalidKey: string;
    connectSaveError: string;
  };
  recovery: {
    heading: string;
    closeAria: string;
    warning: string;
    description: string;
    generating: string;
    generateError: string;
    copyButton: string;
    copied: string;
    copyFailed: string;
    downloadButton: string;
    downloadHeader: string;
    saveError: string;
    acknowledgeLabel: string;
    continueButton: string;
  };
}

function pluralEn(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

function translateBackupErrorEn(error: unknown): string {
  if (!(error instanceof Error)) return "Backup import failed.";
  const msg = error.message;
  if (msg === "备份文件不是有效的 JSON") return "Backup file is not valid JSON.";
  if (msg === "备份文件格式无效") return "Invalid backup file format.";
  if (msg.startsWith("未知作品：")) return `Unknown title: ${msg.slice("未知作品：".length)}`;
  if (msg.startsWith("备份中存在重复作品：")) return `Duplicate title in backup: ${msg.slice("备份中存在重复作品：".length)}`;
  if (msg.endsWith(" 格式无效")) return `Invalid record format at ${msg.slice(0, -" 格式无效".length)}.`;
  return msg || "Backup import failed.";
}

const zhMessages: Messages = {
  appStatus: {
    format(online, offlineReady, remoteSyncConfigured) {
      const networkMessage = online ? "网络可用。" : "当前离线。";
      const offlineMessage = offlineReady
        ? "排行榜与公开资料可离线查看；恢复短语和本机进度不会写入离线缓存。"
        : "离线排行榜尚未就绪。";
      const syncMessage = remoteSyncConfigured
        ? "远程同步已启用；个人标记会在保险库接入后自动加密同步。"
        : "未配置远程同步端点；个人进度仅本机保存。";
      return `${networkMessage}${offlineMessage}${syncMessage}`;
    },
  },
  masthead: {
    hubAria: "PWE 制品",
    subtitle: "公开作品资料与可复核排序，个人进度仅保留在本地。",
    emptyState: "榜单数据准备中",
    langToggleLabel: "EN",
    langToggleAria: "Switch to English",
    langToggleHtmlLang: "en",
    themeToDark: "深色模式",
    themeToDarkAria: "切换至深色模式",
    themeToLight: "浅色模式",
    themeToLightAria: "切换至浅色模式",
  },
  summary: {
    sectionAria: "我的进度",
    heading: "我的进度",
    localNote: "你的所有偏好仅保存在本地。",
    total: "总收录",
    watched: "已看",
    reviewed: "已评价",
    recommended: "推荐",
    notInterested: "不感兴趣",
    unitSuffix: () => " 部",
    filterLabel: {
      watched: "已看作品",
      unwatched: "未看作品",
      reviewed: "已评价作品",
      recommended: "推荐作品",
      notInterested: "不感兴趣作品",
    },
    insightsAria: "进度洞察",
    completionRingAria: (unwatchedCount) => `查看 ${unwatchedCount} 部未看作品`,
    ringDone: "完成",
    completionHeading: "完成度",
    watchedOf: (watchedCount, totalCount) => `已看 ${watchedCount} / ${totalCount} 部`,
    viewUnwatched: "查看未看作品",
    preferencesHeading: "观看偏好",
    unlockHint: "开始标记后解锁",
    basedOnWatched: "按已看作品统计",
    countWithUnit: (count) => `${count} 部`,
    emptyWatched: "还没有已看作品，先从榜单里标记一部吧。",
    topStudio: "常看制作",
    studioWithCount: (studio, count) => `${studio} · ${count} 部`,
  },
  dataTools: {
    sectionAria: "备份与同步",
    heading: "备份与同步",
    subtitle: "个人标记默认仅保存在此浏览器。",
    ownershipTag: "数据由你掌握",
    backupAria: "本地备份",
    backupHeading: "本地备份",
    backupDescription: "导出或恢复 JSON 个人标记。",
    exportBackup: "导出备份",
    importBackup: "导入备份",
    confirmImportAria: "确认导入方式",
    confirmImportPrompt: "备份已验证，选择导入方式：",
    mergeImport: "合并导入",
    replaceImport: "替换现有数据",
    syncAria: "私密同步",
    syncHeading: "私密同步",
    syncOptionalTag: "可选 · 端到端加密",
  },
  saveStatus: {
    saved: "已保存",
    saveFailed: "保存失败",
    backupVerified: "备份已验证，请选择导入方式",
    backupImportFailed: "备份导入失败",
    formatBackupError: (error) => (error instanceof Error ? error.message : "备份导入失败"),
  },
  methodology: {
    sectionAria: "排名依据",
    heading: "排名依据",
    badge: "三个来源等权 · 可复核快照",
    introPrefix: "本榜单汇总 ",
    introMid: "、",
    introAnd: " 与 ",
    introSuffix: " 的公开评分。",
    malName: "MyAnimeList（MAL）",
    normalization: "三个来源统一换算为 0–100 后等权取平均；样本量仅用于最低门槛筛选。",
    mapping: "条目通过可审阅的跨站映射合并；续作、剧场版与独立作品分别计入。",
    snapshotDatePrefix: "数据快照日期：",
    methodologyVersionPrefix: " · 数据版本：",
    snapshotDisclaimer: "。它适合作为发现作品的入口，不替代个人判断。",
  },
  filters: {
    searchLabel: "搜索作品",
    searchPlaceholder: "中文或原文标题",
    genreLabel: "类型",
    allGenres: "全部类型",
    studioLabel: "制作公司",
    allStudios: "全部制作",
    statusLabel: "本地状态",
    statusOptions: [
      { value: "all", label: "全部状态" },
      { value: "watched", label: "已看" },
      { value: "unwatched", label: "未看" },
      { value: "reviewed", label: "已评价" },
      { value: "recommended", label: "想推荐" },
      { value: "notInterested", label: "不感兴趣" },
      { value: "watchedUnreviewed", label: "已看未评价" },
    ],
    sortFieldLabel: "排序",
    sortOptions: [
      { value: "rank", label: "排名" },
      { value: "compositeScore", label: "综合分" },
      { value: "year", label: "年份" },
    ],
    sortDirectionLabel: "方向",
    asc: "升序",
    desc: "降序",
    reset: "重置筛选",
    noticeStatus: (label) => `已筛选：${label}`,
    noticeGenre: (genre) => `已筛选：${genre}`,
    noticeStudio: (studio) => `已筛选制作：${studio}`,
    noticeResetLastOp: "已重置筛选，定位最后操作",
  },
  results: {
    showingCount: (count) => `显示 ${count} 部作品`,
    tableAria: "榜单结果",
    mobileAria: "榜单结果（紧凑视图）",
    emptyFiltered: "没有符合条件的作品。",
    colRank: "排名",
    colTitle: "作品",
    colYear: "年份",
    colGenres: "类型",
    colScore: "综合分",
    colMarks: "我的标记",
    expandPublicDetails: "展开公开资料",
    studiosAria: "制作公司",
    scoreTooltip: (anilist, mal, bangumi) => `AniList ${anilist.toFixed(0)} / 100；MAL ${mal.toFixed(2)} / 10；Bangumi ${bangumi.toFixed(1)} / 10`,
  },
  marks: {
    ariaLabel: "个人标记",
    watched: "已看",
    reviewed: "已评价",
    recommended: "推荐",
    notInterested: "不感兴趣",
  },
  pageJump: {
    navAria: "页面导航",
    top: "回到页首",
    bottom: "跳到页尾",
    lastOp: "最后操作",
    lastOpTitle: "跳到最后一次个人操作的作品",
    lastOpDisabledTitle: "还没有个人操作记录",
  },
  dialog: {
    heading: (primaryTitle) => `${primaryTitle}详情`,
    closeAria: "关闭详情",
    rank: "排名",
    year: "年份",
    studio: "制作",
    genres: "类型",
    score: "综合分",
    progressLegend: "我的本地进度",
    noteLabel: "备注",
  },
  sync: {
    sectionAria: "私密同步设置",
    heading: "私密同步",
    checkingVault: "正在检查本地保险库…",
    activeIntro: "本地保险库已启用。连接密钥仅用于解锁同一个保险库；持有连接密钥的人可以读取和更改这些数据。",
    activeCloudConnected: "云端同步已连接，标记会自动加密同步。",
    activeCloudDisabled: "当前部署未配置云端同步，标记不会上传。",
    disconnectWarning: "断开只会移除这台设备上的本地访问，不会删除远端密文。",
    confirmDisconnect: "确认断开本地访问",
    cancel: "取消",
    disconnectButton: "断开本地保险库",
    disconnectError: "无法移除本地凭证，请检查浏览器存储设置",
    inactiveIntro: "无需账户；Cloudflare 只存储密文，无法读取你的进度。",
    inactiveCloudConnected: "创建或连接后会自动同步到云端保险库。",
    inactiveCloudDisabled: "当前部署未配置云端同步，个人进度仅保存在本机。",
    inactiveWarning: "连接密钥丢失且本地数据被清除时无法恢复，持有者可以读取和更改数据。",
    createVault: "创建私密保险库",
    connectVault: "连接已有保险库",
    statusSyncing: "正在同步…",
    statusSynced: "已同步",
    statusError: "同步失败，仍已保存在本机。可点击重试",
    statusIdle: "等待同步",
    syncNow: "立即同步",
    shareAria: "连接其他设备",
    shareHeading: "连接其他设备",
    shareBadge: "同一个保险库",
    shareDescription: "把下面的连接密钥粘贴到另一台设备即可。二维码只是可选的传递方式，不是同步本身。",
    keyLabel: "连接密钥",
    copyKey: "复制连接密钥",
    copiedKey: "连接密钥已复制",
    copyKeyFailed: "复制失败，请选择上方文本手动复制",
    showQr: "显示二维码",
    hideQr: "隐藏二维码",
    qrAria: "设备配对二维码",
    qrHeading: "二维码传递",
    qrDescription: "扫描后把得到的连接密钥粘贴到新设备；不会写入本页 URL。",
    qrCanvasAria: "用于设备配对的恢复载荷二维码",
    connectAria: "连接已有保险库",
    connectHeading: "连接已有保险库",
    connectDescription: "粘贴另一台设备复制的连接密钥。它包含恢复凭证，不是云端密文；持有它的人可以读取和修改这个保险库。",
    connectKeyPlaceholder: "粘贴以 AnimeRank 开头的连接密钥",
    connectSubmit: "连接保险库",
    connectInvalidKey: "连接密钥无效，未保存任何本地凭证",
    connectSaveError: "无法保存本地凭证，请检查浏览器存储设置",
  },
  recovery: {
    heading: "保存恢复短语",
    closeAria: "关闭恢复短语",
    warning: "恢复短语是唯一凭证",
    description: "请在离线且安全的地方保存。短语不会出现在链接、日志或网络请求中。",
    generating: "正在生成恢复短语…",
    generateError: "无法生成恢复短语，请关闭后重试",
    copyButton: "复制短语",
    copied: "已复制",
    copyFailed: "复制失败，请手动抄写",
    downloadButton: "下载恢复文本",
    downloadHeader: "AnimeRank 恢复短语",
    saveError: "无法保存本地凭证，请检查浏览器存储后重试",
    acknowledgeLabel: "我已保存恢复短语",
    continueButton: "我已安全保存，继续",
  },
};

const enMessages: Messages = {
  appStatus: {
    format(online, offlineReady, remoteSyncConfigured) {
      const networkMessage = online ? "Online." : "Offline.";
      const offlineMessage = offlineReady
        ? "Ranking and public data are available offline; recovery phrases and local progress are never cached."
        : "Offline ranking shell is not ready yet.";
      const syncMessage = remoteSyncConfigured
        ? "Remote sync is enabled; personal marks sync with encryption once a vault is connected."
        : "No remote sync endpoint is configured; personal progress stays on this device.";
      return `${networkMessage} ${offlineMessage} ${syncMessage}`;
    },
  },
  masthead: {
    hubAria: "PWE Artifacts",
    subtitle: "Public anime metadata with auditable ranking. Personal progress stays on this device.",
    emptyState: "Ranking data is being prepared.",
    langToggleLabel: "中文",
    langToggleAria: "切换至中文",
    langToggleHtmlLang: "zh-CN",
    themeToDark: "Dark mode",
    themeToDarkAria: "Switch to dark mode",
    themeToLight: "Light mode",
    themeToLightAria: "Switch to light mode",
  },
  summary: {
    sectionAria: "My progress",
    heading: "My progress",
    localNote: "All personal marks stay on this device.",
    total: "Catalog",
    watched: "Watched",
    reviewed: "Reviewed",
    recommended: "Recommended",
    notInterested: "Not interested",
    unitSuffix: (count) => ` ${pluralEn(count, "title", "titles")}`,
    filterLabel: {
      watched: "Watched",
      unwatched: "Unwatched",
      reviewed: "Reviewed",
      recommended: "Recommended",
      notInterested: "Not interested",
    },
    insightsAria: "Progress insights",
    completionRingAria: (unwatchedCount) => `View ${unwatchedCount} unwatched ${pluralEn(unwatchedCount, "title", "titles")}`,
    ringDone: "Done",
    completionHeading: "Completion",
    watchedOf: (watchedCount, totalCount) => `Watched ${watchedCount} of ${totalCount}`,
    viewUnwatched: "View unwatched",
    preferencesHeading: "Watch preferences",
    unlockHint: "Mark a title to unlock",
    basedOnWatched: "Based on watched titles",
    countWithUnit: (count) => `${count} ${pluralEn(count, "title", "titles")}`,
    emptyWatched: "No watched titles yet. Mark any title in the ranking to start.",
    topStudio: "Top studio",
    studioWithCount: (studio, count) => `${studio} · ${count} ${pluralEn(count, "title", "titles")}`,
  },
  dataTools: {
    sectionAria: "Backup and sync",
    heading: "Backup and sync",
    subtitle: "Personal marks stay in this browser by default.",
    ownershipTag: "You control your data",
    backupAria: "Local backup",
    backupHeading: "Local backup",
    backupDescription: "Export or restore your personal marks as JSON.",
    exportBackup: "Export backup",
    importBackup: "Import backup",
    confirmImportAria: "Choose import mode",
    confirmImportPrompt: "Backup verified. Choose how to import:",
    mergeImport: "Merge",
    replaceImport: "Replace existing data",
    syncAria: "Private sync",
    syncHeading: "Private sync",
    syncOptionalTag: "Optional · End-to-end encrypted",
  },
  saveStatus: {
    saved: "Saved",
    saveFailed: "Save failed",
    backupVerified: "Backup verified. Choose an import mode.",
    backupImportFailed: "Backup import failed.",
    formatBackupError: translateBackupErrorEn,
  },
  methodology: {
    sectionAria: "Methodology",
    heading: "Methodology",
    badge: "Equal-weight three sources · Auditable snapshot",
    introPrefix: "This ranking combines public ratings from ",
    introMid: ", ",
    introAnd: ", and ",
    introSuffix: ".",
    malName: "MyAnimeList (MAL)",
    normalization: "All three sources are normalized to a 0–100 scale and averaged with equal weight. Vote counts are used only as a minimum inclusion threshold.",
    mapping: "Entries are merged through auditable cross-site mappings. Sequels, films, and standalone titles are ranked separately.",
    snapshotDatePrefix: "Snapshot date: ",
    methodologyVersionPrefix: " · Methodology: ",
    snapshotDisclaimer: ". Use it as a starting point for discovery, not a substitute for personal judgment.",
  },
  filters: {
    searchLabel: "Search",
    searchPlaceholder: "Original or Chinese title",
    genreLabel: "Genre",
    allGenres: "All genres",
    studioLabel: "Studio",
    allStudios: "All studios",
    statusLabel: "Local status",
    statusOptions: [
      { value: "all", label: "All statuses" },
      { value: "watched", label: "Watched" },
      { value: "unwatched", label: "Unwatched" },
      { value: "reviewed", label: "Reviewed" },
      { value: "recommended", label: "Recommended" },
      { value: "notInterested", label: "Not interested" },
      { value: "watchedUnreviewed", label: "Watched, unreviewed" },
    ],
    sortFieldLabel: "Sort by",
    sortOptions: [
      { value: "rank", label: "Rank" },
      { value: "compositeScore", label: "Composite score" },
      { value: "year", label: "Year" },
    ],
    sortDirectionLabel: "Order",
    asc: "Ascending",
    desc: "Descending",
    reset: "Reset filters",
    noticeStatus: (label) => `Filtered: ${label}`,
    noticeGenre: (genre) => `Filtered by genre: ${genre}`,
    noticeStudio: (studio) => `Filtered by studio: ${studio}`,
    noticeResetLastOp: "Filters reset to show your last marked title.",
  },
  results: {
    showingCount: (count) => `Showing ${count} ${pluralEn(count, "title", "titles")}`,
    tableAria: "Ranking results",
    mobileAria: "Ranking results (compact view)",
    emptyFiltered: "No titles match your filters.",
    colRank: "Rank",
    colTitle: "Title",
    colYear: "Year",
    colGenres: "Genres",
    colScore: "Score",
    colMarks: "My marks",
    expandPublicDetails: "Public details",
    studiosAria: "Studios",
    scoreTooltip: (anilist, mal, bangumi) => `AniList ${anilist.toFixed(0)} / 100 · MAL ${mal.toFixed(2)} / 10 · Bangumi ${bangumi.toFixed(1)} / 10`,
  },
  marks: {
    ariaLabel: "Personal marks",
    watched: "Watched",
    reviewed: "Reviewed",
    recommended: "Recommended",
    notInterested: "Not interested",
  },
  pageJump: {
    navAria: "Page navigation",
    top: "Back to top",
    bottom: "Jump to end",
    lastOp: "Last marked",
    lastOpTitle: "Jump to the last title you updated",
    lastOpDisabledTitle: "No personal marks yet",
  },
  dialog: {
    heading: (primaryTitle) => primaryTitle,
    closeAria: "Close details",
    rank: "Rank",
    year: "Year",
    studio: "Studio",
    genres: "Genres",
    score: "Composite score",
    progressLegend: "My local progress",
    noteLabel: "Notes",
  },
  sync: {
    sectionAria: "Private sync settings",
    heading: "Private sync",
    checkingVault: "Checking local vault...",
    activeIntro: "Local vault is active. The sync key unlocks this vault; anyone holding it can read and update your data.",
    activeCloudConnected: "Cloud sync is connected; marks sync automatically with encryption.",
    activeCloudDisabled: "Cloud sync is not configured in this deployment; marks stay on this device.",
    disconnectWarning: "Disconnecting removes local access on this device only. Encrypted remote data is not deleted.",
    confirmDisconnect: "Confirm disconnect",
    cancel: "Cancel",
    disconnectButton: "Disconnect local vault",
    disconnectError: "Could not remove local credentials. Check browser storage settings.",
    inactiveIntro: "No account required. Cloudflare stores encrypted ciphertext only and cannot read your progress.",
    inactiveCloudConnected: "Once created or connected, your marks sync automatically to the cloud vault.",
    inactiveCloudDisabled: "Cloud sync is not configured in this deployment; progress stays on this device.",
    inactiveWarning: "Lost sync keys cannot be recovered if local data is cleared; anyone with the key can read and update your data.",
    createVault: "Create private vault",
    connectVault: "Connect existing vault",
    statusSyncing: "Syncing...",
    statusSynced: "Synced",
    statusError: "Sync failed; changes remain saved locally. Click to retry.",
    statusIdle: "Ready to sync",
    syncNow: "Sync now",
    shareAria: "Connect another device",
    shareHeading: "Connect another device",
    shareBadge: "Same vault",
    shareDescription: "Paste the sync key below on another device. The QR code is an optional transfer helper, not the sync itself.",
    keyLabel: "Sync key",
    copyKey: "Copy sync key",
    copiedKey: "Sync key copied",
    copyKeyFailed: "Copy failed. Select the text above and copy it manually.",
    showQr: "Show QR code",
    hideQr: "Hide QR code",
    qrAria: "Device pairing QR code",
    qrHeading: "Transfer via QR code",
    qrDescription: "Scan to copy the sync key onto a new device. It is never added to the page URL.",
    qrCanvasAria: "QR code containing the recovery payload for device pairing",
    connectAria: "Connect existing vault",
    connectHeading: "Connect existing vault",
    connectDescription: "Paste a sync key copied from another device. It holds recovery credentials, not cloud ciphertext; anyone with it can read and modify this vault.",
    connectKeyPlaceholder: "Paste your sync key (ai-anim-rank:pairing:v1:...)",
    connectSubmit: "Connect vault",
    connectInvalidKey: "Invalid sync key. No local credentials were saved.",
    connectSaveError: "Could not save local credentials. Check browser storage settings.",
  },
  recovery: {
    heading: "Save recovery phrase",
    closeAria: "Close recovery phrase",
    warning: "Your recovery phrase is the only credential",
    description: "Store it offline in a safe place. The phrase never appears in URLs, logs, or network requests.",
    generating: "Generating recovery phrase...",
    generateError: "Could not generate a recovery phrase. Close and try again.",
    copyButton: "Copy phrase",
    copied: "Copied",
    copyFailed: "Copy failed. Please write it down manually.",
    downloadButton: "Download recovery file",
    downloadHeader: "AnimeRank Recovery Phrase",
    saveError: "Could not save local credentials. Check browser storage and try again.",
    acknowledgeLabel: "I have saved my recovery phrase",
    continueButton: "I have saved it safely, continue",
  },
};

export function getMessages(lang: Lang): Messages {
  return lang === "en" ? enMessages : zhMessages;
}
