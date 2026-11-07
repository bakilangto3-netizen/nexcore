"use client";

import { FormEvent, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import WithdrawalCenter from "@/components/WithdrawalCenter";

export type PageKey = "home" | "cpu" | "lab" | "stats" | "leaderboard" | "redeem" | "admin" | "settings";
type ProfileRow = { user_id: string; display_name: string; banned: boolean; created_at: string };
type LeaderRow = { display_name: string; cores: number; total_earned: number; updated_at: string };

export const platformPages: { id: PageKey; label: string; icon: string }[] = [
  { id: "home", label: "Home", icon: "⌂" },
  { id: "cpu", label: "CPU", icon: "▦" },
  { id: "lab", label: "Lab", icon: "↗" },
  { id: "leaderboard", label: "Leaderboard", icon: "♛" },
  { id: "redeem", label: "Redeem Code", icon: "◇" },
  { id: "stats", label: "Stats", icon: "▤" },
];

export function PlatformNav({ page, setPage, isAdmin, balance }: { page: PageKey; setPage: (page: PageKey) => void; isAdmin: boolean; balance: number }) {
  const items = isAdmin ? [...platformPages, { id: "admin" as PageKey, label: "Admin", icon: "⚙" }] : platformPages;
  return <nav className="glass-nav" aria-label="Main navigation">
    {items.map(item => <button key={item.id} className={page === item.id ? "nav-active" : ""} onClick={() => { setPage(item.id); if (["home","cpu","lab","stats"].includes(item.id)) document.getElementById(item.id === "home" ? "top" : item.id === "lab" ? "upgrades" : item.id)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}><span className="nav-icon">{item.icon}</span><span>{item.label}</span></button>)}
    <WithdrawalCenter balance={balance} />
    <button className={page === "settings" ? "nav-active settings-nav-button" : "settings-nav-button"} onClick={() => setPage("settings")}><span className="nav-icon">⚙</span><span>Settings</span></button>
  </nav>;
}

export default function PlatformPanels({ page, user, balance, machineLevel, onRedeem, onToast, onClose, onSignOut }: {
  page: PageKey; user: User | null; balance: number; machineLevel: number; onRedeem: (reward: number) => void; onToast: (message: string) => void; onClose: () => void; onSignOut: () => void;
}) {
  const supabase = getSupabaseBrowserClient();
  const isAdmin = user?.app_metadata?.role === "admin";
  const [leaders, setLeaders] = useState<LeaderRow[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [code, setCode] = useState("");
  const [displayName, setDisplayName] = useState(String(user?.user_metadata?.display_name || user?.email?.split("@")[0] || ""));
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [settingsMessage, setSettingsMessage] = useState("");
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [adminCode, setAdminCode] = useState("");
  const [reward, setReward] = useState("500");
  const [maxUses, setMaxUses] = useState("25");

  useEffect(() => {
    if (!supabase || page !== "leaderboard") return;
    setLoading(true);
    supabase.rpc("get_nexcore_leaderboard")
      .then(({ data, error }) => { if (error) onToast("Leaderboard is not available yet."); else setLeaders((data || []) as LeaderRow[]); setLoading(false); });
  }, [page, supabase, onToast]);

  useEffect(() => {
    if (!supabase || page !== "admin" || !isAdmin) return;
    setLoading(true);
    supabase.from("profiles").select("user_id,display_name,banned,created_at").order("created_at", { ascending: false }).limit(100)
      .then(({ data, error }) => { if (error) onToast(error.message); else setProfiles((data || []) as ProfileRow[]); setLoading(false); });
  }, [page, supabase, isAdmin, onToast]);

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
    if (!supabase || !window.confirm("Reset this player's game progress? This cannot be undone.")) return;
    const { error } = await supabase.rpc("admin_reset_player_progress", { p_user_id: id });
    onToast(error ? error.message : "Player progress reset.");
  }

  async function createCode(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    const { error } = await supabase.rpc("admin_create_redeem_code", { p_code: adminCode, p_reward: Number(reward), p_max_uses: Number(maxUses), p_expires_at: null });
    if (error) return onToast(error.message);
    setAdminCode("");
    onToast("Redeem code created.");
  }

  return <section className="platform-page">
    {page === "leaderboard" && <><div className="section-heading"><div><span className="panel-kicker">GLOBAL RANKINGS</span><h2>Leaderboard</h2></div><span className="section-caption">TOP OPERATORS</span></div><div className="platform-panel">{loading ? <p className="panel-empty">Loading rankings…</p> : leaders.length ? leaders.map((row, i) => <div className="leader-row" key={i}><b className="leader-rank">{String(i + 1).padStart(2,"0")}</b><span className="leader-avatar">{row.display_name.slice(0,1).toUpperCase()}</span><span className="leader-name">{row.display_name}<small>{row.cores} active cores</small></span><strong>{Number(row.total_earned).toLocaleString()} <small>credits</small></strong></div>) : <p className="panel-empty">No ranked operators yet. Start building to appear here.</p>}</div></>}
    {page === "redeem" && <><div className="section-heading"><div><span className="panel-kicker">REWARDS CENTER</span><h2>Redeem a code</h2></div><span className="section-caption">UNLOCK EXTRA CREDITS</span></div><div className="platform-panel redeem-panel"><div className="feature-symbol">◇</div><p>Have a NEXCORE reward code? Enter it below to add credits to your account.</p><form onSubmit={redeem}><label htmlFor="redeem-code">REWARD CODE</label><input id="redeem-code" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="ENTER YOUR CODE" maxLength={40} required/><button className="platform-primary" type="submit" disabled={!user}>REDEEM CODE <span>→</span></button></form><small>Each code can be claimed once per account.</small></div></>}
    {page === "settings" && <div className="settings-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <header className="settings-modal-head">
          <div className="settings-heading-mark">⚙</div>
          <div><span className="panel-kicker">ACCOUNT CONTROL CENTER</span><h2 id="settings-title">Settings</h2><p>Manage your NEXCORE identity and security</p></div>
          <button className="settings-close" onClick={onClose} aria-label="Close settings">×</button>
        </header>
        <div className="settings-profile-card">
          <div className="profile-avatar-large">{displayName.slice(0,1).toUpperCase() || "N"}</div>
          <div className="settings-profile-info"><b>{displayName || "Operator"}</b><span>{user?.email || "No email available"}</span><small><i/> ACCOUNT CONNECTED</small></div>
          <div className="settings-level-badge"><span>MACHINE LEVEL</span><b>{machineLevel}</b></div>
        </div>
        <div className="settings-info-grid">
          <div className="settings-info-item"><span>USERNAME</span><b>{displayName || "Operator"}</b></div>
          <div className="settings-info-item"><span>GMAIL / EMAIL</span><b>{user?.email || "—"}</b></div>
          <div className="settings-info-item settings-id-item"><span>USER ID</span><b>{user?.id || "—"}</b></div>
          <div className="settings-info-item"><span>MACHINE LEVEL</span><b>LVL {machineLevel}</b></div>
          <div className="settings-info-item"><span>AVAILABLE CREDITS</span><b>{Math.floor(balance).toLocaleString()}</b></div>
        </div>
        <div className="settings-forms-grid">
          <form className="settings-form-card" onSubmit={saveProfile}>
            <div className="settings-form-title"><span>01</span><div><b>Username</b><small>Update your public operator name</small></div></div>
            <label htmlFor="settings-username">NEW USERNAME</label>
            <input id="settings-username" value={displayName} onChange={event => setDisplayName(event.target.value)} maxLength={24} placeholder="Enter username"/>
            <button className="platform-primary" type="submit" disabled={settingsBusy}>SAVE USERNAME</button>
          </form>
          <form className="settings-form-card" onSubmit={updateEmail}>
            <div className="settings-form-title"><span>02</span><div><b>Change email</b><small>Confirm your new email address</small></div></div>
            <label htmlFor="settings-email">NEW EMAIL ADDRESS</label>
            <input id="settings-email" type="email" value={newEmail} onChange={event => setNewEmail(event.target.value)} placeholder="newaddress@gmail.com" autoComplete="email" required/>
            <button className="platform-primary" type="submit" disabled={settingsBusy}>UPDATE EMAIL</button>
          </form>
          <form className="settings-form-card" onSubmit={updatePassword}>
            <div className="settings-form-title"><span>03</span><div><b>Change password</b><small>Choose a strong password (8+ characters)</small></div></div>
            <label htmlFor="settings-password">NEW PASSWORD</label>
            <input id="settings-password" type="password" value={newPassword} onChange={event => setNewPassword(event.target.value)} placeholder="At least 8 characters" minLength={8} autoComplete="new-password" required/>
            <label htmlFor="settings-password-confirm">CONFIRM NEW PASSWORD</label>
            <input id="settings-password-confirm" type="password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} placeholder="Re-enter new password" minLength={8} autoComplete="new-password" required/>
            <button className="platform-primary" type="submit" disabled={settingsBusy}>UPDATE PASSWORD</button>
          </form>
        </div>
        {settingsMessage && <p className="settings-message" role="status">{settingsMessage}</p>}
        <footer className="settings-modal-footer"><span>SECURE ACCOUNT SETTINGS</span><button className="settings-logout" onClick={onSignOut}><span>↪</span> LOG OUT</button></footer>
      </section>
    </div>}
    {page === "admin" && <><div className="section-heading"><div><span className="panel-kicker">CONTROL ROOM</span><h2>Admin panel</h2></div><span className="section-caption">VERIFIED ACCESS</span></div>{!isAdmin ? <div className="platform-panel panel-empty">Administrator permission is required.</div> : <><div className="admin-grid"><div className="platform-panel admin-card"><span className="panel-kicker">REWARD MANAGEMENT</span><h3>Create redeem code</h3><form onSubmit={createCode}><label>CODE</label><input value={adminCode} onChange={e => setAdminCode(e.target.value.toUpperCase())} placeholder="NEXCORE-REWARD" required maxLength={40}/><label>REWARD CREDITS</label><input type="number" min="1" value={reward} onChange={e => setReward(e.target.value)} required/><label>MAXIMUM CLAIMS</label><input type="number" min="1" value={maxUses} onChange={e => setMaxUses(e.target.value)} required/><button className="platform-primary" type="submit">CREATE CODE</button></form></div><div className="platform-panel admin-card"><span className="panel-kicker">PLAYER MANAGEMENT</span><h3>Registered players</h3><p className="admin-caption">Manage access and reset game progress. Passwords are never visible here.</p>{loading ? <p className="panel-empty">Loading players…</p> : profiles.map(profile => <div className="admin-user-row" key={profile.user_id}><span><b>{profile.display_name}</b><small>{profile.user_id.slice(0,8)} · {profile.banned ? "Restricted" : "Active"}</small></span><div><button onClick={() => setBanned(profile.user_id,!profile.banned)}>{profile.banned ? "Unban" : "Ban"}</button><button onClick={() => resetProgress(profile.user_id)}>Reset</button></div></div>)}</div></div></>}</>}
  </section>;
}
