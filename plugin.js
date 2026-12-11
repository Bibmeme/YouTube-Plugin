// plugin.js
(function () {
  const STYLE_ID = "yt-visual-customizer-style";
  const CLASSIC_KEY = "yt_classic_like_dislike_enabled";
  const GOOGLE_SANS_KEY = "yt_google_sans_enabled";

  const DEFAULT_CLASSIC_ENABLED = true;
  const DEFAULT_GOOGLE_SANS_ENABLED = true;

  function isYouTubePage() {
    return typeof location !== "undefined" && /(^|\.)youtube\.com$/i.test(location.hostname);
  }

  function getSettings(callback) {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.get(
        {
          [CLASSIC_KEY]: DEFAULT_CLASSIC_ENABLED,
          [GOOGLE_SANS_KEY]: DEFAULT_GOOGLE_SANS_ENABLED
        },
        (res) => {
          callback({
            classicEnabled: Boolean(res[CLASSIC_KEY]),
            googleSansEnabled: Boolean(res[GOOGLE_SANS_KEY])
          });
        }
      );
      return;
    }

    const savedClassic = localStorage.getItem(CLASSIC_KEY);
    const savedFont = localStorage.getItem(GOOGLE_SANS_KEY);

    callback({
      classicEnabled:
        savedClassic === null ? DEFAULT_CLASSIC_ENABLED : savedClassic === "true",
      googleSansEnabled:
        savedFont === null ? DEFAULT_GOOGLE_SANS_ENABLED : savedFont === "true"
    });
  }

  function setClassicEnabled(enabled, callback) {
    const value = Boolean(enabled);
    localStorage.setItem(CLASSIC_KEY, String(value));

    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.set({ [CLASSIC_KEY]: value }, () => {
        getSettings(applyAll);
        if (typeof callback === "function") callback(value);
      });
      return;
    }

    getSettings(applyAll);
    if (typeof callback === "function") callback(value);
  }

  function setGoogleSansEnabled(enabled, callback) {
    const value = Boolean(enabled);
    localStorage.setItem(GOOGLE_SANS_KEY, String(value));

    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.set({ [GOOGLE_SANS_KEY]: value }, () => {
        getSettings(applyAll);
        if (typeof callback === "function") callback(value);
      });
      return;
    }

    getSettings(applyAll);
    if (typeof callback === "function") callback(value);
  }

  function applyVisualTheme({ classicEnabled, googleSansEnabled }) {
    if (typeof document === "undefined" || !document.head) return;

    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }

    const fontCss = googleSansEnabled
      ? `
      @import url('https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap');

      body,
      ytd-app,
      ytd-app * {
        font-family: 'Google Sans', 'Google Sans Flex', 'Inter', sans-serif !important;
      }
    `
      : "";

    const classicCss = classicEnabled
      ? `
      .yt-classic-rating-group {
        display: inline-flex !important;
        align-items: center !important;
        gap: 6px !important;
        padding: 3px 6px !important;
        border-radius: 6px !important;
        background: rgba(255, 255, 255, 0.06) !important;
        border: 1px solid rgba(255, 255, 255, 0.16) !important;
      }

      .yt-classic-rating-btn {
        border-radius: 4px !important;
        border: 1px solid rgba(255, 255, 255, 0.14) !important;
      }
    `
      : "";

    const nextCss = `
      ${fontCss}

      ytd-thumbnail,
      ytd-thumbnail img {
        border-radius: 12px !important;
      }

      ${classicCss}
    `;

    if (style.textContent !== nextCss) {
      style.textContent = nextCss;
    }
  }

  function styleRatingButtons({ classicEnabled }) {
    if (!isYouTubePage()) return;

    const containers = document.querySelectorAll(
      "ytd-segmented-like-dislike-button-renderer, segmented-like-dislike-button-view-model, #top-level-buttons-computed"
    );

    containers.forEach((container) => {
      const buttons = container.querySelectorAll("button");
      if (buttons.length < 2) return;

      const likeBtn = buttons[0];
      const dislikeBtn = buttons[1];
      const group =
        likeBtn.closest(
          "ytd-segmented-like-dislike-button-renderer, segmented-like-dislike-button-view-model"
        ) || container;

      if (classicEnabled) {
        group.classList.add("yt-classic-rating-group");
        likeBtn.classList.add("yt-classic-rating-btn");
        dislikeBtn.classList.add("yt-classic-rating-btn");
      } else {
        group.classList.remove("yt-classic-rating-group");
        likeBtn.classList.remove("yt-classic-rating-btn");
        dislikeBtn.classList.remove("yt-classic-rating-btn");
      }
    });
  }

  function applyAll(settings) {
    applyVisualTheme(settings);
    styleRatingButtons(settings);
  }

  function init() {
    getSettings(applyAll);

    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === "sync" && (changes[CLASSIC_KEY] || changes[GOOGLE_SANS_KEY])) {
          getSettings(applyAll);
        }
      });
    }

    if (!isYouTubePage()) return;

    let scheduled = false;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        getSettings(applyAll);
      });
    });

    const target = document.body || document.documentElement;
    if (target) {
      observer.observe(target, {
        childList: true,
        subtree: true
      });
    }
  }

  window.YTVisualPlugin = {
    getSettings,
    setClassicEnabled,
    setGoogleSansEnabled
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
        
