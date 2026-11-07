"use client";

import { useEffect, useState } from "react";
import AuthPanel from "@/components/AuthPanel";
import IdleCpuGame from "@/components/IdleCpuGame";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { User } from "@supabase/supabase-js";

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [authReady, setAuthReady] = useState(false);\n  const [accessBlocked, setAccessBlocked] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    let alive = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!alive) return;
      setUser(data.user);
      setAuthReady(true);
    }).catch(() => {
      if (alive) setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) setGuestMode(false);
    });

    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function clearBlockedSession() {\n    const supabase = getSupabaseBrowserClient();\n    if (supabase) await supabase.auth.signOut();\n    setAccessBlocked(false);\n  }\n\n  async function signOut() {
    const supabase = getSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut();
    setUser(null);
    setGuestMode(false);
  }

  if (!authReady) {
    return <main className="boot-screen"><div className="boot-mark">▦</div><span>INITIALIZING SYSTEM</span><div className="boot-line"><i /></div></main>;
  }

  if (accessBlocked) {\n    return <main className="boot-screen"><div className="boot-mark">!</div><h1>Account access restricted</h1><p>Please contact the NEXCORE administrator.</p><button className="platform-primary" onClick={clearBlockedSession}>BACK TO SIGN IN</button></main>;\n  }\n\n  if (!user && !guestMode) {
    return <AuthPanel onGuest={() => setGuestMode(true)} />;
  }

  return <IdleCpuGame user={user} onSignOut={signOut} isGuest={guestMode} />;
}
