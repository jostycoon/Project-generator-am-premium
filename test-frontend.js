const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const root=__dirname,html=fs.readFileSync(path.join(root,"index.html"),"utf8");
const js=fs.readFileSync(path.join(root,"script.js"),"utf8");
const callback=fs.readFileSync(path.join(root,"auth","callback.js"),"utf8");
const firebaseClient=fs.readFileSync(path.join(root,"auth","firebase-client.js"),"utf8");
const css=fs.readFileSync(path.join(root,"style.css"),"utf8");
for(const asset of ["assets/yuki-ambient.mp3","assets/og-jostycoon.jpg","assets/yuki-background.jpg"])
  assert.ok(fs.existsSync(path.join(root,asset)) && fs.statSync(path.join(root,asset)).size>1000,"asset exists: "+asset);
assert.match(css,/assets\/yuki-background\.jpg/);
assert.match(html,/id="yukiAudio"[^>]*autoplay[^>]*loop|id="yukiAudio"[^>]*loop[^>]*autoplay/);
assert.match(js,/requestFirebaseEmailLink\(email\)/);
assert.match(firebaseClient,/\/api\/amv2\/verif/);
assert.match(js,/FIREBASE \+ NEON: READY/);
assert.doesNotMatch(js,/supabase|resend/i);
assert.match(firebaseClient,/sendSignInLinkToEmail/);
assert.match(firebaseClient,/signInWithEmailLink/);
assert.match(firebaseClient,/getIdToken\(true\)/);
assert.match(callback,/completeFirebaseEmailLink/);
assert.match(callback,/getStoredFirebaseEmail/);
assert.match(js,/void startMusic\("page-load"\)/);
assert.match(js,/function isMusicActuallyOn\(\)/);
assert.match(js,/musicToggle\.dataset\.audioState = playing \? "on" : "off"/);
console.log("Passed frontend, callback, and asset checks.");

assert.match(js,/refreshAccountPanel/);
assert.ok(js.includes('fetch("/api/amv2/subscription"'));
assert.ok(js.includes('fetch("/api/amv2/logout"'));
assert.match(js,/addActivity/);
assert.match(html,/id="manualModeBtn"/);
assert.match(html,/id="autoLog"/);
assert.match(html,/id="accountEmail"/);
assert.ok(html.includes('property="og:image" content="/assets/og-jostycoon.jpg"'));
assert.ok(html.includes('name="twitter:image" content="/assets/og-jostycoon.jpg"'));
assert.match(firebaseClient,/export async function signOutFirebaseClient/);

