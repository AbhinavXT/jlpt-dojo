// ---------- boot ----------
// Installable app (manifest + offline cache) only when served over http(s); a file:// page can't use either
if (/^https?:/.test(location.protocol)) {
  const l = document.createElement("link"); l.rel = "manifest"; l.href = "manifest.webmanifest"; document.head.appendChild(l);
  if ("serviceWorker" in navigator && !window.AndroidApp) navigator.serviceWorker.register("sw.js").catch(e => console.warn("offline cache unavailable", e.message));
}
streakUpkeep();
takeShared();
render();
scheduleReminder();
autoSync();
