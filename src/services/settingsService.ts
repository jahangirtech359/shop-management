import { Profile, ShopSettingsMap, UserRole } from '../types';
import { DEFAULT_SETTINGS } from '../utils/format';
import { extractEdgeFunctionError, supabase, uploadStoreAsset } from '../lib/supabase';

const ALLOWED_LOGO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const settingsService = {
  async getSettings(): Promise<ShopSettingsMap> {
    const { data, error } = await supabase
      .from('shop_settings')
      .select('setting_key, setting_value');

    if (error) {
      throw new Error(error.message);
    }

    const merged: Record<string, string> = { ...DEFAULT_SETTINGS };
    for (const row of data || []) {
      if (row.setting_key) {
        merged[row.setting_key] = row.setting_value ?? '';
      }
    }
    return merged as unknown as ShopSettingsMap;
  },

  async saveSettings(settings: Partial<ShopSettingsMap>): Promise<ShopSettingsMap> {
    const entries = Object.entries(settings)
      .filter(([, value]) => value !== undefined)
      .map(([setting_key, setting_value]) => ({
        setting_key,
        setting_value: String(setting_value ?? ''),
      }));

    if (entries.length > 0) {
      const { error } = await supabase
        .from('shop_settings')
        .upsert(entries, { onConflict: 'setting_key' });

      if (error) {
        throw new Error(error.message);
      }
    }

    return await this.getSettings();
  },

  async uploadLogo(file: File): Promise<string> {
    return await uploadStoreAsset(
      'logos',
      file,
      ALLOWED_LOGO_MIME_TYPES,
      'Logo must be a JPG, PNG, or WEBP image.'
    );
  },

  async listProfiles(): Promise<Profile[]> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: true });

    if (error) {
      throw new Error(error.message);
    }
    return (data || []) as Profile[];
  },

  async createStaffUser(params: { email: string; password: string; fullName: string; role: UserRole }) {
    const cleanEmail = params.email.trim().toLowerCase();
    if (!cleanEmail || !params.password || params.password.length < 6) {
      throw new Error('Valid email and password (minimum 6 characters) are required.');
    }

    const { data, error } = await supabase.functions.invoke('create-staff-user', {
      body: {
        action: 'create_staff',
        email: cleanEmail,
        password: params.password,
        fullName: (params.fullName || cleanEmail.split('@')[0]).trim(),
        role: params.role === 'ADMIN' ? 'ADMIN' : 'CASHIER',
      },
    });

    if (error) {
      throw new Error(await extractEdgeFunctionError(error, 'Failed to create staff user.'));
    }
    if (data && typeof data === 'object' && 'error' in data && data.error) {
      throw new Error(String(data.error));
    }

    return data as { profile: Profile };
  },

  async updateStaffProfile(id: string, updates: { role?: UserRole; active?: boolean; full_name?: string }) {
    const { data: userData } = await supabase.auth.getUser();
    if (userData.user && id === userData.user.id && updates.active === false) {
      throw new Error('You cannot deactivate your own active account.');
    }

    const patch: Partial<Profile> = {};
    if (updates.role) patch.role = updates.role;
    if (typeof updates.active === 'boolean') patch.active = updates.active;
    if (typeof updates.full_name === 'string' && updates.full_name.trim()) {
      patch.full_name = updates.full_name.trim();
    }

    const { data, error } = await supabase
      .from('profiles')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      throw new Error(error.message);
    }
    return data as Profile;
  },
};
