import { createGlobe } from "./globe.js";
import { createAudio } from "./audio.js";
import { MIN_PHOTOS, MAX_PHOTOS, fileToPhoto, photoUrl, encodeShare, decodeShare, fingerprint } from "./share.js";
import { buzz, wireTapHaptics } from "./haptics.js";
wireTapHaptics();

const $ = (id) => document.getElementById(id);
const audio = createAudio();
let photos = [], title = "", globe = null, sharedView = false;

const shared = decodeShare(location.hash);
if (shared) ({ photos, title } = shared), (sharedView = true);

// ---------- maker ----------
const renderSlots = () => {
  const box = $("slots");
  box.replaceChildren();
  for (let i = 0; i < MAX_PHOTOS; i++) {
    const b = document.createElement("button");
    b.className = "slot";
    b.type = "button";
    if (photos[i]) {
      b.classList.add("filled");
      b.style.setProperty("--r", (((i * 53) % 9) - 4) + "deg");
      b.setAttribute("aria-label", "Photo " + (i + 1));
      b.innerHTML = '<img alt=""><span class="x" role="button" aria-label="Remove photo">✕</span>';
      b.querySelector("img").src = photoUrl(photos[i]);
      b.querySelector(".x").addEventListener("click", (e) => { e.stopPropagation(); photos.splice(i, 1); renderSlots(); });
    } else {
      b.textContent = "＋";
      b.setAttribute("aria-label", "Add photo");
      b.addEventListener("click", () => $("file").click());
    }
    box.append(b);
  }
  $("build").disabled = photos.length < MIN_PHOTOS;
  $("build").textContent = photos.length < MIN_PHOTOS ? `Add ${MIN_PHOTOS - photos.length} more` : "Build my globe";
};

$("file").addEventListener("change", async (e) => {
  const files = [...e.target.files].slice(0, MAX_PHOTOS - photos.length);
  e.target.value = "";
  for (const f of files) { try { photos.push(await fileToPhoto(f)); renderSlots(); } catch { toast("Couldn't read " + f.name); } }
});
$("title").addEventListener("input", (e) => (title = e.target.value));
$("build").addEventListener("click", () => show("view"));

// ---------- globe screen ----------
let toastTimer = 0;
const toast = (msg) => {
  const el = $("toast");
  el.textContent = msg;
  el.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("on"), 1600);
};

function show(which) {
  $("make").hidden = which !== "make";
  $("view").hidden = which !== "view";
  if (which === "make") { $("title").value = title; renderSlots(); return; }
  $("gtitle").textContent = title || "My 2026";
  if (!globe) {
    globe = createGlobe($("gl"), { onMemory: (i) => { audio.chime(i); buzz(12); toast(`✨ Memory ${i + 1}`); } });
    globe.onShake = () => { audio.shake(); buzz(20); };
  }
  globe.resize();
  globe.setPhotos(photos.map(photoUrl));
  window.snowglobe = { photos: () => photos.map(fingerprint), stats: () => globe.stats(), shared: sharedView, soundOn: () => audio.on };
}

$("shake").addEventListener("click", () => { globe.shake(1); audio.shake(); buzz(20); });

$("sound").addEventListener("click", async () => {
  const on = await audio.toggle();
  $("sound").textContent = on ? "🔔" : "🔇";
  $("sound").setAttribute("aria-pressed", String(on));
  $("sound").setAttribute("aria-label", on ? "Turn music off" : "Turn music on");
  toast(on ? "🎵 Music on" : "Music off");
});

// ---------- phone motion ----------
let baseBeta = null, lastShakeAt = 0;
const startMotion = () => {
  addEventListener("deviceorientation", (e) => {
    if (e.beta == null) return;
    baseBeta ??= e.beta;
    globe.tilt(e.beta - baseBeta, e.gamma || 0);
  });
  addEventListener("devicemotion", (e) => {
    const a = e.acceleration;
    if (!a || a.x == null) return;
    const mag = Math.hypot(a.x, a.y, a.z), now = performance.now();
    if (mag > 14 && now - lastShakeAt > 500) { lastShakeAt = now; globe.shake(Math.min(mag / 25, 1.4)); audio.shake(); buzz(20); }
  });
};
if (typeof DeviceMotionEvent !== "undefined" && (window.isSecureContext || location.hostname === "localhost")) {
  $("motion").hidden = false;
  $("motion").addEventListener("click", async () => {
    try {
      const need = typeof DeviceMotionEvent.requestPermission === "function";
      if (need && (await DeviceMotionEvent.requestPermission()) !== "granted") return toast("Motion blocked. Use the button.");
      startMotion();
      $("motion").hidden = true;
      toast("📱 Tilt or shake your phone");
    } catch { toast("Motion not available"); }
  });
}

// ---------- share / delete ----------
const link = () => location.origin + location.pathname + "#" + encodeShare(photos, title);
$("share").addEventListener("click", () => {
  const url = link();
  $("link").value = url;
  $("linkinfo").textContent = `${photos.length} photos · ${(url.length / 1024).toFixed(0)} KB link`;
  $("native").hidden = !navigator.share;
  $("sheet").hidden = false;
});
$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("link").value); toast("Link copied 🎁"); }
  catch { $("link").select(); toast("Press copy on the selected link"); }
  $("sheet").hidden = true;
});
$("native").addEventListener("click", () => navigator.share({ title: title || "My 2026 snow globe", url: $("link").value }).catch(() => {}));
$("close").addEventListener("click", () => ($("sheet").hidden = true));
$("edit").addEventListener("click", () => { audio.stop(); show("make"); });
$("wipe").addEventListener("click", () => {
  if (!confirm("Delete this globe and all photos from this phone?")) return;
  audio.stop();
  photos = [];
  title = "";
  sharedView = false;
  history.replaceState(null, "", location.pathname);
  show("make");
});
if (sharedView) { $("own").hidden = false; $("edit").hidden = true; }
show(sharedView ? "view" : "make");
