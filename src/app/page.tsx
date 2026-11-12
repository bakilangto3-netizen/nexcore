"use client";

import { useEffect, useRef, useState } from "react";
import AuthPanel from "@/components/AuthPanel";
import IdleCpuGame from "@/components/IdleCpuGame";
import Chip01Game from "@/components/Chip01Game";
import GameSelection from "@/components/GameSelection";
import SessionLoadingScreen from "@/components/SessionLoadingScreen";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { User } from "@supabase/supabase-js";

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [accessBlocked, setAccessBlocked] = useState(false);
  const [activeGame, setActiveGame] = useState<"machine-idle" | "chip-01" | null>(null);
  const [maintenance, setMaintenance] = useState<{ enabled: boolean; title: string; message: string }>({ enabled: false, title: "Machine Idle is under maintenance", message: "We are improving the game. Please check back soon." });
  const [maintenanceBypass, setMaintenanceBypass] = useState(false);
  const [maintenanceLoaded, setMaintenanceLoaded] = useState(false);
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
    if (!user) { setMaintenanceBypass(false); setMaintenanceLoaded(false); return; }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    let alive = true;
    const readMaintenance = async () => {
      const { data, error } = await supabase.from("game_maintenance")
        .select("enabled,title,message")
        .eq("game_key", "machine-idle")
        .maybeSingle();
      if (!alive || error) return;
      setMaintenanceLoaded(true);
      if (!data) return;
      setMaintenance({
        enabled: Boolean(data.enabled),
        title: String(data.title || "Machine Idle is under maintenance"),
        message: String(data.message || "We are improving the game. Please check back soon."),
      });
      if (!data.enabled) setMaintenanceBypass(false);
    };
    void readMaintenance();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void readMaintenance();
    }, 10_000);
    const channel = supabase.channel("nexcore-machine-idle-maintenance")
      .on("postgres_changes", { event: "*", schema: "public", table: "game_maintenance", filter: "game_key=eq.machine-idle" }, () => { void readMaintenance(); })
      .subscribe();
    return () => {
      alive = false;
      window.clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [user]);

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
    setMaintenanceBypass(false);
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

  if (!maintenanceLoaded) {
    return <main className="maintenance-check-screen"><div className="maintenance-check-mark">N</div><b>VERIFYING GAME ACCESS</b><span>Checking current maintenance status…</span></main>;
  }

  if (!activeGame) {
    const userName = String(user.user_metadata?.display_name || user.email?.split("@")[0] || "Operator");
    return <GameSelection userName={userName} onPlayMachineIdle={() => { setMaintenanceBypass(false); setActiveGame("machine-idle"); }} onPlayChip01={() => setActiveGame("chip-01")} onSignOut={signOut} maintenanceEnabled={maintenance.enabled} isAdmin={user.app_metadata?.role === "admin"}/>;
  }

  if (activeGame === "machine-idle" && maintenance.enabled && !maintenanceBypass) {
    const isAdmin = user.app_metadata?.role === "admin";
    return <main className="maintenance-screen">
      <div className="maintenance-orbit maintenance-orbit-one"/><div className="maintenance-orbit maintenance-orbit-two"/>
      <section className="maintenance-card">
        <span className="maintenance-kicker"><i/> NEXCORE / MACHINE IDLE</span>
        <div className="maintenance-symbol">⌁</div>
        <span className="maintenance-status">SYSTEM MAINTENANCE</span>
        <h1>{maintenance.title}</h1>
        <p>{maintenance.message}</p>
        <div className="maintenance-progress"><i/></div>
        <small>GAME ACCESS TEMPORARILY PAUSED</small>
        <button type="button" className="maintenance-back" onClick={() => { setMaintenanceBypass(false); setActiveGame(null); }}>BACK TO GAME SELECTION</button>
        {isAdmin && <button type="button" className="maintenance-bypass" onClick={() => setMaintenanceBypass(true)}>ADMIN BYPASS · ENTER MACHINE IDLE ↗</button>}
      </section>
      <footer>made by p1c0zkk</footer>
    </main>;
  }

  if (activeGame === "chip-01") return <Chip01Game user={user} onExitToHub={() => setActiveGame(null)} />;

  return <IdleCpuGame user={user} onSignOut={signOut} onExitToHub={() => setActiveGame(null)} />;
}
