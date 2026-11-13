"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { PlatformNav } from "@/components/PlatformPanels";
import {
  Activity, ArrowLeft, ArrowUpRight, BatteryCharging, Blocks, BriefcaseBusiness,
  Cpu, Fan, Gauge, HardDrive, Layers3, Microscope, Network, Pickaxe, RefreshCw,
  Server, ShoppingBag, Sparkles, Thermometer, Zap
} from "lucide-react";

type Save = {
  credits: number;
  cores: number;
  clock: number;
  cooling: number;
  ingress: number;
  clusters: number;
  memory: number;
  automation: number;
  multiplier: number;
  totalEarned: number;
  tokens: number;
  jobsCompleted: number;
  taps: number;
  lastSaved: number;
};

type UpgradeKey = "cores" | "clock" | "cooling" | "ingress" | "clusters" | "memory" | "automation" | "multiplier";
type GameTab = "shop" | "jobs" | "rig" | "lab" | "cards";
type Category = "compute" | "thermal" | "ingress";

const BASE: Save = {
  credits: 110, cores: 4, clock: 1.2, cooling: 1, ingress: 2, clusters: 1,
  memory: 8, automation: 1, multiplier: 1, totalEarned: 110, tokens: 0,
  jobsCompleted: 0, taps: 0, lastSaved: Date.now(),
};

const rate = (s: Save) =>
  s.cores * s.clock * (1 + s.cooling * 0.18) * (1 + s.ingress * 0.11) *
  (1 + s.clusters * 0.12) * (1 + (s.automation - 1) * 0.2) *
  s.multiplier * 0.42;

const cost = (key: UpgradeKey, s: Save) => {
  switch (key) {
    case "cores": return Math.round(65 * Math.pow(1.29, s.cores - 4));
    case "clock": return Math.round(48 * Math.pow(1.43, Math.max(0, (s.clock - 1.2) / 0.15)));
    case "cooling": return Math.round(82 * Math.pow(1.34, s.cooling - 1));
    case "ingress": return Math.round(94 * Math.pow(1.36, s.ingress - 2));
    case "clusters": return Math.round(360 * Math.pow(1.72, s.clusters - 1));
    case "memory": return Math.round(115 * Math.pow(1.38, s.memory / 8 - 1));
    case "automation": return Math.round(680 * Math.pow(1.8, s.automation - 1));
    case "multiplier": return Math.round(1200 * Math.pow(2, s.multiplier - 1));
  }
};

const money = (n: number) => {
  if (n >= 1_000_000) return "$" + (n / 1_000_000).toFixed(2) + "M";
  if (n >= 10_000) return "$" + (n / 1000).toFixed(1) + "K";
  if (n >= 1_000) return "$" + (n / 1000).toFixed(2) + "K";
  return "$" + n.toFixed(n < 100 ? 2 : 0);
};

function safeSave(raw: string | null): Save {
  if (!raw) return BASE;
  try {
    const v = JSON.parse(raw) as Partial<Save>;
    return {
      ...BASE,
      ...v,
      credits: Math.max(0, Number(v.credits ?? BASE.credits)),
      cores: Math.max(1, Number(v.cores ?? BASE.cores)),
      clock: Math.max(0.1, Number(v.clock ?? BASE.clock)),
      cooling: Math.max(1, Number(v.cooling ?? BASE.cooling)),
      ingress: Math.max(1, Number(v.ingress ?? BASE.ingress)),
      clusters: Math.max(1, Number(v.clusters ?? BASE.clusters)),
      memory: Math.max(8, Number(v.memory ?? BASE.memory)),
      automation: Math.max(1, Number(v.automation ?? BASE.automation)),
      multiplier: Math.max(1, Number(v.multiplier ?? BASE.multiplier)),
    };
  } catch {
    return BASE;
  }
}

const upgradeInfo: Record<UpgradeKey, { title: string; detail: string; stat: string; category: Category }> = {
  cores: { title: "CORE ARRAY", detail: "Add compute cores to process more requests.", stat: "+1 CORE", category: "compute" },
  clock: { title: "CLOCK SPEED", detail: "Increase frequency for faster processing.", stat: "+0.15 GHZ", category: "compute" },
  clusters: { title: "CLUSTER", detail: "Connect another compute cluster to the rig.", stat: "+1 CLUSTER", category: "compute" },
  cooling: { title: "LIQUID COOLING", detail: "Move heat away from the active chip.", stat: "−HEAT", category: "thermal" },
  ingress: { title: "INGRESS LANE", detail: "Increase the number of tokens entering the rig.", stat: "+TOK/S", category: "ingress" },
  memory: { title: "HBM MEMORY", detail: "Expand high-bandwidth memory capacity.", stat: "+8 GB", category: "ingress" },
  automation: { title: "AUTO SCHEDULER", detail: "Let the rig handle more work by itself.", stat: "+AUTO", category: "ingress" },
  multiplier: { title: "SILICON CARD", detail: "A permanent efficiency boost for this rig.", stat: "×1.5", category: "compute" },
};

const categoryKeys: Record<Category, UpgradeKey[]> = {
  compute: ["cores", "clock", "clusters"],
  thermal: ["cooling"],
  ingress: ["ingress", "memory", "automation"],
};

export default function Chip01Game({ user, onExitToHub }: { user: User | null; onExitToHub: () => void }) {
  const storageKey = `nexcore-chip01-${user?.id ?? "guest"}`;
  const [save, setSave] = useState<Save>(BASE);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<GameTab>("shop");
  const [category, setCategory] = useState<Category>("compute");
  const [toast, setToast] = useState("");
  const [lastReward, setLastReward] = useState(0);
  const gameNavItems = useMemo(() => [
    { id: "shop", label: "SHOP", icon: "shop", action: () => setTab("shop") },
    { id: "jobs", label: "JOBS", icon: "jobs", action: () => setTab("jobs") },
    { id: "rig", label: "RIG", icon: "rig", action: () => setTab("rig") },
    { id: "hub", label: "GAME HUB", icon: "home", action: onExitToHub, central: true },
    { id: "lab", label: "LAB", icon: "lab", action: () => setTab("lab") },
    { id: "cards", label: "CARDS", icon: "cards", action: () => setTab("cards") },
  ], [onExitToHub]);

  const income = useMemo(() => rate(save), [save]);
  const heat = Math.max(18, Math.min(98, Math.round(31 + save.cores * 2.5 + save.clock * 7 - save.cooling * 7.5)));
  const tokenRate = Math.max(1, Math.round(save.ingress * 0.8 + save.clusters * 0.35));

  useEffect(() => {
    let loaded = BASE;
    try {
      loaded = safeSave(window.localStorage.getItem(storageKey));
    } catch {
      loaded = BASE;
    }
    const away = Math.max(0, Math.min(2 * 60 * 60, (Date.now() - (loaded.lastSaved || Date.now())) / 1000));
    const bonus = rate(loaded) * away;
    setSave({ ...loaded, credits: loaded.credits + bonus, totalEarned: loaded.totalEarned + bonus, lastSaved: Date.now() });
    setReady(true);
  }, [storageKey]);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setInterval(() => {
      setSave((previous) => {
        const earned = rate(previous);
        return {
          ...previous,
          credits: previous.credits + earned,
          totalEarned: previous.totalEarned + earned,
          tokens: previous.tokens + Math.max(0.1, previous.ingress * 0.035),
          lastSaved: Date.now(),
        };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ ...save, lastSaved: Date.now() }));
    } catch {
      setToast("Local save is unavailable in this browser.");
    }
  }, [ready, save, storageKey]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const buy = useCallback((key: UpgradeKey) => {
    setSave((previous) => {
      const price = cost(key, previous);
      if (previous.credits < price) {
        setToast("Not enough credits yet. Keep the rig running.");
        return previous;
      }
      const next = { ...previous, credits: previous.credits - price };
      switch (key) {
        case "cores": next.cores += 1; break;
        case "clock": next.clock = Number((next.clock + 0.15).toFixed(2)); break;
        case "cooling": next.cooling += 1; break;
        case "ingress": next.ingress += 1; break;
        case "clusters": next.clusters += 1; break;
        case "memory": next.memory += 8; break;
        case "automation": next.automation += 1; break;
        case "multiplier": next.multiplier = Number((next.multiplier * 1.5).toFixed(2)); break;
      }
      setToast(`${upgradeInfo[key].title} upgraded.`);
      return next;
    });
  }, []);

  const tapChip = () => {
    const reward = Math.max(1, Math.round(1 + save.cores * 0.65 + save.clusters));
    setLastReward(reward);
    setSave((previous) => ({
      ...previous,
      credits: previous.credits + reward,
      totalEarned: previous.totalEarned + reward,
      tokens: previous.tokens + 1,
      taps: previous.taps + 1,
    }));
  };

  const claimJob = (index: number) => {
    const jobs = [
      { target: 1000, reward: 180, label: "First thousand credits" },
      { target: 5000, reward: 620, label: "Scale the compute array" },
      { target: 20000, reward: 2400, label: "Build a busy rig" },
    ];
    const job = jobs[index];
    if (save.totalEarned < job.target || save.jobsCompleted > index) return;
    setSave((previous) => ({ ...previous, credits: previous.credits + job.reward, jobsCompleted: Math.max(previous.jobsCompleted, index + 1) }));
    setToast(`Job cleared: ${job.label}.`);
  };

  const upgradeCard = (key: UpgradeKey) => {
    const info = upgradeInfo[key];
    const price = cost(key, save);
    const level = key === "cores" ? save.cores : key === "clock" ? save.clock.toFixed(2) : key === "cooling" ? save.cooling : key === "ingress" ? save.ingress : key === "clusters" ? save.clusters : key === "memory" ? save.memory + " GB" : key === "automation" ? save.automation : save.multiplier.toFixed(2) + "×";
    return (
      <article className="chip01-upgrade-card" key={key}>
        <div className="chip01-upgrade-top"><span>{info.category.toUpperCase()}</span><b>{info.stat}</b></div>
        <div className="chip01-upgrade-name">{info.title}</div>
        <p>{info.detail}</p>
        <div className="chip01-level">LEVEL / OWNED <strong>{level}</strong></div>
        <button type="button" onClick={() => buy(key)} disabled={save.credits < price}>
          <span>UPGRADE</span><b>{money(price)}</b>
        </button>
      </article>
    );
  };

  const renderShop = () => (
    <>
      <div className="chip01-section-tabs" role="tablist" aria-label="Upgrade categories">
        {(["compute", "thermal", "ingress"] as Category[]).map((item) => (
          <button type="button" key={item} className={category === item ? "is-active" : ""} onClick={() => setCategory(item)}>
            {item === "compute" ? <Cpu size={15}/> : item === "thermal" ? <Thermometer size={15}/> : <Network size={15}/>}
            {item.toUpperCase()}
          </button>
        ))}
      </div>
      <div className="chip01-upgrade-grid">{categoryKeys[category].map(upgradeCard)}</div>
    </>
  );

  return (
    <main className="chip01-shell">
      <header className="chip01-topbar">
        <button type="button" className="chip01-back" onClick={onExitToHub} aria-label="Back to game selection"><ArrowLeft size={15}/> HUB</button>
        <div className="chip01-title"><b>CHIP<span>·</span>01</b><small>COMPUTE RIG / {String(user?.user_metadata?.display_name || user?.email?.split("@")[0] || "OPERATOR").toUpperCase()}</small></div>
        <div className="chip01-wallet"><span><Zap size={13}/> {money(save.credits)}</span><small>CREDITS · {money(income * 60)} / MIN</small><small className="chip01-token-balance">{Math.floor(save.tokens).toLocaleString()} TOKENS · {tokenRate.toFixed(1)} REQ/S</small></div>
      </header>

      <div className="chip01-runline"><span><i/> RIG ONLINE</span><span>LOCAL CORE SAVE</span><span>JOB {Math.min(5, save.jobsCompleted + 1)} / 5</span></div>

      <section className="chip01-rig-layout">
        <aside className="chip01-telemetry">
          <div className="chip01-metric"><small>CLOCK</small><strong>{save.clock.toFixed(2)}</strong><span>GHZ</span><Activity size={25}/></div>
          <div className="chip01-metric violet"><small>HBM</small><strong>{save.memory}</strong><span>GB</span><HardDrive size={25}/></div>
          <div className="chip01-metric amber"><small>PSU</small><strong>{Math.round(180 + save.cores * 24)} W</strong><span>LOAD / 1.3 KW</span><BatteryCharging size={25}/></div>
        </aside>

        <section className="chip01-board-wrap">
          <div className="chip01-board-heading"><span>{save.cores} CORES ACTIVE</span><small>TOUCH A CORE TO COMPUTE</small></div>
          <div className="chip01-board">
            <div className="chip01-board-rail rail-top"/><div className="chip01-board-rail rail-bottom"/>
            <div className="chip01-board-grid">
              {Array.from({ length: 12 }, (_, index) => (
                <button type="button" className={index < Math.min(12, save.cores) ? "chip01-core is-on" : "chip01-core"} key={index} onClick={tapChip} aria-label={`Compute with core ${index + 1}`}>
                  <span/><i/>
                </button>
              ))}
            </div>
            <div className="chip01-board-label">SILICON / A-01</div>
            {lastReward > 0 && <span className="chip01-reward">+{money(lastReward)}</span>}
          </div>
          <div className="chip01-bus"><span/><i/><b>POWER BUS / 400V</b></div>
          <div className="chip01-tokenizer"><div><span>TOKENIZER</span><b>{Math.floor(save.tokens)} TOKENS</b></div><div className="chip01-token-track"><i style={{ width: `${Math.min(100, (save.tokens % 100))}%` }}/></div></div>
          <div className="chip01-board-foot"><span>USERS / {Math.min(999, 14 + save.ingress * 3)}</span><strong>{tokenRate.toFixed(1)} REQ/S</strong><span>MEM / {save.memory} GB</span></div>
        </section>

        <aside className="chip01-thermal">
          <div className="chip01-heat-head"><small>HEAT OUT</small><b>{heat}°</b></div>
          <div className="chip01-heat-tower"><i style={{ height: `${heat}%` }}/></div>
          <div className="chip01-fans"><Fan/><Fan/></div>
          <div className="chip01-cooling"><small>COOLING</small><strong>{save.cooling} LVL</strong><span>{heat > 75 ? "HIGH TEMP" : heat > 55 ? "WARM" : "STABLE"}</span></div>
        </aside>
      </section>

      <section className="chip01-main-panel">
        {tab === "shop" && <><div className="chip01-panel-title"><div><span>SHOP / RIG UPGRADES</span><h2>UPGRADE YOUR SILICON</h2></div><span className="chip01-panel-status">● LIVE</span></div>{renderShop()}</>}
        {tab === "jobs" && <><div className="chip01-panel-title"><div><span>CONTRACT BOARD</span><h2>COMPUTE JOBS</h2></div><BriefcaseBusiness size={20}/></div><div className="chip01-job-grid">{[
          {title:"FIRST THOUSAND",detail:"Earn 1,000 total credits.",target:1000,reward:180},
          {title:"SCALE THE ARRAY",detail:"Earn 5,000 total credits.",target:5000,reward:620},
          {title:"BUSY SILICON",detail:"Earn 20,000 total credits.",target:20000,reward:2400},
        ].map((job,index)=><article className="chip01-job" key={job.title}><span>JOB {String(index+1).padStart(2,"0")}</span><b>{job.title}</b><p>{job.detail}</p><div className="chip01-job-progress"><i style={{width:`${Math.min(100,save.totalEarned/job.target*100)}%`}}/></div><small>{money(save.totalEarned)} / {money(job.target)} · REWARD {money(job.reward)}</small><button type="button" disabled={save.totalEarned<job.target||save.jobsCompleted>index} onClick={()=>claimJob(index)}>{save.jobsCompleted>index?"COMPLETED":save.totalEarned>=job.target?"CLAIM REWARD":"IN PROGRESS"}</button></article>)}</div></>}
        {tab === "rig" && <><div className="chip01-panel-title"><div><span>HARDWARE OVERVIEW</span><h2>YOUR COMPUTE RIG</h2></div><Blocks size={20}/></div><div className="chip01-detail-grid"><div><small>CORE ARRAY</small><b>{save.cores} CORES</b><span>Parallel compute units</span></div><div><small>CLUSTERS</small><b>{save.clusters} CLUSTERS</b><span>Connected silicon groups</span></div><div><small>MEMORY</small><b>{save.memory} GB HBM</b><span>High-bandwidth capacity</span></div><div><small>THROUGHPUT</small><b>{tokenRate.toFixed(1)} REQ/S</b><span>Requests processed each second</span></div></div><div className="chip01-rig-actions"><button type="button" onClick={()=>setTab("shop")}><ShoppingBag size={15}/> OPEN UPGRADES</button><button type="button" onClick={tapChip}><Cpu size={15}/> RUN COMPUTE CYCLE</button></div></>}
        {tab === "lab" && <><div className="chip01-panel-title"><div><span>RESEARCH / DEVELOPMENT</span><h2>THE SILICON LAB</h2></div><Microscope size={20}/></div><div className="chip01-lab-card"><div className="chip01-lab-icon"><Sparkles size={27}/></div><div><span>RESEARCH NODE 01</span><b>AUTO SCHEDULER</b><p>Unlock background compute efficiency. Each level increases your passive credit flow.</p><small>CURRENT LEVEL · {save.automation}</small></div><button type="button" disabled={save.credits < cost("automation",save)} onClick={()=>buy("automation")}>RESEARCH {money(cost("automation",save))}</button></div><div className="chip01-lab-card"><div className="chip01-lab-icon"><Gauge size={27}/></div><div><span>RESEARCH NODE 02</span><b>SILICON EFFICIENCY</b><p>Increase the total rig multiplier for every compute cycle.</p><small>CURRENT MULTIPLIER · {save.multiplier.toFixed(2)}×</small></div><button type="button" disabled={save.credits < cost("multiplier",save)} onClick={()=>buy("multiplier")}>RESEARCH {money(cost("multiplier",save))}</button></div></>}
        {tab === "cards" && <><div className="chip01-panel-title"><div><span>COLLECTION / PASSIVE PERKS</span><h2>RIG CARDS</h2></div><Layers3 size={20}/></div><div className="chip01-card-grid"><article><span>COMMON / COMPUTE</span><b>CORE SYNC</b><p>Each core contributes to your passive production rate.</p><strong>ACTIVE · {save.cores} CORES</strong></article><article><span>RARE / THERMAL</span><b>COOLING LOOP</b><p>Cooling upgrades reduce the heat generated by clock speed.</p><strong>ACTIVE · LVL {save.cooling}</strong></article><article><span>EPIC / INGRESS</span><b>FAST LANE</b><p>Higher ingress throughput increases token generation.</p><strong>ACTIVE · LVL {save.ingress}</strong></article></div></>}
      </section>

      <footer className="chip01-footer"><span>CHIP-01 / SILICON COMPUTE SIMULATOR</span><span>MADE BY P1C0ZKK</span></footer>

      <PlatformNav
        page="home"
        setPage={() => undefined}
        isAdmin={false}
        onExitToHub={onExitToHub}
        onOpenWithdrawal={() => undefined}
        customEntries={gameNavItems}
        customActiveId={tab}
      />
      {toast&&<div className="chip01-toast" role="status">{toast}</div>}
      {!ready&&<div className="chip01-loading"><RefreshCw size={15}/> INITIALIZING CHIP-01</div>}
    </main>
  );
}
