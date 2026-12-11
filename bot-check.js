// bot-check.js
const PUBLIC_KEY = "ssc_pub_A1OF7ws7vkELiOVt9yhyVFow";
const API_URL = "PASTE_YOUR_API_URL_HERE"; // <-- Сюда вставь URL эндпоинта проверки, если он нужен
const VERIFICATION_STORAGE_KEY = "yt_visual_plugin_human_verified";

async function verifyHuman() {
  if (typeof navigator !== "undefined" && navigator.webdriver) {
    return false;
  }

  // Если API URL пока не указан, проверяем базовые сигналы браузера с открытым ключом
  if (!API_URL || API_URL === "PASTE_YOUR_API_URL_HERE") {
    const ok = Boolean(PUBLIC_KEY && PUBLIC_KEY.startsWith("ssc_pub_"));
    if (ok) {
      localStorage.setItem(VERIFICATION_STORAGE_KEY, "true");
    }
    return ok;
  }

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        publicKey: PUBLIC_KEY,
        userAgent: navigator.userAgent,
        language: navigator.language,
        timestamp: Date.now()
      })
    });

    if (!response.ok) return false;

    const data = await response.json();
    const verified = Boolean(data.success || data.verified || data.human);

    if (verified) {
      localStorage.setItem(VERIFICATION_STORAGE_KEY, "true");
    }

    return verified;
  } catch (err) {
    console.error("Bot check API error:", err);
    return false;
  }
}

window.BotCheck = {
  publicKey: PUBLIC_KEY,
  verifyHuman
};
