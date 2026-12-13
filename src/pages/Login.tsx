import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Lock,
  Mail,
  ShieldCheck,
  ShoppingCart,
  User,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';

export function Login() {
  const { signIn, bootstrapAdmin, notify } = useAuth();
  const [mode, setMode] = useState<'login' | 'staff' | 'setup'>('login');
  const [hasAdmin, setHasAdmin] = useState<boolean | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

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
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F7FA] p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#DFE6EE] bg-white shadow-lg">
        {/* Top Navy Header */}
        <div className="bg-[#0B2B4C] px-6 py-6 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10">
              <ShoppingCart className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold tracking-wide">KHAN STORE</h1>
              <p className="text-xs text-slate-300">Smart Shop Management System</p>
            </div>
          </div>
        </div>

        <div className="p-6">
          {hasAdmin === false && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-[#0B2B4C]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0755B8]" />
              <span>
                Welcome! No administrator exists in Supabase yet. Create your owner Admin account below to get started.
              </span>
            </div>
          )}

          <div className="mb-5 flex rounded-lg border border-[#DFE6EE] bg-[#F4F7FA] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 rounded-md py-2 text-xs font-semibold transition-colors ${
                mode === 'login' ? 'bg-white text-[#0B2B4C] shadow-xs' : 'text-[#64748B]'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('staff');
                setError('');
              }}
              className={`flex-1 rounded-md py-2 text-xs font-semibold transition-colors ${
                mode === 'staff' ? 'bg-white text-[#0B2B4C] shadow-xs' : 'text-[#64748B]'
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
                className={`flex-1 rounded-md py-2 text-xs font-semibold transition-colors ${
                  mode === 'setup' ? 'bg-white text-[#0B2B4C] shadow-xs' : 'text-[#64748B]'
                }`}
              >
                Setup Admin
              </button>
            )}
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'setup' && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#142B45]">
                  Owner / Admin Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Store Owner"
                    className="w-full rounded-lg border border-[#DFE6EE] bg-white py-2.5 pl-9 pr-3 text-sm text-[#142B45] focus:border-[#0755B8] focus:outline-none focus:ring-2 focus:ring-[#0755B8]/15"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#142B45]">
                {mode === 'staff' ? 'Staff Email' : 'Admin Email'}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={mode === 'staff' ? 'staff@khanstore.local' : 'admin@khanstore.local'}
                  className="w-full rounded-lg border border-[#DFE6EE] bg-white py-2.5 pl-9 pr-3 text-sm text-[#142B45] focus:border-[#0755B8] focus:outline-none focus:ring-2 focus:ring-[#0755B8]/15"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#142B45]">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-[#DFE6EE] bg-white py-2.5 pl-9 pr-3 text-sm text-[#142B45] focus:border-[#0755B8] focus:outline-none focus:ring-2 focus:ring-[#0755B8]/15"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#0755B8] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#06479C] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? mode === 'setup'
                  ? 'Creating Admin Account...'
                  : 'Signing In...'
                : mode === 'setup'
                  ? 'Create Admin Account'
                  : mode === 'login'
                    ? 'Login to POS'
                    : 'Staff Login'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
