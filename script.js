// Generator AM Prem Jostycoon V1.12 — alight-motion-direct edition
const emailEl = document.querySelector("#email");
const verifyEmailEl = document.querySelector("#verifyEmail");
const linkEl = document.querySelector("#magicLink");
const sendBtn = document.querySelector("#sendBtn");
const verifyBtn = document.querySelector("#verifyBtn");
const sendStatus = document.querySelector("#sendStatus");
const verifyStatus = document.querySelector("#verifyStatus");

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
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(30000)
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

// ---------- Kirim Magic Link ----------
sendBtn.addEventListener("click", async () => {
  const email = emailEl.value.trim();
  if (!validEmail(email)) {
    sendStatus.textContent = "Masukkan alamat email yang valid.";
    emailEl.focus();
    return;
  }

  setBusy(sendBtn, true, "Mengirim...");
  sendStatus.textContent = "Menghubungi layanan autentikasi...";

  try {
    const data = await postJson("/api/amv2/send", { email });
    verifyEmailEl.value = email;
    sendStatus.textContent = `${data.message || "Permintaan berhasil diproses."} Silakan cek inbox dan folder spam, lalu tempel magic link pada bagian verifikasi.`;
  } catch (error) {
    sendStatus.textContent = error.message || "Pengiriman gagal. Coba lagi.";
  } finally {
    setBusy(sendBtn, false);
  }
});

// ---------- Verifikasi Magic Link (Versi Baru: Direct Alight Motion) ----------
verifyBtn.addEventListener("click", async () => {
  const email = verifyEmailEl.value.trim();
  const magicLink = linkEl.value.trim();

  if (!validEmail(email)) {
    verifyStatus.textContent = "Masukkan email yang menerima magic link.";
    verifyEmailEl.focus();
    return;
  }
  if (!magicLink) {
    verifyStatus.textContent = "Tempel magic link lengkap terlebih dahulu.";
    linkEl.focus();
    return;
  }

  setBusy(verifyBtn, true, "Memeriksa...");
  verifyStatus.textContent = "Memeriksa autentikasi...";

  try {
    const data = await postJson("/api/amv2/verif", { email, magicLink });

    // Tampilkan hasil aktivasi
    const info = data.data || {};
    verifyStatus.textContent =
      data.message ||
      "Premium Alight Motion berhasil diaktifkan!";

    if (info.uid) {
      verifyStatus.textContent += ` UID: ${info.uid}`;
    }
    if (info.validUntil) {
      verifyStatus.textContent += ` (Berlaku hingga: ${info.validUntil})`;
    }

    linkEl.value = "";
  } catch (error) {
    verifyStatus.textContent =
      error.message || "Verifikasi gagal. Periksa email dan magic link.";
  } finally {
    setBusy(verifyBtn, false);
  }
});

// ---------- World Clocks ----------
const clockTargets = [
  { id: "clock-jakarta", timezone: "Asia/Jakarta" },
  { id: "clock-makassar", timezone: "Asia/Makassar" },
  { id: "clock-jayapura", timezone: "Asia/Jayapura" },
  { id: "clock-singapore", timezone: "Asia/Singapore" },
  { id: "clock-tokyo", timezone: "Asia/Tokyo" },
  { id: "clock-london", timezone: "Europe/London" },
  { id: "clock-newyork", timezone: "America/New_York" }
];

function updateClocks() {
  const now = new Date();
  for (const clock of clockTargets) {
    const el = document.getElementById(clock.id);
    if (!el) continue;
    try {
      el.textContent = new Intl.DateTimeFormat("id-ID", {
        timeZone: clock.timezone,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      }).format(now);
    } catch (_) {
      el.textContent = "--:--:--";
    }
  }
}

updateClocks();
setInterval(updateClocks, 1000);

// ---------- Local Clock Footer ----------
function updateLocalClock() {
  const el = document.getElementById("localClock");
  if (!el) return;
  const now = new Date();
  el.textContent = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(now) + " Waktu lokal";
}

updateLocalClock();
setInterval(updateLocalClock, 1000);

// ---------- Cek Status API (Dinamis) ----------
(async function checkApiStatus() {
  const badge = document.getElementById("apiStatusBadge");
  if (!badge) return;

  try {
    const res = await fetch("/api/amv2/status", { cache: "no-store" });
    const data = await res.json();

    if (data.status && data.providerConfigured) {
      badge.textContent = "ALIGHT MOTION DIRECT: READY";
      badge.classList.add("status-ready");
    } else {
      badge.textContent = "BACKEND BELUM SIAP";
      badge.classList.add("status-error");
    }
  } catch (_) {
    badge.textContent = "BACKEND OFFLINE";
    badge.classList.add("status-error");
  }
})();

// ---------- Audio & Speaker Control ----------
const audio = document.getElementById("ambientAudio");
const speakerBtn = document.getElementById("speakerBtn");

if (audio && speakerBtn) {
  audio.loop = true;
  audio.volume = 0.5;

  speakerBtn.addEventListener("click", () => {
    if (audio.paused) {
      audio.play().catch(() => {});
      speakerBtn.classList.add("speaker-on");
      speakerBtn.classList.remove("speaker-off");
    } else {
      audio.pause();
      speakerBtn.classList.add("speaker-off");
      speakerBtn.classList.remove("speaker-on");
    }
  });
}
