(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);

  // ---------- 1. Tampilkan elemen .reveal tanpa ubah desain ----------
  function ensureVisible() {
    document.querySelectorAll(".reveal").forEach((el) => {
      el.classList.add("visible", "is-visible", "show", "active", "in-view");
      if (getComputedStyle(el).opacity === "0") {
        el.style.opacity = "1";
        el.style.transform = "none";
      }
    });
  }

  // ---------- 2. Jam dunia (aman untuk kartu hardcoded, tanpa hapus HTML) ----------
  const TZ_MAP = [
    { match: ["wib", "jakarta"], tz: "Asia/Jakarta" },
    { match: ["wita", "makassar"], tz: "Asia/Makassar" },
    { match: ["wit", "jayapura"], tz: "Asia/Jayapura" },
    { match: ["singapore"], tz: "Asia/Singapore" },
    { match: ["tokyo"], tz: "Asia/Tokyo" },
    { match: ["london"], tz: "Europe/London" },
    { match: ["new york", "newyork"], tz: "America/New_York" }
  ];

  function updateWorldClocks() {
    const cards = document.querySelectorAll(".clock-card");
    const now = new Date();

    cards.forEach((card) => {
      const labelEl = card.querySelector(".clock-label, .clock-name, h3, span");
      const label = labelEl ? labelEl.textContent.toLowerCase() : "";

      let tz = "UTC";
      for (const item of TZ_MAP) {
        if (item.match.some((m) => label.includes(m))) {
          tz = item.tz;
          break;
        }
      }

      // cari elemen waktu & sub di dalam kartu
      const timeEl =
        card.querySelector(".clock-time, .time") ||
        Array.from(card.querySelectorAll("span, div, strong")).find((el) =>
          /--:--:--|Memuat waktu/i.test(el.textContent) &&
          !el.textContent.includes("WIB") &&
          !el.textContent.includes("WITA") &&
          !el.textContent.includes("WIT")
        );

      if (!timeEl) return;

      try {
        const formatted = new Intl.DateTimeFormat("id-ID", {
          timeZone: tz,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false
        }).format(now);

        // Ganti hanya teks jam, jangan hapus struktur
        if (timeEl.children.length === 0) {
          timeEl.textContent = formatted;
        } else {
          const target = timeEl.querySelector(".clock-time, .time") || timeEl;
          if (target.children.length === 0) target.textContent = formatted;
        }
      } catch (_) {}
    });
  }

  // ---------- 3. Jam lokal bawah (tidak dobel "Waktu lokal") ----------
  function updateLocalClock() {
    const now = new Date();
    let timeStr = "--.--.--";
    try {
      timeStr = new Intl.DateTimeFormat("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      })
        .format(now)
        .replace(/:/g, ".");
    } catch (_) {}

    // Cari elemen yang mengandung pola jam + "Waktu lokal"
    const candidates = Array.from(document.querySelectorAll("span, div, p, button")).filter(
      (el) => el.children.length === 0 && /Waktu lokal|--\.--\.--/i.test(el.textContent)
    );

    candidates.forEach((el) => {
      el.textContent = el.textContent.replace(
        /--[.:]--[.:]--|\d{2}[.:]\d{2}[.:]\d{2}/,
        timeStr
      );
    });
  }

  // ---------- 4. Badge status (teks saja, tanpa ubah layout) ----------
  async function updateBadge() {
    const badge = Array.from(document.querySelectorAll("span, div, p")).find(
      (el) =>
        el.children.length === 0 &&
        /SUPABASE AUTH|ALIGHT MOTION DIRECT|MEMERIKSA/i.test(el.textContent)
    );
    if (!badge) return;

    try {
      const res = await fetch("/api/amv2/status", { cache: "no-store" });
      const data = await res.json();
      if (data && data.providerConfigured) {
        badge.textContent = "ALIGHT MOTION DIRECT: READY";
      } else {
        badge.textContent = "AM DIRECT: NOT READY";
      }
    } catch (_) {
      badge.textContent = "AM DIRECT: OFFLINE";
    }
  }

  // ---------- 5. API helper ----------
  async function postJson(url, body) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      cache: "no-store"
    });
    let data = {};
    try { data = await res.json(); } catch (_) {}
    if (!res.ok || data.status !== true) {
      throw new Error(data.message || `Gagal (${res.status})`);
    }
    return data;
  }

  function setText(el, text) {
    if (el) el.textContent = text;
  }

  // ---------- 6. Kirim & Verifikasi (Alight Motion Direct) ----------
  async function handleSend() {
    const emailEl = $("#email") || document.querySelector("input[type='email']");
    const btn =
      $("#sendBtn") ||
      Array.from(document.querySelectorAll("button")).find((b) =>
        /kirim link/i.test(b.textContent)
      );
    const statusEl =
      $("#sendStatus") ||
      Array.from(document.querySelectorAll("div, p")).find((el) =>
        /Magic link|Masukkan email|Silakan cek inbox/i.test(el.textContent)
      );

    const email = emailEl ? emailEl.value.trim() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setText(statusEl, "Masukkan email yang valid.");
      return;
    }

    if (btn) {
      btn.dataset.old = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Mengirim...";
    }

    try {
      const data = await postJson("/api/amv2/send", { email });
      const verifyEmail = $("#verifyEmail");
      if (verifyEmail && !verifyEmail.value.trim()) verifyEmail.value = email;
      setText(
        statusEl,
        data.message ||
          "Magic link berhasil dikirim. Cek inbox dan folder spam, lalu tempel link pada bagian verifikasi."
      );
    } catch (err) {
      setText(statusEl, err.message || "Gagal mengirim magic link.");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = btn.dataset.old || "Kirim link →";
      }
    }
  }

  async function handleVerify() {
    const emailEl =
      $("#verifyEmail") ||
      document.querySelectorAll("input[type='email']")[1] ||
      document.querySelector("input[type='email']");
    const linkEl =
      $("#magicLink") ||
      Array.from(document.querySelectorAll("input, textarea")).find((el) =>
        /link|tautan/i.test(el.placeholder || "")
      );
    const btn =
      $("#verifyBtn") ||
      Array.from(document.querySelectorAll("button")).find((b) =>
        /verifikasi|verify/i.test(b.textContent)
      );
    const statusEl =
      $("#verifyStatus") ||
      Array.from(document.querySelectorAll("div, p")).find((el) =>
        /Hasil akun|Verifikasi|Premium/i.test(el.textContent) &&
        !/Buka tautan/i.test(el.textContent)
      );

    const email = emailEl ? emailEl.value.trim() : "";
    const magicLink = linkEl ? linkEl.value.trim() : "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setText(statusEl, "Email penerima tidak valid.");
      return;
    }
    if (!magicLink) {
      setText(statusEl, "Tempel link verifikasi terlebih dahulu.");
      return;
    }

    if (btn) {
      btn.dataset.old = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Memverifikasi...";
    }

    try {
      const data = await postJson("/api/amv2/verif", { email, magicLink });
      const info = data.data || {};
      let msg = data.message || "Premium Alight Motion berhasil diaktifkan!";
      if (info.uid) msg += ` UID: ${info.uid}`;
      if (info.validUntil) msg += ` (Aktif s/d ${info.validUntil})`;
      setText(statusEl, msg);
      if (linkEl) linkEl.value = "";
    } catch (err) {
      setText(statusEl, err.message || "Verifikasi gagal.");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = btn.dataset.old || "Verifikasi link →";
      }
    }
  }

  // ---------- 7. Speaker: JANGAN UBAH ICON / EMOJI ----------
  function setupAudio() {
    const btn = document.querySelector("#speakerBtn, .speaker-btn, [aria-label*='speaker' i], [aria-label*='suara' i]");
    const audio = document.querySelector("#ambientAudio, audio");
    if (!btn) return;

    // Pastikan icon asli (SVG) tidak tergantikan
    btn.addEventListener("click", () => {
      if (!audio || !audio.src) {
        btn.classList.toggle("muted");
        return;
      }
      if (audio.paused) {
        audio.play().then(() => {
          btn.classList.remove("muted", "is-muted", "speaker-off");
          btn.classList.add("active", "speaker-on");
        }).catch(() => {});
      } else {
        audio.pause();
        btn.classList.add("muted", "is-muted", "speaker-off");
        btn.classList.remove("active", "speaker-on");
      }
    });
  }

  // ---------- 8. Init ----------
  function init() {
    const sendBtn =
      $("#sendBtn") ||
      Array.from(document.querySelectorAll("button")).find((b) =>
        /kirim link/i.test(b.textContent)
      );
    const verifyBtn =
      $("#verifyBtn") ||
      Array.from(document.querySelectorAll("button")).find((b) =>
        /verifikasi/i.test(b.textContent)
      );

    if (sendBtn) sendBtn.addEventListener("click", handleSend);
    if (verifyBtn) verifyBtn.addEventListener("click", handleVerify);

    setupAudio();
    ensureVisible();
    updateWorldClocks();
    updateLocalClock();
    updateBadge();

    setInterval(updateWorldClocks, 1000);
    setInterval(updateLocalClock, 1000);
    setTimeout(ensureVisible, 400);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
