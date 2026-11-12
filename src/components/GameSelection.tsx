"use client";

import UiFeedback from "@/components/UiFeedback";
import MachineIdleLogo from "@/components/MachineIdleLogo";
import { useNexcorePreferences } from "@/components/NexcorePreferences";

type GameSelectionProps = {
  userName: string;
  onPlayMachineIdle: () => void;
  onPlayChip01: () => void;
  onSignOut: () => void;
  maintenanceEnabled: boolean;
  isAdmin: boolean;
};

export default function GameSelection({ userName, onPlayMachineIdle, onPlayChip01, onSignOut, maintenanceEnabled, isAdmin }: GameSelectionProps) {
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
          <button type="button" className="hub-signout-button" onClick={onSignOut} aria-label={t("settings.logout")} title={t("settings.logout")}>↗</button>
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
            <span className={maintenanceEnabled ? "hub-game-state is-maintenance" : "hub-game-state"}><i/> {maintenanceEnabled ? t("hub.maintenance") : t("hub.available")}</span>
            <span className="hub-game-number">{t("hub.firstGame")}</span>
          </div>
          <div className="hub-machine-art" aria-hidden="true">
            <div className="hub-machine-grid"/>
            <div className="hub-machine-orbit hub-orbit-one"/>
            <div className="hub-machine-orbit hub-orbit-two"/>
            <div className="hub-machine-orbit hub-orbit-three"/>
            <div className="hub-machine-core"><span>N</span><i/></div>
            <b className="hub-art-tag art-tag-a">CPU // 01</b>
            <b className="hub-art-tag art-tag-b">{t("game.online")}</b>
          </div>
          <div className="hub-game-info">
            <span className="hub-game-type">{t("hub.idleStrategy")}</span>
            <div className="hub-machine-title"><MachineIdleLogo variant="hub"/></div>
            <p>{t("hub.machineDescription")}</p>
            <button type="button" className="hub-play-button" onClick={onPlayMachineIdle} disabled={maintenanceEnabled && !isAdmin}>
              <span className="hub-play-icon">▶</span>
              <span>{maintenanceEnabled ? (isAdmin ? t("hub.adminPreview") : t("hub.gameMaintenance")) : t("hub.play")}</span>
              <b>↗</b>
            </button>
          </div>
        </article>

        <article className="hub-game-card hub-chip-card" aria-label="CHIP-01 compute rig game">
          <div className="hub-card-topline">
            <span className="hub-game-state"><i/> ONLINE</span>
            <span className="hub-game-number">{t("hub.secondGame")}</span>
          </div>
          <div className="hub-chip-art" aria-hidden="true">
            <div className="hub-chip-orbit hub-chip-orbit-a"/>
            <div className="hub-chip-orbit hub-chip-orbit-b"/>
            <div className="hub-chip-board">
              {Array.from({length:12},(_,index)=><i key={index} className={index<8?"active":""}/>)}
            </div>
            <span className="hub-chip-art-tag">CHIP / 01</span>
            <span className="hub-chip-art-status">COMPUTE RIG ONLINE</span>
          </div>
          <div className="hub-game-info">
            <span className="hub-game-type">SILICON / COMPUTE SIMULATOR</span>
            <h2 className="hub-chip-title">CHIP-01</h2>
            <p>Build a compute rig, grow your core array, balance cooling, and complete processing contracts.</p>
            <button type="button" className="hub-play-button hub-chip-play" onClick={onPlayChip01}>
              <span className="hub-play-icon">▶</span>
              <span>ENTER CHIP-01</span>
              <b>↗</b>
            </button>
          </div>
        </article>
      </section>

      <footer className="hub-footer">
        <span>{t("hub.networkFooter")}</span>
        <span>{t("game.powered")}</span>
      </footer>

    </main>
  );
}
