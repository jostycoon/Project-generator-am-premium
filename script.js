import { verifySupabaseMagicLink, signOutSupabase } from "./supabase-auth.js";

"use strict";

const $ = (selector, root = document) => root.querySelector(selector);

const TIME_ZONES = [
  { label: "WIB · Jakarta", zone: "Asia/Jakarta" },
  { label: "WITA · Makassar", zone: "Asia/Makassar" },
  { label: "WIT · Jayapura", zone: "Asia/Jayapura" },
  { label: "Singapore", zone: "Asia/Singapore" },
  { label: "Tokyo", zone: "Asia/Tokyo" },
  { label: "London", zone: "Europe/London" },
  { label: "New York", zone: "America/New_York" }
];

function formatTime(zone, date = new Date()) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(date);
}

function updateWorldClocks() {
  const cards = document.querySelectorAll(".clock-card");
  const now = new Date();

  cards.forEach((card, index) => {
    const config = TIME_ZONES[index];
    const time = card.querySelector("strong");
    const note = card.querySelector("small");
    if (!config || !time) return;

    try {
      time.textContent = formatTime(config.zone, now);
      if (note) {
        const day = new Intl.DateTimeFormat("id-ID", {
          timeZone: config.zone,
          weekday: "short",
          day: "2-digit",
          month: "short"
        }).format(now);
        note.textContent = day;
      }
    } catch {
      time.textContent = "--:--:--";
    }
  });
}

function updateLocalClock() {
  const clock = $("#localClock");
  const zoneLabel = $("#localTimeZone");
  if (!clock) return;

  const now = new Date();
  const localText = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(now);

  clock.textContent = localText;
  clock.dateTime = now.toISOString();

  if (zoneLabel) {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Waktu lokal";
    zoneLabel.textContent = zone.replaceAll("_", " ");
  }
}

function rgbToHsl(red, green, blue) {
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let hue = 0;

  if (delta !== 0) {
    if (max === r) hue = ((g - b) / delta) % 6;
    else if (max === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }

  const lightness = (max + min) / 2;
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
  return { hue, saturation, lightness };
}

function setThemeFromRgb(rgb) {
  const root = document.documentElement;
  const accent = rgb.map(value => Math.max(0, Math.min(255, Math.round(value))));
  const soft = accent.map(value => Math.round(value + (255 - value) * 0.44));
  const deep = [
    Math.round(accent[0] * 0.13),
    Math.round(accent[1] * 0.11),
    Math.round(Math.max(28, accent[2] * 0.22))
  ];

  root.style.setProperty("--theme-accent-rgb", accent.join(", "));
  root.style.setProperty("--theme-soft-rgb", soft.join(", "));
  root.style.setProperty("--theme-deep-rgb", deep.join(", "));

  const meta = $('meta[name="theme-color"]');
  if (meta) {
    const hex = deep.map(value => value.toString(16).padStart(2, "0")).join("");
    meta.content = "#" + hex;
  }
}

function applyBackgroundPalette() {
  const image = new Image();
  image.decoding = "async";
  image.src = "./assets/yuki-background.jpg";

  image.onload = () => {
    try {
      const canvas = document.createElement("canvas");
      const size = 40;
      canvas.width = size;
      canvas.height = size;

      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return;

      context.drawImage(image, 0, 0, size, size);
      const pixels = context.getImageData(0, 0, size, size).data;
      const buckets = new Map();

      for (let index = 0; index < pixels.length; index += 16) {
        const red = pixels[index];
        const green = pixels[index + 1];
        const blue = pixels[index + 2];
        const alpha = pixels[index + 3];

        if (alpha < 180) continue;

        const hsl = rgbToHsl(red, green, blue);
        if (hsl.saturation < 0.34 || hsl.lightness < 0.18 || hsl.lightness > 0.88) {
          continue;
        }

        const hueBucket = Math.round(hsl.hue / 18);
        const bucket = buckets.get(hueBucket) || {
          weight: 0,
          red: 0,
          green: 0,
          blue: 0,
          count: 0
        };

        const weight = hsl.saturation * (1 - Math.abs(hsl.lightness - 0.56) * 0.55);
        bucket.weight += weight;
        bucket.red += red * weight;
        bucket.green += green * weight;
        bucket.blue += blue * weight;
        bucket.count += 1;
        buckets.set(hueBucket, bucket);
      }

      let winner = null;
      for (const bucket of buckets.values()) {
        if (!winner || bucket.weight > winner.weight) winner = bucket;
      }

      if (!winner || winner.count < 2) return;

      setThemeFromRgb([
        winner.red / winner.weight,
        winner.green / winner.weight,
        winner.blue / winner.weight
      ]);
    } catch (error) {
      console.warn("Palette latar tidak dapat dibaca:", error);
    }
  };

  image.onerror = () => {
    setThemeFromRgb([18, 139, 255]);
  };
}

function setupRevealAnimations() {
  const elements = document.querySelectorAll("[data-reveal]");
  if (!("IntersectionObserver" in window)) {
    elements.forEach(element => element.classList.add("is-inview"));
    return;
  }

  const observer = new IntersectionObserver((entries, activeObserver) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-inview");
      activeObserver.unobserve(entry.target);
    });
  }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });

  elements.forEach((element, index) => {
    element.style.setProperty("--reveal-delay", Math.min(index % 5, 4) * 65 + "ms");
    observer.observe(element);
  });
}

async function refreshApiStatus() {
  const badge = $("#apiStatus");
  if (!badge) return;

  try {
    const response = await fetch("/api/amv2/status", { cache: "no-store" });
    const payload = await response.json();
    const ready = response.ok && payload.providerConfigured === true;

    badge.textContent = ready ? "SUPABASE AUTH: READY" : "SUPABASE AUTH: NOT READY";
    badge.dataset.state = ready ? "ready" : "error";
    badge.title = payload.message || "";
  } catch {
    badge.textContent = "SUPABASE AUTH: OFFLINE";
    badge.dataset.state = "error";
    badge.title = "Status layanan tidak dapat diperiksa.";
  }
}

function addActivity(message, state = "info") {
  const log = $("#activityLog");
  if (!log) return;

  const item = document.createElement("li");
  item.className = "activity-item is-" + state;

  const dot = document.createElement("span");
  dot.className = "activity-dot";
  dot.setAttribute("aria-hidden", "true");

  const text = document.createElement("span");
  text.className = "activity-message";
  text.textContent = message;

  const time = document.createElement("time");
  time.dateTime = new Date().toISOString();
  time.textContent = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(new Date());

  item.append(dot, text, time);
  log.appendChild(item);

  while (log.children.length > 12) {
    log.removeChild(log.firstElementChild);
  }

  log.scrollTop = log.scrollHeight;
}

function setStatus(element, message, state = "info") {
  if (!element) return;
  element.textContent = message;
  element.dataset.state = state;
}

function setWorkflowStep(step) {
  document.querySelectorAll("[data-step-indicator]").forEach(indicator => {
    const number = Number(indicator.dataset.stepIndicator);
    indicator.classList.toggle("is-active", number === step);
    indicator.classList.toggle("is-done", number < step);

    if (number === step) indicator.setAttribute("aria-current", "step");
    else indicator.removeAttribute("aria-current");
  });

  document.querySelectorAll("[data-workflow-panel]").forEach(panel => {
    panel.hidden = Number(panel.dataset.workflowPanel) !== step;
  });
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

async function postJson(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify(body),
    cache: "no-store"
  });

  let payload = {};
  try {
    payload = await response.json();
  } catch {
    throw new Error("Respons server tidak dapat dibaca.");
  }

  if (!response.ok || payload.status !== true) {
    throw new Error(payload.message || "Permintaan gagal. Coba lagi.");
  }

  return payload;
}

async function handleSend() {
  const emailInput = $("#email");
  const button = $("#sendBtn");
  const status = $("#sendStatus");
  const email = emailInput?.value.trim() || "";

  if (!isValidEmail(email)) {
    setStatus(status, "Masukkan alamat email yang valid.", "error");
    addActivity("Alamat email belum valid.", "error");
    emailInput?.focus();
    return;
  }

  button.disabled = true;
  button.textContent = "Mengirim tautan…";
  setStatus(status, "Menghubungi Supabase Auth…", "loading");
  addActivity("Mengirim permintaan tautan masuk ke Supabase Auth.");

  try {
    const result = await postJson("/api/amv2/send", { email });
    const verifyEmail = $("#verifyEmail");
    if (verifyEmail) verifyEmail.value = email;

    setStatus(
      status,
      result.message || "Periksa inbox email untuk tautan masuk.",
      "success"
    );
    addActivity("Permintaan tautan email berhasil diproses.", "success");
    setWorkflowStep(2);
    $("#magicLink")?.focus({ preventScroll: true });
  } catch (error) {
    setStatus(status, error.message || "Gagal mengirim tautan email.", "error");
    addActivity(error.message || "Pengiriman tautan gagal.", "error");
  } finally {
    button.disabled = false;
    button.innerHTML = 'Kirim tautan <span aria-hidden="true">→</span>';
  }
}

async function handleVerify() {
  const email = $("#verifyEmail")?.value.trim() || "";
  const magicLink = $("#magicLink")?.value.trim() || "";
  const button = $("#verifyBtn");
  const status = $("#verifyStatus");

  if (!isValidEmail(email)) {
    setStatus(status, "Email akun tidak valid.", "error");
    addActivity("Verifikasi dihentikan: email tidak valid.", "error");
    $("#verifyEmail")?.focus();
    return;
  }

  if (!magicLink) {
    setStatus(status, "Tempel tautan verifikasi dari email terlebih dahulu.", "error");
    addActivity("Verifikasi membutuhkan tautan email.", "error");
    $("#magicLink")?.focus();
    return;
  }

  button.disabled = true;
  button.textContent = "Memverifikasi…";
  setStatus(status, "Memeriksa token dan memulihkan sesi akun…", "loading");
  addActivity("Memeriksa tautan verifikasi Supabase.");

  try {
    const result = await verifySupabaseMagicLink(email, magicLink);
    const verifiedEmail = result.user?.email || email;

    $("#verifiedEmail").textContent = verifiedEmail;
    setStatus(
      $("#completeStatus"),
      "Sesi autentikasi berhasil dipulihkan pada browser ini.",
      "success"
    );
    setStatus(status, "Verifikasi email berhasil.", "success");
    $("#magicLink").value = "";

    addActivity("Tautan valid. Sesi akun berhasil dipulihkan.", "success");
    setWorkflowStep(3);
  } catch (error) {
    setStatus(status, error.message || "Verifikasi email gagal.", "error");
    addActivity(error.message || "Verifikasi email gagal.", "error");
  } finally {
    button.disabled = false;
    button.innerHTML = 'Verifikasi tautan <span aria-hidden="true">→</span>';
  }
}

function handleBackToEmail() {
  setWorkflowStep(1);
  addActivity("Kembali ke tahap email.");
}

async function handleNewFlow() {
  const button = $("#newFlowBtn");
  button.disabled = true;
  button.textContent = "Menutup sesi…";

  try {
    await signOutSupabase();
    addActivity("Sesi akun sebelumnya telah ditutup.", "success");
  } catch (error) {
    addActivity(error.message || "Sesi browser tidak dapat ditutup.", "error");
  } finally {
    $("#email").value = "";
    $("#verifyEmail").value = "";
    $("#magicLink").value = "";
    setStatus($("#sendStatus"), "Tautan masuk akan dikirim ke alamat email yang terdaftar.", "info");
    setStatus($("#verifyStatus"), "Tautan diperiksa terhadap project Supabase yang terhubung.", "info");
    setWorkflowStep(1);
    button.disabled = false;
    button.innerHTML = 'Mulai sesi lain <span aria-hidden="true">↗</span>';
    $("#email")?.focus({ preventScroll: true });
  }
}

/* Icon OFF tetap memakai satu garis diagonal: <path class="speaker-slash" d="M7 5.5 27 26.5" /> */
const audio = $("#yukiAudio");
const musicToggle = $("#musicToggle");

function isMusicActuallyOn() {
  return Boolean(audio && !audio.paused && !audio.ended && !audio.muted && audio.volume > 0);
}

function updateMusicState() {
  if (!musicToggle) return;

  const playing = isMusicActuallyOn();
  musicToggle.classList.toggle("is-on", playing);
  musicToggle.classList.toggle("is-off", !playing);
  musicToggle.setAttribute("aria-pressed", playing ? "true" : "false");
  musicToggle.setAttribute("aria-label", playing ? "Matikan musik" : "Nyalakan musik");
  musicToggle.title = playing ? "Matikan musik" : "Nyalakan musik";
  musicToggle.dataset.audioState = playing ? "on" : "off";

  const slash = musicToggle.querySelector(".speaker-slash");
  if (slash) slash.style.display = playing ? "none" : "";
}

async function startMusic(reason) {
  if (!audio) return false;

  try {
    audio.loop = true;
    audio.muted = false;
    await audio.play();
    updateMusicState();
    return true;
  } catch {
    updateMusicState();
    if (reason === "page-load") {
      musicToggle?.setAttribute("title", "Sentuh tombol speaker untuk menyalakan musik");
    }
    return false;
  }
}

function handleFirstUserGesture(event) {
  if (musicToggle && event?.target && (event.target === musicToggle || musicToggle.contains(event.target))) {
    return;
  }
  if (!isMusicActuallyOn()) void startMusic("first-user-gesture");
}

async function handleMusicToggle() {
  if (!audio) return;

  if (isMusicActuallyOn()) {
    audio.pause();
    updateMusicState();
    return;
  }

  await startMusic("speaker-button");
}

function setupMusic() {
  if (!audio || !musicToggle) return;

  audio.loop = true;
  audio.addEventListener("play", updateMusicState);
  audio.addEventListener("pause", updateMusicState);
  audio.addEventListener("ended", updateMusicState);
  audio.addEventListener("volumechange", updateMusicState);
  musicToggle.addEventListener("click", handleMusicToggle);
  document.addEventListener("pointerdown", handleFirstUserGesture, { passive: true });

  updateMusicState();
  void startMusic("page-load");
}

function init() {
  applyBackgroundPalette();
  setupRevealAnimations();
  updateWorldClocks();
  updateLocalClock();
  refreshApiStatus();
  setupMusic();

  setWorkflowStep(1);

  $("#sendBtn")?.addEventListener("click", handleSend);
  $("#verifyBtn")?.addEventListener("click", handleVerify);
  $("#backToEmailBtn")?.addEventListener("click", handleBackToEmail);
  $("#newFlowBtn")?.addEventListener("click", handleNewFlow);

  addActivity("Dashboard siap. Menunggu proses autentikasi.", "info");

  window.setInterval(updateWorldClocks, 1000);
  window.setInterval(updateLocalClock, 1000);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}
