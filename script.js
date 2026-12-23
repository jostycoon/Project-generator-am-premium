(function () {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);

  const TIME_ZONES = [
    { zone: "Asia/Jakarta" },
    { zone: "Asia/Makassar" },
    { zone: "Asia/Jayapura" },
    { zone: "Asia/Singapore" },
    { zone: "Asia/Tokyo" },
    { zone: "Europe/London" },
    { zone: "America/New_York" }
  ];

  function formatTime(zone, date) {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: zone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).format(date || new Date());
  }

  function updateWorldClocks() {
    const cards = document.querySelectorAll(".clock-card");
    const now = new Date();

    cards.forEach((card, index) => {
      const timeElement = $("strong", card);
      const dateElement = $("small", card);
      const config = TIME_ZONES[index];

      if (!config || !timeElement) return;

      try {
        timeElement.textContent = formatTime(config.zone, now);
        if (dateElement) {
          dateElement.textContent = new Intl.DateTimeFormat("id-ID", {
            timeZone: config.zone,
            weekday: "short",
            day: "2-digit",
            month: "short"
          }).format(now);
        }
      } catch (_) {
        timeElement.textContent = "--:--:--";
      }
    });
  }

  function updateLocalClock() {
    const clock = $("#localClock");
    const zoneLabel = $("#localTimeZone");
    if (!clock) return;

    const now = new Date();
    clock.textContent = new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).format(now);
    clock.dateTime = now.toISOString();

    if (zoneLabel) {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Waktu lokal";
      zoneLabel.textContent = zone.replace(/_/g, " ");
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

    const themeColor = $('meta[name="theme-color"]');
    if (themeColor) {
      themeColor.content = "#" + deep
        .map(value => value.toString(16).padStart(2, "0"))
        .join("");
    }
  }

  function applyBackgroundPalette() {
    const image = new Image();
    image.decoding = "async";
    image.src = "./assets/yuki-background.jpg";

    image.onload = function () {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 40;
        canvas.height = 40;

        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return;

        context.drawImage(image, 0, 0, 40, 40);
        const pixels = context.getImageData(0, 0, 40, 40).data;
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

        if (!winner || winner.count < 2) {
          setThemeFromRgb([18, 139, 255]);
          return;
        }

        setThemeFromRgb([
          winner.red / winner.weight,
          winner.green / winner.weight,
          winner.blue / winner.weight
        ]);
      } catch (_) {
        setThemeFromRgb([18, 139, 255]);
      }
    };

    image.onerror = function () {
      setThemeFromRgb([18, 139, 255]);
    };
  }

  function setupRevealAnimations() {
    const elements = document.querySelectorAll("[data-reveal]");

    if (!("IntersectionObserver" in window)) {
      elements.forEach(element => element.classList.add("is-inview"));
      return;
    }

    const observer = new IntersectionObserver(function (entries, activeObserver) {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-inview");
        activeObserver.unobserve(entry.target);
      });
    }, {
      threshold: 0.08,
      rootMargin: "0px 0px -24px 0px"
    });

    elements.forEach((element, index) => {
      element.style.setProperty("--reveal-delay", Math.min(index % 5, 4) * 65 + "ms");
      observer.observe(element);
    });
  }

  const audio = $("#yukiAudio");
  const musicToggle = $("#musicToggle");

  function isMusicActuallyOn() {
    return Boolean(
      audio &&
      !audio.paused &&
      !audio.ended &&
      !audio.muted &&
      audio.volume > 0
    );
  }

  function updateMusicState() {
    if (!musicToggle || !audio) return;

    const playing = isMusicActuallyOn();
    musicToggle.classList.toggle("is-on", playing);
    musicToggle.classList.toggle("is-off", !playing);
    musicToggle.setAttribute("aria-pressed", playing ? "true" : "false");
    musicToggle.setAttribute("aria-label", playing ? "Matikan musik" : "Nyalakan musik");
    musicToggle.title = playing ? "Matikan musik" : "Nyalakan musik";
    musicToggle.dataset.audioState = playing ? "on" : "off";

    const slash = $(".speaker-slash", musicToggle);
    if (slash) slash.style.display = playing ? "none" : "";
  }

  async function startMusic() {
    if (!audio) return false;

    try {
      audio.loop = true;
      audio.muted = false;
      await audio.play();
      updateMusicState();
      return true;
    } catch (_) {
      // Browser may block autoplay with sound. The speaker button remains
      // available as an explicit, user-initiated play control.
      updateMusicState();
      return false;
    }
  }

  function setupMusic() {
    if (!audio || !musicToggle) return;

    audio.loop = true;
    audio.autoplay = true;

    audio.addEventListener("play", updateMusicState);
    audio.addEventListener("pause", updateMusicState);
    audio.addEventListener("ended", updateMusicState);
    audio.addEventListener("volumechange", updateMusicState);

    // Only the speaker button controls playback after the initial autoplay
    // attempt. Other page buttons must never restart music after it is paused.
    musicToggle.addEventListener("click", async function () {
      if (isMusicActuallyOn()) {
        audio.pause();
        updateMusicState();
        return;
      }

      await startMusic();
    });

    updateMusicState();

    // One autoplay attempt per page visit. A reload or a new visit initializes
    // the audio again; clicking other buttons during this visit does not retry.
    void startMusic();

    // A page restored from the browser's back/forward cache is a new return
    // to this page, so it may try autoplay again.
    window.addEventListener("pageshow", function (event) {
      if (event.persisted) void startMusic();
    });
  }

  function init() {
    applyBackgroundPalette();
    setupRevealAnimations();
    updateWorldClocks();
    updateLocalClock();
    setupMusic();

    window.setInterval(updateWorldClocks, 1000);
    window.setInterval(updateLocalClock, 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
