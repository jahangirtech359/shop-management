import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  ShoppingCart,
  User,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import { ParticleVortex3D } from '../components/ParticleVortex3D';

export function Login() {
  const { signIn, bootstrapAdmin, notify } = useAuth();
  const [mode, setMode] = useState<'login' | 'staff' | 'setup'>('login');
  const [hasAdmin, setHasAdmin] = useState<boolean | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0 });

  useEffect(() => {
    let active = true;
    supabase.functions
      .invoke<{ hasAdmin?: boolean }>('create-staff-user', { method: 'GET' })
      .then(({ data, error: fnError }) => {
        if (!active) return;
        if (fnError || typeof data?.hasAdmin !== 'boolean') {
          setHasAdmin(true);
          return;
        }
        setHasAdmin(data.hasAdmin);
        if (!data.hasAdmin) {
          setMode('setup');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rotateX: Number((-y * 8).toFixed(2)),
      rotateY: Number((x * 8).toFixed(2)),
    });
  };

  const resetTilt = () => {
    setTilt({ rotateX: 0, rotateY: 0 });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'setup') {
        await bootstrapAdmin({ email, password, fullName });
        notify('success', 'Admin account created and signed in.');
      } else {
        await signIn(email, password, mode === 'login' ? 'ADMIN' : 'CASHIER');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#030712] p-4 text-slate-100">
      <ParticleVortex3D />

      {/* 3D Perspective Container */}
      <div
        className="animate-login-card relative z-10 w-full max-w-[420px]"
        style={{ perspective: '1100px' }}
        onMouseMove={handleCardMouseMove}
        onMouseLeave={resetTilt}
      >
        {/* Ambient outer glow */}
        <div
          aria-hidden="true"
          className="animate-login-orb pointer-events-none absolute -inset-1 rounded-3xl bg-gradient-to-br from-cyan-500/20 via-transparent to-fuchsia-500/20 blur-xl"
        />

        {/* Glassmorphism 3D Card */}
        <div
          className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0b1220]/75 p-7 shadow-[0_25px_70px_rgba(0,0,0,0.8)] backdrop-blur-xl transition-transform duration-200 ease-out sm:p-8"
          style={{
            transform: `rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg)`,
            transformStyle: 'preserve-3d',
          }}
        >
          {/* Subtle internal corner glows matching reference */}
          <div
            aria-hidden="true"
            className="animate-login-orb pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-cyan-400/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="animate-login-orb pointer-events-none absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-fuchsia-500/15 blur-3xl"
            style={{ animationDelay: '-3s' }}
          />

          <div className="relative z-10">
            {/* Brand Pill */}
            <div
              className="animate-login-item mb-4 flex items-center justify-center gap-2 text-xs font-semibold tracking-widest text-cyan-300/90 uppercase"
              style={{ animationDelay: '60ms' }}
            >
              <ShoppingCart className="h-3.5 w-3.5 text-cyan-400" />
              <span>KHAN STORE</span>
            </div>

            {/* Gradient Title */}
            <div className="animate-login-item text-center" style={{ animationDelay: '120ms' }}>
              <h1 className="bg-gradient-to-r from-[#22d3ee] via-[#60a5fa] to-[#e879f9] bg-clip-text text-3xl font-extrabold tracking-tight text-transparent">
                {mode === 'setup' ? 'Create Admin' : 'Welcome Back'}
              </h1>
              <p className="mt-1.5 text-xs text-slate-400">
                {mode === 'setup'
                  ? 'Initialize your owner Admin account to access the store.'
                  : 'Enter your credentials to access the store.'}
              </p>
            </div>

            {hasAdmin === false && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-cyan-500/30 bg-cyan-950/40 px-3.5 py-2.5 text-xs font-medium text-cyan-200">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                <span>
                  No administrator exists yet. Create your owner Admin account below to get started.
                </span>
              </div>
            )}

            {/* Mode Switcher */}
            <div
              className="animate-login-item mt-5 flex rounded-xl border border-white/10 bg-white/5 p-1"
              style={{ animationDelay: '180ms' }}
            >
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
                  mode === 'login'
                    ? 'bg-white/10 text-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.18)]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Admin Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('staff');
                  setError('');
                }}
                className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
                  mode === 'staff'
                    ? 'bg-white/10 text-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.18)]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Staff Login
              </button>
              {hasAdmin === false && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('setup');
                    setError('');
                  }}
                  className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
                    mode === 'setup'
                      ? 'bg-white/10 text-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.18)]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Setup Admin
                </button>
              )}
            </div>

            {error && (
              <div className="animate-login-shake mt-4 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-950/40 px-3.5 py-2.5 text-xs font-medium text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="animate-login-item mt-5 space-y-4"
              style={{ animationDelay: '240ms' }}
            >
              {mode === 'setup' && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Owner / Admin Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Store Owner"
                      className="w-full rounded-xl border border-white/10 bg-[#070c17]/80 py-2.5 pl-10 pr-3 text-sm text-slate-100 placeholder-slate-500 transition-colors focus:border-cyan-400/60 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  {mode === 'staff' ? 'Staff Email' : 'Email'}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={mode === 'staff' ? 'staff@khanstore.local' : 'admin@khanstore.local'}
                    autoComplete="email"
                    className="w-full rounded-xl border border-white/10 bg-[#070c17]/80 py-2.5 pl-10 pr-3 text-sm text-slate-100 placeholder-slate-500 transition-colors focus:border-cyan-400/60 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                    className="w-full rounded-xl border border-white/10 bg-[#070c17]/80 py-2.5 pl-10 pr-10 text-sm text-slate-100 placeholder-slate-500 transition-colors focus:border-cyan-400/60 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="group relative mt-2 flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-[#22d3ee] via-[#0ea5e9] to-[#3b82f6] py-2.5 text-sm font-bold text-[#031124] shadow-[0_0_24px_rgba(34,211,238,0.35)] transition-all duration-200 hover:brightness-110 hover:shadow-[0_0_32px_rgba(59,130,246,0.55)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span
                  aria-hidden="true"
                  className="animate-btn-shine pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent"
                />
                <span className="relative z-10">
                  {submitting
                    ? mode === 'setup'
                      ? 'Creating Admin Account...'
                      : 'Signing In...'
                    : mode === 'setup'
                      ? 'Create Admin Account'
                      : mode === 'login'
                        ? 'Sign In'
                        : 'Staff Sign In'}
                </span>
                {!submitting && (
                  <ArrowRight className="relative z-10 h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
