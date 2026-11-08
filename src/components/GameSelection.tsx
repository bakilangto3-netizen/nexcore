"use client";

import UiFeedback from "@/components/UiFeedback";
import MachineIdleLogo from "@/components/MachineIdleLogo";
import { useNexcorePreferences } from "@/components/NexcorePreferences";

type GameSelectionProps = {
  userName: string;
  onPlayMachineIdle: () => void;
  onSignOut: () => void;
  maintenanceEnabled: boolean;
  isAdmin: boolean;
};

export default function GameSelection({ userName, onPlayMachineIdle, onSignOut, maintenanceEnabled, isAdmin }: GameSelectionProps) {
  const { t } = useNexcorePreferences();
  return (
    <main className="game-hub">
      <UiFeedback theme="home"/>
      <header className="hub-topbar">
        <div className="hub-brand">
          <span className="hub-brand-mark">N</span>
          <span>NEX<span>CORE</span><small>GAME NETWORK</small></span>
        </div>
        <div className="hub-user hub-player-status">
          <span className="hub-online-dot"/>
          <span><small>{t("hub.player")}</small><b>{userName || "Operator"}</b></span>
          <button type="button" className="hub-signout-button" onClick={onSignOut} aria-label="Sign out" title="Sign out">↗</button>
        </div>
      </header>

      <section className="hub-intro">
        <span className="hub-kicker"><i/> {t("hub.kicker")}</span>
        <h1>{t("hub.title")}</h1>
        <p>{t("hub.description")}</p>
      </section>

      <section className="hub-games" aria-label="Available games">
        <article className="hub-game-card hub-machine-card">
          <div className="hub-card-topline">
            <span className={maintenanceEnabled ? "hub-game-state is-maintenance" : "hub-game-state"}><i/> {maintenanceEnabled ? "MAINTENANCE" : t("hub.available")}</span>
            <span className="hub-game-number">GAME 01 / 02</span>
          </div>
          <div className="hub-machine-art" aria-hidden="true">
            <div className="hub-machine-grid"/>
            <div className="hub-machine-orbit hub-orbit-one"/>
            <div className="hub-machine-orbit hub-orbit-two"/>
            <div className="hub-machine-orbit hub-orbit-three"/>
            <div className="hub-machine-core"><span>N</span><i/></div>
            <b className="hub-art-tag art-tag-a">CPU // 01</b>
            <b className="hub-art-tag art-tag-b">SYSTEM ONLINE</b>
          </div>
          <div className="hub-game-info">
            <span className="hub-game-type">IDLE / STRATEGY / BUILD</span>
            <div className="hub-machine-title"><MachineIdleLogo variant="hub"/></div>
            <p>Build your processor from the ground up. Upgrade hardware, optimize production, and grow your machine.</p>
            <button type="button" className="hub-play-button" onClick={onPlayMachineIdle} disabled={maintenanceEnabled && !isAdmin}>
              <span className="hub-play-icon">▶</span>
              <span>{maintenanceEnabled ? (isAdmin ? "OPEN ADMIN PREVIEW" : "GAME UNDER MAINTENANCE") : t("hub.play")}</span>
              <b>↗</b>
            </button>
          </div>
        </article>

        <article className="hub-game-card hub-coming-card" aria-label="Second game coming soon">
          <div className="hub-card-topline">
            <span className="hub-coming-state">{t("hub.development")}</span>
            <span className="hub-game-number">GAME 02 / 02</span>
          </div>
          <div className="hub-coming-art" aria-hidden="true">
            <div className="hub-coming-shape shape-one"/>
            <div className="hub-coming-shape shape-two"/>
            <div className="hub-coming-shape shape-three"/>
            <span className="hub-rgb-word" data-text="DEAD END JOB">DEAD END JOB</span>
            <span className="hub-rgb-sub">UNKNOWN WORLD // 02</span>
            <div className="hub-scanlines"/>
          </div>
          <div className="hub-game-info">
            <span className="hub-game-type">NEW EXPERIENCE / 2026</span>
            <h2 className="hub-coming-title">{t("hub.comingSoon")}</h2>
            <p>A new game is being prepared for the NEXCORE network. Its world, progression, and resources will be separate.</p>
            <button type="button" className="hub-coming-button" disabled>
              <span>{t("hub.locked")}</span>
              <b>COMING SOON</b>
              <i>✦</i>
            </button>
          </div>
          <div className="hub-coming-overlay"><span>02</span><b>COMING SOON</b></div>
        </article>
      </section>

      <footer className="hub-footer">
        <span>NEXCORE / MULTI-GAME NETWORK</span>
        <span>POWERED BY NEXCORE</span>
      </footer>

    </main>
  );
}
