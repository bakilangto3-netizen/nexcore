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
  const [showSessionBoot, setShowSessionBoot] = useState(false);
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
        if (sessionBootTimerRef.current !== null) window.clearTimeout(sessionBootTimerRef.current);
        sessionBootTimerRef.current = null;
        sessionBootStartedAtRef.current = null;
        userRef.current = null;
        setUser(null);
        setActiveGame(null);
        setShowSessionBoot(false);
        return;
      }

      const isNewAccountSession = userRef.current?.id !== nextUser.id;
      userRef.current = nextUser;
      if (isNewAccountSession && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) {
        if (sessionBootTimerRef.current !== null) window.clearTimeout(sessionBootTimerRef.current);
        sessionBootTimerRef.current = null;
        sessionBootStartedAtRef.current = Date.now();
        setShowSessionBoot(true);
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
          setShowSessionBoot(false);
          return;
        }

        setUser(nextUser);
        setAccessBlocked(false);
        if (isNewAccountSession) setActiveGame(null);
        if (isNewAccountSession && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) {
          const minimumDuration = event === "SIGNED_IN" ? 6500 : 1450;
          const elapsed = Date.now() - (sessionBootStartedAtRef.current ?? Date.now());
          const remaining = Math.max(0, minimumDuration - elapsed);
          if (remaining === 0) {
            sessionBootStartedAtRef.current = null;
            setShowSessionBoot(false);
          } else {
            sessionBootTimerRef.current = window.setTimeout(() => {
              sessionBootTimerRef.current = null;
              sessionBootStartedAtRef.current = null;
              setShowSessionBoot(false);
            }, remaining);
          }
        } else if (sessionBootStartedAtRef.current === null) {
          setShowSessionBoot(false);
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
    return <SessionLoadingScreen mode="restore" />;
  }

  if (accessBlocked) {
    return <main className="boot-screen"><div className="boot-mark">!</div><h1>Account access restricted</h1><p>Please contact the NEXCORE administrator.</p><button className="platform-primary" onClick={clearBlockedSession}>BACK TO SIGN IN</button></main>;
  }

  if (!user) return <AuthPanel />;

  if (showSessionBoot) {
    return <SessionLoadingScreen mode="opening" />;
  }

  if (!activeGame) {
    const userName = String(user.user_metadata?.display_name || user.email?.split("@")[0] || "Operator");
    return <GameSelection userName={userName} email={user.email || ""} avatarUrl={typeof user.user_metadata?.avatar_url === "string" ? user.user_metadata.avatar_url : null} onPlayMachineIdle={() => setActiveGame("machine-idle")} onSignOut={signOut}/>;
  }

  return <IdleCpuGame user={user} onSignOut={signOut} onExitToHub={() => setActiveGame(null)} />;
}
