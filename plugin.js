// plugin.js
(function () {
  const STYLE_ID = "yt-visual-customizer-style";
  const STORAGE_KEY = "yt_classic_like_dislike_enabled";
  const DEFAULT_CLASSIC_ENABLED = true;

  function getClassicEnabled(callback) {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.get({ [STORAGE_KEY]: DEFAULT_CLASSIC_ENABLED }, (res) => {
        callback(Boolean(res[STORAGE_KEY]));
      });
      return;
    }

    const saved = localStorage.getItem(STORAGE_KEY);
    callback(saved === null ? DEFAULT_CLASSIC_ENABLED : saved === "true");
  }

  function setClassicEnabled(enabled, callback) {
    const value = Boolean(enabled);
    localStorage.setItem(STORAGE_KEY, String(value));

    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.set({ [STORAGE_KEY]: value }, () => {
        applyVisualTheme(value);
        if (typeof callback === "function") callback(value);
      });
      return;
    }

    applyVisualTheme(value);
    if (typeof callback === "function") callback(value);
  }

  function applyVisualTheme(classicEnabled) {
    if (typeof document === "undefined" || !document.head) return;

    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }

    const classicLikeDislikeCss = classicEnabled
      ? `
      segmented-like-dislike-button-view-model .yt-spec-button-shape-next--segmented-buttons-left,
      ytd-toggle-button-renderer.style-text {
        border-radius: 8px 0 0 8px !important;
      }

      segmented-like-dislike-button-view-model .yt-spec-button-shape-next--segmented-buttons-right {
        border-radius: 0 8px 8px 0 !important;
      }

      segmented-like-dislike-button-view-model button[aria-pressed="true"],
      ytd-toggle-button-renderer[aria-pressed="true"] {
        background-color: rgba(255, 255, 255, 0.16) !important;
        color: #ffffff !important;
      }

      dislike-button-view-model button,
      ytd-toggle-button-renderer[aria-label*="Dislike" i],
      ytd-toggle-button-renderer[aria-label*="Не нравится" i] {
        opacity: 1 !important;
        visibility: visible !important;
      }
    `
      : "";

    const nextCss = `
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

      ytd-app,
      ytd-app * {
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif !important;
      }

      ytd-rich-grid-media #video-title,
      ytd-compact-video-renderer #video-title {
        letter-spacing: -0.01em;
      }

      ytd-thumbnail,
      ytd-thumbnail img {
        border-radius: 12px !important;
      }

      ${classicLikeDislikeCss}
    `;

    if (style.textContent !== nextCss) {
      style.textContent = nextCss;
    }
  }

  function init() {
    getClassicEnabled((enabled) => {
      applyVisualTheme(enabled);
    });

    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === "sync" && changes[STORAGE_KEY]) {
          applyVisualTheme(Boolean(changes[STORAGE_KEY].newValue));
        }
      });
    }

    let scheduled = false;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        getClassicEnabled((enabled) => {
          applyVisualTheme(enabled);
        });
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
    getClassicEnabled,
    setClassicEnabled
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
