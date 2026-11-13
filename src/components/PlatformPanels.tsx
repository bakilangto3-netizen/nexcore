"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import WalletLogo from "@/components/WalletLogo";
import AdminControlCenter from "@/components/AdminControlCenter";
import { useNexcorePreferences } from "@/components/NexcorePreferences";

export type PageKey = "home" | "cpu" | "lab" | "stats" | "leaderboard" | "redeem" | "admin" | "settings";
type ProfileRow = { user_id: string; display_name: string; banned: boolean; created_at: string };
type LeaderRow = { user_id: string; display_name: string; cores: number; total_earned: number; credits: number; machine_level: number; updated_at: string; last_seen_at: string | null };
type RedeemCodeRow = { code: string; reward: number; active: boolean; max_uses: number; uses: number; created_at: string; expires_at: string | null };
type ClaimRow = { id: number; code: string; reward: number; created_at: string; user_id: string; display_name: string };
type WithdrawalRequestRow = {
  id: number;
  user_id: string;
  method: "GCash" | "PayMaya" | "Maya" | "PayPal";
  account_label: string;
  credits: number;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  reviewed_at: string | null;
  receipt_object_path: string | null;
  receipt_uploaded_at: string | null;
  display_name: string;
};

export const platformPages: { id: PageKey; label: string; icon: string }[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "leaderboard", label: "Leaderboard", icon: "leaderboard" },
  { id: "redeem", label: "Redeem Code", icon: "redeem" },
];

function NavIcon({ name }: { name: string }) {
  return <svg className="nav-icon-svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === "home" && <><path d="m3 10 9-7 9 7"/><path d="M5.5 9v11h13V9"/><path d="M9.5 20v-6h5v6"/></>}
    {name === "leaderboard" && <><path d="M8 4h8v4a4 4 0 0 1-8 0V4Z"/><path d="M8 6H4v2a4 4 0 0 0 4 4M16 6h4v2a4 4 0 0 1-4 4"/><path d="M12 12v5m-4 3h8m-7-3h6"/></>}
    {name === "redeem" && <><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H6.5A2.5 2.5 0 0 1 4 16.5v-2a3 3 0 0 0 0-5v-2Z"/><path d="M13 7.5v1m0 3v1m0 3v1"/></>}
    {name === "settings" && <><path d="M12 8.25a3.75 3.75 0 1 0 0 7.5 3.75 3.75 0 0 0 0-7.5Z"/><path d="m19.4 13.5 1.1.85-1.5 2.6-1.35-.5a7.9 7.9 0 0 1-1.7 1l-.25 1.5h-3.1l-.25-1.5a7.9 7.9 0 0 1-1.7-1l-1.35.5-1.5-2.6 1.1-.85a7.5 7.5 0 0 1 0-2l-1.1-.85 1.5-2.6 1.35.5a7.9 7.9 0 0 1 1.7-1l.25-1.5h3.1l.25 1.5a7.9 7.9 0 0 1 1.7 1l1.35-.5 1.5 2.6-1.1.85a7.5 7.5 0 0 1 0 2Z"/></>}
    {name === "wallet" && <><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H20v14H6.5A2.5 2.5 0 0 1 4 16.5v-9Z"/><path d="M4 8h16"/><path d="M20 11h-4.5a2.5 2.5 0 0 0 0 5H20"/><path d="M15.5 13.5h.01"/></>}
    {name === "admin" && <><path d="M12 3 20 6v5.3c0 4.6-3.2 7.8-8 9.7-4.8-1.9-8-5.1-8-9.7V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-4.8"/></>}
    {name === "create" && <><path d="M12 3v18M3 12h18"/><circle cx="12" cy="12" r="9"/></>}
    {name === "history" && <><path d="M3 12a9 9 0 1 0 2.64-6.36L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></>}
    {name === "shop" && <><path d="M3 8h18l-2 12H5L3 8Z"/><path d="M8 8a4 4 0 0 1 8 0"/></>}
    {name === "jobs" && <><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-11 0v2h4v-2"/></>}
    {name === "rig" && <><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h6v6H9zM9 1v3m6-3v3M9 20v3m6-3v3M1 9h3m-3 6h3m16-6h3m-3 6h3"/></>}
    {name === "lab" && <><path d="M9 3h6m-5 0v6l-5.5 9.2A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.8L14 9V3"/><path d="M8 15h8"/></>}
    {name === "cards" && <><rect x="4" y="5" width="14" height="16" rx="2"/><path d="M8 3h12a2 2 0 0 1 2 2v13M8 10h6m-6 4h6"/></>}
  </svg>;
}

function clampDockPoint(x: number, y: number, width: number, height: number) {
  const edgeX = 30;
  const edgeY = 36;
  return {
    x: Math.min(Math.max(x, edgeX), Math.max(edgeX, width - edgeX)),
    y: Math.min(Math.max(y, edgeY), Math.max(edgeY, height - edgeY)),
  };
}

export function PlatformNav({ page, setPage, isAdmin, onExitToHub, onOpenWithdrawal, customEntries, customActiveId }: {
  page: PageKey;
  setPage: (page: PageKey) => void;
  isAdmin: boolean;
  onExitToHub: () => void;
  onOpenWithdrawal: () => void;
  customEntries?: { id: string; label: string; icon: string; action: () => void; central?: boolean }[];
  customActiveId?: string;
}) {
  const { t } = useNexcorePreferences();
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const suppressToggleClickRef = useRef(false);

  useEffect(() => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    setViewport({ width, height });

    let stored: { x?: number; y?: number } | null = null;
    try {
      const raw = window.localStorage.getItem("nexcore-command-position-v1");
      if (raw) stored = JSON.parse(raw);
    } catch {
      window.localStorage.removeItem("nexcore-command-position-v1");
    }

    if (stored && Number.isFinite(stored.x) && Number.isFinite(stored.y)) {
      setPosition(clampDockPoint(Number(stored.x), Number(stored.y), width, height));
    } else {
      setPosition(clampDockPoint(width - 38, height - 58, width, height));
    }

    const handleResize = () => {
      const nextWidth = window.innerWidth;
      const nextHeight = window.innerHeight;
      setViewport({ width: nextWidth, height: nextHeight });
      setPosition(current => current
        ? clampDockPoint(current.x, current.y, nextWidth, nextHeight)
        : clampDockPoint(nextWidth - 38, nextHeight - 58, nextWidth, nextHeight));
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!position) return;
    try {
      window.localStorage.setItem("nexcore-command-position-v1", JSON.stringify(position));
    } catch {
      // The floating control remains usable when browser storage is unavailable.
    }
  }, [position]);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  const defaultEntries: { id: string; label: string; icon: string; action: () => void; central?: boolean }[] = [
    { id: "leaderboard", label: t("nav.leaderboard"), icon: "leaderboard", action: () => setPage("leaderboard") },
    { id: "withdrawal", label: t("nav.withdrawal"), icon: "wallet", action: onOpenWithdrawal },
    { id: "home", label: t("nav.home"), icon: "home", action: onExitToHub, central: true },
    { id: "redeem", label: t("nav.redeem"), icon: "redeem", action: () => setPage("redeem") },
    { id: "settings", label: t("nav.settings"), icon: "settings", action: () => setPage("settings") },
    ...(isAdmin ? [{ id: "admin", label: t("nav.admin"), icon: "admin", action: () => setPage("admin") }] : []),
  ];
  const entries = customEntries?.length ? customEntries : defaultEntries;
  const activeId = customActiveId ?? page;

  const viewPosition = position ?? {
    x: Math.max(30, viewport.width - 38),
    y: Math.max(36, viewport.height - 58),
  };
  const width = viewport.width || 360;
  const height = viewport.height || 760;
  const itemGap = width <= 540 ? 4 : 7;
  const itemWidth = Math.max(44, Math.min(88, Math.floor((width - 20 - (entries.length - 1) * itemGap) / entries.length)));
  const itemHeight = width <= 540 ? 58 : 66;
  const rowWidth = entries.length * itemWidth + (entries.length - 1) * itemGap;
  const rowCenterX = Math.min(Math.max(viewPosition.x, rowWidth / 2 + 8), width - rowWidth / 2 - 8);
  const rowYAbove = viewPosition.y - (30 + 13 + itemHeight / 2);
  const rowMinY = itemHeight / 2 + 10;
  const rowMaxY = height - itemHeight / 2 - 10;
  const rowCenterY = rowYAbove >= rowMinY
    ? Math.min(rowYAbove, rowMaxY)
    : Math.min(rowMaxY, Math.max(rowMinY, viewPosition.y + 30 + 13 + itemHeight / 2));
  const menuItems = entries.map((item, index) => {
    const x = rowCenterX - rowWidth / 2 + itemWidth / 2 + index * (itemWidth + itemGap);
    return { item, index, dx: x - viewPosition.x, dy: rowCenterY - viewPosition.y };
  });

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType !== "touch" && event.button !== 0) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: viewPosition.x,
      originY: viewPosition.y,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;

    if (!drag.moved) {
      drag.moved = true;
      setOpen(false);
    }
    setPosition(clampDockPoint(
      drag.originX + dx,
      drag.originY + dy,
      window.innerWidth,
      window.innerHeight,
    ));
  };

  const finishPointer = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (drag?.pointerId === event.pointerId && drag.moved) {
      suppressToggleClickRef.current = true;
      window.requestAnimationFrame(() => {
        suppressToggleClickRef.current = false;
      });
    }
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return <nav className="nex-command-dock" aria-label="NEXCORE navigation">
    <div className={open ? "nex-command-menu is-open" : "nex-command-menu"} aria-hidden={!open}>
      {menuItems.map(({ item, index, dx, dy }) => <button
        key={item.id}
        type="button"
        className={"nex-command-item" + (open ? " is-visible" : "") + (item.central ? " is-home" : "") + (item.id === "admin" ? " is-admin" : "")}
        tabIndex={open ? 0 : -1}
        style={{
          left: viewPosition.x,
          top: viewPosition.y,
          width: itemWidth,
          height: itemHeight,
          transform: open
            ? `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(1) rotate(0deg)`
            : "translate(-50%, -50%) scale(.72) rotate(-8deg)",
          transitionDelay: open ? `${index * 28}ms` : `${(entries.length - index - 1) * 16}ms`,
        }}
        onClick={() => { item.action(); setOpen(false); }}
        aria-current={item.id === "home" || item.id === "hub" ? undefined : activeId === item.id ? "page" : undefined}
      ><NavIcon name={item.icon}/><span>{item.label}</span></button>)}
    </div>
    {position && <button
      type="button"
      className={open ? "nex-command-toggle is-open" : "nex-command-toggle"}
      style={{ left: viewPosition.x, top: viewPosition.y }}
      aria-label={open ? "Close navigation menu" : "Open navigation menu"}
      aria-expanded={open}
      title="Drag to move · Tap to open"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishPointer}
      onPointerCancel={finishPointer}
      onClick={() => {
        if (suppressToggleClickRef.current) {
          suppressToggleClickRef.current = false;
          return;
        }
        setOpen(value => !value);
      }}
    ><span>{open ? "×" : "="}</span></button>}
  </nav>;
}

export default function PlatformPanels({ page, user, balance, machineLevel, onRedeem, onToast, onClose, onSignOut }: {
  page: PageKey; user: User | null; balance: number; machineLevel: number; onRedeem: (reward: number) => void; onToast: (message: string) => void; onClose: () => void; onSignOut: () => void;
}) {
  const supabase = getSupabaseBrowserClient();
  const { theme, setTheme, language, setLanguage, t } = useNexcorePreferences();
  const isAdmin = user?.app_metadata?.role === "admin";
  const [leaders, setLeaders] = useState<LeaderRow[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [redeemCodes, setRedeemCodes] = useState<RedeemCodeRow[]>([]);
  const [claims, setClaims] = useState<ClaimRow[]>([]);
  const [withdrawalRequests, setWithdrawalRequests] = useState<WithdrawalRequestRow[]>([]);
  const [adminTab, setAdminTab] = useState<"overview" | "codes" | "claims" | "withdrawals">("overview");
  const [showCreateCode, setShowCreateCode] = useState(false);
  const [receiptBusy, setReceiptBusy] = useState<number | null>(null);
  const [reviewBusy, setReviewBusy] = useState<number | null>(null);
  const [receiptLinks, setReceiptLinks] = useState<Record<number, string>>({});
  const [selectedPlayer, setSelectedPlayer] = useState<LeaderRow | null>(null);
  const [adminSearch, setAdminSearch] = useState("");
  const [adminMessage, setAdminMessage] = useState("");
  const [codeBusy, setCodeBusy] = useState("");
  const [loading, setLoading] = useState(false);
  const [code, setCode] = useState("");
  const [displayName, setDisplayName] = useState(String(user?.user_metadata?.display_name || user?.email?.split("@")[0] || ""));
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [settingsMessage, setSettingsMessage] = useState("");
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [compactMode, setCompactMode] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [adminCode, setAdminCode] = useState("");
  const [reward, setReward] = useState("500");
  const [maxUses, setMaxUses] = useState("25");

  useEffect(() => {
    setSoundEnabled(window.localStorage.getItem("nexcore-sfx") !== "off");
    setCompactMode(window.localStorage.getItem("nexcore-compact") === "on");
    setReducedMotion(window.localStorage.getItem("nexcore-reduced-motion") === "on");
  }, []);

  useEffect(() => {
    document.documentElement.dataset.compact = compactMode ? "on" : "off";
    document.documentElement.dataset.reducedMotion = reducedMotion ? "on" : "off";
    window.localStorage.setItem("nexcore-compact", compactMode ? "on" : "off");
    window.localStorage.setItem("nexcore-reduced-motion", reducedMotion ? "on" : "off");
  }, [compactMode, reducedMotion]);



  useEffect(() => {
    if (!["leaderboard", "redeem", "settings", "admin"].includes(page)) return;
    const scrollY = window.scrollY;
    const body = document.body;
    const root = document.documentElement;
    const old = {
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      bodyOverflow: body.style.overflow,
      bodyPaddingRight: body.style.paddingRight,
      rootOverflow: root.style.overflow,
    };
    const scrollbarWidth = Math.max(0, window.innerWidth - root.clientWidth);
    root.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = "-" + scrollY + "px";
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    if (scrollbarWidth) body.style.paddingRight = scrollbarWidth + "px";
    return () => {
      body.style.position = old.bodyPosition;
      body.style.top = old.bodyTop;
      body.style.left = old.bodyLeft;
      body.style.right = old.bodyRight;
      body.style.width = old.bodyWidth;
      body.style.overflow = old.bodyOverflow;
      body.style.paddingRight = old.bodyPaddingRight;
      root.style.overflow = old.rootOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [page]);

  const refreshAdminData = useCallback(async () => {
    if (!supabase || !isAdmin) return;
    setLoading(true);
    setAdminMessage("");
    const [playersResult, codesResult, claimsResult, withdrawalResult] = await Promise.all([
      supabase.from("profiles").select("user_id,display_name,banned,created_at").order("created_at", { ascending: false }).limit(100),
      supabase.from("redeem_codes").select("code,reward,active,max_uses,uses,created_at,expires_at").is("deleted_at", null).order("created_at", { ascending: false }).limit(100),
      supabase.from("redemption_claims").select("id,code,reward,created_at,user_id").order("created_at", { ascending: false }).limit(250),
      supabase.from("withdrawal_requests").select("id,user_id,method,account_label,credits,status,created_at,reviewed_at,receipt_object_path,receipt_uploaded_at").order("created_at", { ascending: false }).limit(100),
    ]);
    if (playersResult.error) setAdminMessage(playersResult.error.message);
    else setProfiles((playersResult.data || []) as ProfileRow[]);
    if (codesResult.error) setAdminMessage(current => current || codesResult.error.message);
    else setRedeemCodes((codesResult.data || []) as RedeemCodeRow[]);

    const rawClaims = (claimsResult.data || []) as Omit<ClaimRow, "display_name">[];
    const rawRequests = (withdrawalResult.data || []) as Omit<WithdrawalRequestRow, "display_name">[];
    if (claimsResult.error) {
      setAdminMessage(current => current || "Redemption history could not be loaded. Check admin table permissions.");
      setClaims([]);
    }
    if (withdrawalResult.error) {
      setAdminMessage(current => current || "Withdrawal records could not be loaded. Check the admin review permissions.");
      setWithdrawalRequests([]);
    }

    const ids = Array.from(new Set([
      ...rawClaims.map(row => row.user_id),
      ...rawRequests.map(row => row.user_id),
    ]));
    let nameById = new Map<string, string>();
    if (ids.length) {
      const { data: rows, error: namesError } = await supabase.from("profiles").select("user_id,display_name").in("user_id", ids);
      if (namesError) setAdminMessage(current => current || "Player names could not be loaded for the activity records.");
      nameById = new Map((rows || []).map((row: { user_id: string; display_name: string }) => [row.user_id, row.display_name]));
    }
    if (!claimsResult.error) {
      setClaims(rawClaims.map(row => ({ ...row, display_name: nameById.get(row.user_id) || "Unknown player" })));
    }
    if (!withdrawalResult.error) {
      setWithdrawalRequests(rawRequests.map(row => ({ ...row, display_name: nameById.get(row.user_id) || "Unknown player" })));
    }
    setLoading(false);
  }, [supabase, isAdmin]);

  useEffect(() => {
    if (!supabase || page !== "leaderboard") return;
    setLoading(true);
    supabase.rpc("get_nexcore_leaderboard")
      .then(({ data, error }) => { if (error) onToast("Leaderboard is not available yet."); else setLeaders((data || []) as LeaderRow[]); setLoading(false); });
  }, [page, supabase, onToast]);

  useEffect(() => {
    if (page === "admin" && isAdmin) void refreshAdminData();
  }, [page, isAdmin, refreshAdminData]);

  useEffect(() => {
    if (!supabase || page !== "admin" || !isAdmin) return;
    const channel = supabase
      .channel("nexcore-admin-withdrawal-queue")
      .on("postgres_changes", { event: "*", schema: "public", table: "withdrawal_requests" }, () => {
        void refreshAdminData();
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [page, isAdmin, supabase, refreshAdminData]);

  if (["home","cpu","lab","stats"].includes(page)) return null;

  async function redeem(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !user) return onToast(t("redeem.loginRequired"));
    const { data, error } = await supabase.rpc("redeem_nexcore_code", { p_code: code });
    if (error) return onToast(error.message);
    const amount = Number(data?.reward || 0);
    onRedeem(amount);
    setCode("");
    onToast(t("redeem.success").replace("{amount}", amount.toLocaleString()));
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !user) return;
    const name = displayName.trim().slice(0, 24);
    if (!name) return setSettingsMessage(t("settings.usernameRequired"));
    setSettingsBusy(true);
    const { error: authError } = await supabase.auth.updateUser({ data: { display_name: name } });
    if (authError) { setSettingsBusy(false); return setSettingsMessage(authError.message); }
    const { error } = await supabase.from("profiles").upsert({ user_id: user.id, display_name: name }, { onConflict: "user_id" });
    setSettingsBusy(false);
    setSettingsMessage(error ? error.message : t("settings.usernameUpdated"));
  }

  async function updateEmail(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !user) return;
    const email = newEmail.trim().toLowerCase();
    if (!email || email === user.email?.toLowerCase()) return setSettingsMessage(t("settings.differentEmail"));
    setSettingsBusy(true);
    const { error } = await supabase.auth.updateUser({ email });
    setSettingsBusy(false);
    if (error) return setSettingsMessage(error.message);
    setNewEmail("");
    setSettingsMessage(t("settings.emailConfirmation"));
  }

  async function updatePassword(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !user) return;
    if (newPassword.length < 8) return setSettingsMessage(t("settings.passwordTooShort"));
    if (newPassword !== confirmPassword) return setSettingsMessage(t("settings.passwordMismatch"));
    setSettingsBusy(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSettingsBusy(false);
    if (error) return setSettingsMessage(error.message);
    setNewPassword("");
    setConfirmPassword("");
    setSettingsMessage(t("settings.passwordUpdated"));
  }

  async function setBanned(id: string, banned: boolean) {
    if (!supabase) return;
    const { error } = await supabase.rpc("admin_set_player_banned", { p_user_id: id, p_banned: banned });
    if (error) return onToast(error.message);
    setProfiles(rows => rows.map(row => row.user_id === id ? { ...row, banned } : row));
    onToast(banned ? "Player access restricted." : "Player access restored.");
  }

  async function resetProgress(id: string) {
    if (!supabase || !window.confirm("Reset this player's machine to the starting progress? This replaces their current cloud save.")) return;
    const { data, error } = await supabase.rpc("admin_reset_player_progress", { p_user_id: id });
    if (error) return onToast(error.message);
    if (data !== true) return onToast("Reset was not applied. The player save could not be found.");
    if (id === user?.id) {
      window.localStorage.removeItem("idle-cpu-save-v1");
      window.location.reload();
      return;
    }
    onToast("Reset complete · machine level 1 and 84 starting credits restored.");
    await refreshAdminData();
  }

  async function createCode(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    const cleanCode = adminCode.trim().toUpperCase();
    const rewardAmount = Number(reward);
    const claimLimit = Number(maxUses);
    if (cleanCode.length < 3 || cleanCode.length > 40) return onToast("Code must be 3–40 characters.");
    if (!Number.isFinite(rewardAmount) || rewardAmount <= 0 || !Number.isInteger(claimLimit) || claimLimit < 1) return onToast("Enter a valid reward and claim limit.");
    setCodeBusy("CREATE");
    const { error } = await supabase.rpc("admin_create_redeem_code", { p_code: cleanCode, p_reward: rewardAmount, p_max_uses: claimLimit, p_expires_at: null });
    setCodeBusy("");
    if (error) return onToast(error.message);
    setAdminCode("");
    setShowCreateCode(false);
    await refreshAdminData();
    setAdminTab("codes");
    onToast("Redeem code created and added to the code list.");
  }

  async function toggleCode(row: RedeemCodeRow) {
    if (!supabase) return;
    setCodeBusy(row.code);
    const { data, error } = await supabase.rpc("admin_set_redeem_code_active", { p_code: row.code, p_active: !row.active });
    setCodeBusy("");
    if (error) return onToast(error.message);
    if (data !== true) return onToast("The code was not changed. Refresh and try again.");
    setRedeemCodes(rows => rows.map(item => item.code === row.code ? { ...item, active: !row.active } : item));
    onToast(!row.active ? "Redeem code activated." : "Redeem code disabled.");
  }

  async function deleteCode(row: RedeemCodeRow) {
    if (!supabase || !window.confirm(`Delete ${row.code}? Used codes keep their redemption records for audit history.`)) return;
    setCodeBusy(`DELETE:${row.code}`);
    const { data, error } = await supabase.rpc("admin_delete_redeem_code", { p_code: row.code });
    setCodeBusy("");
    if (error) return onToast(error.message);
    if (data !== "deleted" && data !== "archived") return onToast("The code could not be deleted. Refresh and try again.");
    setRedeemCodes(rows => rows.filter(item => item.code !== row.code));
    await refreshAdminData();
    onToast(data === "archived" ? "Code archived. Existing redemption records were preserved." : "Unused redeem code deleted.");
  }

  async function uploadWithdrawalReceipt(row: WithdrawalRequestRow, file: File) {
    if (!supabase || !isAdmin) return;
    const allowed = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
    if (!allowed.includes(file.type)) return onToast("Use a PNG, JPG, WEBP, or PDF receipt.");
    if (file.size > 5 * 1024 * 1024) return onToast("Receipt files must be 5 MB or smaller.");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-90) || "receipt";
    const path = row.id + "/" + Date.now() + "-" + safeName;
    setReceiptBusy(row.id);
    const { error: uploadError } = await supabase.storage
      .from("nexcore-withdrawal-receipts")
      .upload(path, file, { upsert: false, contentType: file.type });
    if (uploadError) {
      setReceiptBusy(null);
      return onToast("Receipt upload failed: " + uploadError.message);
    }
    const { data, error } = await supabase.rpc("admin_set_withdrawal_receipt", {
      p_request_id: row.id,
      p_receipt_object_path: path,
    });
    if (error || data !== true) {
      await supabase.storage.from("nexcore-withdrawal-receipts").remove([path]);
      setReceiptBusy(null);
      return onToast(error?.message || "Receipt could not be attached to this request.");
    }
    setReceiptLinks(current => { const next = { ...current }; delete next[row.id]; return next; });
    setReceiptBusy(null);
    await refreshAdminData();
    onToast("Receipt attached. The player can now view it in their request records.");
  }

  async function openWithdrawalReceipt(row: WithdrawalRequestRow) {
    if (!supabase || !isAdmin || !row.receipt_object_path) return;
    const { data, error } = await supabase.storage
      .from("nexcore-withdrawal-receipts")
      .createSignedUrl(row.receipt_object_path, 600);
    if (error || !data?.signedUrl) return onToast(error?.message || "Receipt preview is unavailable.");
    setReceiptLinks(current => ({ ...current, [row.id]: data.signedUrl }));
  }

  async function reviewWithdrawal(row: WithdrawalRequestRow, status: "approved" | "rejected") {
    if (!supabase || !isAdmin) return;
    if (row.status !== "pending") return onToast("This request has already been reviewed.");
    if (status === "approved" && !row.receipt_object_path) {
      return onToast("Attach a receipt before approving this request.");
    }
    const label = status === "approved" ? "approve" : "decline";
    if (!window.confirm("Confirm " + label + " for request NX-" + String(row.id).padStart(6, "0") + "? This changes the request status only; it does not transfer money.")) return;
    setReviewBusy(row.id);
    const { data, error } = await supabase.rpc("admin_review_withdrawal_request", {
      p_request_id: row.id,
      p_status: status,
    });
    setReviewBusy(null);
    if (error) return onToast(error.message);
    if (data !== true) return onToast("The request was already reviewed. Refresh the queue.");
    await refreshAdminData();
    onToast(status === "approved" ? "Request approved · status updated." : "Request declined.");
  }

  function formatLastSeen(timestamp: string | null) {
    if (!timestamp) return t("leaderboard.noRecent");
    const elapsed = Math.max(0, Date.now() - new Date(timestamp).getTime());
    if (elapsed < 90_000) return t("leaderboard.onlineNow");
    const minutes = Math.floor(elapsed / 60_000);
    if (minutes < 60) return t("leaderboard.lastOnlineMinutes").replace("{n}", String(minutes));
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return t("leaderboard.lastOnlineHours").replace("{n}", String(hours));
    return new Date(timestamp).toLocaleString(({en:"en-US",tl:"fil-PH",es:"es-ES",ja:"ja-JP",zh:"zh-CN"} as const)[language]);
  }

  return <section className="platform-page">
    {page === "leaderboard" && <div className="admin-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={`admin-modal platform-tool-modal platform-tool-modal-leaderboard`} role="dialog" aria-modal="true" aria-labelledby="leaderboard-modal-title">
        <header className="admin-modal-head platform-tool-head">
          <div className="admin-modal-brand platform-tool-brand">
            <span className="admin-brand-mark"><NavIcon name="leaderboard"/></span>
            <div>
              <span className="panel-kicker">{t("leaderboard.kicker")}</span>
              <h2 id="leaderboard-modal-title">{t("leaderboard.title")}</h2>
              <p className="platform-tool-description">{t("leaderboard.description")}</p>
            </div>
          </div>
          <button className="admin-modal-close" type="button" onClick={onClose} aria-label={t("common.close")}>×</button>
        </header>
        <div className="admin-modal-body platform-tool-body">
      <div className="section-heading"><div><span className="panel-kicker">{t("leaderboard.kicker")}</span><h2>{t("leaderboard.title")}</h2></div><span className="section-caption">{t("leaderboard.top")}</span></div>
      <div className="platform-panel">
        {loading ? <p className="panel-empty">{t("leaderboard.loading")}</p> : leaders.length ? leaders.map((row, i) => <div className="leader-row" key={row.user_id}>
          <b className="leader-rank">{String(i + 1).padStart(2,"0")}</b>
          <span className="leader-avatar">{row.display_name.slice(0,1).toUpperCase()}</span>
          <span className="leader-name">{row.display_name}<small>{t("game.upgradeLevel")} {row.machine_level} · {row.cores} {t("game.activeCores").toLowerCase()}</small></span>
          <strong>{Number(row.total_earned).toLocaleString()} <small>{t("leaderboard.earned")}</small></strong>
          <button type="button" className="leader-profile-trigger" aria-label={`View ${row.display_name}'s profile`} title={t("leaderboard.profile")} onClick={() => setSelectedPlayer(row)}>
            <NavIcon name="admin"/>
          </button>
        </div>) : <p className="panel-empty">{t("leaderboard.empty")}</p>}
      </div>
      {selectedPlayer && <div className="leader-profile-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedPlayer(null); }}>
        <section className="leader-profile-modal" role="dialog" aria-modal="true" aria-labelledby="leader-profile-title">
          <header className="leader-profile-head">
            <div className="leader-profile-avatar">{selectedPlayer.display_name.slice(0,1).toUpperCase()}</div>
            <div>
              <span className="panel-kicker">{t("leaderboard.profile")}</span>
              <h3 id="leader-profile-title">{selectedPlayer.display_name}</h3>
              <span className={selectedPlayer.last_seen_at && Date.now() - new Date(selectedPlayer.last_seen_at).getTime() < 90_000 ? "leader-online-status online" : "leader-online-status offline"}>
                <i/>{selectedPlayer.last_seen_at && Date.now() - new Date(selectedPlayer.last_seen_at).getTime() < 90_000 ? t("leaderboard.online") : t("leaderboard.offline")}
              </span>
            </div>
            <button type="button" className="leader-profile-close" onClick={() => setSelectedPlayer(null)} aria-label="Close player profile">×</button>
          </header>
          <div className="leader-profile-stats">
            <div><span>{t("settings.username")}</span><b>{selectedPlayer.display_name}</b></div>
            <div><span>{t("settings.machineLevel")}</span><b>LVL {selectedPlayer.machine_level}</b></div>
            <div><span>{t("settings.credits")}</span><b>{Number(selectedPlayer.credits).toLocaleString()}</b></div>
            <div><span>{t("leaderboard.totalEarned")}</span><b>{Number(selectedPlayer.total_earned).toLocaleString()}</b></div>
            <div><span>{t("leaderboard.activeCores")}</span><b>{selectedPlayer.cores}</b></div>
          </div>
          <div className="leader-profile-lastseen">
            <span>{t("leaderboard.lastOnline")}</span>
            <b>{formatLastSeen(selectedPlayer.last_seen_at)}</b>
            <small>{selectedPlayer.last_seen_at ? new Date(selectedPlayer.last_seen_at).toLocaleString(({en:"en-US",tl:"fil-PH",es:"es-ES",ja:"ja-JP",zh:"zh-CN"} as const)[language]) : t("leaderboard.noActivity")}</small>
          </div>
        </section>
      </div>}
    </div>
      </section>
    </div>}{page === "redeem" && <div className="admin-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={`admin-modal platform-tool-modal platform-tool-modal-redeem`} role="dialog" aria-modal="true" aria-labelledby="redeem-modal-title">
        <header className="admin-modal-head platform-tool-head">
          <div className="admin-modal-brand platform-tool-brand">
            <span className="admin-brand-mark"><NavIcon name="redeem"/></span>
            <div>
              <span className="panel-kicker">{t("redeem.kicker")}</span>
              <h2 id="redeem-modal-title">{t("redeem.title")}</h2>
              <p className="platform-tool-description">{t("redeem.description")}</p>
            </div>
          </div>
          <button className="admin-modal-close" type="button" onClick={onClose} aria-label="Close Redeem Code">×</button>
        </header>
        <div className="admin-modal-body platform-tool-body"><div className="section-heading"><div><span className="panel-kicker">{t("redeem.kicker")}</span><h2>{t("redeem.heading")}</h2></div><span className="section-caption">{t("redeem.unlock")}</span></div><div className="platform-panel redeem-panel"><div className="feature-symbol">◇</div><p>{t("redeem.prompt")}</p><form onSubmit={redeem}><label htmlFor="redeem-code">{t("redeem.code")}</label><input id="redeem-code" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder={t("redeem.placeholder")} maxLength={40} required/><button className="platform-primary" type="submit" disabled={!user}>{t("redeem.submit")} <span>→</span></button></form><small>{t("redeem.once")}</small></div></div>
      </section>
    </div>}{page === "settings" && <div className="settings-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <header className="settings-modal-head">
          <div className="settings-heading-mark"><NavIcon name="settings"/></div>
          <div><span className="panel-kicker">{t("settings.eyebrow")}</span><h2 id="settings-title">{t("settings.title")}</h2><p>{t("settings.description")}</p></div>
          <button className="settings-close" onClick={onClose} aria-label={t("common.close")}>×</button>
        </header>
        <div className="settings-profile-card">
          <div className="profile-avatar-large">{displayName.slice(0,1).toUpperCase() || "N"}</div>
          <div className="settings-profile-info"><b>{displayName || t("settings.operator")}</b><span>{user?.email || t("settings.noEmail")}</span><small><i/> {t("settings.connected")}</small></div>
          <div className="settings-level-badge"><span>{t("settings.machineLevel")}</span><b>{machineLevel}</b></div>
          <a className="settings-profile-edit" href="/profile">{t("settings.editProfile")} <span>↗</span></a>
        </div>
        <div className="settings-preference-grid">
          <section className="settings-preference-card"><div className="settings-preference-copy"><span>{t("settings.language")}</span><b>{t("settings.languageDescription")}</b></div><div className="settings-language-options" role="group" aria-label={t("settings.language")}>
            {([{id:"en",flag:"🇺🇸",label:"English"},{id:"tl",flag:"🇵🇭",label:"Filipino"},{id:"es",flag:"🇪🇸",label:"Español"},{id:"ja",flag:"🇯🇵",label:"日本語"},{id:"zh",flag:"🇨🇳",label:"中文"}] as const).map(item => <button key={item.id} type="button" className={language === item.id ? "settings-choice is-selected" : "settings-choice"} aria-pressed={language === item.id} onClick={() => setLanguage(item.id)}><span>{item.flag}</span>{item.label}</button>)}
          </div></section>
          <section className="settings-preference-card"><div className="settings-preference-copy"><span>{t("settings.appearance")}</span><b>{t("settings.appearanceDescription")}</b></div><div className="settings-choice-row" role="group" aria-label={t("settings.appearance")}><button type="button" className={theme === "dark" ? "settings-choice is-selected" : "settings-choice"} aria-pressed={theme === "dark"} onClick={() => setTheme("dark")}><span className="theme-choice-icon">◐</span>{t("settings.dark")}</button><button type="button" className={theme === "light" ? "settings-choice is-selected" : "settings-choice"} aria-pressed={theme === "light"} onClick={() => setTheme("light")}><span className="theme-choice-icon">☼</span>{t("settings.light")}</button></div></section>
        </div>
        <div className="settings-experience-grid">
          <section className="settings-experience-card"><div><b>{t("settings.compact")}</b><small>{t("settings.compactDescription")}</small></div><button type="button" className={compactMode ? "settings-toggle is-on" : "settings-toggle"} aria-pressed={compactMode} onClick={() => setCompactMode(value => !value)}><i/>{compactMode ? t("settings.on") : t("settings.off")}</button></section>
          <section className="settings-experience-card"><div><b>{t("settings.motion")}</b><small>{t("settings.motionDescription")}</small></div><button type="button" className={reducedMotion ? "settings-toggle is-on" : "settings-toggle"} aria-pressed={reducedMotion} onClick={() => setReducedMotion(value => !value)}><i/>{reducedMotion ? t("settings.on") : t("settings.off")}</button></section>
        </div>
        <div className="settings-audio-card">
          <div><span>{t("settings.sound")}</span><b>{t("settings.soundTitle")}</b><small>{t("settings.soundDescription")}</small></div>
          <button type="button" className={soundEnabled ? "sound-toggle is-on" : "sound-toggle"} aria-pressed={soundEnabled} onClick={() => {
            const next = !soundEnabled;
            setSoundEnabled(next);
            window.localStorage.setItem("nexcore-sfx", next ? "on" : "off");
            window.dispatchEvent(new Event("nexcore:sfx-change"));
          }}><i/>{soundEnabled ? t("settings.soundOn") : t("settings.soundOff")}</button>
        </div>
        <div className="settings-info-grid">
          <div className="settings-info-item"><span>{t("settings.username")}</span><b>{displayName || t("settings.operator")}</b></div>
          <div className="settings-info-item"><span>{t("settings.email")}</span><b>{user?.email || "—"}</b></div>
          <div className="settings-info-item settings-id-item"><span>{t("settings.userId")}</span><b>{user?.id || "—"}</b></div>
          <div className="settings-info-item"><span>{t("settings.machineLevel")}</span><b>LVL {machineLevel}</b></div>
          <div className="settings-info-item"><span>{t("settings.credits")}</span><b>{Math.floor(balance).toLocaleString()}</b></div>
        </div>
        <div className="settings-forms-grid">
          <form className="settings-form-card" onSubmit={saveProfile}>
            <div className="settings-form-title"><span>01</span><div><b>{t("settings.username")}</b><small>{t("settings.enterUsername")}</small></div></div>
            <label htmlFor="settings-username">{t("settings.newUsername")}</label>
            <input id="settings-username" value={displayName} onChange={event => setDisplayName(event.target.value)} maxLength={24} placeholder={t("settings.enterUsername")}/>
            <button className="platform-primary" type="submit" disabled={settingsBusy}>{t("settings.saveUsername")}</button>
          </form>
          <form className="settings-form-card" onSubmit={updateEmail}>
            <div className="settings-form-title"><span>02</span><div><b>{t("settings.changeEmail")}</b><small>{t("settings.confirmEmail")}</small></div></div>
            <label htmlFor="settings-email">{t("settings.newEmail")}</label>
            <input id="settings-email" type="email" value={newEmail} onChange={event => setNewEmail(event.target.value)} placeholder={t("settings.emailPlaceholder")} autoComplete="email" required/>
            <button className="platform-primary" type="submit" disabled={settingsBusy}>{t("settings.updateEmail")}</button>
          </form>
          <form className="settings-form-card" onSubmit={updatePassword}>
            <div className="settings-form-title"><span>03</span><div><b>{t("settings.changePassword")}</b><small>{t("settings.strongPassword")}</small></div></div>
            <label htmlFor="settings-password">{t("settings.newPassword")}</label>
            <input id="settings-password" type="password" value={newPassword} onChange={event => setNewPassword(event.target.value)} placeholder={t("settings.passwordPlaceholder")} minLength={8} autoComplete="new-password" required/>
            <label htmlFor="settings-password-confirm">{t("settings.confirmPassword")}</label>
            <input id="settings-password-confirm" type="password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} placeholder={t("settings.reenterPassword")} minLength={8} autoComplete="new-password" required/>
            <button className="platform-primary" type="submit" disabled={settingsBusy}>{t("settings.updatePassword")}</button>
          </form>
        </div>
        {settingsMessage && <p className="settings-message" role="status">{settingsMessage}</p>}
        <footer className="settings-modal-footer"><span>{t("settings.secureSettings")}</span><button className="settings-logout" onClick={onSignOut}><span>↪</span> {t("settings.logout")}</button></footer>
      </section>
    </div>}
    {page === "admin" && <AdminControlCenter user={user} onClose={onClose} onToast={onToast} />}
      </section>;
}
