"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import WalletLogo from "@/components/WalletLogo";
import { useNexcorePreferences } from "@/components/NexcorePreferences";

type Method = "GCash" | "PayPal" | "PayMaya" | "Maya";
type WithdrawalStatus = "pending" | "approved" | "rejected";
type WithdrawalRecord = {
  id: number;
  method: Method;
  account_label: string;
  credits: number;
  reference_value?: number;
  status: WithdrawalStatus;
  receipt_object_path: string | null;
  created_at: string;
};

const methods: { name: Method; detail: string; note: string }[] = [
  { name: "GCash", detail: "GCash", note: "Mobile wallet" },
  { name: "PayPal", detail: "PayPal", note: "PayPal account" },
];
const recordLabel = (id: number) => "NX-" + String(id).padStart(6, "0");

export default function WithdrawalCenter({
  balance,
  user,
  open: controlledOpen,
  onOpenChange,
  hideTrigger = false,
}: {
  balance: number;
  user: User | null;
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
  hideTrigger?: boolean;
}) {
  const supabase = getSupabaseBrowserClient();
  const { t } = useNexcorePreferences();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const [historyOpen, setHistoryOpen] = useState(false);
  const [method, setMethod] = useState<Method>("GCash");
  const [accountLabel, setAccountLabel] = useState("");
  const [amountChoice, setAmountChoice] = useState<"5" | "10">("5");
  const [records, setRecords] = useState<WithdrawalRecord[]>([]);
  const [lastRequest, setLastRequest] = useState(0);
  const [clock, setClock] = useState(Date.now());
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [receiptBusy, setReceiptBusy] = useState<number | null>(null);
  const [receiptLinks, setReceiptLinks] = useState<Record<number, string>>({});
  const [message, setMessage] = useState("");

  const loadRecords = useCallback(async () => {
    if (!supabase || !user?.id) {
      setRecords([]);
      setLastRequest(0);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from("withdrawal_requests")
      .select("id,method,account_label,credits,reference_value,status,created_at,receipt_object_path")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) {
      setMessage(error.message);
      setLoading(false);
      return;
    }
    const next = (data || []) as WithdrawalRecord[];
    setRecords(next);
    setLastRequest(next[0]?.created_at ? new Date(next[0].created_at).getTime() : 0);
    setLoading(false);
  }, [supabase, user?.id]);

  useEffect(() => {
    void loadRecords();
    if (!supabase || !user?.id) return;
    const channel = supabase
      .channel("nexcore-withdrawal-user-" + user.id)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "withdrawal_requests",
        filter: "user_id=eq." + user.id,
      }, () => { void loadRecords(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [loadRecords, supabase, user?.id]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const credits = amountChoice === "5" ? 1_000_000 : 5_000_000;
  const pesoAmount = Number(amountChoice);
  const validAmount = amountChoice === "5" || amountChoice === "10";
  const remainingMs = Math.max(0, lastRequest + 24 * 60 * 60 * 1000 - clock);
  const cooldown = lastRequest > 0 && remainingMs > 0;
  const cooldownText = useMemo(() => {
    if (!cooldown) return t("withdraw.availableStatus");
    const hours = Math.floor(remainingMs / 3_600_000);
    const minutes = Math.floor((remainingMs % 3_600_000) / 60_000);
    return t("withdraw.hoursRemaining").replace("{h}", String(hours)).replace("{m}", String(minutes));
  }, [cooldown, remainingMs]);

  async function viewReceipt(record: WithdrawalRecord) {
    if (!supabase || !record.receipt_object_path) return;
    const previewTab = window.open("about:blank", "_blank");
    setReceiptBusy(record.id);
    const { data, error } = await supabase.storage
      .from("nexcore-withdrawal-receipts")
      .createSignedUrl(record.receipt_object_path, 600);
    setReceiptBusy(null);
    if (error || !data?.signedUrl) {
      previewTab?.close();
      setMessage(error?.message || "Receipt is not available for this request.");
      return;
    }
    if (previewTab) {
      previewTab.opener = null;
      previewTab.location.href = data.signedUrl;
    }
    setReceiptLinks(current => ({ ...current, [record.id]: data.signedUrl }));
  }

  async function submitRequest() {
    if (!supabase || !user) return setMessage("Sign in to submit a request.");
    if (method === "GCash" && !/^(?:\+63|63|0)?9\d{9}$/.test(accountLabel.replace(/[\s-]/g, ""))) return setMessage("Enter a valid GCash mobile number.");
    if (method === "PayPal" && !/^[^\s@]+@[^\s@]+\\.[^\s@]+$/.test(accountLabel.trim())) return setMessage("Enter a valid PayPal email address.");
    if (!validAmount) return setMessage("Amount must be between 1,000,000 and 5,000,000 whole credits.");
    if (cooldown) return setMessage("The 24-hour request cooldown is still active.");
    if (balance < credits) return setMessage("Not enough available game credits.");

    setSubmitting(true);
    setMessage("");
    const { data, error } = await supabase.rpc("submit_withdrawal_request", {
      p_method: method,
      p_account_label: accountLabel.trim(),
      p_credits: credits,
    });
    setSubmitting(false);
    if (error) {
      setMessage(error.message);
      return;
    }
    const requestId = Number(data?.id);
    setMessage("Request " + (Number.isFinite(requestId) ? recordLabel(requestId) : "") + " saved to the review queue.");
    setHistoryOpen(true);
    setAccountLabel("");
    await loadRecords();
  }

  const statusCopy = (status: WithdrawalStatus) => status === "approved"
    ? t("withdraw.approved")
    : status === "rejected" ? t("withdraw.declined") : t("withdraw.pending");

  return (
    <>
      {!hideTrigger && <button className="withdraw-nav-button" onClick={() => { setOpen(true); setHistoryOpen(false); setMessage(""); void loadRecords(); }}>
        <span className="withdraw-nav-icon"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H20v14H6.5A2.5 2.5 0 0 1 4 16.5v-9Z"/><path d="M4 8h16"/><path d="M20 11h-4.5a2.5 2.5 0 0 0 0 5H20"/><path d="M15.5 13.5h.01"/><path d="M8 5V3.5h8V5"/></svg></span><span>{t("nav.withdrawal")}</span>
      </button>}
      {open && <div className="withdraw-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}>
        <section className="withdraw-modal" role="dialog" aria-modal="true" aria-labelledby="withdraw-title">
          <header className="withdraw-modal-head">
            <div className="withdraw-heading-lockup">
              <span className="withdraw-brand-mark">N</span>
              <div>
                <span className="withdraw-kicker">NEXCORE <i>/</i> {t("withdraw.walletCenter")}</span>
                <h2 id="withdraw-title">{historyOpen ? t("withdraw.records") : t("withdraw.title")}</h2>
                <p className="withdraw-subtitle">{historyOpen ? t("withdraw.recordsDescription") : t("withdraw.description")}</p>
              </div>
            </div>
            <div className="withdraw-head-actions">
              <button className={historyOpen ? "withdraw-icon-button active" : "withdraw-icon-button"} title={t("withdraw.records")} aria-label={t("withdraw.records")} onClick={() => { setHistoryOpen(value => !value); setMessage(""); }}>◷</button>
              <button className="withdraw-icon-button close" title="Close" aria-label="Close" onClick={() => setOpen(false)}>×</button>
            </div>
          </header>
          {historyOpen ? <div className="withdraw-history-body">
            {loading ? <div className="withdraw-empty"><span>◷</span><b>{t("withdraw.loading")}</b><small>{t("withdraw.syncing")}</small></div> : records.length === 0 ? <div className="withdraw-empty"><span>◷</span><b>{t("withdraw.empty")}</b><small>{t("withdraw.emptyDescription")}</small></div> : records.map(record => <article className="withdraw-record" key={record.id}>
              <div className="withdraw-record-top"><div className="withdraw-record-brand"><WalletLogo brand={record.method}/><b>{record.method}</b></div><span className={"withdraw-status " + (record.status === "pending" ? "pending" : record.status === "rejected" ? "declined" : "complete")}>{statusCopy(record.status)}</span></div>
              <div className="withdraw-record-value"><span>{t("withdraw.requestValue")}</span><b>₱{Number(record.reference_value ?? 0).toFixed(2)}</b></div>
              <small>{recordLabel(record.id)} · {new Date(record.created_at).toLocaleString()}</small>
              <small>{t("withdraw.paymentAccount")}: {record.account_label}</small>
              {record.receipt_object_path && <div className="withdraw-record-receipt">
                {receiptLinks[record.id]
                  ? <a className="withdraw-view-receipt" href={receiptLinks[record.id]} target="_blank" rel="noopener noreferrer">{t("withdraw.receipt")} ↗</a>
                  : <button type="button" className="withdraw-view-receipt" disabled={receiptBusy === record.id} onClick={() => void viewReceipt(record)}>{receiptBusy === record.id ? t("withdraw.opening") : t("withdraw.receipt")}</button>}
              </div>}
            </article>)}
          </div> : <div className="withdraw-content">
            <div className="withdraw-summary-row">
              <div className="withdraw-balance"><span>{t("withdraw.available")}</span><b>{Math.floor(balance).toLocaleString()}</b><small>{t("withdraw.currentWallet")}</small></div>
              <div className="withdraw-limit-card"><span>{t("withdraw.fixedOptions")}</span><b>₱5 / ₱10</b><small>{t("withdraw.chooseTier")}</small></div>
            </div>
            <section className="withdraw-section">
              <div className="withdraw-section-title"><div><span>{t("withdraw.destination")}</span><b>{t("withdraw.chooseWallet")}</b></div><small>{t("withdraw.selectOne")}</small></div>
              <div className="withdraw-method-grid">
                {methods.map(item => <button type="button" key={item.name} aria-pressed={method === item.name} onClick={() => setMethod(item.name)} className={"withdraw-method " + (method === item.name ? "selected" : "")}>
                  <WalletLogo brand={item.name}/>
                  <span className="withdraw-method-copy"><b>{item.name}</b><small>{item.name === "GCash" ? t("withdraw.methodMobile") : t("withdraw.methodPaypal")}</small></span>
                  <span className="withdraw-radio">{method === item.name ? "✓" : ""}</span>
                </button>)}
              </div>
            </section>
            <section className="withdraw-section withdraw-details-section">
              <div className="withdraw-section-title"><div><span>{t("withdraw.details")}</span><b>{t("withdraw.enterInformation")}</b></div></div>
              <div className="withdraw-amount-options" role="group" aria-label={t("withdraw.chooseValue")}>
                <button type="button" className={amountChoice === "5" ? "withdraw-amount-choice selected" : "withdraw-amount-choice"} aria-pressed={amountChoice === "5"} onClick={() => setAmountChoice("5")}><small>{t("withdraw.optionOne")}</small><b>₱5</b><span>1,000,000 {t("withdraw.credits")}</span></button>
                <button type="button" className={amountChoice === "10" ? "withdraw-amount-choice selected" : "withdraw-amount-choice"} aria-pressed={amountChoice === "10"} onClick={() => setAmountChoice("10")}><small>{t("withdraw.optionTwo")}</small><b>₱10</b><span>5,000,000 {t("withdraw.credits")}</span></button>
              </div>
              <div className="withdraw-form-grid">
                <div className="withdraw-field withdraw-field-wide"><label className="withdraw-field-label" htmlFor="withdraw-account">{method === "GCash" ? t("withdraw.mobile") : t("withdraw.paypalEmail")}</label><input id="withdraw-account" className="withdraw-input" type={method === "PayPal" ? "email" : "tel"} inputMode={method === "PayPal" ? "email" : "tel"} autoComplete="off" value={accountLabel} onChange={event => setAccountLabel(event.target.value)} placeholder={method === "GCash" ? "09XXXXXXXXX" : "name@example.com"} maxLength={50} /></div>
              </div>
              <div className="withdraw-range"><span>{t("withdraw.selectedValue")} · ₱{pesoAmount}</span><span>{credits.toLocaleString()} {t("withdraw.credits")}</span></div>
            </section>
            <div className="withdraw-review-row">
              <div><span>{t("withdraw.requestStatus")}</span><b>{t("withdraw.awaiting")}</b></div>
              <div><span>{t("withdraw.cooldown")}</span><b className={cooldown ? "cooldown-active" : ""}>{cooldownText}</b></div>
            </div>
            {message && <p className="withdraw-message" role="status">{message}</p>}
            <button className="withdraw-submit" onClick={() => void submitRequest()} disabled={submitting || loading || cooldown || !validAmount || balance < credits}><span>{submitting ? t("withdraw.saving") : t("withdraw.submit")}</span><span className="withdraw-submit-arrow">→</span></button>
            <p className="withdraw-footnote"><span>ⓘ</span> {t("withdraw.note")}</p>
          </div>}
        </section>
      </div>}
    </>
  );
}
