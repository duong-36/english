const SETTINGS_KEY = "engmaster-settings";

export const DEFAULT_SETTINGS = {
  speechRate: 0.9,
  speechLang: "en-US", // 'en-US' | 'en-GB'
  autoSpeak: false,
  quizAutoAdvance: true,
  quizAutoAdvanceDelay: 1000, // ms for correct answers
  flipSound: true,
};

export function getSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(partial) {
  const next = { ...getSettings(), ...partial };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("settings-updated", { detail: next }));
  } catch {
    // ignore storage errors
  }
  return next;
}
