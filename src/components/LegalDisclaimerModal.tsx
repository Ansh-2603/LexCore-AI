import React, { useState } from 'react';
import { AlertCircle, Loader2, LogOut, Scale, ShieldCheck } from 'lucide-react';

interface LegalDisclaimerModalProps {
  userName: string;
  onAccept: () => Promise<void>;
  onDeclineSignOut: () => Promise<void>;
}

export function LegalDisclaimerModal({
  userName,
  onAccept,
  onDeclineSignOut,
}: LegalDisclaimerModalProps) {
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleConfirm = async () => {
    if (!checked || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await onAccept();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save your acceptance right now. Please try again.'
      );
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-disclaimer-title"
      className="print:hidden fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-xl bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-slate-950 px-6 py-5 text-white flex items-start gap-3.5 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
            <Scale className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-mono uppercase tracking-wider text-amber-300">
              First-Time Workspace Notice
            </p>
            <h2
              id="legal-disclaimer-title"
              className="font-display text-xl font-semibold text-white mt-0.5"
            >
              Terms of Use &amp; Legal Disclaimer
            </h2>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-5 overflow-y-auto space-y-4 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
          <p className="text-slate-900 font-medium">
            Welcome, {userName || 'Counsel'}. Before accessing LexCore AI, please review and
            acknowledge the following terms governing your use of this Indian law workspace:
          </p>

          <ul className="space-y-3 border border-zinc-200 rounded-xl bg-zinc-50/80 p-4">
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-900">Not Formal Legal Advice:</strong> All analyses,
                redlines, statute comparisons, case summaries, chat replies, and document drafts are
                generated for <strong>informational and research purposes only</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-900">No Advocate–Client Relationship:</strong> Using
                LexCore AI does <strong>not</strong> establish an attorney–client or advocate–client
                relationship, nor does it constitute privileged legal counsel.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-900">Verify Before Acting:</strong> Always verify
                statutory citations (including BNS/BNSS/BSA transitions from IPC/CrPC/IEA),
                limitation deadlines, stamp duty, court filings, and case law with official records
                and a qualified Advocate enrolled with the Bar Council of India.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-900">Privacy &amp; Sensitive Data:</strong> Redact
                sensitive personal identifiers (Aadhaar, PAN, bank account numbers) before uploading
                documents if you prefer not to transmit them for AI analysis.
              </span>
            </li>
          </ul>

          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-zinc-300 bg-white hover:border-amber-400 transition-colors cursor-pointer">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-zinc-300 text-slate-900 accent-slate-900 shrink-0"
            />
            <span className="text-xs text-slate-800 leading-relaxed">
              I have read and agree to the Terms of Use &amp; Legal Disclaimer. I understand that
              LexCore AI outputs do not constitute formal legal advice or create an advocate–client
              relationship.
            </span>
          </label>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-zinc-50 border-t border-zinc-200 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void onDeclineSignOut()}
            disabled={submitting}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 cursor-pointer disabled:opacity-60"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>

          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={!checked || submitting}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-45"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                <span>Saving acceptance…</span>
              </>
            ) : (
              <span>Accept &amp; Enter Workspace</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
