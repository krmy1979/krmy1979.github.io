import { CONFIG, DEMO } from "./config.js";
import { createBackend } from "./backend.js";
import { savedUrl, saveVideo, forgetVideo, savedCount, clearSaved } from "./offline.js";

/* ---------- עזרים ---------- */
const app = document.getElementById("app");
const sheetRoot = document.getElementById("sheet-root");
const toastEl = document.getElementById("toast");

function h(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "html") n.innerHTML = v; // רק לאייקונים קבועים, אף פעם לא לטקסט של משתמשים
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) n.append(kid);
  return n;
}
const svg = (d, fill) =>
  `<svg viewBox="0 0 24 24" fill="${fill ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  home: svg('<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
  family: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.5 3-5.5 6.5-5.5s6 2 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.5c2.500 0 4 1.500 4.500 4"/>'),
  me: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4 3.800-6 8-6s7.200 2 8 6"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  heart: svg('<path d="M12 20.500S3.500 15.500 3.500 9.200A4.700 4.700 0 0 1 12 6.500a4.700 4.700 0 0 1 8.500 2.700c0 6.300-8.500 11.300-8.500 11.300z"/>'),
  chat: svg('<path d="M21 12a8.500 8.500 0 0 1-12.600 7.400L3.500 20.500l1.200-4.600A8.500 8.500 0 1 1 21 12z"/>'),
  share: svg('<path d="M12 15V3.500M7.500 8L12 3.500 16.500 8M5 13v6.500h14V13"/>'),
  more: svg('<circle cx="5" cy="12" r="1.200"/><circle cx="12" cy="12" r="1.200"/><circle cx="19" cy="12" r="1.200"/>'),
  play: svg('<path d="M7 4.500v15l13-7.500z"/>', true),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  camera: svg('<path d="M3 8.500A1.500 1.500 0 0 1 4.500 7h9A1.500 1.500 0 0 1 15 8.500v7a1.500 1.500 0 0 1-1.500 1.500h-9A1.500 1.500 0 0 1 3 15.500z"/><path d="M15 10.500l6-3v9l-6-3"/>'),
  gallery: svg('<rect x="3" y="4" width="18" height="16" rx="2.500"/><circle cx="8.500" cy="9.500" r="1.500"/><path d="M21 15l-5-4.500L6 20"/>'),
  send: svg('<path d="M4 12l16-8-6 16-2.500-6.500z"/>'),
  soundOff: svg('<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>'),
  soundOn: svg('<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z"/><path d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'),
  archive: svg('<rect x="3" y="4" width="7" height="7" rx="1.500"/><rect x="14" y="4" width="7" height="7" rx="1.500"/><rect x="3" y="14" width="7" height="7" rx="1.500"/><rect x="14" y="14" width="7" height="7" rx="1.500"/>'),
  whatsapp: svg('<path d="M4 20l1.300-4.200A8 8 0 1 1 8.300 19z"/><path d="M9 9.500c0 3 2.500 5.500 5.500 5.500l1-1.500-2-1-1 .800c-.800-.400-1.400-1-1.800-1.800l.800-1-1-2z"/>'),
  trash: svg('<path d="M4 7h16M9 7V4.500h6V7M6.500 7l1 13h9l1-13"/>'),
};
const ico = (name) => h("span", { class: "ico", html: I[name] });

let toastTimer;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3200);
}
function timeAgo(ms) {
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 1) return "עכשיו";
  if (m < 60) return `לפני ${m} דק׳`;
  const hrs = Math.round(m / 60);
  if (hrs < 24) return hrs === 1 ? "לפני שעה" : hrs === 2 ? "לפני שעתיים" : `לפני ${hrs} שעות`;
  const d = Math.round(hrs / 24);
  if (d === 1) return "אתמול";
  if (d < 30) return `לפני ${d} ימים`;
  return new Date(ms).toLocaleDateString("he-IL");
}
function avatar(name, photo, size = "") {
  const cls = "avatar " + size;
  if (photo) {
    const img = h("img", { class: cls, src: photo, alt: "", referrerpolicy: "no-referrer" });
    img.onerror = () => img.replaceWith(avatar(name, "", size));
    return img;
  }
  return h("span", { class: cls, "aria-hidden": "true" }, (name || "?").trim().charAt(0));
}

/* ---------- מצב ---------- */
const S = {
  be: null, me: null, member: undefined,
  posts: null, postsError: false, members: [], likes: new Set(),
  view: "feed", profileUid: null, muted: true, unsubs: [],
  archiveUid: null, localUrls: [],
  pendingPost: (location.hash.match(/^#v-([\w-]+)$/) || [])[1] || null, // קישור ישיר לסרטון
};
const membersById = () => Object.fromEntries(S.members.map((m) => [m.uid, m]));

/* ---------- גיליון תחתון ---------- */
function openSheet(title, build) {
  const close = () => { scrim.remove(); onClose.forEach((f) => f()); document.removeEventListener("keydown", esc); };
  const onClose = [];
  const esc = (e) => e.key === "Escape" && close();
  const body = h("div", { class: "sheet-body" });
  const sheet = h("div", { class: "sheet", role: "dialog", "aria-modal": "true", "aria-label": title },
    h("div", { class: "sheet-head" }, h("h2", {}, title),
      h("button", { class: "icon-btn", "aria-label": "סגור", html: I.close, onclick: close })),
    body);
  const scrim = h("div", { class: "scrim", onclick: (e) => e.target === scrim && close() }, sheet);
  sheetRoot.append(scrim);
  document.addEventListener("keydown", esc);
  build({ body, sheet, close, onClose });
  sheet.querySelector("button, textarea, input")?.focus({ preventScroll: true });
}

/* ---------- כניסה ---------- */
function renderGate() {
  let busy = false;
  const btn = h("button", { class: "btn btn-primary btn-block", onclick: async () => {
    if (busy) return;
    busy = true; btn.disabled = true; btn.textContent = "מתחבר…";
    try { await S.be.signIn(); }
    catch { toast("הכניסה לא הצליחה. בדוק את החיבור ונסה שוב."); }
    busy = false; btn.disabled = false; btn.textContent = DEMO ? "כניסה להדגמה" : "כניסה עם חשבון גוגל";
  } }, DEMO ? "כניסה להדגמה" : "כניסה עם חשבון גוגל");
  app.replaceChildren(h("main", { class: "gate" },
    DEMO && h("span", { class: "demo-flag" }, "מצב הדגמה: שום דבר לא נשמר"),
    h("div", { class: "logo-mark", "aria-hidden": "true" }),
    h("h1", {}, "הסרטונים של ", h("span", {}, "המשפחה"), ", רק למשפחה."),
    h("p", { class: "lead" }, "מצלמים, מעלים, צוחקים ומגיבים. מה שעולה כאן נשאר בינינו."),
    h("div", { class: "actions" }, btn,
      h("p", { class: "fine" }, DEMO
        ? "ההדגמה רצה על המכשיר שלך בלבד, עם סרטונים לדוגמה."
        : "אחרי הכניסה הראשונה מנהל המשפחה מאשר אותך, ואז הכול נפתח."))));
}

function renderPending() {
  app.replaceChildren(h("main", { class: "state" },
    avatar(S.me.name, S.me.photo, "lg"),
    h("h2", {}, `שלום ${S.me.name}, הבקשה נשלחה`),
    h("p", {}, "מנהל המשפחה צריך לאשר אותך. ברגע שהוא מאשר, המסך הזה נפתח לבד."),
    h("button", { class: "btn btn-ghost", onclick: () => S.be.signOut() }, "יציאה מהחשבון")));
}

/* ---------- מסגרת + ניווט ---------- */
let viewEl, navEl;
function renderShell() {
  viewEl = h("div", { class: "view" });
  navEl = h("nav", { class: "nav", "aria-label": "ניווט ראשי" });
  app.replaceChildren(viewEl, navEl);
  go("feed");
}
function renderNav() {
  const pending = S.me.isAdmin ? S.members.filter((m) => !m.approved).length : 0;
  const tab = (view, label, icon, extra) => h("button", {
    class: "nav-btn", "aria-current": S.view === view && (view !== "profile" || S.profileUid === S.me.uid) ? "page" : null,
    html: I[icon], onclick: () => go(view, view === "profile" ? S.me.uid : null),
  }, h("span", {}, label), extra);
  navEl.replaceChildren(
    tab("feed", "בית", "home"),
    tab("archive", "ארכיון", "archive"),
    h("button", { class: "nav-add", "aria-label": "סרטון חדש", html: I.plus, onclick: openUpload }),
    tab("family", "משפחה", "family", pending > 0 && h("span", { class: "badge", "aria-label": `${pending} מחכים לאישור` }, String(pending))),
    tab("profile", "אני", "me"));
}
function go(view, uid = null, focusPost = null) {
  S.view = view; S.profileUid = uid;
  viewEl.className = "view" + (view === "feed" ? " feed" : "");
  feedState.ids = null;
  app.querySelector(".topbar")?.remove();
  if (view === "feed") renderFeed(focusPost);
  else if (view === "family") renderFamily();
  else if (view === "archive") renderArchive();
  else renderProfile();
  renderNav();
}
function refresh() {
  if (!viewEl) return;
  if (S.view === "feed") renderFeed();
  else if (S.view === "family") renderFamily();
  else if (S.view === "archive") renderArchive();
  else renderProfile();
  renderNav();
}

/* ---------- פיד ---------- */
const feedState = { ids: null, observer: null };
function renderFeed(focusPost) {
  if (S.postsError) {
    viewEl.replaceChildren(h("div", { class: "state" },
      h("h2", {}, "לא הצלחנו לטעון את הסרטונים"),
      h("p", {}, "כנראה אין חיבור לאינטרנט. בדוק את החיבור ונסה שוב."),
      h("button", { class: "btn btn-primary", onclick: () => location.reload() }, "נסה שוב")));
    return;
  }
  if (!S.posts) { viewEl.replaceChildren(h("div", { class: "skeleton feed-skel", role: "status", "aria-label": "טוען סרטונים" })); return; }
  if (!S.posts.length) {
    viewEl.replaceChildren(h("div", { class: "state" },
      h("h2", {}, "עוד אין כאן סרטונים"),
      h("p", {}, "מישהו צריך להיות הראשון. צלם משהו קצר מהבית ותן למשפחה לחייך."),
      h("button", { class: "btn btn-primary", html: I.camera, onclick: openUpload }, "צלם את הסרטון הראשון")));
    return;
  }
  const ids = S.posts.map((p) => p.id).join();
  if (feedState.ids === ids) {           // אותם סרטונים: מעדכנים רק מספרים, בלי לעצור ניגון
    for (const p of S.posts) updateClipCounts(p);
    return;
  }
  feedState.ids = ids;
  app.querySelector(".topbar")?.remove();
  S.localUrls.forEach((u) => URL.revokeObjectURL(u)); S.localUrls = [];
  feedState.observer?.disconnect();
  feedState.observer = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const v = e.target.querySelector("video");
      if (!v) continue;
      e.target.dataset.active = e.isIntersecting ? "1" : "";
      if (e.isIntersecting) { v.muted = S.muted; v.play().catch(() => {}); e.target.classList.remove("is-paused"); }
      else { v.pause(); if (v.readyState) v.currentTime = 0; }
    }
  }, { root: viewEl, threshold: 0.6 });

  const soundBtn = h("button", { class: "pill", onclick: () => {
    S.muted = !S.muted;
    viewEl.querySelectorAll("video").forEach((v) => (v.muted = S.muted));
    paintSound();
  } });
  const paintSound = () => { soundBtn.innerHTML = I[S.muted ? "soundOff" : "soundOn"]; soundBtn.append(S.muted ? "הפעל קול" : "קול פועל"); };
  paintSound();
  const clips = S.posts.map(buildClip);
  viewEl.replaceChildren(...clips);
  app.append(h("div", { class: "topbar" }, h("span", { class: "brand" }, CONFIG.appName), soundBtn));
  clips.forEach((c) => feedState.observer.observe(c));
  if (focusPost) document.getElementById("clip-" + focusPost)?.scrollIntoView();
}
function buildClip(p) {
  const canManage = p.uid === S.me.uid || S.me.isAdmin;
  const media = p.videoUrl
    ? h("video", { poster: p.posterUrl || null, loop: true, playsinline: true, "webkit-playsinline": true, preload: "metadata" })
    : h("div", { class: "demo-clip t" + (p.tone || 1) }, "סרטון לדוגמה");
  const savedTag = h("span", { class: "saved-tag", hidden: true }, "שמור בטלפון");
  if (media.tagName === "VIDEO") {
    media.muted = true;
    // קודם מחפשים עותק שמור במכשיר; אם אין, מנגנים מהענן ושומרים עותק לפעם הבאה
    savedUrl(p.videoUrl).then((local) => {
      if (local) { S.localUrls.push(local); savedTag.hidden = false; }
      else media.addEventListener("playing", () => saveVideo(p.videoUrl).then((ok) => ok && (savedTag.hidden = false)), { once: true });
      media.src = local || p.videoUrl;
      if (clip.dataset.active) { media.muted = S.muted; media.play().catch(() => {}); }
    });
  }
  const clip = h("article", { class: "clip", id: "clip-" + p.id, "aria-label": `סרטון של ${p.authorName}` },
    media, h("div", { class: "shade" }),
    h("button", { class: "tap", "aria-label": "נגן או עצור", onclick: () => {
      const v = clip.querySelector("video"); if (!v) return;
      if (v.paused) { v.play().catch(() => {}); clip.classList.remove("is-paused"); }
      else { v.pause(); clip.classList.add("is-paused"); }
    } }),
    h("div", { class: "paused", html: I.play }),
    h("div", { class: "meta" },
      h("button", { class: "author", onclick: () => go("profile", p.uid) },
        p.authorName, h("span", { class: "when" }, timeAgo(p.createdAt))),
      savedTag,
      p.caption && h("p", { class: "caption", dir: "auto" }, p.caption)),
    h("div", { class: "rail" },
      h("button", { class: "rail-btn like", "aria-label": "אהבתי", onclick: () => toggleLike(p.id) }, ico("heart"), h("span", { class: "n" })),
      h("button", { class: "rail-btn com", "aria-label": "תגובות", onclick: () => openComments(p.id) }, ico("chat"), h("span", { class: "n" })),
      h("button", { class: "rail-btn", "aria-label": "שיתוף", onclick: () => openShare(p) }, ico("share"), h("span", {}, "שתף")),
      canManage && h("button", { class: "rail-btn", "aria-label": "אפשרויות", onclick: () => openManage(p) }, ico("more"))));
  updateClipCounts(p, clip);
  return clip;
}
function updateClipCounts(p, clip = document.getElementById("clip-" + p.id)) {
  if (!clip) return;
  const like = clip.querySelector(".like"), liked = S.likes.has(p.id);
  like.classList.toggle("liked", liked);
  like.setAttribute("aria-pressed", String(liked));
  like.querySelector(".n").textContent = String(Math.max(0, p.likeCount || 0));
  clip.querySelector(".com .n").textContent = String(p.commentCount || 0);
}
async function toggleLike(id) {
  const like = !S.likes.has(id);
  like ? S.likes.add(id) : S.likes.delete(id);          // עדכון מיידי במסך
  const p = S.posts.find((x) => x.id === id);
  if (p) { p.likeCount = (p.likeCount || 0) + (like ? 1 : -1); updateClipCounts(p); }
  try { await S.be.toggleLike(id, like); }
  catch {
    like ? S.likes.delete(id) : S.likes.add(id);
    if (p) { p.likeCount += like ? -1 : 1; updateClipCounts(p); }
    toast("הלייק לא נשמר. נסה שוב.");
  }
}

/* ---------- תגובות ---------- */
function openComments(postId) {
  openSheet("תגובות", ({ body, sheet, onClose }) => {
    const list = h("div", { class: "comments" }, h("div", { class: "skeleton", style: "height:56px" }));
    body.append(list);
    onClose.push(S.be.watchComments(postId, (items) => {
      if (!items.length) { list.replaceChildren(h("p", { class: "hint" }, "עוד אין תגובות. תהיה הראשון להגיד מילה טובה.")); return; }
      list.replaceChildren(...items.map((c) => h("div", { class: "comment" },
        avatar(c.name, c.photo, "sm"),
        h("div", {}, h("div", { class: "who" }, `${c.name} · ${timeAgo(c.createdAt)}`),
          h("div", { class: "text", dir: "auto" }, c.text)))));
      body.scrollTop = body.scrollHeight;
    }, () => list.replaceChildren(h("p", { class: "field-error" }, "התגובות לא נטענו. סגור ונסה שוב."))));
    const input = h("input", { class: "input", dir: "auto", maxlength: "500", placeholder: "כתוב תגובה…", "aria-label": "תגובה חדשה", enterkeyhint: "send" });
    const send = h("button", { class: "btn btn-primary", type: "submit", "aria-label": "שלח תגובה", html: I.send });
    sheet.append(h("form", { class: "comment-form", onsubmit: async (e) => {
      e.preventDefault();
      const text = input.value.trim(); if (!text || send.disabled) return;
      send.disabled = true;
      try { await S.be.addComment(postId, text); input.value = ""; }
      catch { toast("התגובה לא נשלחה. נסה שוב."); }
      send.disabled = false; input.focus();
    } }, input, send));
  });
}

/* ---------- העלאה / צילום ---------- */
function openUpload() {
  openSheet("סרטון חדש", ({ body, close, onClose }) => {
    let objectUrl;
    onClose.push(() => objectUrl && !DEMO && URL.revokeObjectURL(objectUrl));
    const pick = (file) => {
      if (!file) return;
      if (!file.type.startsWith("video/")) return toast("אפשר להעלות רק קובצי וידאו.");
      if (file.size > CONFIG.maxVideoMB * 1048576)
        return toast(`הסרטון גדול מדי (מעל ${CONFIG.maxVideoMB} מ״ב). נסה סרטון קצר יותר.`);
      objectUrl = URL.createObjectURL(file);
      stepDetails(file);
    };
    const choice = (icon, title, sub, capture) => {
      const input = h("input", { type: "file", accept: "video/*", capture: capture || null, onchange: () => pick(input.files[0]) });
      return h("label", { class: "choice", html: I[icon] }, h("span", {}, h("b", {}, title), h("small", {}, sub)), input);
    };
    body.append(
      choice("camera", "צלם עכשיו", "פותח את המצלמה של הטלפון", "user"),
      choice("gallery", "בחר מהגלריה", "סרטון שכבר צילמת"),
      h("p", { class: "hint" }, "הסרטון יופיע רק לבני המשפחה שאושרו."));

    function stepDetails(file) {
      const count = h("span", {}, `0/${CONFIG.maxCaption}`);
      const caption = h("textarea", { id: "cap", rows: "2", dir: "auto", maxlength: String(CONFIG.maxCaption), placeholder: "מה רואים בסרטון?",
        oninput: () => (count.textContent = `${caption.value.length}/${CONFIG.maxCaption}`) });
      const bar = h("i"), progress = h("div", { class: "progress", hidden: true }, bar);
      const error = h("p", { class: "field-error", hidden: true, role: "alert" });
      const publish = h("button", { class: "btn btn-primary btn-block", onclick: async () => {
        publish.disabled = true; error.hidden = true; progress.hidden = false;
        try {
          const urls = await S.be.uploadVideo(file, (f) => {
            bar.style.width = Math.round(f * 100) + "%";
            publish.textContent = f < 1 ? `מעלה… ${Math.round(f * 100)}%` : "כמעט שם…";
          });
          await S.be.createPost({ ...urls, caption: caption.value.trim() });
          close(); toast("הסרטון עלה. המשפחה כבר יכולה לראות."); go("feed");
        } catch {
          error.textContent = "ההעלאה נכשלה. בדוק את החיבור לאינטרנט ולחץ שוב על פרסום.";
          error.hidden = false; progress.hidden = true; publish.disabled = false; publish.textContent = "פרסם למשפחה";
        }
      } }, "פרסם למשפחה");
      body.replaceChildren(
        h("video", { class: "preview", src: objectUrl, controls: true, playsinline: true, muted: true }),
        h("div", { class: "field" }, h("label", { for: "cap" }, "כמה מילים על הסרטון", count), caption),
        progress, error, publish);
    }
  });
}

/* ---------- העברה לטיקטוק ---------- */
function openShare(p) {
  openSheet("שיתוף", ({ body }) => {
    const status = h("p", { class: "hint", role: "status" }, "מכין את הסרטון…");
    const action = h("button", { class: "btn btn-ghost btn-block", disabled: true }, "שמור או שתף את הסרטון");
    const link = location.href.split("#")[0] + "#v-" + p.id;
    const text = `${p.authorName} העלה סרטון למשפחה: ${link}`;
    body.append(
      h("h3", { class: "sheet-sub" }, "למשפחה"),
      h("a", { class: "btn btn-primary btn-block", html: I.whatsapp, target: "_blank", rel: "noopener",
        href: "https://wa.me/?text=" + encodeURIComponent(text) }, "שלח קישור בוואטסאפ"),
      h("p", { class: "hint" }, "נשלח רק קישור קצר. הסרטון נפתח באפליקציה, ורק למי שאושר במשפחה."),
      h("h3", { class: "sheet-sub" }, "לטיקטוק"),
      h("p", {}, "הסרטון יישמר לטלפון, ומשם מעלים אותו בטיקטוק כרגיל."),
      h("p", { class: "hint" }, "לפני שמפרסמים בחוץ: ודא שכל מי שמופיע בסרטון מסכים, ואם יש שיר ברקע, החלף אותו בטיקטוק למוזיקה מהספרייה שלהם כדי שהסרטון לא ייחסם."),
      status, action);
    if (!p.videoUrl) { status.textContent = "זה סרטון לדוגמה, אין קובץ להוריד."; return; }
    const url = p.downloadUrl || p.videoUrl;
    fetch(url).then((r) => { if (!r.ok) throw 0; return r.blob(); }).then((blob) => {
      const file = new File([blob], "mishpacha-tok.mp4", { type: blob.type || "video/mp4" });
      status.textContent = "הסרטון מוכן.";
      action.disabled = false;
      action.onclick = async () => {
        if (navigator.canShare?.({ files: [file] })) {
          try { await navigator.share({ files: [file] }); } catch { /* המשתמש סגר את חלון השיתוף */ }
        } else {
          const a = h("a", { href: URL.createObjectURL(blob), download: file.name });
          document.body.append(a); a.click(); a.remove();
          toast("הסרטון נשמר בתיקיית ההורדות.");
        }
      };
    }).catch(() => { status.textContent = "לא הצלחנו להכין את הסרטון. בדוק את החיבור ופתח שוב."; status.className = "field-error"; });
  });
}

function openManage(p) {
  openSheet("אפשרויות", ({ body, close }) => {
    let armed = false;
    const del = h("button", { class: "btn btn-danger btn-block", html: I.trash, onclick: async () => {
      if (!armed) { armed = true; del.lastChild.textContent = "בטוח? לחץ שוב כדי למחוק לתמיד"; return; }
      del.disabled = true;
      try { await S.be.deletePost(p.id); forgetVideo(p.videoUrl); close(); toast("הסרטון נמחק."); }
      catch { del.disabled = false; toast("המחיקה נכשלה. נסה שוב."); }
    } }, "מחק את הסרטון");
    body.append(h("p", { class: "hint" }, "מחיקה מסירה את הסרטון מהפיד של כל המשפחה, ואי אפשר לשחזר אותו."), del);
  });
}

/* ---------- משפחה ---------- */
function renderFamily() {
  const approved = S.members.filter((m) => m.approved);
  const pending = S.me.isAdmin ? S.members.filter((m) => !m.approved) : [];
  const counts = {};
  (S.posts || []).forEach((p) => (counts[p.uid] = (counts[p.uid] || 0) + 1));
  const act = async (fn, okMsg) => { try { await fn(); toast(okMsg); } catch { toast("הפעולה נכשלה. נסה שוב."); } };

  viewEl.replaceChildren(h("div", { class: "page" },
    h("h1", { class: "page-title" }, "המשפחה"),
    pending.length > 0 && [
      h("h2", { class: "section-title" }, `מחכים לאישור שלך (${pending.length})`),
      h("ul", { class: "rows" }, pending.map((m) => h("li", { class: "row" },
        avatar(m.name, m.photo),
        h("div", { class: "grow" }, h("div", { class: "name" }, m.name), h("div", { class: "sub" }, h("bdi", {}, m.email || ""))),
        h("div", { class: "row-actions" },
          h("button", { class: "btn btn-primary btn-small", onclick: () => act(() => S.be.approveMember(m.uid), `${m.name} בפנים`) }, "אשר"),
          h("button", { class: "btn btn-ghost btn-small", onclick: () => act(() => S.be.removeMember(m.uid), "הבקשה נדחתה") }, "דחה"))))),
    ],
    h("h2", { class: "section-title" }, `בני המשפחה (${approved.length})`),
    h("ul", { class: "rows" }, approved.map((m) => h("li", {},
      h("button", { class: "row", onclick: () => go("profile", m.uid) },
        avatar(m.name, m.photo),
        h("div", { class: "grow" }, h("div", { class: "name" }, m.name + (m.uid === S.me.uid ? " (אני)" : "")),
          h("div", { class: "sub" }, counts[m.uid] ? (counts[m.uid] === 1 ? "סרטון אחד" : `${counts[m.uid]} סרטונים`) : "עוד לא העלה סרטון")))))),
    h("h2", { class: "section-title" }, "להזמין עוד מישהו"),
    h("div", { class: "invite" },
      h("p", {}, "שלח את הקישור לבן משפחה. הוא נכנס עם חשבון הגוגל שלו, ומנהל המשפחה מאשר אותו."),
      h("button", { class: "btn btn-ghost", html: I.share, onclick: async () => {
        const data = { title: CONFIG.appName, text: "בוא להצטרף לסרטונים של המשפחה", url: location.href.split("#")[0] };
        try {
          if (navigator.share) await navigator.share(data);
          else { await navigator.clipboard.writeText(data.url); toast("הקישור הועתק."); }
        } catch { /* בוטל */ }
      } }, "שתף קישור הזמנה"))));
}

/* ---------- פרופיל ---------- */
function renderProfile() {
  const uid = S.profileUid || S.me.uid, mine = uid === S.me.uid;
  const m = membersById()[uid] || (mine ? S.me : { name: "בן משפחה" });
  const posts = (S.posts || []).filter((p) => p.uid === uid);
  const likes = posts.reduce((n, p) => n + Math.max(0, p.likeCount || 0), 0);
  viewEl.replaceChildren(h("div", { class: "page" },
    h("div", { class: "profile-head" }, avatar(m.name, m.photo, "lg"),
      h("div", {}, h("h1", {}, m.name),
        h("div", { class: "stats" }, h("span", {}, h("b", {}, String(posts.length)), "סרטונים"), h("span", {}, h("b", {}, String(likes)), "לייקים")))),
    mine && h("button", { class: "btn btn-ghost btn-small", onclick: () => S.be.signOut() }, "יציאה מהחשבון"),
    mine && savedCard(),
    posts.length
      ? h("div", { class: "grid" }, posts.map(thumb))
      : h("div", { class: "empty-note" }, h("b", {}, mine ? "עוד לא העלית סרטון" : `${m.name} עוד לא העלה סרטון`),
          mine ? "לחץ על הפלוס הכתום למטה כדי לצלם או לבחור אחד מהגלריה." : "אולי כדאי לבקש ממנו בארוחת שישי.")));
}

function savedCard() {
  const line = h("p", {}, "בודק כמה סרטונים שמורים…");
  const clear = h("button", { class: "btn btn-ghost btn-small", hidden: true, onclick: async () => {
    await clearSaved(); paint(); toast("הסרטונים השמורים נמחקו מהטלפון. בענן הם נשארים.");
  } }, "פנה מקום בטלפון");
  const paint = () => savedCount().then((n) => {
    line.textContent = n
      ? (n === 1 ? "סרטון אחד שמור בטלפון הזה ונפתח גם בלי אינטרנט." : `${n} סרטונים שמורים בטלפון הזה ונפתחים גם בלי אינטרנט.`)
      : "סרטון שצפית בו נשמר בטלפון, ובפעם הבאה נפתח מיד וגם בלי אינטרנט.";
    clear.hidden = !n;
  });
  paint();
  return h("div", { class: "invite saved-card" }, line, clear);
}

/* ---------- ארכיון ---------- */
function renderArchive() {
  if (!S.posts) { viewEl.replaceChildren(h("div", { class: "page" }, h("h1", { class: "page-title" }, "הארכיון המשפחתי"), h("div", { class: "skeleton", style: "height:240px" }))); return; }
  const authors = [...new Map(S.posts.map((p) => [p.uid, p.authorName])).entries()];
  if (S.archiveUid && !authors.some(([uid]) => uid === S.archiveUid)) S.archiveUid = null;
  const posts = S.archiveUid ? S.posts.filter((p) => p.uid === S.archiveUid) : S.posts;
  const chip = (uid, label) => h("button", { class: "chip", "aria-pressed": String(S.archiveUid === uid),
    onclick: () => { S.archiveUid = uid; renderArchive(); } }, label);
  const months = new Map();
  for (const p of posts) {
    const key = new Date(p.createdAt).toLocaleDateString("he-IL", { month: "long", year: "numeric" });
    (months.get(key) || months.set(key, []).get(key)).push(p);
  }
  viewEl.replaceChildren(h("div", { class: "page" },
    h("h1", { class: "page-title" }, "הארכיון המשפחתי"),
    S.posts.length === 0
      ? h("div", { class: "empty-note" }, h("b", {}, "הארכיון עוד ריק"), "כל סרטון שעולה נשמר כאן לפי חודשים, כדי שיהיה קל לחזור לרגעים ישנים.")
      : [
          h("div", { class: "chips", role: "group", "aria-label": "סינון לפי בן משפחה" }, chip(null, "כולם"), authors.map(([uid, name]) => chip(uid, name))),
          [...months].map(([month, list]) => [
            h("h2", { class: "section-title" }, `${month} · ${list.length === 1 ? "סרטון אחד" : list.length + " סרטונים"}`),
            h("div", { class: "grid tight" }, list.map(thumb)),
          ]),
        ]));
}
function thumb(p) {
  return h("button", {
    class: "thumb" + (p.videoUrl ? "" : " demo-clip t" + (p.tone || 1)),
    style: p.posterUrl ? `background-image:url("${encodeURI(p.posterUrl)}")` : null,
    "aria-label": `${p.authorName}: ${p.caption || "סרטון"}`, onclick: () => go("feed", null, p.id),
  }, h("span", { html: I.heart }, String(Math.max(0, p.likeCount || 0))));
}

/* ---------- אתחול ---------- */
function stopWatching() { S.unsubs.forEach((u) => u && u()); S.unsubs = []; }

async function start() {
  try { S.be = await createBackend(); }
  catch {
    app.replaceChildren(h("main", { class: "state" }, h("h2", {}, "האפליקציה לא נטענה"),
      h("p", {}, "בדוק את החיבור לאינטרנט ורענן את הדף."),
      h("button", { class: "btn btn-primary", onclick: () => location.reload() }, "רענן")));
    return;
  }
  S.be.onAuth(async (user) => {
    stopWatching(); sheetRoot.replaceChildren();
    S.me = user; S.inside = false; S.member = undefined; S.posts = null; S.postsError = false; viewEl = null;
    if (!user) return renderGate();
    try { await S.be.ensureMember(user); } catch { /* נמשיך; המסך יראה המתנה לאישור */ }
    S.unsubs.push(S.be.watchMe(user.uid, (member) => {
      const isIn = !!member?.approved || user.isAdmin;
      S.member = member;
      if (isIn && !S.inside) { S.inside = true; enter(); }
      else if (!isIn) { S.inside = false; viewEl = null; renderPending(); }
    }, () => renderPending()));
  });
}
function enter() {
  renderShell();
  S.unsubs.push(
    S.be.watchPosts((posts) => {
      S.posts = posts; S.postsError = false;
      const want = S.pendingPost; S.pendingPost = null;   // הגענו מקישור לסרטון מסוים
      if (want && posts.some((p) => p.id === want)) go("feed", null, want); else refresh();
    }, () => { S.postsError = true; refresh(); }),
    S.be.watchMembers((members) => { S.members = members; if (S.view !== "feed") refresh(); else renderNav(); }, () => {}),
    S.be.watchMyLikes(S.me.uid, (likes) => { S.likes = likes; if (S.view === "feed") refresh(); }));
}
start();
if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
