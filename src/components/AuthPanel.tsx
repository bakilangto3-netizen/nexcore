"use client";

import { FormEvent, useState } from "react";
import { getSupabaseBrowserClient, hasSupabaseEnv } from "@/lib/supabase";
import UiFeedback from "@/components/UiFeedback";
import SessionLoadingScreen from "@/components/SessionLoadingScreen";
import BrandIcon from "@/components/BrandIcon";
import { useNexcorePreferences } from "@/components/NexcorePreferences";

export default function AuthPanel() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingMode, setLoadingMode] = useState<"login" | "signup" | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const configured = hasSupabaseEnv();
  const { t } = useNexcorePreferences();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || (typeof window !== "undefined" ? window.location.origin : "");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!configured) {
      setMessage("Account sign-in is temporarily unavailable. Please try again later.");
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setBusy(true);
    setLoadingMode(null);
    if (mode === "login") {
      window.sessionStorage.setItem("nexcore-auth-pending", "1");
      window.sessionStorage.setItem("nexcore-auth-kind", "login");
    }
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
          window.sessionStorage.removeItem("nexcore-auth-pending");
          window.sessionStorage.removeItem("nexcore-auth-kind");
          setLoadingMode("signup");
          await new Promise<void>(resolve => window.setTimeout(resolve, 3600));
          setMessage("Account created! Check your email for the confirmation link, then come back to log in.");
          setMode("login");
        }
      }
    } catch (error) {
      window.sessionStorage.removeItem("nexcore-auth-pending");
      window.sessionStorage.removeItem("nexcore-auth-kind");
      setMessage(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
      setLoadingMode(null);
    }
  }

  async function resetPassword() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !email.trim()) { setMessage("Enter your email address first."); return; }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${siteUrl}/` });
    setMessage(error ? error.message : "If an account exists for that email, a password reset link will be sent.");
    setBusy(false);
  }

  async function socialLogin(provider: "google" | "apple" | "discord") {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setMessage("Account services are unavailable right now. Please try again later.");
      return;
    }
    setMessage("");
    setBusy(true);
    setLoadingMode(null);
    window.sessionStorage.setItem("nexcore-auth-pending", "1");
    window.sessionStorage.setItem("nexcore-auth-kind", "login");
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${siteUrl}/` },
      });
      if (error) {
        window.sessionStorage.removeItem("nexcore-auth-pending");
        window.sessionStorage.removeItem("nexcore-auth-kind");
        const providerName = provider === "google" ? "Google" : provider === "apple" ? "Apple" : "Discord";
        const detail = error.message.toLowerCase().includes("provider")
          ? `${providerName} sign-in is not configured in Supabase yet. Ask the administrator to enable this provider.`
          : error.message;
        setMessage(detail);
      }
    } catch (error) {
      window.sessionStorage.removeItem("nexcore-auth-pending");
      window.sessionStorage.removeItem("nexcore-auth-kind");
      setMessage(error instanceof Error ? error.message : "Social sign-in could not be started.");
    } finally {
      setBusy(false);
      setLoadingMode(null);
    }
  }

  if (loadingMode) {
    return <SessionLoadingScreen mode={loadingMode === "signup" ? "signup" : "login"} />;
  }

  return (
    <main className="auth-page">
      <UiFeedback theme="auth"/>
      <div className="auth-orbit orbit-one" />
      <div className="auth-orbit orbit-two" />
      <div className="auth-topline"><span className="tiny-chip">▦</span><span>NEX<span className="gold">CORE</span></span><span className="auth-topline-right">{t("auth.systemAccess")} <b>V.01</b></span></div>
      <section className="auth-layout">
        <div className="auth-intro">
          <div className="eyebrow"><span className="pulse-dot" /> {t("auth.online")}</div>
          <h1>{t("auth.title")}</h1>
          <p>{t("auth.description")}</p>
          <div className="auth-holo-scene" aria-hidden="true">
            <div className="holo-orbit holo-orbit-a"></div><div className="holo-orbit holo-orbit-b"></div><div className="holo-orbit holo-orbit-c"></div>
            <div className="holo-core"><span>N</span><i></i></div>
            <span className="holo-node holo-node-a"></span><span className="holo-node holo-node-b"></span><span className="holo-node holo-node-c"></span>
            <span className="holo-caption">NEXCORE // CORE ENGINE</span>
          </div>
          <div className="intro-specs"><div><b>04</b><span>UPGRADE PATHS</span></div><i /><div><b>∞</b><span>IDLE PROGRESS</span></div></div>
        </div>
        <div className="auth-card-wrap">
          <div className="auth-card">
            <div className="card-corner corner-tl" /><div className="card-corner corner-br" />
            <div className="auth-card-heading"><span className="auth-kicker">{mode === "login" ? t("auth.welcomeBack") : t("auth.welcomeAboard")}</span><h2>{mode === "login" ? t("auth.signInTitle") : t("auth.signUpTitle")}</h2><p>{mode === "login" ? t("auth.signInDescription") : t("auth.signUpDescription")}</p></div>
            <div className="auth-tabs"><button className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setMessage(""); }}>{t("auth.signIn")}</button><button className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setMessage(""); }}>{t("auth.signUp")}</button></div>
            <form onSubmit={handleSubmit} className="auth-form">
              {mode === "signup" && <label>{t("auth.displayName")}<input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder={t("auth.displayNamePlaceholder")} autoComplete="nickname" /></label>}
              <label>{t("auth.email")}<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required /></label>
              <label>{t("auth.password")}<div className="password-field"><input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder={t("auth.passwordPlaceholder")} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={6} required /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? "HIDE" : "SHOW"}</button></div></label>
              {mode === "login" && <button type="button" className="forgot-password" onClick={resetPassword} disabled={busy}>{t("auth.forgot")}</button>}
              {message && <div className="auth-message" role="status">{message}</div>}
              <button className="gold-button" type="submit" disabled={busy}>{busy ? t("auth.wait") : mode === "login" ? t("auth.submitLogin") : t("auth.submitSignup")}</button>
            </form>
            <div className="auth-divider"><span /> {t("auth.continue")} <span /></div>
            <div className="auth-social-grid" aria-label="Other sign-in methods">
              <button type="button" className="auth-social-button" onClick={() => socialLogin("google")} disabled={busy}><BrandIcon brand="google"/><span>Google</span></button>
              <button type="button" className="auth-social-button" onClick={() => socialLogin("apple")} disabled={busy}><BrandIcon brand="apple"/><span>Apple</span></button>
              <button type="button" className="auth-social-button" onClick={() => socialLogin("discord")} disabled={busy}><BrandIcon brand="discord"/><span>Discord</span></button>
            </div>
            <p className="auth-social-note">{t("auth.socialNote")}</p>
            {!configured && <p className="setup-note">Account services are currently unavailable. Please contact the site administrator.</p>}
          </div>
          <div className="auth-footnote"><span>ENCRYPTED SESSION</span><span>● SECURE ACCESS</span></div>
        </div>
      </section>
      <footer className="auth-footer"><span>© 2026 NEXCORE</span><span>POWERED BY NEXCORE</span></footer>
    </main>
  );
}
