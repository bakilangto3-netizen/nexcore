"use client";

import { useEffect, useMemo, useState } from "react";

type Method = "GCash" | "Maya" | "MariBank" | "PayPal";
type WithdrawalStatus = "Pending" | "Declined" | "WITHDRAW COMPLETE";
type WithdrawalRecord = {
  id: string;
  method: Method;
  accountLabel: string;
  credits: number;
  pesoValue: number;
  status: WithdrawalStatus;
  createdAt: string;
};

const STORAGE_KEY = "nexcore-withdrawals-v2";
const COOLDOWN_KEY = "nexcore-withdrawal-last-v2";
const LEGACY_STORAGE_KEY = "nexcore-withdrawals-demo-v1";
const LEGACY_COOLDOWN_KEY = "nexcore-withdrawal-last-demo-v1";
const methods: { name: Method; mark: string; detail: string; tone: string }[] = [
  { name: "GCash", mark: "G", detail: "GCash", tone: "gcash" },
  { name: "Maya", mark: "M", detail: "Maya", tone: "maya" },
  { name: "MariBank", mark: "MB", detail: "MariBank", tone: "maribank" },
  { name: "PayPal", mark: "P", detail: "PayPal", tone: "paypal" },
];
const pesoFor = (credits: number) => Number((5 + ((credits - 1_000_000) / 4_000_000) * 5).toFixed(2));

export default function WithdrawalCenter({ balance }: { balance: number }) {
  const [open, setOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [method, setMethod] = useState<Method>("GCash");
  const [accountLabel, setAccountLabel] = useState("");
  const [amount, setAmount] = useState("1000000");
  const [records, setRecords] = useState<WithdrawalRecord[]>([]);
  const [lastRequest, setLastRequest] = useState(0);
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (saved) setRecords(JSON.parse(saved) as WithdrawalRecord[]);
      const storedCooldown = localStorage.getItem(COOLDOWN_KEY) || localStorage.getItem(LEGACY_COOLDOWN_KEY);
      setLastRequest(Number(storedCooldown || 0));
    } catch {
      setRecords([]);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  }, [records]);

  const credits = Number(amount);
  const validAmount = Number.isFinite(credits) && credits >= 1_000_000 && credits <= 5_000_000;
  const remainingMs = Math.max(0, lastRequest + 24 * 60 * 60 * 1000 - Date.now());
  const cooldown = remainingMs > 0;
  const cooldownText = useMemo(() => {
    if (!cooldown) return "Available";
    const hours = Math.floor(remainingMs / 3_600_000);
    const minutes = Math.floor((remainingMs % 3_600_000) / 60_000);
    return `${hours}h ${minutes}m remaining`;
  }, [cooldown, remainingMs]);

  function submitRequest() {
    if (!accountLabel.trim()) return setMessage("Enter a wallet label first.");
    if (!validAmount) return setMessage("Amount must be between 1,000,000 and 5,000,000 credits.");
    if (cooldown) return setMessage("The 24-hour request cooldown is still active.");
    if (balance < credits) return setMessage("Not enough available credits.");
    const record: WithdrawalRecord = {
      id: `NX-${Date.now().toString().slice(-8)}`,
      method,
      accountLabel: accountLabel.trim(),
      credits,
      pesoValue: pesoFor(credits),
      status: "Pending",
      createdAt: new Date().toISOString(),
    };
    setRecords(current => [record, ...current]);
    const now = Date.now();
    setLastRequest(now);
    localStorage.setItem(COOLDOWN_KEY, String(now));
    setMessage("Your request has been recorded.");
    setHistoryOpen(true);
  }

  return (
    <>
      <button className="withdraw-nav-button" onClick={() => { setOpen(true); setHistoryOpen(false); setMessage(""); }}>
        <span className="withdraw-nav-icon"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H20v14H6.5A2.5 2.5 0 0 1 4 16.5v-9Z"/><path d="M4 8h16"/><path d="M20 11h-4.5a2.5 2.5 0 0 0 0 5H20"/><path d="M15.5 13.5h.01"/><path d="M8 5V3.5h8V5"/></svg></span><span>Withdrawal</span>
      </button>
      {open && <div className="withdraw-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}>
        <section className="withdraw-modal" role="dialog" aria-modal="true" aria-labelledby="withdraw-title">
          <header className="withdraw-modal-head">
            <div className="withdraw-heading-lockup">
              <span className="withdraw-brand-mark">N</span>
              <div>
                <span className="withdraw-kicker">NEXCORE <i>/</i> WALLET CENTER</span>
                <h2 id="withdraw-title">{historyOpen ? "Request history" : "Withdrawal"}</h2>
                <p className="withdraw-subtitle">{historyOpen ? "A clear view of your recent requests" : "Choose your preferred wallet and review your request"}</p>
              </div>
            </div>
            <div className="withdraw-head-actions">
              <button className={historyOpen ? "withdraw-icon-button active" : "withdraw-icon-button"} title="Request history" aria-label="Request history" onClick={() => { setHistoryOpen(value => !value); setMessage(""); }}>◷</button>
              <button className="withdraw-icon-button close" title="Close" aria-label="Close" onClick={() => setOpen(false)}>×</button>
            </div>
          </header>
          {historyOpen ? <div className="withdraw-history-body">
            {records.length === 0 ? <div className="withdraw-empty"><span>◷</span><b>No requests yet</b><small>Your submitted requests will appear here.</small></div> : records.map(record => <article className="withdraw-record" key={record.id}>
              <div className="withdraw-record-top"><div className="withdraw-record-brand"><span className={`withdraw-logo ${record.method.toLowerCase()}`}>{record.method === "MariBank" ? "MB" : record.method.slice(0,1)}</span><b>{record.method}</b></div><span className={`withdraw-status ${record.status === "Pending" ? "pending" : record.status === "Declined" ? "declined" : "complete"}`}>{record.status}</span></div>
              <div className="withdraw-record-value"><span>{record.credits.toLocaleString()} credits</span><b>₱{record.pesoValue.toFixed(2)}</b></div>
              <small>{record.id} · {new Date(record.createdAt).toLocaleString()}</small>
              <small>Wallet label: {record.accountLabel}</small>
            </article>)}
          </div> : <div className="withdraw-content">
            <div className="withdraw-summary-row">
              <div className="withdraw-balance"><span>AVAILABLE GAME CREDITS</span><b>{Math.floor(balance).toLocaleString()}</b><small>Current wallet balance</small></div>
              <div className="withdraw-limit-card"><span>REQUEST RANGE</span><b>1M — 5M</b><small>Credits per request</small></div>
            </div>
            <section className="withdraw-section">
              <div className="withdraw-section-title"><div><span>01 / DESTINATION</span><b>Choose a wallet</b></div><small>SELECT ONE</small></div>
              <div className="withdraw-method-grid">
                {methods.map(item => <button type="button" key={item.name} aria-pressed={method === item.name} onClick={() => setMethod(item.name)} className={`withdraw-method ${method === item.name ? "selected" : ""}`}>
                  <span className={`withdraw-logo ${item.tone}`}>{item.mark}</span>
                  <span className="withdraw-method-copy"><b>{item.detail}</b><small>Wallet destination</small></span>
                  <span className="withdraw-radio">{method === item.name ? "✓" : ""}</span>
                </button>)}
              </div>
            </section>
            <section className="withdraw-section withdraw-details-section">
              <div className="withdraw-section-title"><div><span>02 / REQUEST DETAILS</span><b>Enter your information</b></div></div>
              <div className="withdraw-form-grid">
                <div className="withdraw-field"><label className="withdraw-field-label" htmlFor="withdraw-account">WALLET LABEL</label><input id="withdraw-account" className="withdraw-input" value={accountLabel} onChange={event => setAccountLabel(event.target.value)} placeholder="Enter a display label" maxLength={50} /></div>
                <div className="withdraw-field"><label className="withdraw-field-label" htmlFor="withdraw-amount">CREDITS TO REQUEST</label><input id="withdraw-amount" className="withdraw-input" type="number" min={1000000} max={5000000} step={1000000} value={amount} onChange={event => setAmount(event.target.value)} /></div>
              </div>
              <div className="withdraw-range"><span>MINIMUM 1,000,000</span><span>MAXIMUM 5,000,000</span></div>
            </section>
            <div className="withdraw-review-row">
              <div><span>REFERENCE VALUE</span><b>₱{validAmount ? pesoFor(credits).toFixed(2) : "—"}</b></div>
              <div><span>REQUEST COOLDOWN</span><b className={cooldown ? "cooldown-active" : ""}>{cooldownText}</b></div>
            </div>
            {message && <p className="withdraw-message" role="status">{message}</p>}
            <button className="withdraw-submit" onClick={submitRequest} disabled={cooldown || !validAmount || balance < credits}><span>SUBMIT REQUEST</span><span className="withdraw-submit-arrow">→</span></button>
            <p className="withdraw-footnote"><span>ⓘ</span> Requests are saved to your activity list. No funds are transferred.</p>
          </div>}
        </section>
      </div>}
    </>
  );
}
