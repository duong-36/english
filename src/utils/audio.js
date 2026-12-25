import { getSettings } from "./settings.js";

export const playSound = (type) => {
  // Đã tắt âm thanh khi làm đúng / sai theo yêu cầu
  if (type === "correct" || type === "wrong") return;

  if (type === "flip" && !getSettings().flipSound) return;

  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    if (type === "flip") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(300, audioCtx.currentTime);
      gainNode.gain.setValueAtTime(0.05, audioCtx.currentTime);
      gainNode.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.05);
      osc.start(audioCtx.currentTime);
      osc.stop(audioCtx.currentTime + 0.05);
    }
  } catch {
    /* Audio not supported */
  }
};

export const speakWord = (text, lang, rate) => {
  if (!window.speechSynthesis || !text) return;
  const settings = getSettings();
  const targetLang = lang || settings.speechLang || "en-US";
  const targetRate = typeof rate === "number" ? rate : settings.speechRate || 0.9;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(String(text));
  utterance.lang = targetLang;
  utterance.rate = targetRate;

  // Chọn giọng đọc khớp ngôn ngữ (ưu tiên exact match rồi tới prefix vi/en)
  const voices = window.speechSynthesis.getVoices() || [];
  const lowerLang = targetLang.toLowerCase();
  const prefix = lowerLang.split("-")[0];
  const matchedVoice =
    voices.find((v) => v.lang && v.lang.toLowerCase() === lowerLang) ||
    voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(prefix));
  if (matchedVoice) utterance.voice = matchedVoice;

  window.speechSynthesis.speak(utterance);
};
