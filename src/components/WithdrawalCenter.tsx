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

const STORAGE_KEY = "nexcore-withdrawals-demo-v1";
const COOLDOWN_KEY = "nexcore-withdrawal-last-demo-v1";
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
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setRecords(JSON.parse(saved) as WithdrawalRecord[]);
      setLastRequest(Number(localStorage.getItem(COOLDOWN_KEY) || 0));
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
    if (!accountLabel.trim()) return setMessage("Enter a demo account label first.");
    if (!validAmount) return setMessage("Amount must be between 1,000,000 and 5,000,000 credits.");
    if (cooldown) return setMessage("The 24-hour demo cooldown is still active.");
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
    setMessage("Demo request submitted. No payment was sent.");
    setHistoryOpen(true);
  }

  return (
    <>
      <button className="withdraw-nav-button" onClick={() => { setOpen(true); setHistoryOpen(false); }}>⇧ <span>Withdrawal</span></button>
      {open && <div className="withdraw-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}>
        <section className="withdraw-modal" role="dialog" aria-modal="true" aria-labelledby="withdraw-title">
          <div className="withdraw-modal-head">
            <div><span className="withdraw-kicker">NEXCORE / WALLET</span><h2 id="withdraw-title">{historyOpen ? "WITHDRAWAL HISTORY" : "MODE OF WITHDRAWAL"}</h2></div>
            <div className="withdraw-head-actions">
              <button className="withdraw-icon-button" title="Withdrawal history" aria-label="Withdrawal history" onClick={() => setHistoryOpen(value => !value)}>◷</button>
              <button className="withdraw-icon-button" title="Close" aria-label="Close" onClick={() => setOpen(false)}>×</button>
            </div>
          </div>
          <div className="withdraw-demo-note"><b>DEMO PREVIEW</b><span>Requests are saved on this device only. No money is transferred.</span></div>
          {historyOpen ? <div className="withdraw-history">
            {records.length === 0 ? <div className="withdraw-empty">No withdrawal requests yet.</div> : records.map(record => <article className="withdraw-record" key={record.id}>
              <div className="withdraw-record-top"><b>{record.method}</b><span className={`withdraw-status ${record.status === "Pending" ? "pending" : record.status === "Declined" ? "declined" : "complete"}`}>{record.status}</span></div>
              <div className="withdraw-record-value">{record.credits.toLocaleString()} credits <b>≈ ₱{record.pesoValue.toFixed(2)}</b></div>
              <small>{record.id} · {new Date(record.createdAt).toLocaleString()}</small>
              <small>Demo account label: {record.accountLabel}</small>
            </article>)}
          </div> : <>
            <div className="withdraw-balance"><span>AVAILABLE GAME CREDITS</span><b>{Math.floor(balance).toLocaleString()}</b></div>
            <div className="withdraw-method-grid">
              {methods.map(item => <button type="button" key={item.name} onClick={() => setMethod(item.name)} className={`withdraw-method ${method === item.name ? "selected" : ""}`}>
                <span className={`withdraw-logo ${item.tone}`}>{item.mark}</span><b>{item.detail}</b><span className="withdraw-radio">{method === item.name ? "●" : "○"}</span>
              </button>)}
            </div>
            <label className="withdraw-field-label" htmlFor="withdraw-account">DEMO ACCOUNT LABEL</label>
            <input id="withdraw-account" className="withdraw-input" value={accountLabel} onChange={event => setAccountLabel(event.target.value)} placeholder="e.g. My test wallet (no real account details)" maxLength={50} />
            <label className="withdraw-field-label" htmlFor="withdraw-amount">WITHDRAWAL AMOUNT (CREDITS)</label>
            <input id="withdraw-amount" className="withdraw-input" type="number" min={1000000} max={5000000} step={1000000} value={amount} onChange={event => setAmount(event.target.value)} />
            <div className="withdraw-range"><span>MIN: 1,000,000</span><span>MAX: 5,000,000</span></div>
            <div className="withdraw-conversion"><span>DEMO ESTIMATED VALUE</span><b>₱{validAmount ? pesoFor(credits).toFixed(2) : "—"}</b></div>
            <div className="withdraw-cooldown"><span>24-HOUR COOLDOWN</span><b>{cooldownText}</b></div>
            {message && <p className="withdraw-message" role="status">{message}</p>}
            <button className="withdraw-submit" onClick={submitRequest} disabled={cooldown || !validAmount || balance < credits}>SUBMIT DEMO REQUEST <span>→</span></button>
            <p className="withdraw-footnote">This preview does not connect to GCash, Maya, MariBank, or PayPal. No actual payout or receipt is generated.</p>
          </>}
        </section>
      </div>}
    </>
  );
}
