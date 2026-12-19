import React, { useCallback, useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Save,
  Shield,
  Store,
  Upload,
  UserPlus,
} from 'lucide-react';
import { Profile, ShopSettingsMap, UserRole } from '../types';
import { useAuth } from '../hooks/useAuth';
import { settingsService } from '../services/settingsService';

export function Settings() {
  const { settings, refreshSettings, notify, isAdmin, changePassword, user } = useAuth();
  const [form, setForm] = useState<ShopSettingsMap>(settings);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(false);
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<UserRole>('CASHIER');
  const [creatingStaff, setCreatingStaff] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const loadProfiles = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingProfiles(true);
    try {
      const list = await settingsService.listProfiles();
      setProfiles(list);
    } catch {
      // ignore if unauthorized
    } finally {
      setLoadingProfiles(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await settingsService.saveSettings(form);
      await refreshSettings();
      notify('success', 'Shop settings saved.');
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const url = await settingsService.uploadLogo(file);
      setForm((prev) => ({ ...prev, SHOP_LOGO_URL: url }));
      notify('success', 'Shop logo uploaded. Click Save Settings to apply.');
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingStaff(true);
    try {
      await settingsService.createStaffUser({
        email: newStaffEmail,
        password: newStaffPassword,
        fullName: newStaffName,
        role: newStaffRole,
      });
      notify('success', `Staff account created for ${newStaffEmail}.`);
      setNewStaffEmail('');
      setNewStaffName('');
      setNewStaffPassword('');
      await loadProfiles();
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to create staff user.');
    } finally {
      setCreatingStaff(false);
    }
  };

  const handleToggleStaff = async (prof: Profile, updates: { role?: UserRole; active?: boolean }) => {
    try {
      await settingsService.updateStaffProfile(prof.id, updates);
      notify('success', `Updated ${prof.full_name}.`);
      await loadProfiles();
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to update staff.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      notify('error', 'New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      notify('error', 'New password and confirmation do not match.');
      return;
    }

    setUpdatingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      notify('success', 'Admin password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-[#DFE6EE] bg-white p-8 text-center">
        <Shield className="mx-auto h-10 w-10 text-[#64748B]" />
        <h2 className="mt-3 text-base font-bold text-[#0B2B4C]">Admin Access Required</h2>
        <p className="mt-1 text-sm text-[#64748B]">
          Only shop administrators can modify settings, tax configuration, or staff access.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <form onSubmit={handleSaveSettings} className="space-y-5">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Shop Information */}
          <section className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
            <div className="flex items-center gap-2 bg-[#0B2B4C] px-4 py-3 text-white">
              <Store className="h-4 w-4" />
              <h2 className="text-sm font-bold">Shop Information</h2>
            </div>
            <div className="space-y-3.5 p-4">
              <div>
                <label className="mb-1 block text-xs font-semibold">Shop Name</label>
                <input
                  type="text"
                  value={form.SHOP_NAME}
                  onChange={(e) => setForm((f) => ({ ...f, SHOP_NAME: e.target.value }))}
                  className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Address</label>
                <input
                  type="text"
                  value={form.SHOP_ADDRESS}
                  onChange={(e) => setForm((f) => ({ ...f, SHOP_ADDRESS: e.target.value }))}
                  className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Phone</label>
                <input
                  type="text"
                  value={form.SHOP_PHONE}
                  onChange={(e) => setForm((f) => ({ ...f, SHOP_PHONE: e.target.value }))}
                  className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Shop Logo</label>
                <div className="flex items-center gap-3">
                  {form.SHOP_LOGO_URL && (
                    <img
                      src={form.SHOP_LOGO_URL}
                      alt="Shop Logo"
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 rounded-lg border border-[#DFE6EE] object-contain p-1"
                    />
                  )}
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#DFE6EE] bg-[#F4F7FA] px-3 py-2 text-xs font-semibold text-[#0B2B4C] hover:bg-slate-200">
                    <Upload className="h-4 w-4 text-[#0755B8]" />
                    <span>{uploadingLogo ? 'Uploading...' : 'Upload Logo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleLogoUpload}
                      disabled={uploadingLogo}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          </section>

          {/* General & Bill Prefix */}
          <section className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
            <div className="bg-[#0B2B4C] px-4 py-3 text-white">
              <h2 className="text-sm font-bold">General & Defaults</h2>
            </div>
            <div className="grid grid-cols-1 gap-3.5 p-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Currency</label>
                <select
                  value={form.CURRENCY}
                  onChange={(e) => setForm((f) => ({ ...f, CURRENCY: e.target.value }))}
                  className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="AED">AED</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Time Zone</label>
                <input
                  type="text"
                  value={form.TIME_ZONE}
                  onChange={(e) => setForm((f) => ({ ...f, TIME_ZONE: e.target.value }))}
                  className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Bill Prefix</label>
                <input
                  type="text"
                  value={form.BILL_PREFIX}
                  onChange={(e) => setForm((f) => ({ ...f, BILL_PREFIX: e.target.value.toUpperCase() }))}
                  className="font-mono-num w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Default Low Stock</label>
                <input
                  type="number"
                  min="0"
                  value={form.LOW_STOCK_DEFAULT}
                  onChange={(e) => setForm((f) => ({ ...f, LOW_STOCK_DEFAULT: e.target.value }))}
                  className="font-mono-num w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">Receipt Footer Message</label>
                <input
                  type="text"
                  value={form.RECEIPT_FOOTER}
                  onChange={(e) => setForm((f) => ({ ...f, RECEIPT_FOOTER: e.target.value }))}
                  className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
                />
              </div>
            </div>
          </section>

          {/* Tax Configuration */}
          <section className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
            <div className="bg-[#0B2B4C] px-4 py-3 text-white">
              <h2 className="text-sm font-bold">Tax Configuration</h2>
            </div>
            <div className="space-y-3.5 p-4">
              <label className="flex items-center gap-2.5 text-sm font-semibold text-[#0B2B4C]">
                <input
                  type="checkbox"
                  checked={form.TAX_ENABLED?.toUpperCase() === 'TRUE'}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, TAX_ENABLED: e.target.checked ? 'TRUE' : 'FALSE' }))
                  }
                />
                <span>Enable Tax Calculation on Bills</span>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Tax Label</label>
                  <input
                    type="text"
                    value={form.TAX_LABEL}
                    onChange={(e) => setForm((f) => ({ ...f, TAX_LABEL: e.target.value }))}
                    placeholder="GST"
                    className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Tax Rate (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={form.TAX_RATE}
                    onChange={(e) => setForm((f) => ({ ...f, TAX_RATE: e.target.value }))}
                    className="font-mono-num w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Receipt & Payment Mode */}
          <section className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
            <div className="bg-[#0B2B4C] px-4 py-3 text-white">
              <h2 className="text-sm font-bold">Receipt & Payment Modes</h2>
            </div>
            <div className="space-y-3.5 p-4">
              <div>
                <label className="mb-1 block text-xs font-semibold">Thermal Receipt Paper Width</label>
                <select
                  value={form.RECEIPT_WIDTH}
                  onChange={(e) => setForm((f) => ({ ...f, RECEIPT_WIDTH: e.target.value }))}
                  className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
                >
                  <option value="BOTH_58_80">Both 58mm & 80mm</option>
                  <option value="58MM">58mm Only</option>
                  <option value="80MM">80mm Only</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Paytm Smart POS Mode</label>
                <select
                  value={form.PAYTM_MODE}
                  onChange={(e) => setForm((f) => ({ ...f, PAYTM_MODE: e.target.value }))}
                  className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
                >
                  <option value="MANUAL">Manual POS Mode (Terminal Verified by Cashier)</option>
                </select>
              </div>
            </div>
          </section>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0755B8] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#06479C] disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving Settings...' : 'Save All Settings'}</span>
          </button>
        </div>
      </form>

      {/* Staff & Role Access Management */}
      <section className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
        <div className="flex items-center gap-2 bg-[#0B2B4C] px-4 py-3 text-white">
          <UserPlus className="h-4 w-4" />
          <h2 className="text-sm font-bold">Staff Accounts & Roles</h2>
        </div>

        <div className="space-y-4 p-4">
          <form onSubmit={handleCreateStaff} className="grid grid-cols-1 gap-3 rounded-lg border border-[#DFE6EE] bg-[#F8FAFC] p-3 sm:grid-cols-5">
            <input
              type="text"
              required
              placeholder="Staff Full Name"
              value={newStaffName}
              onChange={(e) => setNewStaffName(e.target.value)}
              className="rounded-lg border border-[#DFE6EE] bg-white px-3 py-2 text-xs"
            />
            <input
              type="email"
              required
              placeholder="Email Address"
              value={newStaffEmail}
              onChange={(e) => setNewStaffEmail(e.target.value)}
              className="rounded-lg border border-[#DFE6EE] bg-white px-3 py-2 text-xs"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Password (min 6 chars)"
              value={newStaffPassword}
              onChange={(e) => setNewStaffPassword(e.target.value)}
              className="rounded-lg border border-[#DFE6EE] bg-white px-3 py-2 text-xs"
            />
            <select
              value={newStaffRole}
              onChange={(e) => setNewStaffRole(e.target.value as UserRole)}
              className="rounded-lg border border-[#DFE6EE] bg-white px-3 py-2 text-xs font-semibold"
            >
              <option value="CASHIER">Cashier</option>
              <option value="ADMIN">Admin</option>
            </select>
            <button
              type="submit"
              disabled={creatingStaff}
              className="rounded-lg bg-[#0B2B4C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#082440] disabled:opacity-50"
            >
              {creatingStaff ? 'Creating...' : 'Add Staff'}
            </button>
          </form>

          {loadingProfiles ? (
            <p className="text-xs text-[#64748B]">Loading staff accounts...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DFE6EE] bg-[#F8FAFC] font-semibold">
                    <th className="px-3 py-2">Staff Name</th>
                    <th className="px-3 py-2">Role</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFE6EE]">
                  {profiles.map((prof) => (
                    <tr key={prof.id}>
                      <td className="px-3 py-2 font-semibold text-[#0B2B4C]">{prof.full_name}</td>
                      <td className="px-3 py-2 font-bold">{prof.role}</td>
                      <td className="px-3 py-2">
                        <span className={prof.active ? 'font-bold text-[#0FA968]' : 'text-red-600'}>
                          {prof.active ? 'ACTIVE' : 'DISABLED'}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleStaff(prof, {
                              role: prof.role === 'ADMIN' ? 'CASHIER' : 'ADMIN',
                            })
                          }
                          className="rounded border border-[#DFE6EE] px-2.5 py-1 font-semibold text-[#0755B8] hover:bg-blue-50"
                        >
                          Make {prof.role === 'ADMIN' ? 'Cashier' : 'Admin'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStaff(prof, { active: !prof.active })}
                          className="rounded border border-[#DFE6EE] px-2.5 py-1 font-semibold text-[#142B45] hover:bg-slate-100"
                        >
                          {prof.active ? 'Disable' : 'Enable'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Admin Password Change */}
      <section className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
        <div className="flex items-center justify-between bg-[#0B2B4C] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4" />
            <h2 className="text-sm font-bold">Change Admin Password</h2>
          </div>
          {user?.email && (
            <span className="text-xs text-slate-300">{user.email}</span>
          )}
        </div>

        <form onSubmit={handleChangePassword} className="space-y-4 p-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Current Password</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                autoComplete="current-password"
                className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">New Password</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                autoComplete="new-password"
                className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Confirm New Password</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                autoComplete="new-password"
                className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowPasswords((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0B2B4C]"
            >
              {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{showPasswords ? 'Hide passwords' : 'Show passwords'}</span>
            </button>

            <button
              type="submit"
              disabled={updatingPassword}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0755B8] px-5 py-2 text-xs font-bold text-white hover:bg-[#06479C] disabled:opacity-50"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{updatingPassword ? 'Updating...' : 'Update Password'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
