"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import WalletLogo from "@/components/WalletLogo";

type AdminUser = {
  id: string; email: string; username: string; role: "admin" | "member"; banned: boolean;
  registeredAt: string; lastSignInAt: string | null; lastSeenAt: string | null;
  credits: number; totalEarned: number; machineLevel: number; withdrawalCount: number;
  withdrawals: WithdrawalRow[];
};
type WithdrawalRow = {
  id: number; user_id: string; method: "GCash" | "PayPal" | "PayMaya" | "Maya";
  account_label: string; credits: number; reference_value: number; status: "pending" | "approved" | "rejected";
  created_at: string; reviewed_at: string | null; receipt_object_path: string | null; receipt_uploaded_at: string | null;
};
type CodeRow = { code: string; reward: number; active: boolean; max_uses: number; uses: number; created_at: string; expires_at: string | null };
type ClaimRow = { id: number; code: string; reward: number; created_at: string; user_id: string };
type MaintenanceRow = { game_key: string; enabled: boolean; title: string; message: string; updated_at: string; updated_by: string | null };
type ActionRow = { id: number; actor_id: string | null; target_user_id: string | null; action: string; details: Record<string, unknown>; created_at: string };
type Tab = "overview" | "users" | "codes" | "maintenance" | "withdrawals" | "activity";

const fmt = (value: number) => Number(value || 0).toLocaleString();
const dateTime = (value: string | null) => value ? new Date(value).toLocaleString() : "Not recorded";
const shortId = (value: string) => value.slice(0, 8).toUpperCase();

export default function AdminControlCenter({ user, onClose, onToast }: {
  user: User | null; onClose: () => void; onToast: (message: string) => void;
}) {
  const supabase = getSupabaseBrowserClient();
  const isAdmin = user?.app_metadata?.role === "admin";
  const [tab, setTab] = useState<Tab>("overview");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [codes, setCodes] = useState<CodeRow[]>([]);
  const [claims, setClaims] = useState<ClaimRow[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRow[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceRow | null>(null);
  const [actions, setActions] = useState<ActionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<AdminUser | null>(null);
  const [creditOpen, setCreditOpen] = useState(false);
  const [creditDirection, setCreditDirection] = useState<"add" | "subtract">("add");
  const [creditAmount, setCreditAmount] = useState("100");
  const [creditReason, setCreditReason] = useState("Admin adjustment");
  const [playerEmail, setPlayerEmail] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [codeValue, setCodeValue] = useState("");
  const [codeReward, setCodeReward] = useState("500");
  const [codeLimit, setCodeLimit] = useState("25");
  const [maintenanceTitle, setMaintenanceTitle] = useState("Machine Idle is under maintenance");
  const [maintenanceMessage, setMaintenanceMessage] = useState("We are improving the game. Please check back soon.");
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false);
  const [savingMaintenance, setSavingMaintenance] = useState(false);
  const [busy, setBusy] = useState("");
  const [revealedAccounts, setRevealedAccounts] = useState<Record<number, boolean>>({});
  const [receiptLinks, setReceiptLinks] = useState<Record<number, string>>({});

  const loadAll = useCallback(async () => {
    if (!supabase || !isAdmin) { setLoading(false); return; }
    setLoading(true);
    setError("");
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) { setLoading(false); setError("Your admin session expired. Sign in again."); return; }

    const [usersResponse, codesResponse, claimsResponse, withdrawalsResponse, maintenanceResponse, actionsResponse] = await Promise.all([
      fetch("/api/admin/users", { headers: { Authorization: "Bearer " + token }, cache: "no-store" }),
      supabase.from("redeem_codes").select("code,reward,active,max_uses,uses,created_at,expires_at").is("deleted_at", null).order("created_at", { ascending: false }).limit(200),
      supabase.from("redemption_claims").select("id,code,reward,created_at,user_id").order("created_at", { ascending: false }).limit(300),
      supabase.from("withdrawal_requests").select("id,user_id,method,account_label,credits,reference_value,status,created_at,reviewed_at,receipt_object_path,receipt_uploaded_at").order("created_at", { ascending: false }).limit(300),
      supabase.from("game_maintenance").select("game_key,enabled,title,message,updated_at,updated_by").eq("game_key", "machine-idle").maybeSingle(),
      supabase.from("admin_action_logs").select("id,actor_id,target_user_id,action,details,created_at").order("created_at", { ascending: false }).limit(200),
    ]);

    let nextUsers: AdminUser[] = [];
    if (!usersResponse.ok) {
      const result = await usersResponse.json().catch(() => ({}));
      setError(result.error || "Could not load player accounts.");
    } else {
      const result = await usersResponse.json();
      nextUsers = Array.isArray(result.users) ? result.users as AdminUser[] : [];
      setUsers(nextUsers);
    }
    if (codesResponse.error) setError(current => current || codesResponse.error.message);
    else setCodes((codesResponse.data || []) as CodeRow[]);
    if (claimsResponse.error) setError(current => current || claimsResponse.error.message);
    else setClaims((claimsResponse.data || []) as ClaimRow[]);
    if (withdrawalsResponse.error) setError(current => current || withdrawalsResponse.error.message);
    else setWithdrawals((withdrawalsResponse.data || []) as WithdrawalRow[]);
    if (maintenanceResponse.error) setError(current => current || maintenanceResponse.error.message);
    else if (maintenanceResponse.data) {
      setMaintenance(maintenanceResponse.data as MaintenanceRow);
      setMaintenanceEnabled(Boolean(maintenanceResponse.data.enabled));
      setMaintenanceTitle(maintenanceResponse.data.title);
      setMaintenanceMessage(maintenanceResponse.data.message);
    }
    if (actionsResponse.error) setError(current => current || actionsResponse.error.message);
    else setActions((actionsResponse.data || []) as ActionRow[]);
    setLoading(false);
  }, [supabase, isAdmin]);

  useEffect(() => {
    void loadAll();
    const timer = window.setInterval(() => void loadAll(), 30_000);
    return () => window.clearInterval(timer);
  }, [loadAll]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return users;
    return users.filter(item =>
      item.username.toLowerCase().includes(query) ||
      item.email.toLowerCase().includes(query) ||
      item.id.toLowerCase().includes(query)
    );
  }, [users, search]);

  async function adminPost(payload: Record<string, string>) {
    if (!supabase) throw new Error("Supabase is unavailable.");
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new Error("Your admin session expired. Sign in again.");
    const response = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Admin action failed.");
    return result;
  }

  async function recordAction(action: string, targetUserId: string | null, details: Record<string, unknown> = {}) {
    if (!supabase) return;
    const { error: logError } = await supabase.rpc("admin_record_action", {
      p_action: action, p_target_user_id: targetUserId, p_details: details,
    });
    if (logError) console.warn("Admin action history could not be recorded:", logError.message);
  }

  function syncSelected(updated: AdminUser) {
    setUsers(current => current.map(item => item.id === updated.id ? updated : item));
    setSelected(updated);
  }

  async function toggleBan(item: AdminUser) {
    if (!supabase) return;
    const next = !item.banned;
    if (!window.confirm((next ? "Restrict access for " : "Restore access for ") + item.username + "?")) return;
    setBusy("ban:" + item.id);
    const { error: actionError } = await supabase.rpc("admin_set_player_banned", { p_user_id: item.id, p_banned: next });
    setBusy("");
    if (actionError) return onToast(actionError.message);
    const updated = { ...item, banned: next };
    syncSelected(updated);
    onToast(next ? "Player access restricted." : "Player access restored.");
    await loadAll();
  }

  async function resetMachine(item: AdminUser) {
    if (!supabase || !window.confirm("Reset " + item.username + "'s Machine Idle progress to its starting state?")) return;
    setBusy("reset:" + item.id);
    const { data, error: actionError } = await supabase.rpc("admin_reset_player_progress", { p_user_id: item.id });
    setBusy("");
    if (actionError) return onToast(actionError.message);
    if (data !== true) return onToast("The machine could not be reset.");
    onToast("Machine Idle reset to level 1 with starting credits.");
    await recordAction("machine_progress_reset", item.id, { game: "machine-idle" });
    await loadAll();
  }

  async function adjustCredits(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !selected) return;
    const amount = Number(creditAmount);
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1_000_000_000) return onToast("Enter a whole number between 1 and 1,000,000,000.");
    const delta = creditDirection === "add" ? amount : -amount;
    setBusy("credits");
    const { data, error: actionError } = await supabase.rpc("admin_adjust_player_credits", {
      p_user_id: selected.id, p_delta: delta, p_note: creditReason.trim() || "Admin adjustment",
    });
    setBusy("");
    if (actionError) return onToast(actionError.message);
    const updated = { ...selected, credits: Number(data || 0) };
    syncSelected(updated);
    setCreditOpen(false);
    onToast("Credits adjusted. New balance: " + fmt(updated.credits));
    await loadAll();
  }

  async function changeRole(item: AdminUser, role: "admin" | "member") {
    if (!window.confirm("Change " + item.username + " to " + role.toUpperCase() + "?")) return;
    setBusy("role:" + item.id);
    try {
      await adminPost({ action: "role", userId: item.id, role });
      syncSelected({ ...item, role });
      onToast("Account role updated to " + role + ".");
      await loadAll();
    } catch (cause) {
      onToast(cause instanceof Error ? cause.message : "Role update failed.");
    } finally {
      setBusy("");
    }
  }

  async function sendPasswordReset(item: AdminUser) {
    if (!supabase || !item.email) return onToast("This account has no email address.");
    if (!window.confirm("Send a password reset link to " + item.email + "? The password itself will never be shown.")) return;
    setBusy("password:" + item.id);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(item.email, {
      redirectTo: window.location.origin + "/reset-password",
    });
    setBusy("");
    if (resetError) return onToast(resetError.message);
    await recordAction("password_reset_email_sent", item.id, { email: item.email });
    onToast("Password reset email requested for " + item.email + ".");
    await loadAll();
  }

  async function changePlayerEmail(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    const email = newEmail.trim().toLowerCase();
    if (!email) return onToast("Enter the new email address.");
    if (!window.confirm("Update the sign-in email for " + selected.username + " to " + email + "?")) return;
    setBusy("email:" + selected.id);
    try {
      const result = await adminPost({ action: "email", userId: selected.id, email });
      const updated = { ...selected, email: String(result.email || email) };
      syncSelected(updated);
      setNewEmail("");
      onToast("Player email updated.");
      await loadAll();
    } catch (cause) {
      onToast(cause instanceof Error ? cause.message : "Email update failed.");
    } finally {
      setBusy("");
    }
  }

  async function createCode(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    const clean = codeValue.trim().toUpperCase();
    const reward = Number(codeReward);
    const limit = Number(codeLimit);
    if (clean.length < 3 || clean.length > 40 || !Number.isSafeInteger(reward) || reward <= 0 || !Number.isInteger(limit) || limit < 1) {
      return onToast("Check the code, reward, and usage limit.");
    }
    setBusy("code-create");
    const { error: createError } = await supabase.rpc("admin_create_redeem_code", {
      p_code: clean, p_reward: reward, p_max_uses: limit, p_expires_at: null,
    });
    setBusy("");
    if (createError) return onToast(createError.message);
    setCodeValue("");
    onToast("Redeem code created.");
    await loadAll();
  }

  async function toggleCode(item: CodeRow) {
    if (!supabase) return;
    setBusy("code:" + item.code);
    const { error: actionError } = await supabase.rpc("admin_set_redeem_code_active", {
      p_code: item.code, p_active: !item.active,
    });
    setBusy("");
    if (actionError) return onToast(actionError.message);
    onToast(item.active ? "Redeem code disabled." : "Redeem code enabled.");
    await loadAll();
  }

  async function deleteCode(item: CodeRow) {
    if (!supabase || !window.confirm("Delete or archive " + item.code + "? Redemption history will be preserved.")) return;
    setBusy("code-delete:" + item.code);
    const { data, error: actionError } = await supabase.rpc("admin_delete_redeem_code", { p_code: item.code });
    setBusy("");
    if (actionError) return onToast(actionError.message);
    if (data !== "deleted" && data !== "archived") return onToast("The code was not removed.");
    onToast(data === "archived" ? "Code archived; claims preserved." : "Code deleted.");
    await loadAll();
  }

  async function saveMaintenance(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    if (!window.confirm(maintenanceEnabled
      ? "Enable Machine Idle maintenance? Regular players will be blocked from entering the game."
      : "Disable Machine Idle maintenance and allow players to enter again?")) return;
    setSavingMaintenance(true);
    const { data, error: actionError } = await supabase.rpc("admin_set_game_maintenance", {
      p_game_key: "machine-idle", p_enabled: maintenanceEnabled,
      p_title: maintenanceTitle, p_message: maintenanceMessage,
    });
    setSavingMaintenance(false);
    if (actionError) return onToast(actionError.message);
    if (data !== true) return onToast("Maintenance settings were not saved.");
    onToast(maintenanceEnabled ? "Maintenance mode enabled." : "Maintenance mode disabled.");
    await loadAll();
  }

  async function attachReceipt(row: WithdrawalRow, file: File) {
    if (!supabase) return;
    if (!["image/png", "image/jpeg", "image/webp", "application/pdf"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      return onToast("Use a PNG, JPG, WEBP, or PDF up to 5 MB.");
    }
    const name = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80) || "receipt";
    const path = row.id + "/" + Date.now() + "-" + name;
    setBusy("receipt:" + row.id);
    const { error: uploadError } = await supabase.storage.from("nexcore-withdrawal-receipts").upload(path, file, { upsert: false, contentType: file.type });
    if (uploadError) { setBusy(""); return onToast(uploadError.message); }
    const { data, error: attachError } = await supabase.rpc("admin_set_withdrawal_receipt", {
      p_request_id: row.id, p_receipt_object_path: path,
    });
    setBusy("");
    if (attachError || data !== true) {
      await supabase.storage.from("nexcore-withdrawal-receipts").remove([path]);
      return onToast(attachError?.message || "Receipt could not be attached.");
    }
    await recordAction("withdrawal_receipt_attached", row.user_id, { request_id: row.id });
    onToast("Receipt attached.");
    await loadAll();
  }

  async function viewReceipt(row: WithdrawalRow) {
    if (!supabase || !row.receipt_object_path) return;
    setBusy("view:" + row.id);
    const { data, error: linkError } = await supabase.storage.from("nexcore-withdrawal-receipts").createSignedUrl(row.receipt_object_path, 600);
    setBusy("");
    if (linkError || !data?.signedUrl) return onToast(linkError?.message || "Receipt is not available.");
    setReceiptLinks(current => ({ ...current, [row.id]: data.signedUrl }));
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function reviewWithdrawal(row: WithdrawalRow, status: "approved" | "rejected") {
    if (!supabase || !window.confirm((status === "approved" ? "Approve" : "Decline") + " request NX-" + String(row.id).padStart(6, "0") + "? This records a decision only; it does not transfer money.")) return;
    setBusy("review:" + row.id);
    const { data, error: reviewError } = await supabase.rpc("admin_review_withdrawal_request", { p_request_id: row.id, p_status: status });
    setBusy("");
    if (reviewError) return onToast(reviewError.message);
    if (data !== true) return onToast("This request has already been reviewed.");
    await recordAction("withdrawal_" + status, row.user_id, { request_id: row.id, method: row.method });
    onToast(status === "approved" ? "Request marked approved." : "Request marked declined.");
    await loadAll();
  }

  async function copyValue(value: string) {
    try { await navigator.clipboard.writeText(value); onToast("Copied to clipboard."); }
    catch { onToast("Copy is unavailable on this device."); }
  }

  function openPlayer(item: AdminUser) {
    setSelected(item);
    setPlayerEmail(item.email);
    setNewEmail("");
  }

  if (!isAdmin) {
    return <div className="nex-admin-overlay"><section className="nex-admin-shell"><p className="nex-admin-empty">PICOZKK (CONTROL) · Administrator permission required.</p><button className="nex-admin-close" onClick={onClose}>Close</button></section></div>;
  }

  return (
    <div className="nex-admin-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="nex-admin-shell" role="dialog" aria-modal="true" aria-labelledby="nex-admin-title">
        <header className="nex-admin-header">
          <div className="nex-admin-brand"><span className="nex-admin-mark">P</span><div><small>NEXCORE / MASTER ADMINISTRATION</small><h2 id="nex-admin-title">PICOZKK <em>(CONTROL)</em></h2><p>Secure operator controls · live account and game records</p></div></div>
          <div className="nex-admin-header-actions"><span className="nex-admin-secure"><i/> ADMIN VERIFIED</span><button className="nex-admin-close" onClick={onClose} aria-label="Close admin control">×</button></div>
        </header>
        <div className="nex-admin-content">
          <div className="nex-admin-tabs" role="tablist" aria-label="Admin controls">
            {([
              ["overview","Overview"],["users","Users (Control)"],["codes","Redeem Code (Control)"],
              ["maintenance","Maintenance (Control)"],["withdrawals","Withdrawals"],["activity","Activity Log"]
            ] as [Tab,string][]).map(([value,label]) => <button type="button" role="tab" aria-selected={tab === value} className={tab === value ? "is-active" : ""} key={value} onClick={() => setTab(value)}>{label}{value === "withdrawals" && withdrawals.some(row => row.status === "pending") ? <b>{withdrawals.filter(row => row.status === "pending").length}</b> : null}</button>)}
          </div>
          {error && <p className="nex-admin-error" role="status">{error}</p>}
          {loading ? <div className="nex-admin-loading"><span/><b>Synchronizing control room</b><small>Loading verified account records…</small></div> : <>
            {tab === "overview" && <div className="nex-admin-section">
              <div className="nex-admin-welcome"><div><span>CONTROL ROOM / SYSTEM STATUS</span><h3>Good day, {user?.email?.split("@")[0] || "Administrator"}.</h3><p>Player activity, reward operations, and game access at a glance.</p></div><button onClick={() => void loadAll()}>↻ Refresh</button></div>
              <div className="nex-admin-metrics">
                <article><span>REGISTERED ACCOUNTS</span><b>{users.length}</b><small>Verified account directory</small></article>
                <article><span>ACTIVE MEMBERS</span><b>{users.filter(item => !item.banned).length}</b><small>{users.filter(item => item.banned).length} restricted</small></article>
                <article><span>GAME CREDITS</span><b>{fmt(users.reduce((sum,item) => sum + item.credits,0))}</b><small>Across loaded accounts</small></article>
                <article><span>PENDING WITHDRAWALS</span><b>{withdrawals.filter(item => item.status === "pending").length}</b><small>{withdrawals.length} total loaded records</small></article>
              </div>
              <div className="nex-admin-grid-two">
                <article className="nex-admin-card"><span className="nex-admin-eyebrow">GAME ACCESS</span><h3>Machine Idle</h3><p>{maintenanceEnabled ? "Maintenance is active. Regular players are blocked." : "Public game entry is currently open."}</p><span className={maintenanceEnabled ? "nex-admin-status is-warning" : "nex-admin-status is-good"}>{maintenanceEnabled ? "MAINTENANCE ON" : "LIVE"}</span><button className="nex-admin-secondary" onClick={() => setTab("maintenance")}>Open maintenance control →</button></article>
                <article className="nex-admin-card"><span className="nex-admin-eyebrow">REWARD SYSTEM</span><h3>{codes.filter(item => item.active).length} active codes</h3><p>{claims.length} recent redemption claims are available for review.</p><button className="nex-admin-secondary" onClick={() => setTab("codes")}>Manage redeem codes →</button></article>
              </div>
              <div className="nex-admin-card"><div className="nex-admin-card-heading"><div><span className="nex-admin-eyebrow">LATEST ACCOUNTS</span><h3>Recently registered players</h3></div><button className="nex-admin-link" onClick={() => setTab("users")}>View all →</button></div>
                {users.slice(0,5).map(item => <button key={item.id} className="nex-admin-user-row" onClick={() => openPlayer(item)}><span className="nex-admin-avatar">{item.username.slice(0,1).toUpperCase()}</span><span className="nex-admin-user-copy"><b>{item.username}</b><small>{item.email} · {dateTime(item.registeredAt)}</small></span><span className="nex-admin-row-chevron">↗</span></button>)}
              </div>
            </div>}

            {tab === "users" && <div className="nex-admin-section">
              <div className="nex-admin-section-heading"><div><span className="nex-admin-eyebrow">PLAYER DIRECTORY</span><h3>Users (Control)</h3><p>Select an account to view its details and manage its access.</p></div><button className="nex-admin-secondary" onClick={() => void loadAll()}>↻ Refresh</button></div>
              <label className="nex-admin-search"><span>⌕</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search username, Gmail, or user ID…"/></label>
              <div className="nex-admin-user-list">{filteredUsers.map(item => <button className="nex-admin-user-row" key={item.id} onClick={() => openPlayer(item)}>
                <span className="nex-admin-avatar">{item.username.slice(0,1).toUpperCase()}</span><span className="nex-admin-user-copy"><b>{item.username}<i className={item.role === "admin" ? "nex-role-admin" : ""}>{item.role}</i></b><small>{item.email} · {shortId(item.id)}</small></span>
                <span className={item.banned ? "nex-admin-status is-warning" : "nex-admin-status is-good"}>{item.banned ? "RESTRICTED" : "ACTIVE"}</span><span className="nex-admin-row-chevron">→</span>
              </button>)}{filteredUsers.length === 0 && <p className="nex-admin-empty">No matching accounts.</p>}</div>
              <p className="nex-admin-note">Passwords are private and are never displayed. Use “Send password reset” to let the account owner set a new password securely.</p>
            </div>}

            {tab === "codes" && <div className="nex-admin-section">
              <div className="nex-admin-section-heading"><div><span className="nex-admin-eyebrow">REWARD OPERATIONS</span><h3>Redeem Code (Control)</h3><p>Create, disable, enable, or archive codes while preserving claim history.</p></div></div>
              <form className="nex-admin-form-card" onSubmit={createCode}>
                <div className="nex-admin-form-title"><b>Create new redeem code</b><small>Reward and usage cap apply to all claims.</small></div>
                <label>CODE<input required minLength={3} maxLength={40} value={codeValue} onChange={event => setCodeValue(event.target.value.toUpperCase())} placeholder="PICOZKK-REWARD"/></label>
                <div className="nex-admin-form-row"><label>REWARD CREDITS<input type="number" min="1" step="1" value={codeReward} onChange={event => setCodeReward(event.target.value}/></label><label>MAXIMUM USES<input type="number" min="1" step="1" value={codeLimit} onChange={event => setCodeLimit(event.target.value}/></label></div>
                <button className="nex-admin-primary" type="submit" disabled={busy === "code-create"}>{busy === "code-create" ? "CREATING…" : "＋ CREATE CODE"}</button>
              </form>
              <div className="nex-admin-card"><div className="nex-admin-card-heading"><div><span className="nex-admin-eyebrow">CODE INVENTORY</span><h3>Active and archived codes</h3></div><span>{codes.length} records</span></div>
                {codes.map(item => <article className="nex-admin-code-row" key={item.code}><div><b>{item.code}</b><small>{dateTime(item.created_at)} · {item.uses}/{item.max_uses} redeemed</small></div><strong>+{fmt(Number(item.reward))}</strong><span className={item.active ? "nex-admin-status is-good" : "nex-admin-status"}>{item.active ? "ACTIVE" : "DISABLED"}</span><div className="nex-admin-actions"><button onClick={() => void toggleCode(item)} disabled={busy === "code:" + item.code}>{item.active ? "Disable" : "Enable"}</button><button className="is-danger" onClick={() => void deleteCode(item)} disabled={busy === "code-delete:" + item.code}>Delete</button></div></article>)}
                {codes.length === 0 && <p className="nex-admin-empty">No redeem codes yet.</p>}
              </div>
              <div className="nex-admin-card"><div className="nex-admin-card-heading"><div><span className="nex-admin-eyebrow">REDEMPTION AUDIT</span><h3>Recently redeemed</h3></div><span>{claims.length} records</span></div>
                {claims.slice(0,40).map(item => { const player = users.find(account => account.id === item.user_id); return <div className="nex-admin-claim-row" key={item.id}><span><b>{player?.username || shortId(item.user_id)}</b><small>{item.code} · {dateTime(item.created_at)}</small></span><strong>+{fmt(Number(item.reward))}</strong></div>; })}
                {claims.length === 0 && <p className="nex-admin-empty">No redemption claims yet.</p>}
              </div>
            </div>}

            {tab === "maintenance" && <div className="nex-admin-section">
              <div className="nex-admin-section-heading"><div><span className="nex-admin-eyebrow">GAME ACCESS CONTROL</span><h3>Maintenance (Control)</h3><p>Block normal player entry while work is in progress. Verified administrators can bypass the gate.</p></div></div>
              <form className="nex-admin-maintenance-card" onSubmit={saveMaintenance}>
                <div className="nex-admin-maintenance-status"><div><span className="nex-admin-eyebrow">MACHINE IDLE / GAME 01</span><h3>{maintenanceEnabled ? "Maintenance mode enabled" : "Game is open"}</h3><p>{maintenanceEnabled ? "Players who are not administrators will see the maintenance screen." : "Players can enter Machine Idle normally."}</p></div><label className="nex-admin-switch"><input type="checkbox" checked={maintenanceEnabled} onChange={event => setMaintenanceEnabled(event.target.checked)}/><span/></label></div>
                <label>MAINTENANCE TITLE<input maxLength={90} value={maintenanceTitle} onChange={event => setMaintenanceTitle(event.target.value)}/></label>
                <label>PLAYER MESSAGE<textarea maxLength={260} rows={3} value={maintenanceMessage} onChange={event => setMaintenanceMessage(event.target.value}/></label>
                <div className="nex-admin-maintenance-preview"><span>PLAYER SCREEN PREVIEW</span><b>{maintenanceTitle}</b><small>{maintenanceMessage}</small></div>
                <button className="nex-admin-primary" type="submit" disabled={savingMaintenance}>{savingMaintenance ? "SAVING…" : "SAVE MAINTENANCE SETTINGS"}</button>
              </form>
              <div className="nex-admin-note">Bypass is available only to signed-in accounts whose server-verified app_metadata role is Admin. Ordinary players cannot use this control.</div>
            </div>}

            {tab === "withdrawals" && <div className="nex-admin-section">
              <div className="nex-admin-section-heading"><div><span className="nex-admin-eyebrow">PAYMENT REQUEST HISTORY</span><h3>Withdrawals</h3><p>Inspect payment method, player-submitted account, time, review state, and receipt.</p></div><button className="nex-admin-secondary" onClick={() => void loadAll()}>↻ Refresh</button></div>
              {withdrawals.map(row => { const player = users.find(item => item.id === row.user_id); const show = Boolean(revealedAccounts[row.id]); return <article className="nex-admin-withdrawal-row" key={row.id}>
                <div className="nex-admin-withdrawal-head"><span><b>{player?.username || shortId(row.user_id)}</b><small>NX-{String(row.id).padStart(6,"0")} · {dateTime(row.created_at)}</small></span><span className={"nex-admin-status " + (row.status === "approved" ? "is-good" : row.status === "pending" ? "is-warning" : "")}>{row.status.toUpperCase()}</span></div>
                <div className="nex-admin-withdrawal-meta"><span><WalletLogo brand={row.method}/><b>{row.method}</b></span><strong>₱{Number(row.reference_value || 0).toFixed(2)}</strong><small>{fmt(Number(row.credits))} game credits</small></div>
                <div className="nex-admin-account-line"><span>PLAYER ACCOUNT</span><b>{show ? row.account_label : "••••••••" + row.account_label.slice(-4)}</b><button onClick={() => setRevealedAccounts(current => ({ ...current, [row.id]: !current[row.id] }))}>{show ? "HIDE" : "REVEAL"}</button></div>
                <div className="nex-admin-actions">
                  {row.receipt_object_path ? <button onClick={() => void viewReceipt(row)} disabled={busy === "view:" + row.id}>{busy === "view:" + row.id ? "OPENING…" : "VIEW RECEIPT ↗"}</button> : row.status === "pending" ? <label className="nex-admin-upload">＋ UPLOAD RECEIPT<input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={event => { const file = event.currentTarget.files?.[0]; if (file) void attachReceipt(row,file); event.currentTarget.value = ""; }}/></label> : <small>No receipt attached</small>}
                  {row.status === "pending" && <><button onClick={() => void reviewWithdrawal(row,"approved")} disabled={busy === "review:" + row.id || !row.receipt_object_path}>Approve</button><button className="is-danger" onClick={() => void reviewWithdrawal(row,"rejected")} disabled={busy === "review:" + row.id}>Decline</button></>}
                </div>
                {row.receipt_uploaded_at && <small className="nex-admin-subtle">Receipt attached: {dateTime(row.receipt_uploaded_at)}</small>}
                {row.reviewed_at && <small className="nex-admin-subtle">Reviewed: {dateTime(row.reviewed_at)}</small>}
              </article>; })}
              {withdrawals.length === 0 && <p className="nex-admin-empty">No withdrawal requests have been submitted yet.</p>}
              <p className="nex-admin-note">Review actions update records only. The application does not send money automatically.</p>
            </div>}

            {tab === "activity" && <div className="nex-admin-section">
              <div className="nex-admin-section-heading"><div><span className="nex-admin-eyebrow">ADMINISTRATOR AUDIT TRAIL</span><h3>Activity Log</h3><p>Recent management actions recorded by the control room.</p></div><button className="nex-admin-secondary" onClick={() => void loadAll()}>↻ Refresh</button></div>
              {actions.map(item => {
                const actor = users.find(account => account.id === item.actor_id);
                const target = users.find(account => account.id === item.target_user_id);
                return <article className="nex-admin-log-row" key={item.id}><span className="nex-admin-log-dot"/><div><b>{item.action.replaceAll("_"," ")}</b><small>{actor?.username || "Administrator"}{target ? " → " + target.username : ""} · {dateTime(item.created_at)}</small><code>{JSON.stringify(item.details || {})}</code></div></article>;
              })}
              {actions.length === 0 && <p className="nex-admin-empty">No admin actions have been recorded yet.</p>}
            </div>}
          </>}
        </div>
        <footer className="nex-admin-footer"><span>NEXCORE SECURITY / CONTROL LOG ACTIVE</span><span>made by p1c0zkk</span></footer>
      </section>

      {selected && <div className="nex-admin-detail-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setSelected(null); }}>
        <section className="nex-admin-detail" role="dialog" aria-modal="true" aria-labelledby="nex-admin-player-title">
          <header><div><span className="nex-admin-eyebrow">PLAYER ACCOUNT / DETAIL</span><h3 id="nex-admin-player-title">{selected.username}</h3><p>{selected.email}</p></div><button onClick={() => setSelected(null)} aria-label="Close player details">×</button></header>
          <div className="nex-admin-player-metrics"><div><span>MACHINE LEVEL</span><b>LVL {selected.machineLevel}</b></div><div><span>AVAILABLE CREDITS</span><b>{fmt(selected.credits)}</b></div><div><span>WITHDRAWALS</span><b>{selected.withdrawalCount}</b></div><div><span>ACCOUNT ROLE</span><b>{selected.role.toUpperCase()}</b></div></div>
          <div className="nex-admin-detail-grid"><div><span>USER ID</span><b>{selected.id}</b><button onClick={() => void copyValue(selected.id)}>COPY ID</button></div><div><span>REGISTERED</span><b>{dateTime(selected.registeredAt)}</b></div><div><span>LAST SEEN</span><b>{dateTime(selected.lastSeenAt || selected.lastSignInAt)}</b></div><div><span>LIFETIME CREDITS EARNED</span><b>{fmt(selected.totalEarned)}</b></div><div><span>ACCESS STATUS</span><b>{selected.banned ? "RESTRICTED" : "ACTIVE"}</b></div></div>
          <div className="nex-admin-detail-actions">
            <button onClick={() => void resetMachine(selected)} disabled={busy === "reset:" + selected.id}>RESET MACHINE</button>
            <button className={selected.banned ? "" : "is-danger"} onClick={() => void toggleBan(selected)} disabled={busy === "ban:" + selected.id}>{selected.banned ? "UNBAN PLAYER" : "BAN PLAYER"}</button>
            <button onClick={() => { setCreditOpen(true); setCreditDirection("add"); setCreditAmount("100"); }}>CREDIT ADJUSTMENT</button>
            <button onClick={() => void sendPasswordReset(selected)} disabled={busy === "password:" + selected.id}>SEND PASSWORD RESET</button>
            <button onClick={() => void changeRole(selected, selected.role === "admin" ? "member" : "admin")} disabled={busy === "role:" + selected.id}>{selected.role === "admin" ? "SET AS MEMBER" : "MAKE ADMIN"}</button>
          </div>
          <form className="nex-admin-email-form" onSubmit={changePlayerEmail}><label>CHANGE PLAYER EMAIL<input type="email" required value={newEmail} onChange={event => setNewEmail(event.target.value)} placeholder="new-address@example.com"/></label><button type="submit" disabled={busy === "email:" + selected.id}>{busy === "email:" + selected.id ? "UPDATING…" : "UPDATE EMAIL"}</button></form>
          <section className="nex-admin-player-withdrawals"><div><span className="nex-admin-eyebrow">PLAYER TRANSACTION RECORDS</span><h4>Withdrawal history</h4></div>
            {selected.withdrawals.map(row => <article key={row.id}><span><b>{row.method} · ₱{Number(row.reference_value || 0).toFixed(2)}</b><small>{dateTime(row.created_at)} · {row.status.toUpperCase()}</small></span><span>{row.receipt_object_path ? <button onClick={() => void viewReceipt(row)}>VIEW RECEIPT ↗</button> : "No receipt"}</span><small>Account: {row.account_label}</small></article>)}
            {selected.withdrawals.length === 0 && <p>No withdrawals are recorded for this player.</p>}
          </section>
          <p className="nex-admin-note">Security: passwords are never readable here. Password changes are handled by a private reset link sent to the account email.</p>
        </section>
      </div>}

      {creditOpen && selected && <div className="nex-admin-detail-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setCreditOpen(false); }}>
        <section className="nex-admin-credit-modal" role="dialog" aria-modal="true" aria-labelledby="nex-admin-credit-title"><header><div><span className="nex-admin-eyebrow">PLAYER WALLET CONTROL</span><h3 id="nex-admin-credit-title">Adjust credits</h3><p>{selected.username} · Current {fmt(selected.credits)}</p></div><button onClick={() => setCreditOpen(false)} aria-label="Close credit adjustment">×</button></header>
          <form onSubmit={adjustCredits}><div className="nex-admin-credit-options"><button type="button" className={creditDirection === "add" ? "is-selected" : ""} onClick={() => setCreditDirection("add")}>＋ ADD CREDITS</button><button type="button" className={creditDirection === "subtract" ? "is-selected" : ""} onClick={() => setCreditDirection("subtract")}>− SUBTRACT</button></div><label>AMOUNT<input type="number" min="1" max="1000000000" step="1" required value={creditAmount} onChange={event => setCreditAmount(event.target.value)}/></label><label>REASON<input maxLength={180} value={creditReason} onChange={event => setCreditReason(event.target.value)} placeholder="Optional adjustment note"/></label><button className="nex-admin-primary" type="submit" disabled={busy === "credits"}>{busy === "credits" ? "SAVING…" : creditDirection === "add" ? "CONFIRM + CREDITS" : "CONFIRM − CREDITS"}</button></form>
        </section>
      </div>}
    </div>
  );
}
