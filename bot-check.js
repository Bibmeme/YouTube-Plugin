// bot-check.js
import { FaceLandmarker, FilesetResolver } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getDatabase, ref, get, set, update, runTransaction } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js";

const SSC_PUBLIC_KEY = "ssc_pub_Kre7FvFisGUz01x7p185TFBL";
const HUMAN_VERIFIED_STORAGE_KEY = "yt_visual_plugin_human_verified";
const MONTHLY_FREE_CHECKS = 500;

const firebaseConfig = {
  apiKey: "AIzaSyBGiC1rDN75C5eBISxmCBuqa4kuqNWU_RI",
  authDomain: "sivvy-save-cloud.firebaseapp.com",
  databaseURL: "https://sivvy-save-cloud-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "sivvy-save-cloud",
  storageBucket: "sivvy-save-cloud.firebasestorage.app",
  messagingSenderId: "192412908215",
  appId: "1:192412908215:web:24cb2aeddb9dae6f702b32"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

function getCurrentMonthKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function getResetDateLabel() {
  const now = new Date();
  const nextMonthFirst = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return nextMonthFirst.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function normalizeHost(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/^www\./, "");
}

function normalizePageUrl(raw) {
  try {
    const u = new URL(String(raw || "").trim());
    const cleanPath = u.pathname.replace(/\/index\.html$/i, "/").replace(/\/+$/, "") || "/";
    return `${u.hostname.replace(/^www\./, "").toLowerCase()}${cleanPath}`;
  } catch {
    return "";
  }
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderLimitExhausted(bodyEl) {
  bodyEl.innerHTML = `
    <div style="color:#dc2626; font-size:13px; font-weight:600; line-height:1.45;">
      Упс! Проверка в настоящее время недоступна! Возвращайтесь обратно в ${getResetDateLabel()}
    </div>
  `;
}

async function appendKeyHistory(uid, publicKey, text) {
  try {
    const histRef = ref(db, `users/${uid}/keys/${publicKey}/history`);
    const snap = await get(histRef);
    const list = snap.exists() && Array.isArray(snap.val()) ? snap.val() : [];
    list.unshift({
      time: new Date().toLocaleString("ru-RU"),
      text
    });
    await set(histRef, list.slice(0, 15));
  } catch {
    // Не блокируем виджет, если у неавторизованного гостя нет прав на запись истории
  }
}

async function findKeyRecord(publicKey) {
  const usersSnap = await get(ref(db, "users"));
  if (!usersSnap.exists()) return null;

  const usersData = usersSnap.val();
  for (const [uid, userObj] of Object.entries(usersData)) {
    if (userObj && userObj.keys && userObj.keys[publicKey]) {
      return {
        uid,
        keyData: userObj.keys[publicKey],
        quota: userObj.quota || null
      };
    }
  }
  return null;
}

async function activateKeyIfInstalled(uid, publicKey, keyData) {
  const keyRef = ref(db, `users/${uid}/keys/${publicKey}`);
  if (!keyData.activatedAt || keyData.status !== "active") {
    await update(keyRef, {
      status: "active",
      protectedMode: true,
      activatedAt: Date.now()
    });
    await appendKeyHistory(uid, publicKey, `Виджет активировал ключ на странице ${window.location.href}`);
  }
  const freshSnap = await get(keyRef);
  return freshSnap.exists() ? freshSnap.val() : keyData;
}

async function ensureMonthQuota(uid, existingQuota) {
  const monthKey = getCurrentMonthKey();
  const quotaRef = ref(db, `users/${uid}/quota`);

  if (!existingQuota || existingQuota.monthKey !== monthKey) {
    const fresh = { monthKey, usedChecks: 0 };
    await set(quotaRef, fresh);
    return fresh;
  }

  return {
    monthKey,
    usedChecks: Number(existingQuota.usedChecks) || 0
  };
}

async function consumeOneCheckAfterSuccess(uid, publicKey) {
  const monthKey = getCurrentMonthKey();
  const quotaRef = ref(db, `users/${uid}/quota`);

  const txResult = await runTransaction(quotaRef, (current) => {
    if (!current || current.monthKey !== monthKey) {
      return { monthKey, usedChecks: 1 };
    }
    const used = Number(current.usedChecks) || 0;
    if (used >= MONTHLY_FREE_CHECKS) {
      return current;
    }
    return {
      monthKey,
      usedChecks: used + 1
    };
  });

  const finalQuota = txResult.snapshot.val() || { monthKey, usedChecks: 0 };
  const usedNow = Number(finalQuota.usedChecks) || 0;
  const remainingChecks = Math.max(0, MONTHLY_FREE_CHECKS - usedNow);

  const keyChecksRef = ref(db, `users/${uid}/keys/${publicKey}/checksUsed`);
  await runTransaction(keyChecksRef, (prev) => (Number(prev) || 0) + 1);

  return {
    usedChecks: usedNow,
    remainingChecks,
    exhausted: usedNow >= MONTHLY_FREE_CHECKS
  };
}

async function openFrontOrDefaultCamera() {
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "user" },
        width: { ideal: 640 },
        height: { ideal: 480 }
      },
      audio: false
    });
  } catch {
    return await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: false
    });
  }
}

window.SivvySaveCaptcha = {
  scriptUrl: import.meta.url,
  publicKey: SSC_PUBLIC_KEY,
  async mount(options = {}) {
    const container =
      typeof options.container === "string"
        ? document.querySelector(options.container)
        : options.container;
    const publicKey = String(options.publicKey || SSC_PUBLIC_KEY).trim();

    if (!container) return;

    container.innerHTML = `
      <div class="ssc-widget" style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; border: 1px solid #cbd5e1; border-radius: 14px; padding: 14px; max-width: 420px; background: #f8fafc; color: #0f172a;">
        <div class="ssc-project-prompt" style="font-size:13px; font-weight:700; margin-bottom:6px; line-height:1.35;">
          Подтвердите, что вы не бот, чтобы перейти в проект
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <span style="font-size:12px; font-weight:700; color:#0284c7;">Защищено Sivvy Save</span>
          <span style="font-size:11px; color:#64748b;">3D Face</span>
        </div>
        <div class="ssc-body">Проверка ключа и страницы...</div>
      </div>
    `;

    const promptEl = container.querySelector(".ssc-project-prompt");
    const bodyEl = container.querySelector(".ssc-body");

    if (!publicKey) {
      bodyEl.innerHTML = `<div style="color:#dc2626; font-size:13px; font-weight:600;">Missing Public Key</div>`;
      return;
    }

    let record;
    try {
      record = await findKeyRecord(publicKey);
    } catch (err) {
      bodyEl.innerHTML = `<div style="color:#dc2626; font-size:13px; font-weight:600;">Database read error: ${escapeHtml(err.message)}</div>`;
      return;
    }

    if (!record) {
      bodyEl.innerHTML = `<div style="color:#dc2626; font-size:13px; font-weight:600;">Invalid Public Key (${escapeHtml(publicKey)})</div>`;
      return;
    }

    if (record.keyData.status === "revoked" || record.keyData.status === "disabled") {
      bodyEl.innerHTML = `<div style="color:#dc2626; font-size:13px; font-weight:600;">Ключ отключён или отозван в Sivvy Save Console</div>`;
      return;
    }

    const projectName = record.keyData.projectName || "проект";
    promptEl.textContent = `Подтвердите, что вы не бот, чтобы перейти в ${projectName}`;

    const allowedDomain = normalizeHost(record.keyData.domain);
    const currentHost = normalizeHost(window.location.hostname || "localhost");
    if (allowedDomain && currentHost && allowedDomain !== currentHost && currentHost !== "localhost") {
      bodyEl.innerHTML = `<div style="color:#dc2626; font-size:13px; font-weight:600;">Domain mismatch: ожидается ${escapeHtml(allowedDomain)}, открыт ${escapeHtml(currentHost)}</div>`;
      return;
    }

    if (record.keyData.pageUrl && currentHost !== "localhost") {
      const expectedPage = normalizePageUrl(record.keyData.pageUrl);
      const currentPage = normalizePageUrl(window.location.href);
      if (expectedPage && currentPage && expectedPage !== currentPage) {
        bodyEl.innerHTML = `<div style="color:#dc2626; font-size:13px; font-weight:600;">URL mismatch: ожидается ${escapeHtml(record.keyData.pageUrl)}</div>`;
        return;
      }
    }

    try {
      record.keyData = await activateKeyIfInstalled(record.uid, publicKey, record.keyData);
    } catch (err) {
      bodyEl.innerHTML = `<div style="color:#dc2626; font-size:13px; font-weight:600;">Activation error: ${escapeHtml(err.message)}</div>`;
      return;
    }

    let quota;
    try {
      quota = await ensureMonthQuota(record.uid, record.quota);
    } catch (err) {
      bodyEl.innerHTML = `<div style="color:#dc2626; font-size:13px; font-weight:600;">Quota error: ${escapeHtml(err.message)}</div>`;
      return;
    }

    if (quota.usedChecks >= MONTHLY_FREE_CHECKS) {
      renderLimitExhausted(bodyEl);
      return;
    }

    bodyEl.innerHTML = `
      <button type="button" class="ssc-start-btn" style="width:100%; padding:11px 14px; border-radius:10px; border:1px solid #0284c7; background:#0284c7; color:#ffffff; font-weight:600; font-size:13px; cursor:pointer;">
        Verify Human (3D Camera)
      </button>
      <div class="ssc-cam-wrap" style="display:none; margin-top:12px; text-align:center;">
        <video class="ssc-video" autoplay playsinline muted style="width:180px; height:180px; border-radius:50%; object-fit:cover; transform:scaleX(-1); border:3px solid #0284c7; background:#000;"></video>
        <div class="ssc-status" style="margin-top:8px; font-size:12px; font-weight:600; color:#d97706;">Opening front camera...</div>
      </div>
      <div class="ssc-result" style="margin-top:10px; font-size:12px; font-weight:600; color:#16a34a;"></div>
    `;

    const startBtn = container.querySelector(".ssc-start-btn");
    const camWrap = container.querySelector(".ssc-cam-wrap");
    const videoEl = container.querySelector(".ssc-video");
    const statusEl = container.querySelector(".ssc-status");
    const resultEl = container.querySelector(".ssc-result");

    let landmarker = null;
    let running = false;
    let step = 0;
    let lastNose = null;
    let moved = 0;
    let lastTs = -1;

    function stopCam() {
      running = false;
      const stream = videoEl.srcObject;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        videoEl.srcObject = null;
      }
    }

    startBtn.addEventListener("click", async () => {
      const latestSnap = await get(ref(db, `users/${record.uid}/quota`));
      const latestQuota = await ensureMonthQuota(
        record.uid,
        latestSnap.exists() ? latestSnap.val() : null
      );

      if (latestQuota.usedChecks >= MONTHLY_FREE_CHECKS) {
        renderLimitExhausted(bodyEl);
        return;
      }

      camWrap.style.display = "block";
      startBtn.disabled = true;

      try {
        if (!landmarker) {
          const vision = await FilesetResolver.forVisionTasks(
            "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
          );
          landmarker = await FaceLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
              delegate: "GPU"
            },
            runningMode: "VIDEO",
            numFaces: 1
          });
        }

        const stream = await openFrontOrDefaultCamera();
        videoEl.srcObject = stream;
        await videoEl.play().catch(() => {});

        running = true;
        step = 1;
        statusEl.style.color = "#d97706";
        statusEl.textContent = "Step 1/3: Look straight into the camera";

        async function loop() {
          if (!running) return;
          const now = performance.now();
          if (videoEl.readyState >= 2 && now !== lastTs) {
            lastTs = now;
            const res = landmarker.detectForVideo(videoEl, now);
            if (res.faceLandmarks && res.faceLandmarks.length > 0) {
              const lm = res.faceLandmarks[0];
              const nose = lm[1];
              const leftCheek = lm[234];
              const rightCheek = lm[454];
              const width = Math.abs(rightCheek.x - leftCheek.x);
              const offset = width > 0 ? (nose.x - leftCheek.x) / width : 0.5;
              const depthDiff = ((leftCheek.z + rightCheek.z) / 2) - nose.z;
              const is3D = depthDiff > 0.03;

              if (lastNose !== null && Math.abs(offset - lastNose) > 0.012) moved++;
              lastNose = offset;

              if (!is3D) {
                statusEl.style.color = "#dc2626";
                statusEl.textContent = "3D face depth required";
              } else {
                statusEl.style.color = "#d97706";
                if (step === 1 && offset >= 0.40 && offset <= 0.60) {
                  step = 2;
                  moved = 0;
                  statusEl.textContent = "Step 2/3: Turn head LEFT";
                } else if (step === 2 && offset > 0.68 && moved >= 3) {
                  step = 3;
                  moved = 0;
                  statusEl.textContent = "Step 3/3: Turn head RIGHT";
                } else if (step === 3 && offset < 0.32 && moved >= 3) {
                  stopCam();
                  camWrap.style.display = "none";

                  const quotaAfter = await consumeOneCheckAfterSuccess(record.uid, publicKey);
                  const token = "ssc_tok_" + crypto.randomUUID().replace(/-/g, "");

                  try {
                    localStorage.setItem(HUMAN_VERIFIED_STORAGE_KEY, JSON.stringify({
                      ok: true,
                      ts: Date.now(),
                      token
                    }));
                  } catch {}

                  resultEl.innerHTML = `
                    <div>Verified! Token: ${token}</div>
                    <div style="color:#64748b; margin-top:4px;">Осталось проверок в этом месяце: ${quotaAfter.remainingChecks} / ${MONTHLY_FREE_CHECKS}</div>
                  `;

                  if (typeof options.onSuccess === "function") {
                    options.onSuccess(token, quotaAfter.remainingChecks);
                  }
                  return;
                }
              }
            }
          }
          if (running) requestAnimationFrame(loop);
        }

        requestAnimationFrame(loop);
      } catch {
        stopCam();
        startBtn.disabled = false;
        statusEl.style.color = "#dc2626";
        statusEl.textContent = "Camera error or permission denied";
      }
    });
  }
};

async function mountCaptcha(containerSelector = "#ssc-captcha", publicKey = SSC_PUBLIC_KEY) {
  return window.SivvySaveCaptcha.mount({
    container: containerSelector,
    publicKey
  });
}

async function verifyHuman() {
  if (typeof navigator !== "undefined" && navigator.webdriver) {
    return false;
  }
  try {
    const raw = localStorage.getItem(HUMAN_VERIFIED_STORAGE_KEY);
    if (!raw) return false;
    if (raw === "true") return true;
    const parsed = JSON.parse(raw);
    return Boolean(parsed && parsed.ok && typeof parsed.token === "string");
  } catch {
    return false;
  }
}

window.BotCheck = {
  publicKey: SSC_PUBLIC_KEY,
  mountCaptcha,
  verifyHuman
};

if (typeof document !== "undefined" && document.querySelector("#ssc-captcha")) {
  mountCaptcha("#ssc-captcha", SSC_PUBLIC_KEY).catch((err) => {
    console.error("Captcha mount error:", err);
  });
      }
