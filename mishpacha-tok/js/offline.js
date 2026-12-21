// שמירת סרטונים שנצפו בזיכרון של המכשיר, כדי שייפתחו מיד וגם בלי אינטרנט.
// כל הפעולות עטופות ב-try: אם הדפדפן לא מאפשר אחסון, האפליקציה פשוט ממשיכה בלי.
import { CONFIG } from "./config.js";

const CACHE = "mishpacha-tok-videos-v1";
const INDEX = "mishpacha-tok-saved";
const ok = (url) => typeof caches !== "undefined" && /^https?:/.test(url || "");

function readIndex() {
  try { return JSON.parse(localStorage.getItem(INDEX)) || []; } catch { return []; }
}
function writeIndex(list) {
  try { localStorage.setItem(INDEX, JSON.stringify(list)); } catch { /* אין אחסון */ }
}

// מחזיר כתובת מקומית לסרטון שמור, או null אם הוא לא שמור
export async function savedUrl(url) {
  if (!ok(url)) return null;
  try {
    const hit = await (await caches.open(CACHE)).match(url);
    if (!hit) return null;
    writeIndex([...readIndex().filter((u) => u !== url), url]); // נצפה לאחרונה = אחרון ברשימה
    return URL.createObjectURL(await hit.blob());
  } catch { return null; }
}

export async function saveVideo(url) {
  if (!ok(url)) return false;
  try {
    const cache = await caches.open(CACHE);
    if (!(await cache.match(url))) {
      const res = await fetch(url);
      if (!res.ok) return false;
      await cache.put(url, res);
    }
    const list = [...readIndex().filter((u) => u !== url), url];
    while (list.length > CONFIG.maxSavedVideos) await cache.delete(list.shift()); // מוחקים את הישנים ביותר
    writeIndex(list);
    return true;
  } catch { return false; }
}

export async function forgetVideo(url) {
  if (!ok(url)) return;
  try { await (await caches.open(CACHE)).delete(url); writeIndex(readIndex().filter((u) => u !== url)); } catch { /* */ }
}

export async function savedCount() {
  if (typeof caches === "undefined") return 0;
  try { return (await (await caches.open(CACHE)).keys()).length; } catch { return 0; }
}

export async function clearSaved() {
  try { await caches.delete(CACHE); writeIndex([]); } catch { /* */ }
}
