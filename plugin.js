// plugin.js
(function () {
  const STYLE_ID = "yt-visual-customizer-style";

  function applyVisualTheme() {
    if (document.getElementById(STYLE_ID)) return;

    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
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
    `;

    document.head.appendChild(style);
  }

  async function init() {
    const passed = window.BotCheck ? await window.BotCheck.verifyHuman() : true;
    if (!passed) return;

    applyVisualTheme();

    const observer = new MutationObserver(() => {
      applyVisualTheme();
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  init();
})();
