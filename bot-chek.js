// bot-check.js
// Local human verification helper for the YouTube Visual Plugin.

function verifyHuman() {
  return new Promise((resolve) => {
    const hasInputSupport =
      typeof navigator !== "undefined" &&
      typeof document !== "undefined" &&
      !navigator.webdriver;

    setTimeout(() => {
      resolve(Boolean(hasInputSupport));
    }, 350);
  });
}

window.BotCheck = {
  verifyHuman
};
