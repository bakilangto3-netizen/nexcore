"use client";

import { FormEvent, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import WithdrawalCenter from "@/components/WithdrawalCenter";

export type PageKey = "home" | "cpu" | "lab" | "stats" | "leaderboard" | "redeem" | "profile" | "admin";
type ProfileRow = { user_id: string; display_name: string; banned: boolean; created_at: string };
type LeaderRow = { display_name: string; cores: number; total_earned: number; updated_at: string };

export const platformPages: { id: PageKey; label: string; icon: string }[] = [
  { id: "home", label: "Home", icon: "⌂" },
  { id: "cpu", label: "CPU", icon: "▦" },
  { id: "lab", label: "Lab", icon: "↗" },
  { id: "leaderboard", label: "Leaderboard", icon: "♛" },
  { id: "redeem", label: "Redeem Code", icon: "◇" },
  { id: "stats", label: "Stats", icon: "▤" },
  { id: "profile", label: "Profile", icon: "◉" },
];

export function PlatformNav({ page, setPage, isAdmin, balance }: { page: PageKey; setPage: (page: PageKey) => void; isAdmin: boolean; balance: number }) {
  const items = isAdmin ? [...platformPages, { id: "admin" as PageKey, label: "Admin", icon: "⚙" }] : platformPages;
  return <nav className="glass-nav" aria-label="Main navigation">{items.map(item => <button key={item.id} className={page === item.id ? "nav-active" : ""} onClick={() => { setPage(item.id); if (["home","cpu","lab","stats"].includes(item.id)) document.getElementById(item.id === "home" ? "top" : item.id === "lab" ? "upgrades" : item.id)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}><span className="nav-icon">{item.icon}</span><span>{item.label}</span></button>)}<WithdrawalCenter balance={balance} /></nav>;
}

export default function PlatformPanels({ page, user, balance, onRedeem, onToast }: {
  page: PageKey; user: User | null; balance: number; onRedeem: (reward: number) => void; onToast: (message: string) => void;
}) {
  const supabase = getSupabaseBrowserClient();
  const isAdmin = user?.app_metadata?.role === "admin";
  const [leaders, setLeaders] = useState<LeaderRow[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [code, setCode] = useState("");
  const [displayName, setDisplayName] = useState(String(user?.user_metadata?.display_name || user?.email?.split("@")[0] || ""));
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
    if (!name) return onToast("Enter a display name.");
    const { error: authError } = await supabase.auth.updateUser({ data: { display_name: name } });
    if (authError) return onToast(authError.message);
    const { error } = await supabase.from("profiles").upsert({ user_id: user.id, display_name: name }, { onConflict: "user_id" });
    onToast(error ? error.message : "Profile updated.");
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
    {page === "profile" && <><div className="section-heading"><div><span className="panel-kicker">OPERATOR ACCOUNT</span><h2>Your profile</h2></div></div><div className="platform-panel profile-panel"><div className="profile-avatar-large">{displayName.slice(0,1).toUpperCase() || "N"}</div><div><b>{displayName || "Operator"}</b><small>{user?.email || "Guest session"}</small><small>Account linked · NEXCORE operator</small></div><form onSubmit={saveProfile}><label htmlFor="profile-name">DISPLAY NAME</label><input id="profile-name" value={displayName} onChange={e => setDisplayName(e.target.value)} maxLength={24}/><button className="platform-primary" type="submit" disabled={!user}>SAVE PROFILE</button></form></div></>}
    {page === "admin" && <><div className="section-heading"><div><span className="panel-kicker">CONTROL ROOM</span><h2>Admin panel</h2></div><span className="section-caption">VERIFIED ACCESS</span></div>{!isAdmin ? <div className="platform-panel panel-empty">Administrator permission is required.</div> : <><div className="admin-grid"><div className="platform-panel admin-card"><span className="panel-kicker">REWARD MANAGEMENT</span><h3>Create redeem code</h3><form onSubmit={createCode}><label>CODE</label><input value={adminCode} onChange={e => setAdminCode(e.target.value.toUpperCase())} placeholder="NEXCORE-REWARD" required maxLength={40}/><label>REWARD CREDITS</label><input type="number" min="1" value={reward} onChange={e => setReward(e.target.value)} required/><label>MAXIMUM CLAIMS</label><input type="number" min="1" value={maxUses} onChange={e => setMaxUses(e.target.value)} required/><button className="platform-primary" type="submit">CREATE CODE</button></form></div><div className="platform-panel admin-card"><span className="panel-kicker">PLAYER MANAGEMENT</span><h3>Registered players</h3><p className="admin-caption">Manage access and reset game progress. Passwords are never visible here.</p>{loading ? <p className="panel-empty">Loading players…</p> : profiles.map(profile => <div className="admin-user-row" key={profile.user_id}><span><b>{profile.display_name}</b><small>{profile.user_id.slice(0,8)} · {profile.banned ? "Restricted" : "Active"}</small></span><div><button onClick={() => setBanned(profile.user_id,!profile.banned)}>{profile.banned ? "Unban" : "Ban"}</button><button onClick={() => resetProgress(profile.user_id)}>Reset</button></div></div>)}</div></div></>}</>}
  </section>;
}
