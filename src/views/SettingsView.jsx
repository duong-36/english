import React, { useState } from "react";
import { Volume2, User, Lock, Save, Loader2, Check } from "lucide-react";
import axios, { API_BASE } from "../utils/api.js";
import { getSettings, saveSettings } from "../utils/settings.js";
import { speakWord } from "../utils/audio.js";
import { showToast } from "../utils/toast.jsx";

export default function SettingsView({ user, onUserUpdate }) {
  const [settings, setSettings] = useState(() => getSettings());
  const [displayName, setDisplayName] = useState(user?.display_name || "");
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [savingPassword, setSavingPassword] = useState(false);

  const updateSetting = (patch) => {
    const next = saveSettings(patch);
    setSettings(next);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await axios.patch(`${API_BASE}/auth/profile`, { display_name: displayName.trim() });
      const updatedUser = { ...user, display_name: res.data?.data?.display_name ?? null };
      localStorage.setItem("engmaster-user", JSON.stringify(updatedUser));
      if (onUserUpdate) onUserUpdate(updatedUser);
      showToast("Đã cập nhật tên hiển thị!", "success");
    } catch (err) {
      showToast(err.response?.data?.message || "Không thể cập nhật hồ sơ.", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      showToast("Mật khẩu xác nhận không khớp.", "error");
      return;
    }
    if (passwords.newPassword.length < 6) {
      showToast("Mật khẩu mới phải có ít nhất 6 ký tự.", "error");
      return;
    }
    setSavingPassword(true);
    try {
      await axios.post(`${API_BASE}/auth/change-password`, {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
      showToast("Đã đổi mật khẩu thành công!", "success");
    } catch (err) {
      showToast(err.response?.data?.message || "Không thể đổi mật khẩu.", "error");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-10">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Cài đặt & Tài khoản</h2>
        <p className="text-slate-500 mt-1 text-sm">Tùy chỉnh giọng đọc, hành vi học tập và quản lý tài khoản của bạn.</p>
      </div>

      {/* Học tập & Âm thanh */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-brand-50 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400 flex items-center justify-center">
            <Volume2 size={18} />
          </div>
          <h3 className="font-bold text-slate-900 dark:text-white">Phát âm & Luyện tập</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Giọng đọc tiếng Anh</label>
            <select
              value={settings.speechLang}
              onChange={(e) => updateSetting({ speechLang: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium focus:outline-none focus:border-brand-500"
            >
              <option value="en-US">Anh – Mỹ (US)</option>
              <option value="en-GB">Anh – Anh (UK)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Tốc độ đọc ({settings.speechRate}x)</label>
            <select
              value={settings.speechRate}
              onChange={(e) => updateSetting({ speechRate: Number(e.target.value) })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium focus:outline-none focus:border-brand-500"
            >
              <option value={0.7}>Chậm (0.7x)</option>
              <option value={0.9}>Vừa (0.9x - Mặc định)</option>
              <option value={1}>Chuẩn (1.0x)</option>
              <option value={1.2}>Nhanh (1.2x)</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={() => speakWord("Welcome to EngMaster! Let's practice vocabulary.", settings.speechLang, settings.speechRate)}
          className="text-xs font-semibold px-3.5 py-2 rounded-xl bg-brand-50 dark:bg-brand-900/30 text-brand-600 dark:text-brand-300 hover:bg-brand-100 dark:hover:bg-brand-900/50 inline-flex items-center gap-1.5 transition-colors"
        >
          <Volume2 size={14} /> Nghe thử giọng đọc
        </button>

        <div className="space-y-3 pt-2">
          <ToggleRow
            label="Tự động phát âm khi mở thẻ / câu hỏi"
            checked={settings.autoSpeak}
            onChange={(val) => updateSetting({ autoSpeak: val })}
          />
          <ToggleRow
            label="Tự động chuyển câu trong bài Kiểm tra"
            checked={settings.quizAutoAdvance}
            onChange={(val) => updateSetting({ quizAutoAdvance: val })}
          />
          {settings.quizAutoAdvance && (
            <div className="pl-1 flex items-center justify-between gap-4">
              <span className="text-sm text-slate-500">Thời gian chờ chuyển câu (khi đúng)</span>
              <select
                value={settings.quizAutoAdvanceDelay}
                onChange={(e) => updateSetting({ quizAutoAdvanceDelay: Number(e.target.value) })}
                className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                <option value={1000}>1 giây</option>
                <option value={2000}>2 giây</option>
                <option value={3000}>3 giây</option>
              </select>
            </div>
          )}
          <ToggleRow
            label="Âm thanh nhẹ khi lật thẻ Flashcard"
            checked={settings.flipSound}
            onChange={(val) => updateSetting({ flipSound: val })}
          />
        </div>
      </div>

      {/* Hồ sơ hiển thị */}
      <form onSubmit={handleSaveProfile} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <User size={18} />
          </div>
          <h3 className="font-bold text-slate-900 dark:text-white">Thông tin hiển thị</h3>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Email</label>
          <input
            type="text"
            value={user?.email || ""}
            disabled
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-sm text-slate-500 cursor-not-allowed"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Tên hiển thị (hiện trên Bảng xếp hạng)</label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Ví dụ: Dương Nguyễn"
            maxLength={100}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-brand-500"
          />
        </div>
        <button
          type="submit"
          disabled={savingProfile}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
        >
          {savingProfile ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          Lưu tên hiển thị
        </button>
      </form>

      {/* Đổi mật khẩu */}
      <form onSubmit={handleChangePassword} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Lock size={18} />
          </div>
          <h3 className="font-bold text-slate-900 dark:text-white">Đổi mật khẩu</h3>
        </div>
        <input
          type="password"
          placeholder="Mật khẩu hiện tại"
          value={passwords.currentPassword}
          onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))}
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-brand-500"
          required
        />
        <input
          type="password"
          placeholder="Mật khẩu mới (ít nhất 6 ký tự)"
          value={passwords.newPassword}
          onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))}
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-brand-500"
          required
        />
        <input
          type="password"
          placeholder="Nhập lại mật khẩu mới"
          value={passwords.confirmPassword}
          onChange={(e) => setPasswords((p) => ({ ...p, confirmPassword: e.target.value }))}
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-brand-500"
          required
        />
        <button
          type="submit"
          disabled={savingPassword}
          className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
        >
          {savingPassword ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
          Đổi mật khẩu
        </button>
      </form>
    </div>
  );
}

function ToggleRow({ label, checked, onChange }) {
  return (
    <label className="flex items-center justify-between gap-4 cursor-pointer select-none">
      <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
          checked ? "bg-brand-600" : "bg-slate-300 dark:bg-slate-700"
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </label>
  );
}
