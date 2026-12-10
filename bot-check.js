// bot-check.js
// Local human verification helper for the YouTube Visual Plugin.

function verifyHuman() {
  return new Promise((resolve) => {
    const hasEnvironment =
      typeof navigator !== "undefined" &&
      typeof document !== "undefined" &&
      !navigator.webdriver;

    setTimeout(() => {
      resolve(Boolean(hasEnvironment));
    }, 300);
  });
}

window.BotCheck = {
  verifyHuman
};
