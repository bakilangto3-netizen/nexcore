"use client";

import { useEffect, useRef, useState } from "react";
import AuthPanel from "@/components/AuthPanel";
import IdleCpuGame from "@/components/IdleCpuGame";
import GameSelection from "@/components/GameSelection";
import SessionLoadingScreen from "@/components/SessionLoadingScreen";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { User } from "@supabase/supabase-js";

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [accessBlocked, setAccessBlocked] = useState(false);
  const [activeGame, setActiveGame] = useState<"machine-idle" | null>(null);
  const [sessionBootMode, setSessionBootMode] = useState<"login" | "signup" | null>(null);
  const userRef = useRef<User | null>(null);
  const sessionBootStartedAtRef = useRef<number | null>(null);
  const sessionBootTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    let alive = true;
    supabase.auth.getUser().then(async ({ data }) => {
      if (!alive) return;
      if (data.user) {
        const { data: profile } = await supabase.from("profiles").select("banned").eq("user_id", data.user.id).maybeSingle();
        if (profile?.banned) { setAccessBlocked(true); setUser(null); setAuthReady(true); return; }
      }
      userRef.current = data.user;
      setUser(data.user);
      setAuthReady(true);
    }).catch(() => {
      if (alive) setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user ?? null;
      if (!nextUser) {
        window.sessionStorage.removeItem("nexcore-auth-pending");
        window.sessionStorage.removeItem("nexcore-auth-kind");
        if (sessionBootTimerRef.current !== null) window.clearTimeout(sessionBootTimerRef.current);
        sessionBootTimerRef.current = null;
        sessionBootStartedAtRef.current = null;
        userRef.current = null;
        setUser(null);
        setActiveGame(null);
        setSessionBootMode(null);
        return;
      }

      const isNewAccountSession = userRef.current?.id !== nextUser.id;
      const pendingAuthReturn = window.sessionStorage.getItem("nexcore-auth-pending") === "1";
      const pendingAuthKind = window.sessionStorage.getItem("nexcore-auth-kind") === "signup" ? "signup" : "login";
      const shouldShowAuthLoader = pendingAuthReturn && (event === "SIGNED_IN" || event === "INITIAL_SESSION");
      if (pendingAuthReturn) { window.sessionStorage.removeItem("nexcore-auth-pending"); window.sessionStorage.removeItem("nexcore-auth-kind"); }
      userRef.current = nextUser;
      if (shouldShowAuthLoader) {
        if (sessionBootTimerRef.current !== null) window.clearTimeout(sessionBootTimerRef.current);
        sessionBootTimerRef.current = null;
        sessionBootStartedAtRef.current = Date.now();
        setSessionBootMode(pendingAuthKind);
      }

      void (async () => {
        const { data: profile } = await supabase.from("profiles").select("banned").eq("user_id", nextUser.id).maybeSingle();
        if (profile?.banned) {
          userRef.current = null;
          setAccessBlocked(true);
          setUser(null);
          if (sessionBootTimerRef.current !== null) window.clearTimeout(sessionBootTimerRef.current);
          sessionBootTimerRef.current = null;
          sessionBootStartedAtRef.current = null;
          setSessionBootMode(null);
          return;
        }

        setUser(nextUser);
        setAccessBlocked(false);
        if (isNewAccountSession) setActiveGame(null);
        if (shouldShowAuthLoader) {
          const minimumDuration = 4200;
          const elapsed = Date.now() - (sessionBootStartedAtRef.current ?? Date.now());
          const remaining = Math.max(0, minimumDuration - elapsed);
          if (remaining === 0) {
            sessionBootStartedAtRef.current = null;
            setSessionBootMode(null);
          } else {
            sessionBootTimerRef.current = window.setTimeout(() => {
              sessionBootTimerRef.current = null;
              sessionBootStartedAtRef.current = null;
              setSessionBootMode(null);
            }, remaining);
          }
        } else if (sessionBootStartedAtRef.current === null) {
          setSessionBootMode(null);
        }
      })();
    });

    return () => {
      alive = false;
      if (sessionBootTimerRef.current !== null) window.clearTimeout(sessionBootTimerRef.current);
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const updatePresence = async () => {
      await supabase.from("player_presence").upsert({ user_id: user.id }, { onConflict: "user_id" });
    };
    void updatePresence();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void updatePresence();
    }, 30_000);
    const handleFocus = () => { if (document.visibilityState === "visible") void updatePresence(); };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, [user]);

  async function clearBlockedSession() {
    const supabase = getSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut();
    setAccessBlocked(false);
  }

  async function signOut() {
    const supabase = getSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut();
    userRef.current = null;
    setUser(null);
    setActiveGame(null);
  }

  if (!authReady) {
    return <main className="auth-session-check" aria-hidden="true"/>;
  }

  if (accessBlocked) {
    return <main className="boot-screen"><div className="boot-mark">!</div><h1>Account access restricted</h1><p>Please contact the NEXCORE administrator.</p><button className="platform-primary" onClick={clearBlockedSession}>BACK TO SIGN IN</button></main>;
  }

  if (!user) return <AuthPanel />;

  if (sessionBootMode) {
    return <SessionLoadingScreen mode={sessionBootMode} />;
  }

  if (!activeGame) {
    const userName = String(user.user_metadata?.display_name || user.email?.split("@")[0] || "Operator");
    return <GameSelection userName={userName} onPlayMachineIdle={() => setActiveGame("machine-idle")} onSignOut={signOut}/>;
  }

  return <IdleCpuGame user={user} onSignOut={signOut} onExitToHub={() => setActiveGame(null)} />;
}
