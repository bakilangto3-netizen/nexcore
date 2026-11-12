"use client";

import { FormEvent, useEffect, useState } from "react";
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
  const [authMethod, setAuthMethod] = useState<"email" | "phone">("email");
  const [phone, setPhone] = useState("");
  const [sentPhone, setSentPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpStage, setOtpStage] = useState<"phone" | "code">("phone");
  const [resendSeconds, setResendSeconds] = useState(0);
  const configured = hasSupabaseEnv();
  const { t } = useNexcorePreferences();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || (typeof window !== "undefined" ? window.location.origin : "");

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  function normalizePhone(value: string) {
    const compact = value.trim().replace(/[\s().-]/g, "");
    if (compact.startsWith("+")) return "+" + compact.slice(1).replace(/\D/g, "");
    const digits = compact.replace(/\D/g, "");
    if (digits.startsWith("0")) return "+63" + digits.slice(1);
    if (digits.startsWith("63")) return "+" + digits;
    if (digits.startsWith("9")) return "+63" + digits;
    return "+" + digits;
  }

  async function sendPhoneCode(targetValue: string) {
    if (!configured) { setMessage(t("auth.serviceUnavailable")); return; }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const target = normalizePhone(targetValue);
    if (!/^\+[1-9]\d{7,14}$/.test(target)) {
      setMessage("Enter a valid number with its country code, such as +63 9XX XXX XXXX.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.auth.signInWithOtp({
        phone: target,
        options: {
          shouldCreateUser: mode === "signup",
          data: mode === "signup" ? { display_name: displayName.trim() || "Operator" } : undefined,
        },
      });
      if (error) throw error;
      setSentPhone(target);
      setPhone(target);
      setOtpCode("");
      setOtpStage("code");
      setResendSeconds(60);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not send the verification code.");
    } finally {
      setBusy(false);
    }
  }

  async function requestPhoneCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await sendPhoneCode(phone);
  }

  async function verifyPhoneCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{6}$/.test(otpCode)) {
      setMessage("Enter the 6-digit code from your SMS.");
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setMessage(t("auth.serviceUnavailable")); return; }
    setBusy(true);
    setMessage("");
    window.sessionStorage.setItem("nexcore-auth-pending", "1");
    window.sessionStorage.setItem("nexcore-auth-kind", mode);
    try {
      const { error } = await supabase.auth.verifyOtp({ phone: sentPhone, token: otpCode, type: "sms" });
      if (error) throw error;
    } catch (error) {
      window.sessionStorage.removeItem("nexcore-auth-pending");
      window.sessionStorage.removeItem("nexcore-auth-kind");
      setMessage(error instanceof Error ? error.message : "The code could not be verified. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function returnToPhoneEntry() {
    setOtpStage("phone");
    setOtpCode("");
    setMessage("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!configured) {
      setMessage(t("auth.serviceUnavailable"));
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setBusy(true);
    setLoadingMode(null);
    window.sessionStorage.setItem("nexcore-auth-pending", "1");
    window.sessionStorage.setItem("nexcore-auth-kind", mode);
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
          setMessage(t("auth.confirmationSent"));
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
    if (!supabase || !email.trim()) { setMessage(t("auth.enterEmailFirst")); return; }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${siteUrl}/` });
    setMessage(error ? error.message : t("auth.resetLinkSent"));
    setBusy(false);
  }

  async function socialLogin(provider: "google" | "apple" | "discord") {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setMessage(t("auth.serviceUnavailable"));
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
      setMessage(error instanceof Error ? error.message : t("auth.socialFailed"));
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
          <div className="intro-specs"><div><b>04</b><span>{t("auth.upgradePaths")}</span></div><i /><div><b>∞</b><span>{t("auth.idleProgress")}</span></div></div>
        </div>
        <div className="auth-card-wrap">
          <div className="auth-card">
            <div className="card-corner corner-tl" /><div className="card-corner corner-br" />
            <div className="auth-card-heading"><span className="auth-kicker">{mode === "login" ? t("auth.welcomeBack") : t("auth.welcomeAboard")}</span><h2>{mode === "login" ? t("auth.signInTitle") : t("auth.signUpTitle")}</h2><p>{mode === "login" ? t("auth.signInDescription") : t("auth.signUpDescription")}</p></div>
            <div className="auth-tabs"><button className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setMessage(""); }}>{t("auth.signIn")}</button><button className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setMessage(""); }}>{t("auth.signUp")}</button></div>
            <div className="auth-method-switch" aria-label="Authentication method">
              <button type="button" className={authMethod === "email" ? "active" : ""} onClick={() => { setAuthMethod("email"); setMessage(""); }}>EMAIL + PASSWORD</button>
              <button type="button" className={authMethod === "phone" ? "active" : ""} onClick={() => { setAuthMethod("phone"); setOtpStage("phone"); setOtpCode(""); setMessage(""); }}>PHONE OTP</button>
            </div>
            {authMethod === "email" ? (
              <form onSubmit={handleSubmit} className="auth-form">
                {mode === "signup" && <label>{t("auth.displayName")}<input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder={t("auth.displayNamePlaceholder")} autoComplete="nickname" /></label>}
                <label>{t("auth.email")}<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required /></label>
                <label>{t("auth.password")}<div className="password-field"><input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder={t("auth.passwordPlaceholder")} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={6} required /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? t("auth.hide") : t("auth.show")}</button></div></label>
                {mode === "login" && <button type="button" className="forgot-password" onClick={resetPassword} disabled={busy}>{t("auth.forgot")}</button>}
                {message && <div className="auth-message" role="status">{message}</div>}
                <button className="gold-button" type="submit" disabled={busy}>{busy ? t("auth.wait") : mode === "login" ? t("auth.submitLogin") : t("auth.submitSignup")}</button>
              </form>
            ) : otpStage === "phone" ? (
              <form onSubmit={requestPhoneCode} className="auth-form otp-form">
                {mode === "signup" && <label>{t("auth.displayName")}<input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder={t("auth.displayNamePlaceholder")} autoComplete="nickname" /></label>}
                <label>PHONE NUMBER<input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+63 9XX XXX XXXX" autoComplete="tel" inputMode="tel" required /></label>
                <p className="otp-hint">Use your country code. We will text a one-time 6-digit code to this number.</p>
                {message && <div className="auth-message" role="status">{message}</div>}
                <button className="gold-button" type="submit" disabled={busy}>{busy ? "SENDING CODE…" : "SEND VERIFICATION CODE"}</button>
              </form>
            ) : (
              <form onSubmit={verifyPhoneCode} className="auth-form otp-form">
                <div className="otp-check-phone"><span className="otp-phone-icon">✉</span><div><b>CHECK YOUR PHONE</b><small>Code sent to {sentPhone.slice(0, Math.max(3, sentPhone.length - 4)).replace(/\d/g, "•") + sentPhone.slice(-4)}</small></div></div>
                <label className="otp-code-label">ENTER 6-DIGIT CODE</label>
                <div className="otp-digit-wrap">
                  <div className="otp-digit-cells" aria-hidden="true">{Array.from({length:6},(_,index)=><span key={index}>{otpCode[index] || ""}</span>)}</div>
                  <input className="otp-digit-input" aria-label="6-digit SMS verification code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" value={otpCode} onChange={e=>setOtpCode(e.target.value.replace(/\D/g,"").slice(0,6))} autoFocus/>
                </div>
                {message && <div className="auth-message" role="status">{message}</div>}
                <button className="gold-button" type="submit" disabled={busy || otpCode.length !== 6}>{busy ? "VERIFYING…" : "VERIFY & CONTINUE"}</button>
                <div className="otp-actions"><button type="button" onClick={()=>sendPhoneCode(sentPhone)} disabled={busy || resendSeconds > 0}>{resendSeconds > 0 ? "RESEND CODE IN 00:" + String(resendSeconds).padStart(2,"0") : "RESEND CODE"}</button><button type="button" onClick={returnToPhoneEntry} disabled={busy}>CHANGE NUMBER</button></div>
              </form>
            )}
            <div className="auth-divider"><span /> {t("auth.continue")} <span /></div>
            <div className="auth-social-grid" aria-label="Other sign-in methods">
              <button type="button" className="auth-social-button" onClick={() => socialLogin("google")} disabled={busy}><BrandIcon brand="google"/><span>Google</span></button>
              <button type="button" className="auth-social-button" onClick={() => socialLogin("apple")} disabled={busy}><BrandIcon brand="apple"/><span>Apple</span></button>
              <button type="button" className="auth-social-button" onClick={() => socialLogin("discord")} disabled={busy}><BrandIcon brand="discord"/><span>Discord</span></button>
            </div>
            <p className="auth-social-note">{t("auth.socialNote")}</p>
            {!configured && <p className="setup-note">{t("auth.serviceUnavailable")}</p>}
          </div>
          <div className="auth-footnote"><span>{t("auth.encrypted")}</span><span>● {t("auth.secureAccess")}</span></div>
        </div>
      </section>
      <footer className="auth-footer"><span>© 2026 NEXCORE</span><span>POWERED BY NEXCORE</span></footer>
    </main>
  );
}
