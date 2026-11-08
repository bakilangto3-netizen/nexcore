"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import WalletLogo from "@/components/WalletLogo";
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
  </svg>;
}

export function PlatformNav({ page, setPage, isAdmin, onExitToHub, onOpenWithdrawal }: {
  page: PageKey;
  setPage: (page: PageKey) => void;
  isAdmin: boolean;
  onExitToHub: () => void;
  onOpenWithdrawal: () => void;
}) {
  const { t } = useNexcorePreferences();
  const items = [platformPages[0], platformPages[1], { id: "settings" as PageKey, label: "Settings", icon: "settings" }, platformPages[2], ...(isAdmin ? [{ id: "admin" as PageKey, label: "Admin", icon: "admin" }] : [])];
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setCanScrollLeft(track.scrollLeft > 2);
    setCanScrollRight(track.scrollLeft + track.clientWidth < track.scrollWidth - 2);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    updateScrollState();
    track.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);
    return () => {
      track.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [updateScrollState]);

  const slide = (direction: -1 | 1) => {
    trackRef.current?.scrollBy({ left: direction * 220, behavior: "smooth" });
  };

  return <nav className="glass-nav bottom-nav" aria-label="Main navigation">
    <button type="button" className="nav-slide-arrow" aria-label="Slide navigation left" title="Previous navigation items" disabled={!canScrollLeft} onClick={() => slide(-1)}>‹</button>
    <div className="nav-track" ref={trackRef}>
      <button type="button" className="nav-special" onClick={onExitToHub}>
        <NavIcon name="home"/><span>{t("nav.allGames")}</span>
      </button>
      <button type="button" className="nav-special" onClick={onOpenWithdrawal}>
        <NavIcon name="wallet"/><span>{t("nav.withdrawal")}</span>
      </button>
      {items.map(item => <button type="button" key={item.id} className={page === item.id ? "nav-active" : ""} aria-current={page === item.id ? "page" : undefined} onClick={() => { setPage(item.id); if (item.id === "home") document.getElementById("top")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
        <NavIcon name={item.icon}/><span>{t("nav." + item.id)}</span>
      </button>)}
    </div>
    <button type="button" className="nav-slide-arrow" aria-label="Slide navigation right" title="Next navigation items" disabled={!canScrollRight} onClick={() => slide(1)}>›</button>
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
  const [adminCode, setAdminCode] = useState("");
  const [reward, setReward] = useState("500");
  const [maxUses, setMaxUses] = useState("25");

  useEffect(() => {
    setSoundEnabled(window.localStorage.getItem("nexcore-sfx") !== "off");
  }, []);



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
    if (!supabase || !user) return onToast("Sign in to redeem a code.");
    const { data, error } = await supabase.rpc("redeem_nexcore_code", { p_code: code });
    if (error) return onToast(error.message);
    const amount = Number(data?.reward || 0);
    onRedeem(amount);
    setCode("");
    onToast(`Code accepted · +${amount.toLocaleString()} credits`);
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !user) return;
    const name = displayName.trim().slice(0, 24);
    if (!name) return setSettingsMessage("Enter a username first.");
    setSettingsBusy(true);
    const { error: authError } = await supabase.auth.updateUser({ data: { display_name: name } });
    if (authError) { setSettingsBusy(false); return setSettingsMessage(authError.message); }
    const { error } = await supabase.from("profiles").upsert({ user_id: user.id, display_name: name }, { onConflict: "user_id" });
    setSettingsBusy(false);
    setSettingsMessage(error ? error.message : "Username updated successfully.");
  }

  async function updateEmail(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !user) return;
    const email = newEmail.trim().toLowerCase();
    if (!email || email === user.email?.toLowerCase()) return setSettingsMessage("Enter a different email address.");
    setSettingsBusy(true);
    const { error } = await supabase.auth.updateUser({ email });
    setSettingsBusy(false);
    if (error) return setSettingsMessage(error.message);
    setNewEmail("");
    setSettingsMessage("Email confirmation sent. Your new address will take effect after it is verified.");
  }

  async function updatePassword(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !user) return;
    if (newPassword.length < 8) return setSettingsMessage("Use a password with at least 8 characters.");
    if (newPassword !== confirmPassword) return setSettingsMessage("The new passwords do not match.");
    setSettingsBusy(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSettingsBusy(false);
    if (error) return setSettingsMessage(error.message);
    setNewPassword("");
    setConfirmPassword("");
    setSettingsMessage("Password updated successfully.");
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
    if (!timestamp) return "No recent activity";
    const elapsed = Math.max(0, Date.now() - new Date(timestamp).getTime());
    if (elapsed < 90_000) return "Online now";
    const minutes = Math.floor(elapsed / 60_000);
    if (minutes < 60) return `Last online ${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `Last online ${hours}h ago`;
    return new Date(timestamp).toLocaleString();
  }

  return <section className="platform-page">
    {page === "leaderboard" && <div className="admin-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={`admin-modal platform-tool-modal platform-tool-modal-leaderboard`} role="dialog" aria-modal="true" aria-labelledby="leaderboard-modal-title">
        <header className="admin-modal-head platform-tool-head">
          <div className="admin-modal-brand platform-tool-brand">
            <span className="admin-brand-mark"><NavIcon name="leaderboard"/></span>
            <div>
              <span className="panel-kicker">NEXCORE / GLOBAL RANKINGS</span>
              <h2 id="leaderboard-modal-title">Leaderboard</h2>
              <p className="platform-tool-description">See where operators stand across the NEXCORE network.</p>
            </div>
          </div>
          <button className="admin-modal-close" type="button" onClick={onClose} aria-label="Close Leaderboard">×</button>
        </header>
        <div className="admin-modal-body platform-tool-body">
      <div className="section-heading"><div><span className="panel-kicker">GLOBAL RANKINGS</span><h2>Leaderboard</h2></div><span className="section-caption">TOP OPERATORS</span></div>
      <div className="platform-panel">
        {loading ? <p className="panel-empty">Loading rankings…</p> : leaders.length ? leaders.map((row, i) => <div className="leader-row" key={row.user_id}>
          <b className="leader-rank">{String(i + 1).padStart(2,"0")}</b>
          <span className="leader-avatar">{row.display_name.slice(0,1).toUpperCase()}</span>
          <span className="leader-name">{row.display_name}<small>LVL {row.machine_level} · {row.cores} active cores</small></span>
          <strong>{Number(row.total_earned).toLocaleString()} <small>earned</small></strong>
          <button type="button" className="leader-profile-trigger" aria-label={`View ${row.display_name}'s profile`} title="View player profile" onClick={() => setSelectedPlayer(row)}>
            <NavIcon name="admin"/>
          </button>
        </div>) : <p className="panel-empty">No ranked operators yet. Start building to appear here.</p>}
      </div>
      {selectedPlayer && <div className="leader-profile-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedPlayer(null); }}>
        <section className="leader-profile-modal" role="dialog" aria-modal="true" aria-labelledby="leader-profile-title">
          <header className="leader-profile-head">
            <div className="leader-profile-avatar">{selectedPlayer.display_name.slice(0,1).toUpperCase()}</div>
            <div>
              <span className="panel-kicker">OPERATOR PROFILE</span>
              <h3 id="leader-profile-title">{selectedPlayer.display_name}</h3>
              <span className={selectedPlayer.last_seen_at && Date.now() - new Date(selectedPlayer.last_seen_at).getTime() < 90_000 ? "leader-online-status online" : "leader-online-status offline"}>
                <i/>{selectedPlayer.last_seen_at && Date.now() - new Date(selectedPlayer.last_seen_at).getTime() < 90_000 ? "ONLINE" : "OFFLINE"}
              </span>
            </div>
            <button type="button" className="leader-profile-close" onClick={() => setSelectedPlayer(null)} aria-label="Close player profile">×</button>
          </header>
          <div className="leader-profile-stats">
            <div><span>{t("settings.username")}</span><b>{selectedPlayer.display_name}</b></div>
            <div><span>{t("settings.machineLevel")}</span><b>LVL {selectedPlayer.machine_level}</b></div>
            <div><span>{t("settings.credits")}</span><b>{Number(selectedPlayer.credits).toLocaleString()}</b></div>
            <div><span>TOTAL EARNED</span><b>{Number(selectedPlayer.total_earned).toLocaleString()}</b></div>
            <div><span>ACTIVE CPU CORES</span><b>{selectedPlayer.cores}</b></div>
          </div>
          <div className="leader-profile-lastseen">
            <span>LAST ONLINE</span>
            <b>{formatLastSeen(selectedPlayer.last_seen_at)}</b>
            <small>{selectedPlayer.last_seen_at ? new Date(selectedPlayer.last_seen_at).toLocaleString() : "No activity has been recorded yet."}</small>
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
              <span className="panel-kicker">NEXCORE / REWARDS CENTER</span>
              <h2 id="redeem-modal-title">Redeem Code</h2>
              <p className="platform-tool-description">Enter a reward code to add credits to your Machine Idle account.</p>
            </div>
          </div>
          <button className="admin-modal-close" type="button" onClick={onClose} aria-label="Close Redeem Code">×</button>
        </header>
        <div className="admin-modal-body platform-tool-body"><div className="section-heading"><div><span className="panel-kicker">REWARDS CENTER</span><h2>Redeem a code</h2></div><span className="section-caption">UNLOCK EXTRA CREDITS</span></div><div className="platform-panel redeem-panel"><div className="feature-symbol">◇</div><p>Have a NEXCORE reward code? Enter it below to add credits to your account.</p><form onSubmit={redeem}><label htmlFor="redeem-code">REWARD CODE</label><input id="redeem-code" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="ENTER YOUR CODE" maxLength={40} required/><button className="platform-primary" type="submit" disabled={!user}>REDEEM CODE <span>→</span></button></form><small>Each code can be claimed once per account.</small></div></div>
      </section>
    </div>}{page === "settings" && <div className="settings-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <header className="settings-modal-head">
          <div className="settings-heading-mark"><NavIcon name="settings"/></div>
          <div><span className="panel-kicker">{t("settings.eyebrow")}</span><h2 id="settings-title">{t("settings.title")}</h2><p>{t("settings.description")}</p></div>
          <button className="settings-close" onClick={onClose} aria-label="Close settings">×</button>
        </header>
        <div className="settings-profile-card">
          <div className="profile-avatar-large">{displayName.slice(0,1).toUpperCase() || "N"}</div>
          <div className="settings-profile-info"><b>{displayName || "Operator"}</b><span>{user?.email || "No email available"}</span><small><i/> {t("settings.connected")}</small></div>
          <div className="settings-level-badge"><span>MACHINE LEVEL</span><b>{machineLevel}</b></div>
          <a className="settings-profile-edit" href="/profile">{t("settings.editProfile")} <span>↗</span></a>
        </div>
        <div className="settings-preference-grid">
          <section className="settings-preference-card"><div className="settings-preference-copy"><span>{t("settings.language")}</span><b>{t("settings.languageDescription")}</b></div><div className="settings-choice-row" role="group" aria-label="Language"><button type="button" className={language === "en" ? "settings-choice is-selected" : "settings-choice"} aria-pressed={language === "en"} onClick={() => setLanguage("en")}>🇺🇸 {t("settings.english")}</button><button type="button" className={language === "tl" ? "settings-choice is-selected" : "settings-choice"} aria-pressed={language === "tl"} onClick={() => setLanguage("tl")}>🇵🇭 {t("settings.filipino")}</button></div></section>
          <section className="settings-preference-card"><div className="settings-preference-copy"><span>{t("settings.appearance")}</span><b>{t("settings.appearanceDescription")}</b></div><div className="settings-choice-row" role="group" aria-label="Appearance"><button type="button" className={theme === "dark" ? "settings-choice is-selected" : "settings-choice"} aria-pressed={theme === "dark"} onClick={() => setTheme("dark")}><span className="theme-choice-icon">◐</span>{t("settings.dark")}</button><button type="button" className={theme === "light" ? "settings-choice is-selected" : "settings-choice"} aria-pressed={theme === "light"} onClick={() => setTheme("light")}><span className="theme-choice-icon">☼</span>{t("settings.light")}</button></div></section>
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
          <div className="settings-info-item"><span>USERNAME</span><b>{displayName || "Operator"}</b></div>
          <div className="settings-info-item"><span>{t("settings.email")}</span><b>{user?.email || "—"}</b></div>
          <div className="settings-info-item settings-id-item"><span>{t("settings.userId")}</span><b>{user?.id || "—"}</b></div>
          <div className="settings-info-item"><span>MACHINE LEVEL</span><b>LVL {machineLevel}</b></div>
          <div className="settings-info-item"><span>AVAILABLE CREDITS</span><b>{Math.floor(balance).toLocaleString()}</b></div>
        </div>
        <div className="settings-forms-grid">
          <form className="settings-form-card" onSubmit={saveProfile}>
            <div className="settings-form-title"><span>01</span><div><b>Username</b><small>Update your public operator name</small></div></div>
            <label htmlFor="settings-username">{t("settings.newUsername")}</label>
            <input id="settings-username" value={displayName} onChange={event => setDisplayName(event.target.value)} maxLength={24} placeholder="Enter username"/>
            <button className="platform-primary" type="submit" disabled={settingsBusy}>{t("settings.saveUsername")}</button>
          </form>
          <form className="settings-form-card" onSubmit={updateEmail}>
            <div className="settings-form-title"><span>02</span><div><b>{t("settings.changeEmail")}</b><small>Confirm your new email address</small></div></div>
            <label htmlFor="settings-email">{t("settings.newEmail")}</label>
            <input id="settings-email" type="email" value={newEmail} onChange={event => setNewEmail(event.target.value)} placeholder="newaddress@gmail.com" autoComplete="email" required/>
            <button className="platform-primary" type="submit" disabled={settingsBusy}>{t("settings.updateEmail")}</button>
          </form>
          <form className="settings-form-card" onSubmit={updatePassword}>
            <div className="settings-form-title"><span>03</span><div><b>{t("settings.changePassword")}</b><small>Choose a strong password (8+ characters)</small></div></div>
            <label htmlFor="settings-password">{t("settings.newPassword")}</label>
            <input id="settings-password" type="password" value={newPassword} onChange={event => setNewPassword(event.target.value)} placeholder="At least 8 characters" minLength={8} autoComplete="new-password" required/>
            <label htmlFor="settings-password-confirm">{t("settings.confirmPassword")}</label>
            <input id="settings-password-confirm" type="password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} placeholder="Re-enter new password" minLength={8} autoComplete="new-password" required/>
            <button className="platform-primary" type="submit" disabled={settingsBusy}>{t("settings.updatePassword")}</button>
          </form>
        </div>
        {settingsMessage && <p className="settings-message" role="status">{settingsMessage}</p>}
        <footer className="settings-modal-footer"><span>SECURE ACCOUNT SETTINGS</span><button className="settings-logout" onClick={onSignOut}><span>↪</span> {t("settings.logout")}</button></footer>
      </section>
    </div>}
    {page === "admin" && <div className="admin-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="admin-title">
        <header className="admin-modal-head">
          <div className="admin-modal-brand">
            <span className="admin-brand-mark"><NavIcon name="admin"/></span>
            <div><span className="panel-kicker">NEXCORE CONTROL ROOM</span><h2 id="admin-title">Admin console</h2></div>
          </div>
          <div className="admin-header-actions">
            {isAdmin && <>
              <button className="admin-head-icon-button" type="button" title="Create redeem code" aria-label="Create redeem code" onClick={() => setShowCreateCode(true)}><NavIcon name="create"/></button>
              <button className="admin-head-icon-button admin-head-withdrawals" type="button" title="Withdrawal records" aria-label="Withdrawal records" onClick={() => { setAdminTab("withdrawals"); void refreshAdminData(); }}><NavIcon name="history"/><span>Withdrawal Records</span></button>
            </>}
            <button className="admin-modal-close" type="button" onClick={onClose} aria-label="Close admin console">×</button>
          </div>
        </header>
        <div className="admin-modal-body">
          {!isAdmin ? <div className="platform-panel panel-empty">Administrator permission is required.</div> : <>
            {adminMessage && <p className="admin-inline-message" role="status">{adminMessage}</p>}
            <nav className="admin-content-tabs" aria-label="Admin sections">
              <button type="button" className={adminTab === "overview" ? "active" : ""} onClick={() => setAdminTab("overview")}>Overview</button>
              <button type="button" className={adminTab === "codes" ? "active" : ""} onClick={() => setAdminTab("codes")}>Codes <b>{redeemCodes.length}</b></button>
              <button type="button" className={adminTab === "claims" ? "active" : ""} onClick={() => setAdminTab("claims")}>Redeemed <b>{claims.length}</b></button>
            </nav>
            {adminTab === "overview" && <>
              <div className="admin-metrics">
                <div className="admin-metric"><span>REGISTERED PLAYERS</span><b>{profiles.length}</b><small>Latest 100 accounts</small></div>
                <div className="admin-metric"><span>REDEEM CODES</span><b>{redeemCodes.length}</b><small>{redeemCodes.filter(item => item.active).length} active</small></div>
                <div className="admin-metric"><span>TOTAL REDEMPTIONS</span><b>{claims.length}</b><small>Latest 250 records</small></div>
              </div>
              <div className="platform-panel admin-card admin-player-card">
                <span className="panel-kicker">PLAYER MANAGEMENT</span><h3>Registered players</h3>
                <p className="admin-caption">Search accounts, manage access, and reset game progress. Passwords are never displayed.</p>
                <input className="admin-search" aria-label="Search players" placeholder="Search username or user ID…" value={adminSearch} onChange={e => setAdminSearch(e.target.value)}/>
                {loading ? <p className="panel-empty">Loading players…</p> : profiles.filter(profile => profile.display_name.toLowerCase().includes(adminSearch.trim().toLowerCase()) || profile.user_id.toLowerCase().includes(adminSearch.trim().toLowerCase())).map(profile => <div className="admin-user-row" key={profile.user_id}>
                  <span><b>{profile.display_name}</b><small>{profile.user_id.slice(0,8)} · {profile.banned ? "Restricted" : "Active"}</small></span>
                  <div><button type="button" className={profile.banned ? "admin-action-restore" : ""} onClick={() => setBanned(profile.user_id,!profile.banned)}>{profile.banned ? "Unban" : "Ban"}</button><button type="button" className="admin-action-reset" onClick={() => resetProgress(profile.user_id)}>Reset</button></div>
                </div>)}
                {!loading && profiles.length === 0 && <p className="panel-empty">No player profiles found.</p>}
                {!loading && profiles.length > 0 && !profiles.some(profile => profile.display_name.toLowerCase().includes(adminSearch.trim().toLowerCase()) || profile.user_id.toLowerCase().includes(adminSearch.trim().toLowerCase())) && <p className="panel-empty">No matching players found.</p>}
              </div>
            </>}
            {adminTab === "codes" && <div className="platform-panel admin-record-panel">
              <div className="admin-record-heading"><div><span className="panel-kicker">REDEEM CONTROL</span><h3>Codes list</h3><p>Manage active codes, rewards, and usage counts.</p></div><button type="button" className="admin-refresh" onClick={() => void refreshAdminData()} disabled={loading}>↻ REFRESH</button></div>
              {loading ? <p className="panel-empty">Loading codes…</p> : redeemCodes.length ? <div className="admin-code-list">
                {redeemCodes.map(row => <article className="admin-code-row" key={row.code}>
                  <div className="admin-code-main"><b>{row.code}</b><small>{new Date(row.created_at).toLocaleString()} · {row.expires_at ? `Expires ${new Date(row.expires_at).toLocaleDateString()}` : "No expiry"}</small></div>
                  <div className="admin-code-reward"><b>+{Number(row.reward).toLocaleString()}</b><small>credits</small></div>
                  <div className="admin-code-usage"><b>{row.uses} / {row.max_uses}</b><small>redeemed</small></div>
                  <span className={row.active ? "admin-code-status active" : "admin-code-status inactive"}>{row.active ? "ACTIVE" : "INACTIVE"}</span>
                  <div className="admin-code-actions">
                    <button type="button" className="admin-code-toggle" disabled={codeBusy === row.code || codeBusy === `DELETE:${row.code}`} onClick={() => void toggleCode(row)}>{codeBusy === row.code ? "…" : row.active ? "Disable" : "Enable"}</button>
                    <button type="button" className="admin-code-delete" disabled={codeBusy === row.code || codeBusy === `DELETE:${row.code}`} onClick={() => void deleteCode(row)}>{codeBusy === `DELETE:${row.code}` ? "…" : "Delete"}</button>
                  </div>
                </article>)}
              </div> : <p className="panel-empty">No active code records. Create a code in Overview.</p>}
            </div>}
            {adminTab === "claims" && <div className="platform-panel admin-record-panel">
              <div className="admin-record-heading"><div><span className="panel-kicker">AUDIT TRAIL</span><h3>Redeemed records</h3><p>Claims stay here, including records from deleted or archived codes.</p></div><button type="button" className="admin-refresh" onClick={() => void refreshAdminData()} disabled={loading}>↻ REFRESH</button></div>
              {loading ? <p className="panel-empty">Loading redemption history…</p> : claims.length ? <div className="admin-claims-list">
                {claims.map(claim => <article className="admin-claim-row" key={claim.id}>
                  <div className="admin-claim-avatar">{claim.display_name.slice(0,1).toUpperCase()}</div>
                  <div className="admin-claim-player"><b>{claim.display_name}</b><small>{claim.user_id.slice(0,8)} · {new Date(claim.created_at).toLocaleString()}</small></div>
                  <div className="admin-claim-code"><b>{claim.code}</b><small>REDEEMED CODE</small></div>
                  <div className="admin-claim-reward"><b>+{Number(claim.reward).toLocaleString()}</b><small>credits</small></div>
                </article>)}
              </div> : <p className="panel-empty">No one has redeemed a code yet.</p>}
            </div>}
            {adminTab === "withdrawals" && <div className="platform-panel admin-record-panel admin-withdrawal-panel">
              <div className="admin-record-heading">
                <div><span className="panel-kicker">REQUEST REVIEW</span><h3>Withdrawal Records</h3><p>Review request status and attach a receipt for the player. No funds are sent.</p></div>
                <button type="button" className="admin-refresh" onClick={() => void refreshAdminData()} disabled={loading}>↻ REFRESH</button>
              </div>
              {loading ? <p className="panel-empty">Loading withdrawal records…</p> : withdrawalRequests.length ? <div className="admin-withdrawal-list">
                {withdrawalRequests.map(row => <article className="admin-withdrawal-row" key={row.id}>
                  <div className="admin-withdrawal-main">
                    <div className="admin-withdrawal-person">
                      <WalletLogo brand={row.method}/>
                      <div><b>{row.display_name}</b><small>NX-{String(row.id).padStart(6,"0")} · {new Date(row.created_at).toLocaleString()}</small></div>
                    </div>
                    <div className="admin-withdrawal-method"><span>{row.method}</span><small>{row.account_label}</small></div>
                    <div className="admin-withdrawal-value"><b>{Number(row.credits).toLocaleString()}</b><small>GAME CREDITS</small></div>
                                        <span className={"admin-withdrawal-status " + row.status}>{row.status === "approved" ? "APPROVED" : row.status === "rejected" ? "DECLINED" : "PENDING"}</span>
                  </div>
                  <div className="admin-withdrawal-actions">
                    {row.receipt_object_path ? <>
                      <button type="button" className="admin-receipt-view" onClick={() => void openWithdrawalReceipt(row)}>VIEW RECEIPT</button>
                      {receiptLinks[row.id] && <a className="admin-receipt-link" href={receiptLinks[row.id]} target="_blank" rel="noopener noreferrer">OPEN FILE ↗</a>}
                      <small>Attached {row.receipt_uploaded_at ? new Date(row.receipt_uploaded_at).toLocaleString() : "receipt"}</small>
                    </> : row.status === "pending" ? <label className="admin-receipt-upload">
                      <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" disabled={receiptBusy === row.id} onChange={event => { const file = event.currentTarget.files?.[0]; if (file) void uploadWithdrawalReceipt(row,file); event.currentTarget.value = ""; }}/>
                      <NavIcon name="create"/><span>{receiptBusy === row.id ? "UPLOADING…" : "UPLOAD RECEIPT"}</span>
                    </label> : <small className="admin-no-receipt">No receipt attached</small>}
                    {row.status === "pending" && <>
                      <button type="button" className="admin-withdraw-approve" disabled={reviewBusy === row.id || !row.receipt_object_path} title={!row.receipt_object_path ? "Attach a receipt first" : "Approve request"} onClick={() => void reviewWithdrawal(row,"approved")}>{reviewBusy === row.id ? "…" : "APPROVE"}</button>
                      <button type="button" className="admin-withdraw-decline" disabled={reviewBusy === row.id} onClick={() => void reviewWithdrawal(row,"rejected")}>{reviewBusy === row.id ? "…" : "DECLINE"}</button>
                    </>}
                  </div>
                  {row.reviewed_at && <small className="admin-withdrawal-reviewed">Reviewed {new Date(row.reviewed_at).toLocaleString()}</small>}
                </article>)}
              </div> : <div className="panel-empty">No withdrawal requests have been submitted.</div>}
            </div>}
          </>}
        </div>

      </section>
        {showCreateCode && isAdmin && <div className="admin-create-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setShowCreateCode(false); }}>
          <section className="admin-create-modal" role="dialog" aria-modal="true" aria-labelledby="create-code-title">
            <header className="admin-create-head">
              <div><span className="panel-kicker">REWARD MANAGEMENT</span><h3 id="create-code-title">Create redeem code</h3><p>Set the reward value and claim limit.</p></div>
              <button type="button" className="admin-modal-close" aria-label="Close create code" onClick={() => setShowCreateCode(false)}>×</button>
            </header>
            <form className="admin-create-form" onSubmit={createCode}>
              <label htmlFor="admin-new-code">REDEEM CODE</label>
              <input id="admin-new-code" value={adminCode} onChange={e => setAdminCode(e.target.value.toUpperCase())} placeholder="NEXCORE-REWARD" required maxLength={40}/>
              <div className="admin-create-fields">
                <div><label htmlFor="admin-reward">REWARD CREDITS</label><input id="admin-reward" type="number" min="1" step="1" value={reward} onChange={e => setReward(e.target.value)} required/></div>
                <div><label htmlFor="admin-max-uses">MAXIMUM CLAIMS</label><input id="admin-max-uses" type="number" min="1" step="1" value={maxUses} onChange={e => setMaxUses(e.target.value)} required/></div>
              </div>
              <button className="platform-primary" type="submit" disabled={codeBusy === "CREATE"}>{codeBusy === "CREATE" ? "CREATING…" : "CREATE CODE"} <span>＋</span></button>
            </form>
          </section>
        </div>}
    </div>}
  </section>;
}
