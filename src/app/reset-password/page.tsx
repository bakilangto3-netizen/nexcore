"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setMessage("Account security is not configured."); setReady(true); return; }
    supabase.auth.getSession().then(({ data, error }) => {
      setHasSession(Boolean(data.session));
      if (error) setMessage(error.message);
      else if (!data.session) setMessage("Open the password reset link from your email on this device.");
      setReady(true);
    });
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !hasSession) return;
    if (password.length < 8) return setMessage("Use at least 8 characters.");
    if (password !== confirm) return setMessage("The passwords do not match.");
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setMessage(error.message);
    setPassword("");
    setConfirm("");
    setDone(true);
    setMessage("Your password has been updated. You can sign in using your new password.");
  }

  return <main className="reset-password-screen">
    <section className="reset-password-card">
      <span className="reset-password-mark">N</span>
      <small>NEXCORE / ACCOUNT SECURITY</small>
      <h1>{done ? "Password updated" : "Create a new password"}</h1>
      <p>{done ? "Your account security details have been saved." : "Choose a new password for your NEXCORE account."}</p>
      {!ready ? <div className="reset-password-loading">Checking secure reset session…</div> : hasSession && !done ? <form onSubmit={submit}>
        <label>NEW PASSWORD<input type="password" autoComplete="new-password" minLength={8} value={password} onChange={event => setPassword(event.target.value)} required/></label>
        <label>CONFIRM PASSWORD<input type="password" autoComplete="new-password" minLength={8} value={confirm} onChange={event => setConfirm(event.target.value)} required/></label>
        <button type="submit" disabled={busy}>{busy ? "UPDATING…" : "UPDATE PASSWORD →"}</button>
      </form> : null}
      {message && <p className="reset-password-message" role="status">{message}</p>}
      <Link href="/">{done || !hasSession ? "BACK TO NEXCORE" : "CANCEL"}</Link>
    </section>
  </main>;
}
