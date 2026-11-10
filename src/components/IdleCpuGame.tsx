"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import WithdrawalCenter from "@/components/WithdrawalCenter";
import PlatformPanels, { PlatformNav, type PageKey } from "@/components/PlatformPanels";
import UiFeedback from "@/components/UiFeedback";
import MachineIdleLogo from "@/components/MachineIdleLogo";
import { useNexcorePreferences } from "@/components/NexcorePreferences";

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
  (1 + (s.multiplierLevel - 1) * 0.4) * 0.035;

const memoryCapacityGb = (s: GameSave) => s.memory * 8;
const memoryUsagePercent = (s: GameSave) => Math.min(96, Math.round(25 + s.cores * 2.1 + s.gpu * 2));
const powerCapacityKw = (s: GameSave) => Number((0.4 + s.power * 0.3).toFixed(2));
const powerDemandKw = (s: GameSave) => Number((s.cores * s.clock * 0.012 + s.gpu * 0.035 + s.aiCore * 0.04 + s.automation * 0.015).toFixed(2));
const powerLoadPercent = (s: GameSave) => Math.min(100, Math.round((powerDemandKw(s) / powerCapacityKw(s)) * 100));
const cpuUtilizationPercent = (s: GameSave) => Math.min(98, Math.round(28 + s.cores * 3.5 + (s.clock - 2.6) * 4));

const upgradeCost = (key: UpgradeKey, s: GameSave) => {
  if (key === "cores") return Math.round(520 * Math.pow(1.17, Math.max(0, s.cores - 9)));
  if (key === "clock") return Math.round(390 * Math.pow(1.18, Math.max(0, (s.clock - 2.6) / 0.15)));
  if (key === "cooling") return Math.round(310 * Math.pow(1.2, Math.max(0, s.cooling - 2)));
  if (key === "power") return Math.round(430 * Math.pow(1.22, Math.max(0, s.power - 1)));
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
  const [withdrawalOpen, setWithdrawalOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [syncLabel, setSyncLabel] = useState("SYNCING");
  const [chipPulse, setChipPulse] = useState(0);
  const [lastClickReward, setLastClickReward] = useState(0);
  const { t } = useNexcorePreferences();
  const holdDelayRef = useRef<number | null>(null);
  const holdRepeatRef = useRef<number | null>(null);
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
      const awaySeconds = Math.max(0, Math.min(2 * 60 * 60, (Date.now() - (current.lastSaved || Date.now())) / 1000));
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
      const previous = saveRef.current;
      const earned = incomePerSecond(previous);
      const next = { ...previous, coins: previous.coins + earned, totalEarned: previous.totalEarned + earned, lastSaved: Date.now() };
      saveRef.current = next;
      setSave(next);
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
    const previous = saveRef.current;
    const next = { ...previous, coins: previous.coins + reward, totalEarned: previous.totalEarned + reward, lastSaved: Date.now() };
    saveRef.current = next;
    setSave(next);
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
    const previous = saveRef.current;
    const reward = 0.4 + previous.cores * 0.02;
    const next = {
      ...previous,
      coins: previous.coins + reward,
      totalEarned: previous.totalEarned + reward,
      totalClicks: previous.totalClicks + 1,
      lastSaved: Date.now(),
    };
    saveRef.current = next;
    setSave(next);
    setLastClickReward(reward);
    setChipPulse(value => value + 1);
  }, []);

  const displayName = String(user?.user_metadata?.display_name || user?.email?.split("@")[0] || "Operator");
  const machineLevel = machineLevelFor(save);
  const upgrades: { key: UpgradeKey; title: string; detail: string; level: number; cost: number; icon: string; stat: string; action: string; category: string }[] = [
    { key: "cores", title: "CPU cores", detail: "Add one processor worker to increase your machine’s idle output.", level: save.cores, cost: upgradeCost("cores", save), icon: "▦", stat: "+1 PROCESSOR CORE", action: "BUY", category: "PROCESSING" },
    { key: "clock", title: "Clock tuning", detail: "Raise CPU frequency to generate credits at a faster rate.", level: save.clock, cost: upgradeCost("clock", save), icon: "◷", stat: "+0.15 GHZ", action: "BUY", category: "FREQUENCY" },
    { key: "cooling", title: "Liquid cooling", detail: "Control thermal output and keep performance stable under load.", level: save.cooling, cost: upgradeCost("cooling", save), icon: "❄", stat: "+THERMAL CONTROL", action: "BUY", category: "THERMALS" },
    { key: "power", title: "Power supply", detail: "Improve energy delivery to support stronger processing output.", level: save.power, cost: upgradeCost("power", save), icon: "ϟ", stat: "+POWER OUTPUT", action: "BUY", category: "ENERGY" },
  ];

  return (
    <main className="game-shell">
      <UiFeedback theme="home"/>
      <header className="game-header">
        <a className="machine-idle-game-brand" href="#top" onClick={event => { event.preventDefault(); setTab("home"); document.getElementById("top")?.scrollIntoView({ behavior: "smooth" }); }} aria-label="Machine Idle home">
          <MachineIdleLogo variant="header"/>
        </a>
        <div className="game-header-actions">
          <div className="profile-chip profile-identity-chip" aria-label={displayName + " " + money(save.coins)}>
            <span className="online-indicator"/>
            <span className="profile-name">{displayName}</span>
            <span className="profile-credit">({money(save.coins)})</span>
          </div>
        </div>
      </header>
      <PlatformNav page={tab} setPage={setTab} isAdmin={user?.app_metadata?.role === "admin"} onExitToHub={onExitToHub} onOpenWithdrawal={() => setWithdrawalOpen(true)}/>
      <WithdrawalCenter balance={save.coins} user={user} open={withdrawalOpen} onOpenChange={setWithdrawalOpen} hideTrigger/>

      <div className="game-content" id="top" style={{ display: ["leaderboard", "redeem", "settings", "admin"].includes(tab) ? "none" : "block" }}>
        <section className="welcome-row home-hero">
          <div className="home-hero-copy"><div className="eyebrow"><span className="pulse-dot"/> {t("game.command")} <span className="eyebrow-muted">/ {t("game.online")}</span></div><h1>{t("game.welcome")} <span>{displayName}.</span></h1><p>{t("game.welcomeDescription")}</p><div className="home-hero-tags"><span>◈ MACHINE LVL {machineLevel}</span><span>● {t("game.cloudSync")}</span></div></div>
          <div className="wallet-card"><span className="wallet-label">AVAILABLE CREDITS</span><strong>{money(save.coins)}</strong><small><b>{money(income)}/sec</b> {t("game.processingIncome")}</small><span className="wallet-progress-label">{t("game.operatorWallet")}</span></div>
        </section>

        <section className="metric-strip" aria-label={t("game.systemOverview")}>
          <div className="metric-card"><span className="metric-icon green">ϟ</span><div><small>{t("game.processingPower")}</small><strong>{money(income)}<em>/sec</em></strong></div><span className="metric-trend">LIVE</span></div>
          <div className="metric-card"><span className="metric-icon blue">▦</span><div><small>{t("game.activeCores")}</small><strong>{save.cores}<em> units</em></strong></div></div>
          <div className="metric-card"><span className="metric-icon gold">◷</span><div><small>{t("game.clockSpeed")}</small><strong>{save.clock.toFixed(2)}<em> GHz</em></strong></div></div>
          <div className="metric-card"><span className="metric-icon orange">♨</span><div><small>{t("game.cpuTemperature")}</small><strong>{heat}<em>°C</em></strong></div></div>
        </section>

        <section className="machine-layout" id="cpu">
          <div className="machine-panel panel-frame">
            <div className="panel-heading"><div><span className="panel-kicker">{t("game.mainframe")}</span><h2>{t("game.cpuCoreEngine")}</h2></div><span className="live-pill"><i/> {t("game.live")}</span></div>
            <div className="board-scene">
              <div className="board-grid" />
              <div className="board-ambient ambient-one"/>
              <div className="board-ambient ambient-two"/>
              <div className="board-side side-left">
                <div className="sensor-box clock-box"><small>{t("game.clock")}</small><b>{save.clock.toFixed(2)}</b><span>GHZ</span><div className="waveform">∿∿∿∿</div><div className="sensor-signal"><i/><i/><i/><i/><i/><i/><i/></div></div>
                <button type="button" className="sensor-box memory-box sensor-action" onClick={() => notify(t("game.memory") + ": " + memoryCapacityGb(save) + " GB · " + memoryUsagePercent(save) + "% USED")} aria-label={t("game.memory") + ": " + memoryCapacityGb(save) + " GB, " + memoryUsagePercent(save) + " percent used"}>
                  <small>{t("game.memory")}</small><b>{memoryCapacityGb(save)}</b><span>GB CAPACITY</span><div className="memory-meter"><i style={{ width: memoryUsagePercent(save) + "%" }}/></div><div className="memory-cells">{Array.from({ length: 6 }).map((_, i) => <i key={i} className={i < Math.round(memoryUsagePercent(save) / 100 * 6) ? "active" : ""}/>)}</div>
                </button>
              </div>
              <div className="cpu-stage">
                <div className="cpu-connectors top-connectors"><i/><i/><i/><i/><i/><i/><i/><i/></div>
                <button type="button" className="cpu-chip-button" onClick={clickCpu} aria-label={t("game.clickToProcess")} title={t("game.clickToProcess")}>
                  <span className="chip-holo-ring chip-holo-ring-a"/>
                  <span className="chip-holo-ring chip-holo-ring-b"/>
                  <span className="chip-frame">
                    <span className="chip-inner">
                      <span className="chip-brand">NEXCORE / IDLE</span>
                      <span className="chip-core">▦</span>
                      <span className="chip-model">CPU / {save.cores} CORES</span>
                      <span className="chip-status"><i/> {t("game.processorActive")}</span>
                      <span className="chip-flash" key={chipPulse}/>{chipPulse > 0 && <span className="chip-tap-reward" key={"reward-" + chipPulse}>+{money(lastClickReward)}</span>}
                    </span>
                  </span>
                  <span className="chip-click-hint">{t("game.clickToProcess")} <b>＋</b></span>
                </button>
                <div className="cpu-connectors bottom-connectors"><i/><i/><i/><i/><i/><i/><i/><i/></div>
                <div className="data-pipe"><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/></div>
              </div>
              <div className="board-side side-right">
                <div className="sensor-box heat-box"><small>{t("game.heatOutput")}</small><b>{heat}°</b><span>{heat > 75 ? t("game.high") : t("game.normal")}</span><div className="heat-bars">{Array.from({ length: 8 }).map((_, i) => <i key={i} className={i < Math.round(heat / 13) ? "filled" : ""}/>)}</div><div className="heat-label">{t("game.thermalSensor")}</div></div>
                <div className="fan-stack"><div className="fan">✥</div><div className="fan">✥</div></div>
              </div>
              <div className="board-label label-left">{t("game.denseCooling")} +{save.cooling * 5}%</div>
              <button type="button" className="board-label label-right power-bus-control" onClick={() => notify(t("game.powerBus") + ": " + powerCapacityKw(save).toFixed(2) + " KW · " + powerLoadPercent(save) + "% LOAD")} aria-label={t("game.powerBus") + ": " + powerCapacityKw(save).toFixed(2) + " kilowatts, " + powerLoadPercent(save) + " percent load"}>{t("game.powerBus")} / {powerCapacityKw(save).toFixed(2)} KW<span>{powerLoadPercent(save)}% LOAD</span></button>
              <div className="board-circuit-line circuit-line-a"/>
              <div className="board-circuit-line circuit-line-b"/>
              <div className="board-scene-code">NXC / PROC-{String(save.cores).padStart(2,"0")} / {t("game.online")}</div>
            </div>
            <div className="machine-footer"><div><span className="status-dot"/> {t("game.coreActivity")} <b>{cpuUtilizationPercent(save)}%</b></div><div className="activity-meter">{Array.from({ length: 28 }).map((_, i) => <i key={i} style={{ opacity: 0.25 + ((i * 7 + save.cores) % 10) / 13 }}/>)}</div><div className="machine-users">USERS <b>01</b></div></div>
          </div>

          <aside className="telemetry-panel">
            <div className="side-panel-title"><span>◈</span> {t("game.systemTelemetry")}</div>
            <div className="telemetry-card"><div className="telemetry-head"><span>{t("game.coolingEfficiency")}</span><b>{Math.min(99, 54 + save.cooling * 7)}%</b></div><div className="progress-track"><i style={{ width: `${Math.min(99, 54 + save.cooling * 7)}%` }}/></div><small>{t("game.thermalStable")}</small></div>
            <div className="telemetry-card"><div className="telemetry-head"><span>{t("game.powerCapacity")}</span><b>{powerCapacityKw(save).toFixed(2)} KW</b></div><div className="progress-track blue-track"><i style={{ width: powerLoadPercent(save) + "%" }}/></div><small>{powerLoadPercent(save)}% LOAD · {t("game.energyOptimal")}</small></div>
            <div className="telemetry-card"><div className="telemetry-head"><span>{t("game.coreUtilization")}</span><b>{cpuUtilizationPercent(save)}%</b></div><div className="progress-track purple-track"><i style={{ width: cpuUtilizationPercent(save) + "%" }}/></div><small>{t("game.processorsAvailable")}</small></div>
            <div className="quick-note"><span>✦ {t("game.operatorTip")}</span><p>{t("game.coolingTip")}</p></div>
          </aside>
        </section>

        <section className="upgrades-section" id="upgrades">
          <div className="section-heading"><div><span className="panel-kicker">{t("game.research")}</span><h2>{t("game.upgradeHardware")}</h2></div><span className="section-caption">{t("game.investCredits")}</span></div>
          <div className="upgrade-grid compact-shop-grid">
            {upgrades.map(item => (
              <article className="upgrade-card compact-shop-card" key={item.key}>
                <div className="upgrade-card-head">
                  <div className={`upgrade-icon ${item.key}`}>{item.icon}</div>
                  <div className="upgrade-copy">
                    <div className="upgrade-title-row">
                      <h3>{t(({cores:"game.cpuCores",clock:"game.clockTuning",cooling:"game.liquidCooling",power:"game.powerSupply"} as Record<string, string>)[item.key])}</h3>
                      <span>{t("game.upgradeLevel")} {item.level}</span>
                    </div>
                    <p>{t(({cores:"game.cpuCoresDetail",clock:"game.clockTuningDetail",cooling:"game.liquidCoolingDetail",power:"game.powerSupplyDetail"} as Record<string, string>)[item.key])}</p>
                  </div>
                </div>
                <small className="compact-shop-stat">{t(({cores:"game.processorCore",clock:"game.clockBoost",cooling:"game.thermalControl",power:"game.powerOutput"} as Record<string, string>)[item.key])}</small>
                <div className="compact-shop-footer">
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
                    aria-label={`${t("game.buy")}, costs ${money(item.cost)}. Hold to purchase repeatedly.`}
                  >
                    <span className="upgrade-buy-action">{t("game.buy")}</span>
                    <b>{money(item.cost)} <i>＋</i></b>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="stats-section" id="stats">
          <div className="section-heading"><div><span className="panel-kicker">{t("game.yourProgress")}</span><h2>{t("game.systemStats")}</h2></div><span className="section-caption">{t("game.sessionOverview")}</span></div>
          <div className="stats-grid"><div className="stat-box"><small>{t("game.totalGenerated")}</small><strong>{money(save.totalEarned)}</strong><span>{t("game.lifetimeProduction")}</span></div><div className="stat-box"><small>{t("game.manualClicks")}</small><strong>{save.totalClicks.toLocaleString()}</strong><span>{t("game.cpuInteractions")}</span></div><div className="stat-box"><small>{t("game.hardwareLevel")}</small><strong>{machineLevel}</strong><span>{t("game.combinedLevels")}</span></div><div className="stat-box"><small>{t("game.saveStatus")}</small><strong className="save-status">{syncLabel}</strong><span>{user ? t("game.accountLinked") : t("game.deviceOnly")}</span></div></div>
        </section>
        <footer className="game-footer"><span>▦ NEXCORE <i>NEXCORE IDLE CPU</i></span><span>{t("game.powered")}</span></footer>
      </div>
      <PlatformPanels page={tab} user={user} balance={save.coins} machineLevel={machineLevel} onRedeem={addRedeemReward} onToast={notify} onClose={() => setTab("home")} onSignOut={onSignOut} />
      {toast && <div className="toast-message" role="status">✦ {toast}</div>}
      

    </main>
  );
}
