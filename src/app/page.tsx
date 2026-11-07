"use client";

import { useEffect, useRef, useState } from "react";
import AuthPanel from "@/components/AuthPanel";
import IdleCpuGame from "@/components/IdleCpuGame";
import GameSelection from "@/components/GameSelection";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { User } from "@supabase/supabase-js";

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [accessBlocked, setAccessBlocked] = useState(false);
  const [activeGame, setActiveGame] = useState<"machine-idle" | null>(null);
  const [showSessionBoot, setShowSessionBoot] = useState(false);
  const userRef = useRef<User | null>(null);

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
        userRef.current = null;
        setUser(null);
        setActiveGame(null);
        setShowSessionBoot(false);
        return;
      }

      const isNewAccountSession = userRef.current?.id !== nextUser.id;
      userRef.current = nextUser;
      if (isNewAccountSession && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) {
        setShowSessionBoot(true);
      }

      void (async () => {
        const { data: profile } = await supabase.from("profiles").select("banned").eq("user_id", nextUser.id).maybeSingle();
        if (profile?.banned) {
          userRef.current = null;
          setAccessBlocked(true);
          setUser(null);
          setShowSessionBoot(false);
          return;
        }

        setUser(nextUser);
        setAccessBlocked(false);
        if (isNewAccountSession) setActiveGame(null);
        if (isNewAccountSession && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) {
          window.setTimeout(() => setShowSessionBoot(false), 1450);
        } else {
          setShowSessionBoot(false);
        }
      })();
    });

    return () => {
      alive = false;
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
    return <main className="boot-screen"><div className="boot-mark">▦</div><span>INITIALIZING SYSTEM</span><div className="boot-line"><i /></div></main>;
  }

  if (accessBlocked) {
    return <main className="boot-screen"><div className="boot-mark">!</div><h1>Account access restricted</h1><p>Please contact the NEXCORE administrator.</p><button className="platform-primary" onClick={clearBlockedSession}>BACK TO SIGN IN</button></main>;
  }

  if (!user) return <AuthPanel />;

  if (showSessionBoot) {
    return <main className="session-boot-screen" role="status" aria-live="polite">
      <div className="boot-reactor" aria-hidden="true"><i className="boot-ring ring-a"/><i className="boot-ring ring-b"/><i className="boot-ring ring-c"/><b>N</b><span className="boot-pulse"/></div>
      <span className="panel-kicker">IDENTITY VERIFIED</span>
      <h1>Welcome to NEXCORE</h1>
      <p>Preparing your game network…</p>
      <div className="boot-progress"><i/></div>
    </main>;
  }

  if (!activeGame) {
    const userName = String(user.user_metadata?.display_name || user.email?.split("@")[0] || "Operator");
    return <GameSelection userName={userName} onPlayMachineIdle={() => setActiveGame("machine-idle")} onSignOut={signOut}/>;
  }

  return <IdleCpuGame user={user} onSignOut={signOut} onExitToHub={() => setActiveGame(null)} />;
}
