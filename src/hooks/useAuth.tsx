import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Profile, ShopSettingsMap, UserRole } from '../types';
import { DEFAULT_SETTINGS } from '../utils/format';
import { extractEdgeFunctionError, supabase } from '../lib/supabase';
import { settingsService } from '../services/settingsService';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface AuthUser {
  id: string;
  email: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  profile: Profile | null;
  settings: ShopSettingsMap;
  loading: boolean;
  isAdmin: boolean;
  notifications: ToastMessage[];
  notify: (type: ToastMessage['type'], message: string) => void;
  dismissNotification: (id: string) => void;
  signIn: (email: string, password: string, expectedRole?: UserRole) => Promise<void>;
  bootstrapAdmin: (params: { email: string; password: string; fullName: string }) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshSettings: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toAuthUser(u: User | null): AuthUser | null {
  if (!u) return null;
  return {
    id: u.id,
    email: u.email || '',
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<ShopSettingsMap>(DEFAULT_SETTINGS as ShopSettingsMap);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setNotifications((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 5000);
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const s = await settingsService.getSettings();
      setSettings(s);
    } catch {
      // Keep current settings if unauthenticated
    }
  }, []);

  const loadUserContext = useCallback(async (authUser: User | null) => {
    if (!authUser) {
      setUser(null);
      setProfile(null);
      setSettings(DEFAULT_SETTINGS as ShopSettingsMap);
      return;
    }

    setUser(toAuthUser(authUser));
    const [{ data: prof, error: profError }, loadedSettings] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', authUser.id).maybeSingle(),
      settingsService.getSettings().catch(() => DEFAULT_SETTINGS as ShopSettingsMap),
    ]);

    if (profError) {
      setProfile(null);
    } else {
      setProfile((prof as Profile | null) ?? null);
    }
    setSettings(loadedSettings);
  }, []);

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        await loadUserContext(data.session?.user ?? null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void loadUserContext(session?.user ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadUserContext]);

  const signIn = async (email: string, password: string, expectedRole?: UserRole) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      throw new Error('Email and password are required.');
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error || !data.user) {
      throw new Error(error?.message || 'Invalid email or password.');
    }

    const { data: prof, error: profError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profError || !prof) {
      await supabase.auth.signOut();
      throw new Error('Staff profile not found for this account.');
    }

    const typedProfile = prof as Profile;
    if (!typedProfile.active) {
      await supabase.auth.signOut();
      throw new Error('This account is disabled. Contact the administrator.');
    }
    if (expectedRole === 'ADMIN' && typedProfile.role !== 'ADMIN') {
      await supabase.auth.signOut();
      throw new Error('This is a Staff account. Please use Staff Login.');
    }
    if (expectedRole === 'CASHIER' && typedProfile.role !== 'CASHIER') {
      await supabase.auth.signOut();
      throw new Error('This is an Admin account. Please use the Login tab.');
    }

    await loadUserContext(data.user);
  };

  const bootstrapAdmin = async (params: { email: string; password: string; fullName: string }) => {
    const cleanEmail = params.email.trim().toLowerCase();
    const fullName = params.fullName.trim();
    if (!cleanEmail || !params.password || params.password.length < 6) {
      throw new Error('Valid email and password (minimum 6 characters) are required.');
    }

    const { data, error } = await supabase.functions.invoke('create-staff-user', {
      body: {
        action: 'bootstrap_admin',
        email: cleanEmail,
        password: params.password,
        fullName: fullName || cleanEmail.split('@')[0],
      },
    });

    if (error) {
      throw new Error(await extractEdgeFunctionError(error, 'Failed to create admin account.'));
    }
    if (data && typeof data === 'object' && 'error' in data && data.error) {
      throw new Error(String(data.error));
    }

    await signIn(cleanEmail, params.password, 'ADMIN');
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    if (!user?.email) {
      throw new Error('No authenticated user found.');
    }
    if (!currentPassword) {
      throw new Error('Current password is required.');
    }
    if (newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters.');
    }
    if (newPassword === currentPassword) {
      throw new Error('New password must be different from your current password.');
    }

    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });
    if (verifyError) {
      throw new Error('Current password is incorrect.');
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (updateError) {
      throw new Error(updateError.message || 'Failed to update password.');
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setSettings(DEFAULT_SETTINGS as ShopSettingsMap);
  };

  const isAdmin = profile?.role === 'ADMIN' && profile?.active === true;

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        settings,
        loading,
        isAdmin,
        notifications,
        notify,
        dismissNotification,
        signIn,
        bootstrapAdmin,
        changePassword,
        signOut,
        refreshSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
