const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = __dirname;
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const js = fs.readFileSync(path.join(root, "script.js"), "utf8");
const css = fs.readFileSync(path.join(root, "style.css"), "utf8");
const audioPath = path.join(root, "assets", "yuki-ambient.mp3");
const ogPath = path.join(root, "assets", "og-jostycoon.jpg");
const backgroundPath = path.join(root, "assets", "yuki-background.jpg");

assert.match(html, /id="yukiAudio"[^>]*autoplay[^>]*loop|id="yukiAudio"[^>]*loop[^>]*autoplay/, "audio tag enables autoplay and loop");
assert.ok(fs.existsSync(audioPath) && fs.statSync(audioPath).size > 1000, "original bundled audio exists");
assert.ok(fs.existsSync(ogPath) && fs.statSync(ogPath).size > 1000, "bundled Open Graph image exists");
assert.ok(fs.existsSync(backgroundPath) && fs.statSync(backgroundPath).size > 1000, "original background image exists");
assert.match(css, /assets\/yuki-background\.jpg/, "CSS points to the original bundled background");
assert.match(html, /assets\/og-jostycoon\.jpg/, "HTML points to the actual Open Graph JPEG");
assert.match(js, /void startMusic\("page-load"\)/, "script attempts playback at page load");
assert.match(js, /document\.addEventListener\("pointerdown", handleFirstUserGesture/, "script retries on first pointer gesture");
assert.match(js, /function isMusicActuallyOn\(\)/, "speaker state is based on actual audio state");
assert.match(js, /musicToggle\.classList\.toggle\("is-on", playing\)/, "speaker ON state follows actual playback");
assert.match(js, /musicToggle\.classList\.toggle\("is-off", !playing\)/, "speaker OFF state follows actual playback");
assert.match(js, /musicToggle\.dataset\.audioState = playing \? "on" : "off"/, "DOM exposes actual audio state for debugging");
assert.match(js, /<path class="speaker-slash" d="M7 5\.5 27 26\.5" \/>/, "OFF speaker icon uses one diagonal slash");
assert.match(css, /\.speaker-icon \.speaker-slash/, "OFF slash has dedicated icon styling");
assert.match(js, /refreshApiStatus\(\)/, "frontend reads safe backend configuration status");
console.log("Passed 15 frontend, asset-reference and bundled-audio checks.");
