"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { useNexcorePreferences } from "@/components/NexcorePreferences";

type Profile = {
  display_name: string;
  username: string | null;
  bio: string;
  avatar_url: string | null;
  created_at: string;
};

export default function PlayerProfilePage() {
  const { t } = useNexcorePreferences();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile>({ display_name: "", username: "", bio: "", avatar_url: "", created_at: "" });
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let alive = true;
    async function load() {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) { if (alive) setReady(true); return; }
      const { data: authData } = await supabase.auth.getUser();
      if (!alive) return;
      if (!authData.user) { window.location.replace("/"); return; }
      setUser(authData.user);
      const { data } = await supabase.from("profiles")
        .select("display_name,username,bio,avatar_url,created_at")
        .eq("user_id", authData.user.id)
        .maybeSingle();
      if (!alive) return;
      setProfile({
        display_name: data?.display_name || String(authData.user.user_metadata?.display_name || authData.user.email?.split("@")[0] || "Operator"),
        username: data?.username || "",
        bio: data?.bio || "",
        avatar_url: data?.avatar_url || "",
        created_at: data?.created_at || authData.user.created_at,
      });
      setReady(true);
    }
    void load();
    return () => { alive = false; };
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const name = profile.display_name.trim();
    const username = (profile.username || "").trim().toLowerCase();
    const bio = (profile.bio || "").trim();
    const avatar = (profile.avatar_url || "").trim();
    if (name.length < 2 || name.length > 32) return setErrorMessage("Display name must be 2–32 characters.");
    if (username && !/^[a-z0-9_]{3,20}$/.test(username)) return setErrorMessage("Username must be 3–20 characters using letters, numbers, or underscores.");
    if (bio.length > 160) return setErrorMessage("Bio must be 160 characters or fewer.");
    if (avatar && (!/^https:\/\//i.test(avatar) || avatar.length > 2048)) return setErrorMessage("Avatar URL must be a valid HTTPS link.");
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return setErrorMessage("Account services are unavailable.");
    setBusy(true);
    setMessage("");
    setErrorMessage("");
    const { error } = await supabase.from("profiles").update({
      display_name: name,
      username: username || null,
      bio,
      avatar_url: avatar || null,
    }).eq("user_id", user.id);
    if (error) {
      setBusy(false);
      setErrorMessage(error.code === "23505" ? "That username is already taken." : error.message);
      return;
    }
    const { data: authUpdate, error: authError } = await supabase.auth.updateUser({ data: { display_name: name, avatar_url: avatar || null } });
    if (!authError && authUpdate.user) setUser(authUpdate.user);
    setBusy(false);
    setMessage("Profile saved successfully.");
  }

  async function signOut() {
    const supabase = getSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut();
    window.location.replace("/");
  }

  if (!ready) return <main className="nex-profile-page"><div className="nex-profile-static-loading">NEXCORE / LOADING PROFILE DATA</div></main>;
  if (!user) return <main className="nex-profile-page"><div className="nex-profile-card"><h1>Sign in required</h1><Link href="/">Return to NEXCORE</Link></div></main>;

  const initial = (profile.display_name || "N").slice(0, 1).toUpperCase();

  return (
    <main className="nex-profile-page">
      <header className="nex-profile-page-header">
        <Link href="/" className="nex-profile-brand"><span>N</span> NEXCORE <small>PLAYER NETWORK</small></Link>
        <Link href="/" className="nex-profile-back">{t("profile.back")}</Link>
      </header>
      <section className="nex-profile-layout">
        <div className="nex-profile-intro">
          <span className="nex-profile-kicker">NEXCORE PLAYER NETWORK / ACCOUNT</span>
          <h1>{t("profile.title")}</h1>
          <p>{t("profile.description")}</p>
          <div className="nex-profile-preview">
            {profile.avatar_url ? <img src={profile.avatar_url} alt="Player avatar preview"/> : <span>{initial}</span>}
            <div><b>{profile.display_name || "Operator"}</b><small>{profile.username ? "@"+profile.username : "PLAYER"}</small></div>
          </div>
        </div>
        <form className="nex-profile-card" onSubmit={saveProfile}>
          <div className="nex-profile-card-heading"><span>PLAYER PROFILE</span><h2>{t("profile.edit")}</h2><p>Your email address is kept private from other players.</p></div>
          <label>DISPLAY NAME<input value={profile.display_name} maxLength={32} onChange={event => setProfile(current => ({...current, display_name:event.target.value}))} required/></label>
          <label>USERNAME<input value={profile.username || ""} maxLength={20} onChange={event => setProfile(current => ({...current, username:event.target.value.toLowerCase().replace(/[^a-z0-9_]/g,"")}))} placeholder="your_player_name"/><small>3–20 characters · letters, numbers, underscore</small></label>
          <label>{t("profile.bio")}<textarea value={profile.bio || ""} maxLength={160} rows={3} onChange={event => setProfile(current => ({...current, bio:event.target.value}))} placeholder="Tell other players a little about yourself."/></label>
          <label>{t("profile.avatar")}<input type="url" value={profile.avatar_url || ""} onChange={event => setProfile(current => ({...current, avatar_url:event.target.value}))} placeholder="https://..."/><small>Optional · use a secure HTTPS image link</small></label>
          <div className="nex-profile-email"><span>{t("profile.accountEmail")}</span><b>{user.email || "Not available"}</b></div>
          {errorMessage && <p className="nex-profile-error" role="alert">{errorMessage}</p>}
          {message && <p className="nex-profile-success" role="status">{message}</p>}
          <button className="nex-profile-save" type="submit" disabled={busy}>{busy ? "SAVING PROFILE…" : "{t("profile.save")}"}</button>
          <div className="nex-profile-security" id="account-security"><span>{t("profile.security")}</span><p>Password and email changes are available from the Machine Idle Settings panel.</p><button type="button" onClick={signOut}>{t("profile.signOut")}</button></div>
        </form>
      </section>
      <footer className="nex-profile-footer"><span>© 2026 NEXCORE</span><span>PLAYER IDENTITY SYSTEM</span></footer>
    </main>
  );
}
