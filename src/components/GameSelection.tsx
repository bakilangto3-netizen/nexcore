"use client";

import UiFeedback from "@/components/UiFeedback";
import MachineIdleLogo from "@/components/MachineIdleLogo";
import ProfileMenu from "@/components/ProfileMenu";

type GameSelectionProps = {
  userName: string;
  email: string;
  avatarUrl?: string | null;
  onPlayMachineIdle: () => void;
  onSignOut: () => void;
};

export default function GameSelection({ userName, email, avatarUrl, onPlayMachineIdle, onSignOut }: GameSelectionProps) {
  return (
    <main className="game-hub">
      <UiFeedback theme="home"/>
      <header className="hub-topbar">
        <div className="hub-brand">
          <span className="hub-brand-mark">N</span>
          <span>NEX<span>CORE</span><small>GAME NETWORK</small></span>
        </div>
        <div className="hub-user">
          <span className="hub-online-dot"/>
          <span className="hub-user-name">{userName || "Operator"}</span>
          <ProfileMenu displayName={userName || "Operator"} email={email} avatarUrl={avatarUrl} onSignOut={onSignOut}/>
        </div>
      </header>

      <section className="hub-intro">
        <span className="hub-kicker"><i/> NEXCORE ARCADE / SELECT A GAME</span>
        <h1>Choose your <em>next world.</em></h1>
        <p>Pick an experience to enter. Every game has its own progression, upgrades, and resources.</p>
      </section>

      <section className="hub-games" aria-label="Available games">
        <article className="hub-game-card hub-machine-card">
          <div className="hub-card-topline">
            <span className="hub-game-state"><i/> AVAILABLE NOW</span>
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
            <button type="button" className="hub-play-button" onClick={onPlayMachineIdle}>
              <span className="hub-play-icon">▶</span>
              <span>PLAY MACHINE IDLE</span>
              <b>↗</b>
            </button>
          </div>
        </article>

        <article className="hub-game-card hub-coming-card" aria-label="Second game coming soon">
          <div className="hub-card-topline">
            <span className="hub-coming-state">IN DEVELOPMENT</span>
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
            <h2 className="hub-coming-title">COMING <strong>SOON</strong></h2>
            <p>A new game is being prepared for the NEXCORE network. Its world, progression, and resources will be separate.</p>
            <button type="button" className="hub-coming-button" disabled>
              <span>LOCKED</span>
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
