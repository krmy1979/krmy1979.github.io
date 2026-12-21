// שכבת הנתונים: Firebase (כניסה + נתונים) ו-Cloudinary (סרטונים),
// או גרסת הדגמה שרצה בזיכרון כשעדיין אין הגדרות.
import { CONFIG, DEMO } from "./config.js";

export async function createBackend() {
  return DEMO ? demoBackend() : firebaseBackend();
}

/* ---------- Cloudinary ---------- */
function cloudinaryUpload(file, onProgress) {
  const { cloudName, uploadPreset } = CONFIG.cloudinary;
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("file", file);
    form.append("upload_preset", uploadPreset);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${cloudName}/video/upload`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onerror = () => reject(new Error("network"));
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) return reject(new Error("upload " + xhr.status));
      const url = JSON.parse(xhr.responseText).secure_url;
      const swap = (t, ext) => url.replace("/upload/", `/upload/${t}/`).replace(/\.\w+$/, ext);
      const compact = CONFIG.cloudinary.compressOnUpload; // הסרטון כבר נדחס בהעלאה
      const plain = url.replace(/\.\w+$/, ".mp4");
      resolve({
        videoUrl: compact ? plain : swap("q_auto,w_720,c_limit", ".mp4"),
        posterUrl: swap("so_0,w_480,c_limit,q_auto", ".jpg"),
        downloadUrl: compact ? plain : swap("q_auto:good", ".mp4"),
      });
    };
    xhr.send(form);
  });
}

/* ---------- Firebase ---------- */
async function firebaseBackend() {
  const base = "https://www.gstatic.com/firebasejs/10.14.1/";
  const [{ initializeApp }, A, F] = await Promise.all([
    import(base + "firebase-app.js"),
    import(base + "firebase-auth.js"),
    import(base + "firebase-firestore.js"),
  ]);
  const app = initializeApp(CONFIG.firebase);
  const auth = A.getAuth(app);
  let db;
  try { // שומר גם את הנתונים במכשיר, כדי שהפיד ייפתח בלי אינטרנט
    db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  } catch { db = F.getFirestore(app); }
  const ms = (t) => (t && t.toMillis ? t.toMillis() : Date.now());
  const isAdminEmail = (email) =>
    !!email && email.toLowerCase() === CONFIG.adminEmail.trim().toLowerCase();
  let me = null;

  const toUser = (u) => ({
    uid: u.uid,
    name: u.displayName || "בן משפחה",
    photo: u.photoURL || "",
    email: u.email || "",
    isAdmin: isAdminEmail(u.email),
  });

  return {
    demo: false,
    onAuth(cb) {
      return A.onAuthStateChanged(auth, (u) => {
        me = u ? toUser(u) : null;
        cb(me);
      });
    },
    async signIn() {
      const provider = new A.GoogleAuthProvider();
      try {
        await A.signInWithPopup(auth, provider);
      } catch (e) {
        if (e.code === "auth/popup-blocked") await A.signInWithRedirect(auth, provider);
        else if (e.code !== "auth/popup-closed-by-user" && e.code !== "auth/cancelled-popup-request") throw e;
      }
    },
    signOut: () => A.signOut(auth),

    async ensureMember(user) {
      const ref = F.doc(db, "members", user.uid);
      const snap = await F.getDoc(ref);
      if (!snap.exists()) {
        await F.setDoc(ref, {
          name: user.name, photo: user.photo, email: user.email,
          approved: user.isAdmin, createdAt: F.serverTimestamp(),
        });
      }
    },
    watchMe(uid, cb, onErr) {
      return F.onSnapshot(F.doc(db, "members", uid),
        (s) => cb(s.exists() ? { uid, ...s.data() } : null), onErr);
    },
    watchMembers(cb, onErr) {
      return F.onSnapshot(F.collection(db, "members"),
        (s) => cb(s.docs.map((d) => ({ uid: d.id, ...d.data() }))), onErr);
    },
    approveMember: (uid) => F.updateDoc(F.doc(db, "members", uid), { approved: true }),
    removeMember: (uid) => F.deleteDoc(F.doc(db, "members", uid)),

    watchPosts(cb, onErr) {
      const q = F.query(F.collection(db, "posts"), F.orderBy("createdAt", "desc"), F.limit(500));
      return F.onSnapshot(q, (s) =>
        cb(s.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt) }))), onErr);
    },
    uploadVideo: cloudinaryUpload,
    createPost(data) {
      return F.addDoc(F.collection(db, "posts"), {
        ...data, uid: me.uid, authorName: me.name, authorPhoto: me.photo,
        likeCount: 0, commentCount: 0, createdAt: F.serverTimestamp(),
      });
    },
    deletePost: (id) => F.deleteDoc(F.doc(db, "posts", id)),

    watchMyLikes(uid, cb) {
      const q = F.query(F.collection(db, "likes"), F.where("uid", "==", uid));
      return F.onSnapshot(q, (s) => cb(new Set(s.docs.map((d) => d.data().postId))), () => {});
    },
    toggleLike(postId, like) {
      const batch = F.writeBatch(db);
      const ref = F.doc(db, "likes", `${postId}_${me.uid}`);
      if (like) batch.set(ref, { uid: me.uid, postId });
      else batch.delete(ref);
      batch.update(F.doc(db, "posts", postId), { likeCount: F.increment(like ? 1 : -1) });
      return batch.commit();
    },

    watchComments(postId, cb, onErr) {
      const q = F.query(F.collection(db, "posts", postId, "comments"), F.orderBy("createdAt", "asc"));
      return F.onSnapshot(q, (s) =>
        cb(s.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt) }))), onErr);
    },
    addComment(postId, text) {
      const batch = F.writeBatch(db);
      batch.set(F.doc(F.collection(db, "posts", postId, "comments")), {
        uid: me.uid, name: me.name, photo: me.photo, text, createdAt: F.serverTimestamp(),
      });
      batch.update(F.doc(db, "posts", postId), { commentCount: F.increment(1) });
      return batch.commit();
    },
  };
}

/* ---------- מצב הדגמה (בזיכרון בלבד) ---------- */
function demoBackend() {
  const now = Date.now(), H = 3600e3;
  const me = { uid: "me", name: "רונן", photo: "", email: "demo@example.com", isAdmin: true };
  let members = [
    { uid: "me", name: "רונן", photo: "", approved: true },
    { uid: "u2", name: "סבתא", photo: "", approved: true },
    { uid: "u3", name: "שיראל", photo: "", approved: true },
    { uid: "u4", name: "דוד אבי", photo: "", approved: false },
  ];
  let posts = [
    { id: "p1", uid: "u3", authorName: "שיראל", caption: "ריקוד חדש שלמדתי היום", likeCount: 4, commentCount: 1, createdAt: now - 2 * H, tone: 1 },
    { id: "p2", uid: "u2", authorName: "סבתא", caption: "ככה מכינים את האינג'רה של שבת", likeCount: 7, commentCount: 0, createdAt: now - 26 * H, tone: 2 },
    { id: "p3", uid: "me", authorName: "רונן", caption: "שקיעה בחוף אשקלון", likeCount: 2, commentCount: 0, createdAt: now - 50 * H, tone: 3 },
  ];
  const comments = { p1: [{ id: "c1", uid: "u2", name: "סבתא", text: "כל הכבוד, נשמה שלי!", createdAt: now - H }] };
  const likes = new Set(["p2"]);
  const subs = { posts: new Set(), members: new Set(), likes: new Set(), comments: {} };
  const emit = (k, v) => subs[k].forEach((cb) => cb(v));
  const sub = (set, cb, v) => { set.add(cb); setTimeout(() => cb(v), 250); return () => set.delete(cb); };
  const copy = () => posts.map((p) => ({ ...p }));
  const emitPosts = () => emit("posts", copy());

  return {
    demo: true,
    onAuth(cb) { this._auth = cb; setTimeout(() => cb(null), 0); return () => {}; },
    async signIn() { this._auth(me); },
    async signOut() { this._auth(null); },
    async ensureMember() {},
    watchMe: (uid, cb) => { setTimeout(() => cb(members[0]), 0); return () => {}; },
    watchMembers: (cb) => sub(subs.members, cb, [...members]),
    async approveMember(uid) { members = members.map((m) => m.uid === uid ? { ...m, approved: true } : m); emit("members", [...members]); },
    async removeMember(uid) { members = members.filter((m) => m.uid !== uid); emit("members", [...members]); },
    watchPosts: (cb) => sub(subs.posts, cb, copy()),
    uploadVideo(file, onProgress) {
      return new Promise((resolve) => {
        let p = 0;
        const t = setInterval(() => {
          p += 0.12; onProgress(Math.min(p, 1));
          if (p >= 1) { clearInterval(t); const u = URL.createObjectURL(file); resolve({ videoUrl: u, posterUrl: "", downloadUrl: u }); }
        }, 150);
      });
    },
    async createPost(data) {
      posts = [{ id: "p" + Date.now(), ...data, uid: me.uid, authorName: me.name, authorPhoto: "", likeCount: 0, commentCount: 0, createdAt: Date.now() }, ...posts];
      emitPosts();
    },
    async deletePost(id) { posts = posts.filter((p) => p.id !== id); emitPosts(); },
    watchMyLikes: (uid, cb) => sub(subs.likes, cb, new Set(likes)),
    async toggleLike(id, like) {
      like ? likes.add(id) : likes.delete(id);
      posts = posts.map((p) => p.id === id ? { ...p, likeCount: p.likeCount + (like ? 1 : -1) } : p);
      emit("likes", new Set(likes)); emitPosts();
    },
    watchComments(id, cb) {
      (subs.comments[id] ||= new Set()).add(cb);
      setTimeout(() => cb([...(comments[id] || [])]), 200);
      return () => subs.comments[id].delete(cb);
    },
    async addComment(id, text) {
      (comments[id] ||= []).push({ id: "c" + Date.now(), uid: me.uid, name: me.name, text, createdAt: Date.now() });
      posts = posts.map((p) => p.id === id ? { ...p, commentCount: p.commentCount + 1 } : p);
      subs.comments[id]?.forEach((cb) => cb([...comments[id]])); emitPosts();
    },
  };
}
