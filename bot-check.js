// bot-check.js
const SSC_PUBLIC_KEY = "ssc_pub_A1OF7ws7vkELiOVt9yhyVFow";
const SSC_REMOTE_URL = "https://shipbot.github.io/bot-check.js";

async function ensureSivvyCaptchaLoaded() {
  if (window.SivvySaveCaptcha && typeof window.SivvySaveCaptcha.mount === "function") {
    return window.SivvySaveCaptcha;
  }

  await import(SSC_REMOTE_URL);
  return window.SivvySaveCaptcha;
}

async function mountCaptcha(containerSelector = "#ssc-captcha", publicKey = SSC_PUBLIC_KEY) {
  const captcha = await ensureSivvyCaptchaLoaded();
  if (!captcha || typeof captcha.mount !== "function") {
    throw new Error("SivvySaveCaptcha failed to load");
  }

  return captcha.mount({
    container: containerSelector,
    publicKey
  });
}

async function verifyHuman() {
  if (typeof navigator !== "undefined" && navigator.webdriver) {
    return false;
  }
  return localStorage.getItem("yt_visual_plugin_human_verified") === "true";
}

window.BotCheck = {
  publicKey: SSC_PUBLIC_KEY,
  mountCaptcha,
  verifyHuman
};

// Автоматический запуск, если на странице уже есть контейнер #ssc-captcha
if (typeof document !== "undefined" && document.querySelector("#ssc-captcha")) {
  mountCaptcha("#ssc-captcha", SSC_PUBLIC_KEY).catch((err) => {
    console.error("Captcha mount error:", err);
  });
}
