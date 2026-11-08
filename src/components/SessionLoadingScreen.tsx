"use client";

type SessionLoadingMode = "restore" | "login" | "signup" | "opening" | "machine";

const loadingCopy: Record<SessionLoadingMode, { eyebrow: string; title: string; description: string; steps: [string, string, string] }> = {
  restore: {
    eyebrow: "SECURE SESSION CHECK",
    title: "Restoring your session",
    description: "Checking your saved sign-in and preparing your NEXCORE access.",
    steps: ["SECURE ACCESS", "PROFILE SYNC", "GAME NETWORK"],
  },
  login: {
    eyebrow: "IDENTITY VERIFICATION",
    title: "Welcome back",
    description: "Verifying your credentials and connecting your operator profile.",
    steps: ["VERIFY IDENTITY", "SYNC PROFILE", "OPEN NETWORK"],
  },
  signup: {
    eyebrow: "ACCOUNT INITIALIZATION",
    title: "Building your account",
    description: "Creating your operator profile and preparing your secure NEXCORE access.",
    steps: ["CREATE ACCOUNT", "SECURE PROFILE", "READY TO PLAY"],
  },
  opening: {
    eyebrow: "IDENTITY VERIFIED",
    title: "Welcome to NEXCORE",
    description: "Your profile is connected. Preparing your game network now.",
    steps: ["IDENTITY READY", "PROFILE SYNCED", "OPENING HUB"],
  },
  machine: {
    eyebrow: "MACHINE IDLE / CLOUD SYNC",
    title: "Bringing your machine online",
    description: "Restoring your saved upgrades, credits, and machine progress.",
    steps: ["CLOUD SAVE", "HARDWARE SYNC", "SYSTEM READY"],
  },
};

export default function SessionLoadingScreen({ mode }: { mode: SessionLoadingMode }) {
  const copy = loadingCopy[mode];

  return (
    <div className={`session-loader session-loader-${mode}`} role="status" aria-live="polite" aria-busy="true">
      <div className="session-loader-grid" aria-hidden="true"/>
      <div className="session-loader-glow session-loader-glow-a" aria-hidden="true"/>
      <div className="session-loader-glow session-loader-glow-b" aria-hidden="true"/>
      <div className="session-loader-frame">
        <header className="session-loader-header">
          <div className="session-loader-brand">
            <span className="session-loader-brand-mark">N</span>
            <span>NEX<span>CORE</span><small>GAME NETWORK</small></span>
          </div>
          <div className="session-loader-secure"><i/> SECURE CONNECTION</div>
        </header>

        <section className="session-loader-card">
          <div className="session-loader-visual" aria-hidden="true">
            <div className="session-loader-orbit orbit-one"/>
            <div className="session-loader-orbit orbit-two"/>
            <div className="session-loader-orbit orbit-three"/>
            <div className="session-loader-ring-glow"/>
            <div className="session-loader-core">
              <svg viewBox="0 0 64 64" fill="none">
                <path d="M19 18h26v28H19z" stroke="currentColor" strokeWidth="2.2"/>
                <path d="m25 39 7-16 8 16M27 34h10" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M32 8v7M32 49v7M8 32h7M49 32h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
              </svg>
              <span/>
            </div>
            <i className="session-loader-node node-one"/>
            <i className="session-loader-node node-two"/>
            <i className="session-loader-node node-three"/>
            <span className="session-loader-orbit-caption">NEXCORE / CORE ONLINE</span>
          </div>

          <div className="session-loader-content">
            <span className="session-loader-eyebrow"><i/>{copy.eyebrow}</span>
            <h1>{copy.title}</h1>
            <p>{copy.description}</p>
            <div className="session-loader-bar" aria-hidden="true"><span/></div>
            <div className="session-loader-steps">
              {copy.steps.map((step, index) => (
                <span key={step} className={index === 0 ? "current" : ""}>
                  <i/>{step}
                </span>
              ))}
            </div>
          </div>
        </section>

        <footer className="session-loader-footer">
          <span>BUILD <b>·</b> UPGRADE <b>·</b> DOMINATE</span>
          <span>POWERED BY NEXCORE</span>
        </footer>
      </div>
    </div>
  );
}
