import React, { useEffect, useState } from "react";
import { Leaf, Eye, EyeOff, AlertCircle, Check, ArrowLeft, Shield, User } from "lucide-react";
import { createAccountSession, signInAccount } from "../lib/session";
import { isCloudConfigured, loadRuntimeConfig } from "../lib/runtime-config";
import { StoredAccount } from "../lib/storage";

interface AuthPageProps {
  initialMode?: "login" | "signup";
  onSuccess: (isNewUser: boolean, username: string, account: StoredAccount) => void;
  onBack: () => void;
}

export function AuthPage({ initialMode = "login", onSuccess, onBack }: AuthPageProps) {
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const [storageNote, setStorageNote] = useState("");

  useEffect(() => {
    loadRuntimeConfig().then(config => {
      setStorageNote(isCloudConfigured(config)
        ? "Your account is stored with your course and opens on any device you sign in on."
        : "Cloud sync is not configured, so this account stays in this browser only.");
    }).catch(() => {
      setStorageNote("Cloud sync is not configured, so this account stays in this browser only.");
    });
  }, []);

  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupCourse, setSignupCourse] = useState("");
  const [signupUsername, setSignupUsername] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupConfirm, setSignupConfirm] = useState("");
  const [signupAccessLevel, setSignupAccessLevel] = useState<"admin" | "staff">("admin");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    const result = await signInAccount(loginUsername, loginPassword);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSuccess(true);
    setTimeout(() => onSuccess(result.isNew, result.account.username, result.account), 600);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    if (!signupName || !signupEmail || !signupCourse || !signupUsername || !signupPassword) {
      setError("Please fill in all fields.");
      return;
    }
    if (signupPassword !== signupConfirm) {
      setError("Passwords do not match.");
      return;
    }
    if (signupPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setBusy(true);
    const result = await createAccountSession({
      username: signupUsername,
      password: signupPassword,
      name: signupName,
      course: signupCourse,
      email: signupEmail,
      accessLevel: signupAccessLevel,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSuccess(true);
    setTimeout(() => onSuccess(true, result.account.username, result.account), 600);
  };

  const switchMode = (m: "login" | "signup") => {
    setMode(m); setError(""); setSuccess(false);
  };

  return (
    <div className="min-h-screen flex" style={{ fontFamily: "'Inter', sans-serif" }}>
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 relative overflow-hidden"
        style={{ background: "#0d2e0d" }}>
        <img src="https://images.unsplash.com/photo-1535131749006-b7f58c99034b?w=900&h=1200&fit=crop&auto=format"
          alt="Golf course at dawn" className="absolute inset-0 w-full h-full object-cover opacity-25" />
        <div className="relative">
          <div className="flex items-center gap-2.5 mb-12">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "#228B22" }}>
              <Leaf size={18} className="text-white" />
            </div>
            <span className="text-white font-bold text-xl" style={{ fontFamily: "'Libre Baskerville', serif" }}>
              Green Guardian AI
            </span>
          </div>
          <h2 className="text-4xl font-bold text-white leading-tight mb-4" style={{ fontFamily: "'Libre Baskerville', serif" }}>
            Smarter turf management starts here.
          </h2>
          <p className="text-white/60 text-lg leading-relaxed max-w-sm">
            Live weather intelligence, AI-driven recommendations, and chemical prescriptions — built for superintendents who take their course seriously.
          </p>
        </div>
        <div className="relative space-y-3">
          {[
            "Live weather from Open-Meteo API",
            "Reactive recommendations from grass type & climate",
            "Chemical prescriptions with application details",
            "Staff scheduling & maintenance reports",
          ].map(f => (
            <div key={f} className="flex items-center gap-2.5 text-sm text-white/70">
              <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ background: "#228B2240" }}>
                <Check size={11} style={{ color: "#86efac" }} />
              </div>
              {f}
            </div>
          ))}
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex flex-col justify-center px-6 py-12 lg:px-16 bg-white">
        <div className="max-w-md w-full mx-auto">
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "#228B22" }}>
              <Leaf size={16} className="text-white" />
            </div>
            <span className="font-bold text-lg" style={{ fontFamily: "'Libre Baskerville', serif" }}>Green Guardian AI</span>
          </div>

          <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-slate-600 transition-colors mb-8">
            <ArrowLeft size={14} /> Back to home
          </button>

          <div className="flex gap-1 p-1 rounded-xl mb-8" style={{ background: "#f1f5f9" }}>
            {(["login", "signup"] as const).map(m => (
              <button key={m} onClick={() => switchMode(m)}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold capitalize transition-all ${mode === m ? "bg-white shadow-sm text-slate-800" : "text-slate-500 hover:text-slate-700"}`}>
                {m === "login" ? "Sign In" : "Create Account"}
              </button>
            ))}
          </div>

          {mode === "login" ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 mb-1" style={{ fontFamily: "'Libre Baskerville', serif" }}>Welcome back</h1>
                <p className="text-slate-500 text-sm">Sign in to your Green Guardian account.</p>
              </div>
              <div className="space-y-3 pt-2">
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Username</label>
                  <input value={loginUsername} onChange={e => setLoginUsername(e.target.value)}
                    placeholder="e.g. hgraylegends" autoComplete="username"
                    className="w-full mt-1 px-4 py-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-green-200 transition-all"
                    style={{ borderColor: error ? "#fca5a5" : "#e2e8f0" }} />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Password</label>
                  <div className="relative mt-1">
                    <input type={showPass ? "text" : "password"} value={loginPassword}
                      onChange={e => setLoginPassword(e.target.value)} placeholder="••••••••"
                      autoComplete="current-password"
                      className="w-full px-4 py-3 pr-11 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-green-200 transition-all"
                      style={{ borderColor: error ? "#fca5a5" : "#e2e8f0" }} />
                    <button type="button" onClick={() => setShowPass(s => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              </div>
              {error && (
                <div className="flex items-center gap-2 p-3 rounded-xl text-sm" style={{ background: "#fef2f2", color: "#dc2626" }}>
                  <AlertCircle size={14} className="flex-shrink-0" /> {error}
                </div>
              )}
              <button type="submit" disabled={busy}
                className="w-full py-3 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90 disabled:opacity-70"
                style={{ background: success ? "#16a34a" : "#228B22" }}>
                {success ? "✓ Signing you in…" : busy ? "Signing you in…" : "Sign In"}
              </button>
              {storageNote && <p className="text-center text-xs text-slate-400">{storageNote}</p>}
              <p className="text-center text-xs text-slate-400">
                Don't have an account?{" "}
                <button type="button" onClick={() => switchMode("signup")} className="font-semibold" style={{ color: "#228B22" }}>
                  Create one free
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleSignup} className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 mb-1" style={{ fontFamily: "'Libre Baskerville', serif" }}>Start your free trial</h1>
                <p className="text-slate-500 text-sm">30 days free. No credit card required.</p>
              </div>
              <div className="space-y-3 pt-2">
                {/* Account type selector */}
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide block mb-1.5">Account Type</label>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      { val: "admin" as const, label: "Superintendent", sub: "Full access — all features", icon: Shield },
                      { val: "staff" as const, label: "Staff Member", sub: "Task & schedule view only", icon: User },
                    ]).map(({ val, label, sub, icon: Icon }) => (
                      <button key={val} type="button" onClick={() => setSignupAccessLevel(val)}
                        className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-all ${signupAccessLevel === val ? "border-green-500 bg-green-50" : "border-slate-200 bg-white hover:bg-slate-50"}`}>
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${signupAccessLevel === val ? "bg-green-600" : "bg-slate-200"}`}>
                          <Icon size={13} className={signupAccessLevel === val ? "text-white" : "text-slate-500"} />
                        </div>
                        <div>
                          <div className={`text-xs font-bold ${signupAccessLevel === val ? "text-green-800" : "text-slate-700"}`}>{label}</div>
                          <div className="text-[10px] text-slate-400 leading-tight mt-0.5">{sub}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Full Name</label>
                    <input value={signupName} onChange={e => setSignupName(e.target.value)} placeholder="Jane Smith"
                      className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-200" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Email</label>
                    <input type="email" value={signupEmail} onChange={e => setSignupEmail(e.target.value)} placeholder="jane@club.com"
                      className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-200" />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Golf Course / Club Name</label>
                  <input value={signupCourse} onChange={e => setSignupCourse(e.target.value)} placeholder="Pinehurst Country Club"
                    className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-200" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Username</label>
                  <input value={signupUsername} onChange={e => setSignupUsername(e.target.value.replace(/\s/g, ""))}
                    placeholder="jsmith_cc" autoComplete="new-username"
                    className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-200" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Password</label>
                    <div className="relative mt-1">
                      <input type={showPass ? "text" : "password"} value={signupPassword}
                        onChange={e => setSignupPassword(e.target.value)} placeholder="Min. 6 chars"
                        autoComplete="new-password"
                        className="w-full px-3 py-2.5 pr-9 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-200" />
                      <button type="button" onClick={() => setShowPass(s => !s)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                        {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Confirm</label>
                    <div className="relative mt-1">
                      <input type={showConfirm ? "text" : "password"} value={signupConfirm}
                        onChange={e => setSignupConfirm(e.target.value)} placeholder="Repeat"
                        autoComplete="new-password"
                        className="w-full px-3 py-2.5 pr-9 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-200" />
                      <button type="button" onClick={() => setShowConfirm(s => !s)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                        {showConfirm ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              {error && (
                <div className="flex items-center gap-2 p-3 rounded-xl text-sm" style={{ background: "#fef2f2", color: "#dc2626" }}>
                  <AlertCircle size={14} className="flex-shrink-0" /> {error}
                </div>
              )}
              <button type="submit" disabled={busy}
                className="w-full py-3 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90 disabled:opacity-70"
                style={{ background: success ? "#16a34a" : "#228B22" }}>
                {success ? "✓ Account created — launching app…" : busy ? "Creating your account…" : "Create Account & Start Free Trial"}
              </button>
              {storageNote && <p className="text-center text-xs text-slate-400">{storageNote}</p>}
              <p className="text-center text-xs text-slate-400">
                Already have an account?{" "}
                <button type="button" onClick={() => switchMode("login")} className="font-semibold" style={{ color: "#228B22" }}>Sign in</button>
              </p>
            </form>
          )}
          <p className="text-center text-xs text-slate-300 mt-8">
            By continuing you agree to our Terms of Service and Privacy Policy.
          </p>
        </div>
      </div>
    </div>
  );
}
