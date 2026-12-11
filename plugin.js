// plugin.js
(function () {
  const STYLE_ID = "yt-visual-customizer-style";

  function applyVisualTheme() {
    if (typeof document === "undefined" || !document.head) return;

    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }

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

      /* Classic Like / Dislike button visual style (safe fix without layout bugs) */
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

      /* Keep dislike icon clearly visible */
      dislike-button-view-model button,
      ytd-toggle-button-renderer[aria-label*="Dislike" i],
      ytd-toggle-button-renderer[aria-label*="Не нравится" i] {
        opacity: 1 !important;
        visibility: visible !important;
      }
    `;

    // Обновляем textContent только если он изменился — убирает баг с лишними перерисовками
    if (style.textContent !== nextCss) {
      style.textContent = nextCss;
    }
  }

  function init() {
    if (typeof navigator !== "undefined" && navigator.webdriver) return;

    applyVisualTheme();

    let scheduled = false;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        applyVisualTheme();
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

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
