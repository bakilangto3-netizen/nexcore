"use client";

import { FormEvent, useState } from "react";
import { getSupabaseBrowserClient, hasSupabaseEnv } from "@/lib/supabase";

interface AuthPanelProps {
  onGuest: () => void;
}

export default function AuthPanel({ onGuest }: AuthPanelProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);\n  const [showPassword, setShowPassword] = useState(false);
  const configured = hasSupabaseEnv();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!configured) {
      setMessage("Account login is not connected yet. Add your Supabase keys in .env.local, or continue as a guest.");
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setBusy(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: displayName.trim() || email.split("@")[0] } },
        });
        if (error) throw error;
        if (!data.session) {
          setMessage("Account created! Check your email for the confirmation link, then come back to log in.");
          setMode("login");
        }
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {\n    const supabase = getSupabaseBrowserClient();\n    if (!supabase || !email.trim()) { setMessage("Enter your email address first."); return; }\n    setBusy(true);\n    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/` });\n    setMessage(error ? error.message : "If an account exists for that email, a password reset link will be sent.");\n    setBusy(false);\n  }\n\n  async function googleLogin() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setMessage("Connect Supabase first to enable Google sign-in.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/` },
    });
    if (error) setMessage(error.message);
    setBusy(false);
  }

  return (
    <main className="auth-page">
      <div className="auth-orbit orbit-one" />
      <div className="auth-orbit orbit-two" />
      <div className="auth-topline"><span className="tiny-chip">▦</span><span>NEX<span className="gold">CORE</span></span><span className="auth-topline-right">SYSTEM ACCESS <b>V.01</b></span></div>
      <section className="auth-layout">
        <div className="auth-intro">
          <div className="eyebrow"><span className="pulse-dot" /> NEXCORE SYSTEM ONLINE</div>
          <h1>Build your<br /><span>own machine.</span></h1>
          <p>Start small. Upgrade smart. Turn your tiny processor into a powerful digital engine.</p>
          <div className="intro-specs"><div><b>04</b><span>UPGRADE PATHS</span></div><i /><div><b>∞</b><span>IDLE PROGRESS</span></div></div>
        </div>
        <div className="auth-card-wrap">
          <div className="auth-card">
            <div className="card-corner corner-tl" /><div className="card-corner corner-br" />
            <div className="auth-card-heading"><span className="auth-kicker">WELCOME {mode === "login" ? "BACK" : "ABOARD"}</span><h2>{mode === "login" ? "Access your system" : "Create account"}</h2><p>{mode === "login" ? "Enter your credentials to continue." : "Set up your profile and start building."}</p></div>
            <div className="auth-tabs"><button className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setMessage(""); }}>Sign in</button><button className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setMessage(""); }}>Create account</button></div>
            <form onSubmit={handleSubmit} className="auth-form">
              {mode === "signup" && <label>DISPLAY NAME<input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Your gamer name" autoComplete="nickname" /></label>}
              <label>EMAIL ADDRESS<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required /></label>
              <label>PASSWORD<div className="password-field"><input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={6} required /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? "HIDE" : "SHOW"}</button></div></label>
              {mode === "login" && <button type="button" className="forgot-password" onClick={resetPassword} disabled={busy}>Forgot password?</button>}\n              {message && <div className="auth-message" role="status">{message}</div>}
              <button className="gold-button" type="submit" disabled={busy}>{busy ? "PLEASE WAIT…" : mode === "login" ? "SIGN IN  →" : "CREATE ACCOUNT  →"}</button>
            </form>
            <div className="auth-divider"><span /> OR CONTINUE WITH <span /></div>
            <button className="google-button" onClick={googleLogin} disabled={busy}><span className="google-g">G</span> Google</button>
            <button className="guest-button" onClick={onGuest}>CONTINUE AS GUEST <span>↗</span></button>
            {!configured && <p className="setup-note">Guest mode is ready. Connect Supabase to activate real accounts and cloud saves.</p>}
          </div>
          <div className="auth-footnote"><span>ENCRYPTED SESSION</span><span>● SECURE ACCESS</span></div>
        </div>
      </section>
      <footer className="auth-footer"><span>© 2026 NEXCORE</span><span>POWERED BY CURIOSITY</span></footer>
    </main>
  );
}
