import { requestFirebaseEmailLink, completeFirebaseEmailLink, signOutFirebaseClient } from "./auth/firebase-client.js";
// Generator AM Prem Jostycoon V1.12
const emailEl = document.querySelector("#email");
const verifyEmailEl = document.querySelector("#verifyEmail");
const linkEl = document.querySelector("#magicLink");
const sendBtn = document.querySelector("#sendBtn");
const verifyBtn = document.querySelector("#verifyBtn");
const sendStatus = document.querySelector("#sendStatus");
const verifyStatus = document.querySelector("#verifyStatus");
const manualModeBtn = document.querySelector("#manualModeBtn");
const manualPanel = document.querySelector("#manualPanel");
const activityLog = document.querySelector("#autoLog");
const activityState = document.querySelector("#activityState");
const accountStateBadge = document.querySelector("#accountStateBadge");
const accountEmailNode = document.querySelector("#accountEmail");
const subscriptionStateNode = document.querySelector("#subscriptionState");
const subscriptionProviderNode = document.querySelector("#subscriptionProvider");
const subscriptionExpiryNode = document.querySelector("#subscriptionExpiry");
const accountStatusMessage = document.querySelector("#accountStatusMessage");
const refreshAccountBtn = document.querySelector("#refreshAccountBtn");
const logoutBtn = document.querySelector("#logoutBtn");


const flowStepNodes = [...document.querySelectorAll("[data-flow-step]")];
function setFlowStep(activeStep) {
  flowStepNodes.forEach((node) => {
    const step = Number(node.dataset.flowStep);
    node.classList.toggle("is-active", step === activeStep);
    node.classList.toggle("is-done", step < activeStep);
    if (step === activeStep) node.setAttribute("aria-current", "step");
    else node.removeAttribute("aria-current");
  });
}
setFlowStep(1);

function addActivity(step, message, isError = false) {
  if (!activityLog) return;
  const row = document.createElement("div");
  row.className = "log-entry";
  const marker = document.createElement("span");
  marker.className = isError ? "log-step is-error" : "log-step";
  marker.textContent = (isError ? "✕ " : "✓ ") + step.toUpperCase();
  const detail = document.createElement("span");
  detail.textContent = message;
  row.append(marker, detail);
  activityLog.appendChild(row);
  activityLog.scrollTop = activityLog.scrollHeight;
}

function setActivityState(label, isError = false) {
  if (!activityState) return;
  activityState.textContent = label;
  activityState.classList.toggle("is-error", isError);
}

function setStatusBox(node, message, state = "") {
  if (!node) return;
  node.textContent = message;
  node.classList.remove("ok", "err");
  if (state) node.classList.add(state);
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
}

function setBusy(button, busy, busyLabel) {
  if (busy) {
    button.dataset.originalLabel = button.textContent;
    button.disabled = true;
    button.textContent = busyLabel;
  } else {
    button.disabled = false;
    button.textContent = button.dataset.originalLabel || button.textContent;
  }
}

async function postJson(path, body) {
  let response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(20000)
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw new Error("Permintaan melewati batas waktu. Periksa koneksi lalu coba lagi.");
    }
    throw new Error("Tidak dapat terhubung ke server. Pastikan server lokal berjalan.");
  }

  const data = await response.json().catch(() => ({
    status: false,
    message: "Respons server bukan JSON yang valid."
  }));
  if (!response.ok || data.status !== true) {
    throw new Error(data.message || `Permintaan gagal (${response.status}).`);
  }
  return data;
}

sendBtn.addEventListener("click", async () => {
  const email = emailEl.value.trim();
  if (!validEmail(email)) {
    setStatusBox(sendStatus, "Masukkan alamat email yang valid.", "err");
    emailEl.focus();
    return;
  }

  activityLog.innerHTML = "";
  setActivityState("RUNNING");
  addActivity("init", "Menyiapkan tautan masuk untuk email yang Anda masukkan.");
  setBusy(sendBtn, true, "Mengirim...");
  setStatusBox(sendStatus, "Menghubungi Firebase Authentication...");

  try {
    await requestFirebaseEmailLink(email);
    setFlowStep(2);
    verifyEmailEl.value = email;
    addActivity("email", "Permintaan tautan masuk diterima oleh Firebase Authentication.");
    addActivity("inbox", "Buka inbox email Anda dan pilih tautan masuk dari Jostycoon.");
    setActivityState("WAITING FOR INBOX");
    setStatusBox(
      sendStatus,
      "Permintaan pengiriman berhasil. Buka email Anda untuk menyelesaikan login otomatis.",
      "ok"
    );
  } catch (error) {
    addActivity("error", error.message || "Tautan belum dapat dikirim.", true);
    setActivityState("FAILED", true);
    setStatusBox(
      sendStatus,
      error.message || "Link email belum dapat dikirim. Periksa konfigurasi Firebase.",
      "err"
    );
  } finally {
    setBusy(sendBtn, false);
  }
});

verifyBtn.addEventListener("click", async () => {
  const email = verifyEmailEl.value.trim();
  const magicLink = linkEl.value.trim();

  if (!validEmail(email)) {
    setStatusBox(verifyStatus, "Masukkan email yang menerima tautan masuk.", "err");
    verifyEmailEl.focus();
    return;
  }
  if (!magicLink) {
    setStatusBox(verifyStatus, "Tempel tautan Firebase yang diterima melalui email.", "err");
    linkEl.focus();
    return;
  }

  setBusy(verifyBtn, true, "Memeriksa...");
  setStatusBox(verifyStatus, "Memverifikasi tautan Firebase...");
  addActivity("verify", "Memvalidasi tautan dan email penerima.");

  try {
    const data = await completeFirebaseEmailLink(email, magicLink);
    setFlowStep(3);
    setStatusBox(
      verifyStatus,
      data.message || "Email berhasil diverifikasi dan sesi Jostycoon dibuat.",
      "ok"
    );
    setActivityState("ACCOUNT READY");
    addActivity("account", "Verifikasi akun berhasil. Sesi Jostycoon telah dibuat.");
    linkEl.value = "";
    await refreshAccountPanel();
  } catch (error) {
    setStatusBox(
      verifyStatus,
      error.message || "Verifikasi gagal. Periksa email dan tautan.",
      "err"
    );
    addActivity("error", error.message || "Verifikasi gagal.", true);
    setActivityState("VERIFY FAILED", true);
  } finally {
    setBusy(verifyBtn, false);
  }
});

manualModeBtn?.addEventListener("click", () => {
  const opening = manualPanel.classList.contains("is-hidden");
  manualPanel.classList.toggle("is-hidden", !opening);
  manualModeBtn.setAttribute("aria-expanded", String(opening));
  manualModeBtn.textContent = opening ? "Tutup mode manual ×" : "Buka mode manual ↗";
  if (opening) {
    const sentEmail = emailEl.value.trim();
    if (validEmail(sentEmail) && !verifyEmailEl.value.trim()) {
      verifyEmailEl.value = sentEmail;
    }
    manualPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
});

// World clocks: formatters use IANA time zones so DST rules are handled by Intl.
const clockZones = [
  { label: "WIB · Jakarta", zone: "Asia/Jakarta", city: "Indonesia Barat" },
  { label: "WITA · Makassar", zone: "Asia/Makassar", city: "Indonesia Tengah" },
  { label: "WIT · Jayapura", zone: "Asia/Jayapura", city: "Indonesia Timur" },
  { label: "Singapore", zone: "Asia/Singapore", city: "UTC+8" },
  { label: "Tokyo", zone: "Asia/Tokyo", city: "Japan Standard Time" },
  { label: "London", zone: "Europe/London", city: "United Kingdom" },
  { label: "New York", zone: "America/New_York", city: "Eastern Time" }
];

const clockGrid = document.querySelector("#clockGrid");
const clockFormatters = clockZones.map((item) => ({
  time: new Intl.DateTimeFormat("id-ID", {
    timeZone: item.zone, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  }),
  date: new Intl.DateTimeFormat("id-ID", {
    timeZone: item.zone, weekday: "short", day: "2-digit", month: "short"
  })
}));

function buildClocks() {
  clockGrid.innerHTML = "";
  clockZones.forEach((item, index) => {
    const card = document.createElement("article");
    card.className = "clock-card";
    card.dataset.reveal = "";
    const zone = document.createElement("span");
    zone.textContent = item.label;
    const time = document.createElement("strong");
    time.dataset.clockTime = String(index);
    time.textContent = "--:--:--";
    const date = document.createElement("small");
    date.dataset.clockDate = String(index);
    date.textContent = item.city;
    card.append(zone, time, date);
    clockGrid.appendChild(card);
  });
}
function updateClocks() {
  const now = new Date();
  clockFormatters.forEach((format, index) => {
    const timeNode = clockGrid.querySelector(`[data-clock-time="${index}"]`);
    const dateNode = clockGrid.querySelector(`[data-clock-date="${index}"]`);
    if (timeNode) timeNode.textContent = format.time.format(now);
    if (dateNode) dateNode.textContent = format.date.format(now);
  });
}
buildClocks();
updateClocks();
const clockTimer = window.setInterval(updateClocks, 1000);

// Scroll reveal: one shared observer, staggered children, reversible in both scroll directions.
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function setupReveal() {
  const revealItems = [...document.querySelectorAll("[data-reveal]")];
  revealItems.forEach((item, index) => {
    item.style.setProperty("--reveal-delay", `${Math.min(index % 7, 6) * 65}ms`);
  });

  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach((item) => item.classList.add("is-inview"));
    return;
  }

  // Keep the page visible by default. Enable the reveal effect only after
  // the observer is ready, and preserve visibility for content already onscreen.
  revealItems.forEach((item) => {
    const rect = item.getBoundingClientRect();
    if (rect.bottom > 0 && rect.top < window.innerHeight) {
      item.classList.add("is-inview");
    }
  });

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      entry.target.classList.toggle("is-inview", entry.isIntersecting);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -4% 0px" });

  revealItems.forEach((item) => observer.observe(item));
  document.documentElement.classList.add("reveal-active");
}
setupReveal();

// Bundled original ambient soundtrack.
// Attempt audible autoplay immediately. When the browser blocks it, retry on the
// first user gesture anywhere on the page (except the speaker button, whose own
// click handler controls the toggle). Browser policy can still require that gesture.
const musicToggle = document.querySelector("#musicToggle");
const speakerIcon = document.querySelector("#speakerIcon");
const yukiAudio = document.querySelector("#yukiAudio");
const localClock = document.querySelector("#localClock");
const localTimeZone = document.querySelector("#localTimeZone");
const apiStatus = document.querySelector("#apiStatus");

const speakerOnIcon = `<svg class="speaker-icon" viewBox="0 0 32 32" focusable="false" aria-hidden="true">
  <path d="M4.5 12v8h5.2l7.1 5.7V6.3L9.7 12H4.5Z" />
  <path d="M21 11a7 7 0 0 1 0 10" />
  <path d="M24.2 7.8a12 12 0 0 1 0 16.4" />
</svg>`;
const speakerOffIcon = `<svg class="speaker-icon" viewBox="0 0 32 32" focusable="false" aria-hidden="true">
  <path d="M4.5 12v8h5.2l7.1 5.7V6.3L9.7 12H4.5Z" />
  <path class="speaker-slash" d="M7 5.5 27 26.5" />
</svg>`;

let localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
let localClockFormatter = new Intl.DateTimeFormat("id-ID", {
  timeZone: localZone,
  hour: "2-digit", minute: "2-digit", second: "2-digit",
  hourCycle: "h23"
});

function updateLocalClock() {
  const now = new Date();
  localClock.textContent = localClockFormatter.format(now);
  localClock.dateTime = now.toISOString();
  localTimeZone.textContent = localZone;
}
function refreshLocalTimeZone() {
  const detected = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  if (detected !== localZone) {
    localZone = detected;
    localClockFormatter = new Intl.DateTimeFormat("id-ID", {
      timeZone: localZone,
      hour: "2-digit", minute: "2-digit", second: "2-digit",
      hourCycle: "h23"
    });
  }
  updateLocalClock();
}
refreshLocalTimeZone();
const localClockTimer = window.setInterval(refreshLocalTimeZone, 1000);

function isMusicActuallyOn() {
  return !yukiAudio.paused && !yukiAudio.ended && !yukiAudio.muted && yukiAudio.volume > 0;
}

function updateSpeakerState() {
  const playing = isMusicActuallyOn();
  speakerIcon.innerHTML = playing ? speakerOnIcon : speakerOffIcon;
  musicToggle.classList.toggle("is-on", playing);
  musicToggle.classList.toggle("is-off", !playing);
  musicToggle.setAttribute("aria-label", playing ? "Matikan musik" : "Nyalakan musik");
  musicToggle.setAttribute("title", playing ? "Matikan musik" : "Nyalakan musik");
  musicToggle.setAttribute("aria-pressed", String(playing));
  musicToggle.dataset.audioState = playing ? "on" : "off";
}

let musicPreference = "on";
let autoplayBlocked = false;
let firstGestureHandled = false;

async function startMusic(source = "automatic") {
  if (musicPreference !== "on" || isMusicActuallyOn()) {
    updateSpeakerState();
    return isMusicActuallyOn();
  }

  try {
    yukiAudio.muted = false;
    await yukiAudio.play();
    autoplayBlocked = false;
    updateSpeakerState();
    return true;
  } catch (error) {
    autoplayBlocked = error?.name === "NotAllowedError";
    updateSpeakerState();
    if (autoplayBlocked) {
      console.info("Browser menahan autoplay bersuara; musik akan dicoba lagi setelah interaksi pertama.");
    } else {
      console.warn(`Musik belum dapat diputar (${source}). Periksa file audio dan koneksi aset.`, error);
    }
    return false;
  }
}

function stopMusic() {
  musicPreference = "off";
  yukiAudio.pause();
  updateSpeakerState();
}

musicToggle.addEventListener("click", async () => {
  if (isMusicActuallyOn()) {
    stopMusic();
    return;
  }
  musicPreference = "on";
  await startMusic("speaker-button");
});

yukiAudio.addEventListener("play", updateSpeakerState);
yukiAudio.addEventListener("playing", updateSpeakerState);
yukiAudio.addEventListener("pause", updateSpeakerState);
yukiAudio.addEventListener("ended", updateSpeakerState);
yukiAudio.addEventListener("volumechange", updateSpeakerState);
yukiAudio.addEventListener("emptied", updateSpeakerState);
yukiAudio.addEventListener("error", () => {
  autoplayBlocked = false;
  updateSpeakerState();
  console.error("Audio ambient tidak dapat dimuat. Periksa assets/yuki-ambient.mp3.");
});

function handleFirstUserGesture(event) {
  if (firstGestureHandled) return;
  firstGestureHandled = true;
  document.removeEventListener("pointerdown", handleFirstUserGesture);
  document.removeEventListener("keydown", handleFirstUserGesture);

  // A tap directly on the speaker is handled by its click listener below.
  if (event.target instanceof Element && event.target.closest("#musicToggle")) return;
  if (musicPreference === "on" && !isMusicActuallyOn()) {
    void startMusic("first-user-gesture");
  }
}

document.addEventListener("pointerdown", handleFirstUserGesture, { passive: true });
document.addEventListener("keydown", handleFirstUserGesture);

// Try on page load. This succeeds automatically where the browser permits it.
void startMusic("page-load");

function formatAccountDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

async function refreshAccountPanel() {
  if (!accountStatusMessage) return;
  accountStatusMessage.textContent = "Memeriksa sesi akun...";
  if (refreshAccountBtn) refreshAccountBtn.disabled = true;

  try {
    const sessionResponse = await fetch("/api/amv2/session", {
      method: "GET",
      headers: { "Accept": "application/json" },
      cache: "no-store",
      credentials: "same-origin"
    });
    const sessionData = await sessionResponse.json().catch(() => ({}));

    if (sessionResponse.status === 401 || sessionData.authenticated !== true) {
      accountStateBadge.textContent = "BELUM MASUK";
      accountStateBadge.classList.remove("is-authenticated");
      accountEmailNode.textContent = "—";
      subscriptionStateNode.textContent = "Masuk diperlukan";
      subscriptionProviderNode.textContent = "—";
      subscriptionExpiryNode.textContent = "—";
      logoutBtn.disabled = true;
      accountStatusMessage.textContent = "Belum ada sesi aktif. Gunakan login cepat atau mode manual untuk masuk.";
      return;
    }
    if (!sessionResponse.ok || sessionData.status !== true || !sessionData.user) {
      throw new Error(sessionData.message || "Status sesi belum dapat diperiksa.");
    }

    accountStateBadge.textContent = "AUTHENTICATED";
    accountStateBadge.classList.add("is-authenticated");
    accountEmailNode.textContent = sessionData.user.email || "Email terverifikasi";
    logoutBtn.disabled = false;
    setFlowStep(3);
    setActivityState("ACCOUNT READY");

    const subscriptionResponse = await fetch("/api/amv2/subscription", {
      method: "GET",
      headers: { "Accept": "application/json" },
      cache: "no-store",
      credentials: "same-origin"
    });
    const subscriptionData = await subscriptionResponse.json().catch(() => ({}));

    if (subscriptionResponse.ok && subscriptionData.status === true && subscriptionData.subscription) {
      const item = subscriptionData.subscription;
      const stateLabels = {
        active: "AKTIF",
        not_verified: "BELUM DIVERIFIKASI",
        expired: "KEDALUWARSA",
        canceled: "DIBATALKAN",
        revoked: "DICABUT"
      };
      subscriptionStateNode.textContent = stateLabels[item.state] || String(item.state || "TIDAK DIKETAHUI").toUpperCase();
      subscriptionProviderNode.textContent = item.provider || "Belum tercatat";
      subscriptionExpiryNode.textContent = formatAccountDate(item.expiresAt);
      accountStatusMessage.textContent = item.active
        ? "Sesi akun aktif. Status langganan cocok dengan entitlement yang tercatat."
        : "Sesi akun aktif. Belum ada entitlement langganan aktif yang terverifikasi pada database.";
    } else {
      subscriptionStateNode.textContent = "TIDAK TERSEDIA";
      subscriptionProviderNode.textContent = "—";
      subscriptionExpiryNode.textContent = "—";
      accountStatusMessage.textContent = "Akun berhasil masuk, tetapi status langganan belum dapat diperiksa.";
    }
  } catch (error) {
    accountStatusMessage.textContent = error.message || "Status akun belum dapat dimuat.";
  } finally {
    if (refreshAccountBtn) refreshAccountBtn.disabled = false;
  }
}

refreshAccountBtn?.addEventListener("click", refreshAccountPanel);

logoutBtn?.addEventListener("click", async () => {
  logoutBtn.disabled = true;
  logoutBtn.textContent = "Keluar...";
  accountStatusMessage.textContent = "Mengakhiri sesi Jostycoon...";
  try {
    const response = await fetch("/api/amv2/logout", {
      method: "POST",
      headers: { "Accept": "application/json" },
      cache: "no-store",
      credentials: "same-origin"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.status !== true) {
      throw new Error(data.message || "Sesi belum dapat diakhiri.");
    }
    try { await signOutFirebaseClient(); } catch (_) {}
    setFlowStep(1);
    setActivityState("READY");
    addActivity("logout", "Sesi akun telah diakhiri.");
    await refreshAccountPanel();
    accountStatusMessage.textContent = "Anda telah keluar dari akun Jostycoon.";
  } catch (error) {
    accountStatusMessage.textContent = error.message || "Logout gagal. Coba lagi.";
    logoutBtn.disabled = false;
  } finally {
    logoutBtn.textContent = "Keluar akun";
  }
});

async function refreshApiStatus() {
  if (!apiStatus) return;
  try {
    const response = await fetch("/api/amv2/status", {
      method: "GET",
      headers: { "Accept": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000)
    });
    const data = await response.json();
    if (!response.ok || data.status !== true) throw new Error("Status API tidak tersedia.");
    if (data.providerConfigured) {
      apiStatus.textContent = "FIREBASE + NEON: READY";
      apiStatus.title = "Firebase Authentication dan sesi database Neon terkonfigurasi.";
    } else if (data.firebaseWebConfigured || data.firebaseAdminConfigured ||
               data.databaseConfigured || data.appConfigured || data.secretConfigured) {
      apiStatus.textContent = "FIREBASE + NEON: PARTIAL";
      apiStatus.title = "Sebagian konfigurasi Firebase atau Neon belum lengkap.";
    } else {
      apiStatus.textContent = "FIREBASE + NEON: SETUP";
      apiStatus.title = "Lengkapi Firebase Web, Firebase Admin, DATABASE_URL, APP_BASE_URL, dan AUTH_TOKEN_SECRET di Vercel.";
    }
  } catch (_) {
    apiStatus.textContent = "AUTH STATUS: UNKNOWN";
    apiStatus.title = "Tidak dapat membaca status konfigurasi autentikasi.";
  }
}
void refreshApiStatus();
void refreshAccountPanel();

window.addEventListener("pageshow", () => {
  if (musicPreference === "on" && !isMusicActuallyOn()) {
    void startMusic("pageshow");
  }
});

window.addEventListener("pagehide", () => {
  window.clearInterval(clockTimer);
  window.clearInterval(localClockTimer);
  yukiAudio.pause();
});
