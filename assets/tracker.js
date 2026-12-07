(() => {
  // Вставь сюда URL развёрнутого Google Apps Script Web App (1 строчка — работает на всех демках сразу)
  const TRACKER_URL = "";
  if (!TRACKER_URL) return;

  const script = document.currentScript;
  const demo = (script && script.dataset && script.dataset.demo) || location.pathname.split("/").pop() || "portfolio";
  const params = new URLSearchParams(location.search);
  const ref = (params.get("ref") || params.get("client") || "direct").slice(0, 80);

  const dedupeKey = `neex_trk_${demo}_${ref}`;
  try {
    if (sessionStorage.getItem(dedupeKey)) return;
    sessionStorage.setItem(dedupeKey, "1");
  } catch {}

  const ua = navigator.userAgent || "";
  const device = /iPhone|iPad/i.test(ua) ? "iOS" : /Android/i.test(ua) ? "Android" : /Macintosh/i.test(ua) ? "Mac" : /Windows/i.test(ua) ? "Windows" : "Other";
  const screenSize = `${window.innerWidth}x${window.innerHeight}`;

  const qs = new URLSearchParams({
    demo,
    ref,
    device,
    screen: screenSize,
    path: location.pathname
  });

  try {
    fetch(`${TRACKER_URL}?${qs.toString()}`, { mode: "no-cors", keepalive: true }).catch(() => {});
  } catch {}
})();
