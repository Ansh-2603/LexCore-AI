import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Scale,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

const AUTH_IMAGE_URL = '/src/assets/images/lexcore_auth_chambers_1797922141323.jpg';

const HIGHLIGHTS = [
  {
    index: '01',
    title: 'Contract Risk Matrix',
    detail:
      'Flag High, Medium, and Standard clauses in PDFs, scans, and DOCX agreements with exact Indian statutory citations and redline wording.',
  },
  {
    index: '02',
    title: 'Statutory Cross-Reference',
    detail:
      'Compare IPC, CrPC, and Indian Evidence Act provisions side-by-side with BNS, BNSS, and BSA alongside live grounded Supreme Court rulings.',
  },
  {
    index: '03',
    title: 'Clause Drafting',
    detail:
      'Generate structured NDAs, Leave & License deeds, Section 138 notices, and RTI applications with highlight-to-rewrite editing and DOCX/PDF export.',
  },
];

function mapAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing authentication.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please verify your credentials.';
    case 'auth/email-already-in-use':
      return 'An account already exists with this email address. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet in Firebase Console. You can sign in immediately with Google, or enable Email/Password under Authentication → Sign-in method.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
  }
}

export function AuthScreen() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const handleGoogleSignIn = async () => {
    setError('');
    setNotice('');
    setGoogleSubmitting(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }
    if (mode === 'signup' && fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: fullName.trim() });
        try {
          await sendEmailVerification(cred.user);
          setNotice('Account created. A verification link has been sent to your email.');
        } catch {
          // Non-fatal; user can resend inside workspace
        }
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-white">
      {/* Persistent Legal Disclaimer Strip */}
      <div className="w-full bg-slate-950 border-b border-slate-800/90 px-4 py-2 text-center shrink-0">
        <p className="text-[11px] sm:text-xs text-amber-200/90 tracking-wide">
          Informational purposes only. Not a substitute for a qualified Advocate.
        </p>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Editorial Column */}
        <section className="lg:col-span-7 relative overflow-hidden bg-slate-900 flex flex-col justify-between">
          {!imgFailed ? (
            <img
              src={AUTH_IMAGE_URL}
              alt="Indian senior advocate chambers library in dark slate and warm walnut lighting"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover object-center opacity-55 lg:opacity-65"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-850 to-slate-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/75 to-slate-950/55" />

          <div className="relative z-10 flex flex-col justify-between h-full p-7 sm:p-10 lg:p-14 gap-10">
            {/* Brand Lockup */}
            <header className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0">
                  <Scale className="w-5 h-5" />
                </div>
                <span className="font-display text-2xl font-semibold tracking-tight text-white whitespace-nowrap">
                  LexCore AI
                </span>
              </div>
              <span className="hidden sm:inline text-xs text-slate-300/90 whitespace-nowrap">
                Indian Legal Chambers Workspace
              </span>
            </header>

            {/* Primary Value Proposition & 3 Key Capability Highlights */}
            <div className="max-w-xl space-y-8 my-auto">
              <div className="space-y-4">
                <h1 className="font-display text-[clamp(2rem,3.6vw,3.35rem)] font-semibold text-white leading-[1.12] tracking-tight">
                  AI-Powered Indian Legal Intelligence
                </h1>
                <p className="text-sm sm:text-base text-amber-200/95 font-medium tracking-wide">
                  Built for BNS, BNSS, BSA &amp; Commercial Contracts
                </p>
                <p className="text-sm text-slate-300 leading-relaxed max-w-lg">
                  A structured research, review, and drafting desk for advocates, in-house counsel,
                  law students, and citizens navigating Indian statutes and agreements.
                </p>
              </div>

              <div className="border-t border-slate-700/70 divide-y divide-slate-800/90">
                {HIGHLIGHTS.map((item) => (
                  <div
                    key={item.index}
                    className="py-4 grid grid-cols-[2.25rem_1fr] gap-3 items-baseline"
                  >
                    <span className="font-mono text-xs text-amber-400 tabular-nums">
                      {item.index}.
                    </span>
                    <div>
                      <h2 className="text-sm font-semibold text-white">{item.title}</h2>
                      <p className="mt-1 text-xs text-slate-300/90 leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Quiet Practice Index */}
            <footer className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-400 border-t border-slate-800/90 pt-5">
              <span>Constitution of India</span>
              <span aria-hidden="true">·</span>
              <span>BNS / BNSS / BSA</span>
              <span aria-hidden="true">·</span>
              <span>Indian Contract Act</span>
              <span aria-hidden="true">·</span>
              <span>Arbitration Act</span>
              <span aria-hidden="true">·</span>
              <span>DPDP Act</span>
            </footer>
          </div>
        </section>

        {/* Right Sign-In / Sign-Up Card Canvas */}
        <section className="lg:col-span-5 flex items-center justify-center px-5 py-10 sm:px-10 bg-slate-50 text-slate-900 border-t lg:border-t-0 lg:border-l border-zinc-200">
          <div className="w-full max-w-md bg-white border border-zinc-200 rounded-2xl p-7 sm:p-9 shadow-sm">
            <div className="mb-7">
              <p className="text-xs font-medium text-amber-800 mb-1.5">
                {mode === 'signin' ? 'Counsel Access' : 'New Workspace'}
              </p>
              <h2 className="font-display text-3xl font-semibold text-slate-900 leading-tight">
                {mode === 'signin' ? 'Sign in to LexCore AI' : 'Create your account'}
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-zinc-600 leading-relaxed">
                {mode === 'signin'
                  ? 'Resume your analyzed contracts, grounded chats, statute bookmarks, and saved drafts.'
                  : 'Set up your private Indian law workspace backed by real-time cloud storage.'}
              </p>
            </div>

            {/* Google Primary Sign-In */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleSubmitting || submitting}
              className="w-full flex items-center justify-center gap-3 px-4 py-2.5 rounded-lg border border-zinc-300 bg-white text-slate-900 text-sm font-medium hover:bg-zinc-50 hover:border-zinc-400 transition-colors cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>{googleSubmitting ? 'Connecting to Google…' : 'Sign in with Google'}</span>
            </button>

            <div className="relative my-6 flex items-center">
              <div className="flex-1 border-t border-zinc-200" />
              <span className="px-3 text-xs text-zinc-500 whitespace-nowrap">or use email</span>
              <div className="flex-1 border-t border-zinc-200" />
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            {notice && (
              <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                <span className="leading-relaxed">{notice}</span>
              </div>
            )}

            <form onSubmit={handleEmailSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="full-name"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Full name
                  </label>
                  <input
                    id="full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Adv. Priya Nair"
                    autoComplete="name"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-zinc-400 hover:border-zinc-400 focus:border-slate-900 transition-colors"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="email"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Email address
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@chambers.in"
                  autoComplete="email"
                  required
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-zinc-400 hover:border-zinc-400 focus:border-slate-900 transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'Minimum 6 characters' : 'Enter password'}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    required
                    className="w-full rounded-lg border border-zinc-300 bg-white pl-3.5 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-zinc-400 hover:border-zinc-400 focus:border-slate-900 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-slate-900 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || googleSubmitting}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
              >
                <span>
                  {submitting
                    ? mode === 'signin'
                      ? 'Signing in…'
                      : 'Creating account…'
                    : mode === 'signin'
                      ? 'Sign in with email'
                      : 'Create account'}
                </span>
                {!submitting && <ArrowRight className="w-4 h-4 text-amber-400" />}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-zinc-600">
              {mode === 'signin' ? "Don't have a LexCore AI account?" : 'Already have an account?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'signin' ? 'signup' : 'signin');
                  setError('');
                  setNotice('');
                }}
                className="font-semibold text-amber-700 hover:text-amber-800 underline underline-offset-2 cursor-pointer"
              >
                {mode === 'signin' ? 'Create account' : 'Sign in'}
              </button>
            </p>

            <p className="mt-7 pt-5 border-t border-zinc-200 text-center text-[11px] text-zinc-500 leading-relaxed">
              Protected by workspace disclaimer &amp; privacy controls. Informational purposes only.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
