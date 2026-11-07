"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import WithdrawalCenter from "@/components/WithdrawalCenter";
import PlatformPanels, { PlatformNav, type PageKey } from "@/components/PlatformPanels";
import UiFeedback from "@/components/UiFeedback";

type GameSave = {
  coins: number;
  cores: number;
  clock: number;
  cooling: number;
  power: number;
  gpu: number;
  memory: number;
  bandwidth: number;
  automation: number;
  serverRack: number;
  aiCore: number;
  multiplierLevel: number;
  totalEarned: number;
  totalClicks: number;
  lastSaved: number;
};

type UpgradeKey = "cores" | "clock" | "cooling" | "power" | "gpu" | "memory" | "bandwidth" | "automation" | "serverRack" | "aiCore" | "multiplier";

const SAVE_KEY = "idle-cpu-save-v1";
const DEFAULT_SAVE: GameSave = {
  coins: 84,
  cores: 9,
  clock: 2.6,
  cooling: 2,
  power: 1,
  gpu: 1,
  memory: 1,
  bandwidth: 1,
  automation: 1,
  serverRack: 1,
  aiCore: 1,
  multiplierLevel: 1,
  totalEarned: 84,
  totalClicks: 0,
  lastSaved: Date.now(),
};

const money = (value: number) => value >= 1_000_000 ? `$${(value / 1_000_000).toFixed(2)}M` : value >= 10_000 ? `$${(value / 1_000).toFixed(1)}K` : `$${value.toFixed(value < 100 ? 2 : 0)}`;
const incomePerSecond = (s: GameSave) =>
  s.cores * s.clock *
  (1 + s.cooling * 0.08) *
  (1 + s.power * 0.05) *
  (1 + (s.gpu - 1) * 0.12) *
  (1 + (s.memory - 1) * 0.055) *
  (1 + (s.bandwidth - 1) * 0.04) *
  (1 + (s.automation - 1) * 0.15) *
  (1 + (s.serverRack - 1) * 0.2) *
  (1 + (s.aiCore - 1) * 0.25) *
  (1 + (s.multiplierLevel - 1) * 0.4) * 0.12;

const upgradeCost = (key: UpgradeKey, s: GameSave) => {
  if (key === "cores") return Math.round(250 + s.cores * 42);
  if (key === "clock") return Math.round(180 + s.clock * 58);
  if (key === "cooling") return Math.round(105 + s.cooling * 68);
  if (key === "power") return Math.round(240 + s.power * 130);
  if (key === "gpu") return Math.round(320 + s.gpu * 165);
  if (key === "memory") return Math.round(220 + s.memory * 118);
  if (key === "bandwidth") return Math.round(190 + s.bandwidth * 105);
  if (key === "automation") return Math.round(420 + s.automation * 205);
  if (key === "serverRack") return Math.round(680 + s.serverRack * 310);
  if (key === "aiCore") return Math.round(980 + s.aiCore * 440);
  return Math.round(850 * Math.pow(1.55, s.multiplierLevel - 1));
};

const machineLevelFor = (s: GameSave) => Math.max(
  1,
  1 + (s.cores - 9) + Math.round((s.clock - 2.6) / 0.15) +
  (s.cooling - 2) + (s.power - 1) + (s.gpu - 1) +
  (s.memory - 1) + (s.bandwidth - 1) + (s.automation - 1) +
  (s.serverRack - 1) + (s.aiCore - 1) + (s.multiplierLevel - 1)
);

interface IdleCpuGameProps {
  user: User | null;
  onSignOut: () => void;
  onExitToHub: () => void;
}

export default function IdleCpuGame({ user, onSignOut, onExitToHub }: IdleCpuGameProps) {
  const [save, setSave] = useState<GameSave>(DEFAULT_SAVE);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<PageKey>("home");
  const [toast, setToast] = useState("");
  const [syncLabel, setSyncLabel] = useState("SYNCING");
  const holdDelayRef = useRef<ReturnType<typeof window.setTimeout> | null>(null);
  const holdRepeatRef = useRef<ReturnType<typeof window.setInterval> | null>(null);
  const resetSeenRef = useRef<string | null>(null);
  const saveRef = useRef<GameSave>(save);
  saveRef.current = save;

  const income = useMemo(() => incomePerSecond(save), [save]);
  const heat = Math.min(98, Math.round(29 + save.cores * 1.9 + save.clock * 4.2 - save.cooling * 3.1));

  useEffect(() => {
    let cancelled = false;
    async function loadSave() {
      let loaded: GameSave | null = null;
      if (user) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const { data: profileState } = await supabase.from("profiles").select("progress_reset_at").eq("user_id", user.id).maybeSingle();
          resetSeenRef.current = profileState?.progress_reset_at ?? null;
          const { data, error } = await supabase.from("game_saves").select("coins, cores, clock, cooling, power, gpu, memory, bandwidth, automation, server_rack, ai_core, multiplier_level, total_earned, total_clicks, updated_at, reset_at").eq("user_id", user.id).maybeSingle();
          if (!error && data) {
            loaded = {
              coins: Number(data.coins), cores: data.cores, clock: Number(data.clock), cooling: data.cooling,
              power: data.power,
              gpu: Math.max(1, Number(data.gpu ?? 1)),
              memory: Math.max(1, Number(data.memory ?? 1)),
              bandwidth: Math.max(1, Number(data.bandwidth ?? 1)),
              automation: Math.max(1, Number(data.automation ?? 1)),
              serverRack: Math.max(1, Number(data.server_rack ?? 1)),
              aiCore: Math.max(1, Number(data.ai_core ?? 1)),
              multiplierLevel: Math.max(1, Number(data.multiplier_level ?? 1)),
              totalEarned: Number(data.total_earned), totalClicks: data.total_clicks,
              lastSaved: data.updated_at ? new Date(data.updated_at).getTime() : Date.now(),
            };
            setSyncLabel("CLOUD SAVE");
          } else {
            setSyncLabel(error ? "LOCAL SAVE · SQL SETUP NEEDED" : "CLOUD SAVE · NEW PROFILE");
          }
        }
      }
      if (!loaded) {
        try {
          const raw = localStorage.getItem(SAVE_KEY);
          if (raw) loaded = { ...DEFAULT_SAVE, ...JSON.parse(raw) } as GameSave;
        } catch {
          localStorage.removeItem(SAVE_KEY);
        }
      }
      if (cancelled) return;
      const current = loaded ?? DEFAULT_SAVE;
      const awaySeconds = Math.max(0, Math.min(6 * 60 * 60, (Date.now() - (current.lastSaved || Date.now())) / 1000));
      const bonus = incomePerSecond(current) * awaySeconds;
      const initialized = { ...DEFAULT_SAVE, ...current, coins: current.coins + bonus, totalEarned: current.totalEarned + bonus, lastSaved: Date.now() };
      saveRef.current = initialized;
      setSave(initialized);
      setReady(true);
    }
    loadSave();
    return () => { cancelled = true; };
  }, [user]);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setInterval(() => {
      setSave(previous => {
        const earned = incomePerSecond(previous);
        return { ...previous, coins: previous.coins + earned, totalEarned: previous.totalEarned + earned, lastSaved: Date.now() };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...save, lastSaved: Date.now() }));
  }, [save, ready]);

  useEffect(() => {
    if (!ready || !user) return;
    const timer = window.setInterval(async () => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;

      const { data: profileState, error: profileError } = await supabase
        .from("profiles").select("progress_reset_at").eq("user_id", user.id).maybeSingle();
      const currentResetAt = profileState?.progress_reset_at ?? null;
      if (!profileError && currentResetAt && currentResetAt !== resetSeenRef.current) {
        resetSeenRef.current = currentResetAt;
        const resetSave = { ...DEFAULT_SAVE, lastSaved: Date.now() };
        saveRef.current = resetSave;
        setSave(resetSave);
        window.localStorage.setItem(SAVE_KEY, JSON.stringify(resetSave));
        setSyncLabel("RESET BY ADMIN");
        return;
      }

      const snapshot = saveRef.current;
      const { error } = await supabase.from("game_saves").upsert({
        user_id: user.id, coins: snapshot.coins, cores: snapshot.cores, clock: snapshot.clock,
        cooling: snapshot.cooling, power: snapshot.power, gpu: snapshot.gpu,
        memory: snapshot.memory, bandwidth: snapshot.bandwidth, automation: snapshot.automation,
        server_rack: snapshot.serverRack, ai_core: snapshot.aiCore,
        multiplier: snapshot.multiplierLevel, multiplier_level: snapshot.multiplierLevel,
        total_earned: snapshot.totalEarned, total_clicks: snapshot.totalClicks,
        updated_at: new Date().toISOString(),
        reset_at: resetSeenRef.current,
      }, { onConflict: "user_id" });
      setSyncLabel(error ? "LOCAL SAVE · SQL SETUP NEEDED" : "CLOUD SAVE ACTIVE");
    }, 10000);
    return () => window.clearInterval(timer);
  }, [ready, user]);

  useEffect(() => {
    if (!ready || !user) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`nexcore-live-reset-${user.id}`)
      .on("postgres_changes", {
        event: "UPDATE",
        schema: "public",
        table: "profiles",
        filter: `user_id=eq.${user.id}`,
      }, (payload) => {
        const nextResetAt = (payload.new as { progress_reset_at?: string | null }).progress_reset_at ?? null;
        if (!nextResetAt || nextResetAt === resetSeenRef.current) return;

        resetSeenRef.current = nextResetAt;
        const resetSave = { ...DEFAULT_SAVE, lastSaved: Date.now() };
        saveRef.current = resetSave;
        setSave(resetSave);
        window.localStorage.setItem(SAVE_KEY, JSON.stringify(resetSave));
        setSyncLabel("RESET BY ADMIN");
        setToast("Admin reset applied · machine and credits restored.");
      })
      .subscribe();

    return () => { void supabase.removeChannel(channel); };
  }, [ready, user]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = useCallback((message: string) => setToast(message), []);
  const addRedeemReward = useCallback((reward: number) => {
    setSave(previous => ({ ...previous, coins: previous.coins + reward, totalEarned: previous.totalEarned + reward, lastSaved: Date.now() }));
  }, []);

  const jumpTo = useCallback((id: string, selected: PageKey) => {
    setTab(selected);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const buyUpgrade = useCallback((key: UpgradeKey, quiet = false) => {
    const previous = saveRef.current;
    const cost = upgradeCost(key, previous);
    if (previous.coins < cost) {
      setToast("Not enough credits. Keep the processor running!");
      return false;
    }

    const next: GameSave = { ...previous, coins: previous.coins - cost, lastSaved: Date.now() };
    if (key === "cores") next.cores += 1;
    if (key === "clock") next.clock = Math.round((next.clock + 0.15) * 100) / 100;
    if (key === "cooling") next.cooling += 1;
    if (key === "power") next.power += 1;
    if (key === "gpu") next.gpu += 1;
    if (key === "memory") next.memory += 1;
    if (key === "bandwidth") next.bandwidth += 1;
    if (key === "automation") next.automation += 1;
    if (key === "serverRack") next.serverRack += 1;
    if (key === "aiCore") next.aiCore += 1;
    if (key === "multiplier") next.multiplierLevel += 1;

    saveRef.current = next;
    setSave(next);
    if (!quiet) {
      const messages: Record<UpgradeKey, string> = {
        cores: "CPU CORE ADDED",
        clock: "PROCESSOR CLOCK BOOSTED",
        cooling: "THERMAL SYSTEM ENHANCED",
        power: "POWER OUTPUT INCREASED",
        gpu: "GPU PERFORMANCE UPGRADED",
        memory: "MEMORY CAPACITY EXPANDED",
        bandwidth: "DATA BANDWIDTH WIDENED",
        automation: "AUTOMATION MODULE ONLINE",
        serverRack: "SERVER RACK EXPANDED",
        aiCore: "AI CORE SYNCHRONIZED",
        multiplier: "PRODUCTION MULTIPLIER RAISED",
      };
      setToast(messages[key]);
    }
    return true;
  }, []);

  const stopUpgradeHold = useCallback(() => {
    if (holdDelayRef.current) window.clearTimeout(holdDelayRef.current);
    if (holdRepeatRef.current) window.clearInterval(holdRepeatRef.current);
    holdDelayRef.current = null;
    holdRepeatRef.current = null;
  }, []);

  const startUpgradeHold = useCallback((key: UpgradeKey) => {
    stopUpgradeHold();
    if (!buyUpgrade(key)) return;
    holdDelayRef.current = window.setTimeout(() => {
      holdRepeatRef.current = window.setInterval(() => {
        if (!buyUpgrade(key, true)) stopUpgradeHold();
      }, 150);
    }, 380);
  }, [buyUpgrade, stopUpgradeHold]);

  useEffect(() => () => stopUpgradeHold(), [stopUpgradeHold]);

  const clickCpu = useCallback(() => {
    const reward = 1 + save.cores * 0.06;
    setSave(previous => ({ ...previous, coins: previous.coins + reward, totalEarned: previous.totalEarned + reward, totalClicks: previous.totalClicks + 1, lastSaved: Date.now() }));
  }, [save.cores]);

  const displayName = String(user?.user_metadata?.display_name || user?.email?.split("@")[0] || "Operator");
  const machineLevel = machineLevelFor(save);
  const upgrades: { key: UpgradeKey; title: string; detail: string; level: number; cost: number; icon: string; stat: string; action: string; category: string }[] = [
    { key: "cores", title: "CPU cores", detail: "Add another worker for parallel processing.", level: save.cores, cost: upgradeCost("cores", save), icon: "▦", stat: "+1 PROCESSOR CORE", action: "ADD CORE", category: "PROCESSING" },
    { key: "clock", title: "Clock tuning", detail: "Push your processor to a higher frequency.", level: save.clock, cost: upgradeCost("clock", save), icon: "◷", stat: "+0.15 GHZ", action: "TUNE CLOCK", category: "FREQUENCY" },
    { key: "cooling", title: "Liquid cooling", detail: "Control heat and stabilize sustained output.", level: save.cooling, cost: upgradeCost("cooling", save), icon: "❄", stat: "+THERMAL CONTROL", action: "BOOST COOLING", category: "THERMALS" },
    { key: "power", title: "Power supply", detail: "Deliver stronger energy to every component.", level: save.power, cost: upgradeCost("power", save), icon: "ϟ", stat: "+POWER OUTPUT", action: "BOOST POWER", category: "ENERGY" },
    { key: "gpu", title: "Graphics processor", detail: "Increase graphics throughput and production.", level: save.gpu, cost: upgradeCost("gpu", save), icon: "◈", stat: "+12% GPU OUTPUT", action: "BOOST GPU", category: "GRAPHICS" },
    { key: "memory", title: "Memory modules", detail: "Expand capacity for more efficient workloads.", level: save.memory, cost: upgradeCost("memory", save), icon: "▤", stat: "+5.5% EFFICIENCY", action: "EXPAND RAM", category: "MEMORY" },
    { key: "bandwidth", title: "Data bandwidth", detail: "Widen the data path between components.", level: save.bandwidth, cost: upgradeCost("bandwidth", save), icon: "⇄", stat: "+4% DATA FLOW", action: "WIDEN BANDWIDTH", category: "DATA" },
    { key: "automation", title: "Automation bots", detail: "Automate repetitive processes for steady output.", level: save.automation, cost: upgradeCost("automation", save), icon: "⌘", stat: "+15% AUTOMATION", action: "AUTOMATE", category: "AUTOMATION" },
    { key: "serverRack", title: "Server rack", detail: "Scale your machine with additional compute racks.", level: save.serverRack, cost: upgradeCost("serverRack", save), icon: "▥", stat: "+20% SERVER OUTPUT", action: "ADD SERVER", category: "INFRASTRUCTURE" },
    { key: "aiCore", title: "AI core", detail: "Add an intelligent processing layer to your system.", level: save.aiCore, cost: upgradeCost("aiCore", save), icon: "✧", stat: "+25% AI PROCESSING", action: "UPGRADE AI CORE", category: "AI SYSTEMS" },
    { key: "multiplier", title: "Production multiplier", detail: "Multiply the output of your full machine.", level: save.multiplierLevel, cost: upgradeCost("multiplier", save), icon: "×", stat: "+40% MULTIPLIER BONUS", action: "INCREASE MULTIPLIER", category: "MULTIPLIER" },
  ];

  return (
    <main className="game-shell">
      <UiFeedback theme="home"/>
      <header className="game-header">
        <a className="brand" href="#top" onClick={event => { event.preventDefault(); setTab("home"); document.getElementById("top")?.scrollIntoView({ behavior: "smooth" }); }}><span className="brand-icon">▦</span><span>NEX<span className="brand-accent">CORE</span><small>BUILD · UPGRADE · DOMINATE</small></span></a>
        <div className="game-header-actions">
          <button type="button" className="back-to-games" onClick={onExitToHub}><span>⌂</span> ALL GAMES</button>
          <WithdrawalCenter balance={save.coins}/>
          <div className="profile-chip"><span className="online-indicator"/><span className="profile-name">{displayName}</span></div>
        </div>
      </header>
      <PlatformNav page={tab} setPage={setTab} isAdmin={user?.app_metadata?.role === "admin"}/>

      <div className="game-content" id="top" style={{ display: ["leaderboard", "redeem", "settings", "admin"].includes(tab) ? "none" : "block" }}>
        <section className="welcome-row home-hero">
          <div className="home-hero-copy"><div className="eyebrow"><span className="pulse-dot"/> COMMAND CENTER <span className="eyebrow-muted">/ SYSTEM ONLINE</span></div><h1>Welcome back, <span>{displayName}.</span></h1><p>Your machine is running. Keep upgrading, build your processing power, and climb the rankings.</p><div className="home-hero-tags"><span>◈ MACHINE LVL {machineLevel}</span><span>● CLOUD SYNC ACTIVE</span></div></div>
          <div className="wallet-card"><span className="wallet-label">AVAILABLE CREDITS</span><strong>{money(save.coins)}</strong><small><b>{money(income)}/sec</b> processing income</small><span className="wallet-progress-label">OPERATOR WALLET</span></div>
        </section>

        <section className="metric-strip" aria-label="System overview">
          <div className="metric-card"><span className="metric-icon green">ϟ</span><div><small>PROCESSING POWER</small><strong>{money(income)}<em>/sec</em></strong></div><span className="metric-trend">LIVE</span></div>
          <div className="metric-card"><span className="metric-icon blue">▦</span><div><small>ACTIVE CORES</small><strong>{save.cores}<em> units</em></strong></div></div>
          <div className="metric-card"><span className="metric-icon gold">◷</span><div><small>CLOCK SPEED</small><strong>{save.clock.toFixed(2)}<em> GHz</em></strong></div></div>
          <div className="metric-card"><span className="metric-icon orange">♨</span><div><small>CPU TEMPERATURE</small><strong>{heat}<em>°C</em></strong></div></div>
        </section>

        <section className="machine-layout" id="cpu">
          <div className="machine-panel panel-frame">
            <div className="panel-heading"><div><span className="panel-kicker">MAINFRAME / 001</span><h2>CPU Core Engine</h2></div><span className="live-pill"><i/> LIVE</span></div>
            <div className="board-scene">
              <div className="board-grid" />
              <div className="board-side side-left"><div className="sensor-box"><small>CLOCK</small><b>{save.clock.toFixed(2)}</b><span>GHZ</span><div className="waveform">∿∿∿∿</div></div><div className="sensor-box"><small>MEMORY</small><b>{save.cores * 2}</b><span>GB</span><div className="memory-meter"><i style={{ width: `${Math.min(95, save.cores * 5)}%` }}/></div></div></div>
              <div className="cpu-stage">
                <div className="cpu-connectors top-connectors"><i/><i/><i/><i/><i/><i/><i/><i/></div>
                <div className="cpu-chip-button" role="button" tabIndex={0} onClick={clickCpu} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") clickCpu(); }} aria-label="Click CPU to earn credits">
                  <div className="chip-frame"><div className="chip-inner"><span className="chip-brand">IDLE</span><span className="chip-core">▦</span><span className="chip-model">CORE ENGINE</span></div></div>
                  <span className="chip-click-hint">CLICK TO PROCESS <b>＋</b></span>
                </div>
                <div className="cpu-connectors bottom-connectors"><i/><i/><i/><i/><i/><i/><i/><i/></div>
                <div className="data-pipe"><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/></div>
              </div>
              <div className="board-side side-right"><div className="sensor-box heat-box"><small>HEAT OUTPUT</small><b>{heat}°</b><span>{heat > 75 ? "HIGH" : "NORMAL"}</span><div className="heat-bars">{Array.from({ length: 8 }).map((_, i) => <i key={i} className={i < Math.round(heat / 13) ? "filled" : ""}/>)}</div></div><div className="fan-stack"><div className="fan">✥</div><div className="fan">✥</div></div></div>
              <div className="board-label label-left">DENSE COOLING +{save.cooling * 5}%</div><div className="board-label label-right">POWER BUS / {save.power.toFixed(0)} KW</div>
            </div>
            <div className="machine-footer"><div><span className="status-dot"/> CORE ACTIVITY <b>{Math.min(99, 42 + save.cores * 2)}%</b></div><div className="activity-meter">{Array.from({ length: 28 }).map((_, i) => <i key={i} style={{ opacity: 0.25 + ((i * 7 + save.cores) % 10) / 13 }}/>)}</div><div className="machine-users">USERS <b>01</b></div></div>
          </div>

          <aside className="telemetry-panel">
            <div className="side-panel-title"><span>◈</span> SYSTEM TELEMETRY</div>
            <div className="telemetry-card"><div className="telemetry-head"><span>COOLING EFFICIENCY</span><b>{Math.min(99, 54 + save.cooling * 7)}%</b></div><div className="progress-track"><i style={{ width: `${Math.min(99, 54 + save.cooling * 7)}%` }}/></div><small>Thermal management is stable</small></div>
            <div className="telemetry-card"><div className="telemetry-head"><span>POWER CAPACITY</span><b>{Math.min(99, 40 + save.power * 10)}%</b></div><div className="progress-track blue-track"><i style={{ width: `${Math.min(99, 40 + save.power * 10)}%` }}/></div><small>Energy delivery optimal</small></div>
            <div className="telemetry-card"><div className="telemetry-head"><span>CORE UTILIZATION</span><b>{Math.min(99, 35 + save.cores * 4)}%</b></div><div className="progress-track purple-track"><i style={{ width: `${Math.min(99, 35 + save.cores * 4)}%` }}/></div><small>All processors are available</small></div>
            <div className="quick-note"><span>✦ OPERATOR TIP</span><p>Upgrade cooling to support a bigger, faster CPU without overheating.</p></div>
          </aside>
        </section>

        <section className="upgrades-section" id="upgrades">
          <div className="section-heading"><div><span className="panel-kicker">RESEARCH & DEVELOPMENT</span><h2>Upgrade your hardware</h2></div><span className="section-caption">INVEST CREDITS · BOOST OUTPUT</span></div>
          <div className="upgrade-grid">
            {upgrades.map(item => <article className="upgrade-card" key={item.key}>
              <div className={`upgrade-icon ${item.key}`}>{item.icon}</div>
              <div className="upgrade-copy">
                <div className="upgrade-title-row"><h3>{item.title}</h3><span>LVL {item.level}</span></div>
                <p>{item.detail}</p>
                <div className="upgrade-bottom"><small>{item.stat}</small><span className="upgrade-category">{item.category}</span></div>
                <button
                  type="button"
                  className="upgrade-buy-button"
                  disabled={save.coins < item.cost}
                  onPointerDown={event => {
                    if (event.button !== 0) return;
                    event.preventDefault();
                    event.currentTarget.setPointerCapture(event.pointerId);
                    startUpgradeHold(item.key);
                  }}
                  onPointerUp={stopUpgradeHold}
                  onPointerCancel={stopUpgradeHold}
                  onLostPointerCapture={stopUpgradeHold}
                  onContextMenu={event => event.preventDefault()}
                  onClick={event => { if (event.detail === 0) buyUpgrade(item.key); }}
                  aria-label={`${item.action}, costs ${money(item.cost)}. Hold to purchase repeatedly.`}
                >
                  <span className="upgrade-buy-action">{item.action}</span>
                  <b>{money(item.cost)} <i>＋</i></b>
                </button>
                <small className="upgrade-hold-hint">TAP TO BUY · HOLD TO AUTO-BUY</small>
              </div>
            </article>)}
          </div>
        </section>

        <section className="stats-section" id="stats">
          <div className="section-heading"><div><span className="panel-kicker">YOUR PROGRESS</span><h2>System statistics</h2></div><span className="section-caption">SESSION OVERVIEW</span></div>
          <div className="stats-grid"><div className="stat-box"><small>TOTAL CREDITS GENERATED</small><strong>{money(save.totalEarned)}</strong><span>↗ Lifetime production</span></div><div className="stat-box"><small>MANUAL PROCESS CLICKS</small><strong>{save.totalClicks.toLocaleString()}</strong><span>▦ CPU interactions</span></div><div className="stat-box"><small>HARDWARE LEVEL</small><strong>{machineLevel}</strong><span>Combined upgrade levels</span></div><div className="stat-box"><small>SAVE STATUS</small><strong className="save-status">{syncLabel}</strong><span>{user ? "Account linked" : "This device only"}</span></div></div>
        </section>
        <footer className="game-footer"><span>▦ NEXCORE <i>NEXCORE IDLE CPU</i></span><span>POWERED BY NEXCORE</span></footer>
      </div>
      <PlatformPanels page={tab} user={user} balance={save.coins} machineLevel={machineLevel} onRedeem={addRedeemReward} onToast={notify} onClose={() => setTab("home")} onSignOut={onSignOut} />
      {toast && <div className="toast-message" role="status">✦ {toast}</div>}
      {!ready && <div className="loading-cover" role="status" aria-live="polite">
          <div className="boot-reactor" aria-hidden="true"><i className="boot-ring ring-a"/><i className="boot-ring ring-b"/><i className="boot-ring ring-c"/><b>N</b><span className="boot-pulse"/></div>
          <div className="boot-copy"><span className="panel-kicker">NEXCORE INITIALIZATION</span><h2>Bringing your machine online</h2><p>RESTORING CLOUD SAVE · CALIBRATING HARDWARE</p></div>
          <div className="boot-progress"><i/></div>
          <div className="boot-checkpoints"><span>AUTH</span><i/><span>CLOUD SYNC</span><i/><span>HARDWARE</span><i/><span>READY</span></div>
        </div>}
    </main>
  );
}
