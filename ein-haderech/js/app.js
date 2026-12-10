/* עין הדרך — ממשק: מפה, GPS, התרעות קוליות, דיווחים והגדרות */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const SETTINGS_KEY = 'ein.settings.v1';
  const DEFAULTS = { distance: 'auto', voice: true, redlight: true, overspeed: true, tolerance: '5', theme: 'auto' };

  const TYPES = {
    speed: { name: 'מצלמת מהירות', color: '#ffb020' },
    redlight: { name: 'מצלמת רמזור', color: '#ff4d3d' },
    average: { name: 'מצלמת מהירות ממוצעת', color: '#b68cff' },
    mobile: { name: 'ניידת משטרה', color: '#3db8ff' },
  };
  const ICONS = {
    camera: '<svg viewBox="0 0 24 24"><path d="M9 4 7.2 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.2L15 4zm3 5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>',
    light: '<svg viewBox="0 0 24 24"><path d="M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm4 2.5a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zm0 5.3a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zm0 5.3a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z"/></svg>',
    car: '<svg viewBox="0 0 24 24"><path d="M10 2h4v2h-4zM6.5 6h11l2 5.2c.9.3 1.5 1.1 1.5 2.1V19a1 1 0 0 1-1 1h-1.5a1 1 0 0 1-1-1v-1h-11v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5.7c0-1 .6-1.800 1.500-2.100zM7.900 8l-1.100 3h10.400l-1.100-3zM6.500 13a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm11 0a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z"/></svg>',
  };

  const settings = Object.assign({}, DEFAULTS, Data.readJSON(SETTINGS_KEY) || {});
  const engine = new Geo.AlertEngine();

  let map, camLayer, meMarker;
  let dbCams = [];
  let dbTime = null;
  let allCams = [];
  let following = true;
  let muted = false;
  let started = false;
  let watchId = null;
  let lastFix = null;
  let prevPos = null;
  let heading = null;
  let limit = null;
  let limitAt = null;
  let limitTime = 0;
  let limitBusy = false;
  let overAt = 0;
  let demoTimer = null;
  let wakeLock = null;
  let audioCtx = null;
  let voice = null;
  let toastTimer = null;

  /* ---------------- מפה ---------------- */
  function initMap() {
    map = L.map('map', { zoomControl: false, attributionControl: true, preferCanvas: true }).setView([31.8, 34.9], 9);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    camLayer = L.layerGroup().addTo(map);
    map.on('dragstart', () => {
      if (!started) return;
      following = false;
      $('btnCenter').hidden = false;
    });
    applyTheme();
  }

  function applyTheme() {
    let dark = settings.theme === 'dark';
    if (settings.theme === 'auto') {
      const h = new Date().getHours();
      dark = h < 6 || h >= 18;
    }
    document.body.classList.toggle('map-dark', dark);
  }

  function rebuildCams() {
    allCams = dbCams.concat(Data.reports());
    camLayer.clearLayers();
    for (const cam of allCams) {
      const t = TYPES[cam.type] || TYPES.speed;
      const m = L.circleMarker([cam.lat, cam.lon], {
        radius: cam.user ? 9 : 7,
        color: '#ffffff',
        weight: 2,
        fillColor: t.color,
        fillOpacity: 1,
      });
      m.bindPopup(() => popupFor(cam, t));
      m.addTo(camLayer);
    }
  }

  function popupFor(cam, t) {
    const el = document.createElement('div');
    el.className = 'popup';
    const title = document.createElement('b');
    title.textContent = t.name;
    el.appendChild(title);
    const sub = document.createElement('span');
    sub.textContent = cam.user
      ? 'דיווח שלך'
      : cam.maxspeed
        ? 'מהירות מותרת: ' + cam.maxspeed + ' קמ״ש'
        : 'מתוך OpenStreetMap';
    el.appendChild(sub);
    if (cam.user) {
      const del = document.createElement('button');
      del.textContent = 'מחק דיווח';
      del.onclick = () => {
        Data.removeReport(cam.id);
        map.closePopup();
        rebuildCams();
        toast('הדיווח נמחק');
      };
      el.appendChild(document.createElement('br'));
      el.appendChild(del);
    }
    return el;
  }

  function showMe(fix) {
    if (!meMarker) {
      const icon = L.divIcon({
        className: 'me',
        iconSize: [44, 44],
        iconAnchor: [22, 22],
        html: '<svg class="me-arrow" viewBox="0 0 24 24"><path d="M12 2 4.5 20.5 12 17l7.500 3.500z"/></svg>',
      });
      meMarker = L.marker([fix.lat, fix.lon], { icon, interactive: false, zIndexOffset: 1000 }).addTo(map);
      map.setView([fix.lat, fix.lon], 16);
    } else {
      meMarker.setLatLng([fix.lat, fix.lon]);
    }
    const arrow = meMarker.getElement() && meMarker.getElement().querySelector('.me-arrow');
    if (arrow && fix.heading != null) arrow.style.transform = 'rotate(' + fix.heading + 'deg)';
    if (following) map.panTo([fix.lat, fix.lon], { animate: true, duration: 0.5 });
  }

  /* ---------------- מאגר ---------------- */
  function setStatus(text, kind) {
    $('statusText').textContent = text;
    $('statusDot').className = 'status-dot' + (kind ? ' ' + kind : '');
  }

  function dbLabel() {
    if (!dbCams.length) return 'המאגר עדיין לא נטען';
    const d = new Date(dbTime);
    return dbCams.length + ' מצלמות · עודכן ' + d.toLocaleDateString('he-IL');
  }

  function showDb(kind, text) {
    const w = $('welcomeData');
    w.textContent = text;
    w.className = 'welcome-data' + (kind ? ' ' + kind : '');
    $('dbInfo').textContent = dbLabel();
    if (!started) setStatus(text, kind === 'ok' ? 'ok' : kind === 'bad' ? 'bad' : '');
  }

  async function loadCameras(force) {
    const c = Data.cached();
    if (c && !dbCams.length) {
      dbCams = c.cams;
      dbTime = c.time;
      rebuildCams();
      showDb('ok', c.cams.length + ' מצלמות במאגר');
    }
    if (!force && c && !Data.isStale(c)) return;
    if (!c) showDb('', 'מוריד את מאגר המצלמות…');
    try {
      const fresh = await Data.refresh();
      dbCams = fresh.cams;
      dbTime = fresh.time;
      rebuildCams();
      showDb('ok', fresh.cams.length + ' מצלמות במאגר');
      if (force) toast('המאגר עודכן: ' + fresh.cams.length + ' מצלמות');
    } catch (err) {
      if (dbCams.length) {
        showDb('ok', dbCams.length + ' מצלמות במאגר (לא עודכן)');
        if (force) toast('העדכון נכשל. בדוק את החיבור לאינטרנט ונסה שוב.');
      } else {
        showDb('bad', 'המאגר לא נטען. בדוק את החיבור ולחץ "עדכן עכשיו" בהגדרות.');
      }
    }
  }

  /* ---------------- קול ---------------- */
  function unlockAudio() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC && !audioCtx) audioCtx = new AC();
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    } catch (e) { /* אין שמע — ממשיכים בלי */ }
    pickVoice();
  }

  function pickVoice() {
    if (!('speechSynthesis' in window)) return;
    const voices = speechSynthesis.getVoices();
    voice = voices.find((v) => /^he|^iw/i.test(v.lang)) || null;
  }

  function beep(times, freq) {
    if (muted || !audioCtx) return;
    const t0 = audioCtx.currentTime;
    for (let i = 0; i < times; i++) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      const t = t0 + i * 0.22;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.start(t);
      osc.stop(t + 0.18);
    }
  }

  function say(text) {
    if (muted || !settings.voice || !('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'he-IL';
      if (voice) u.voice = voice;
      u.rate = 1.05;
      speechSynthesis.speak(u);
    } catch (e) { /* הצפצוף כבר נשמע */ }
  }

  /* ---------------- התרעות ---------------- */
  function fmtDist(d) {
    if (d >= 1000) return { n: (d / 1000).toFixed(1), u: 'ק״מ' };
    return { n: String(Math.max(0, Math.round(d / 10) * 10)), u: 'מ׳' };
  }

  function handleEvents(events) {
    for (const ev of events) {
      const t = TYPES[ev.cam.type] || TYPES.speed;
      if (ev.type === 'approach') {
        beep(2, 880);
        const meters = Math.max(50, Math.round(ev.dist / 50) * 50);
        let text = t.name + ' בעוד ' + meters + ' מטר';
        if (ev.cam.maxspeed) text += '. המהירות המותרת ' + ev.cam.maxspeed;
        if (ev.cam.type === 'average') text += '. שמור על המהירות לאורך כל המקטע';
        say(text);
      } else if (ev.type === 'near') {
        if (ev.over) {
          beep(3, 1320);
          say('האט');
        } else {
          beep(1, 880);
        }
      } else if (ev.type === 'passed') {
        beep(1, 520);
      }
    }
  }

  function renderAlert(active, radius, speedKmh) {
    const box = $('alert');
    if (!active) {
      box.hidden = true;
      $('status').hidden = false;
      return;
    }
    const cam = active.cam;
    const t = TYPES[cam.type] || TYPES.speed;
    const over = cam.maxspeed != null && speedKmh > cam.maxspeed;
    box.hidden = false;
    $('status').hidden = true;
    box.classList.toggle('over', over);
    $('alertIcon').innerHTML = cam.type === 'redlight' ? ICONS.light : cam.type === 'mobile' ? ICONS.car : ICONS.camera;
    $('alertTitle').textContent = t.name;
    $('alertSub').textContent = over
      ? 'האט — המותר כאן ' + cam.maxspeed + ' קמ״ש'
      : cam.maxspeed
        ? 'המהירות המותרת ' + cam.maxspeed + ' קמ״ש'
        : cam.user
          ? 'לפי דיווח שלך'
          : 'בכיוון הנסיעה שלך';
    const f = fmtDist(active.dist);
    $('alertDist').textContent = f.n;
    $('alertUnit').textContent = f.u;
    const total = Math.max(active.startDist, 1);
    $('alertBar').style.width = Math.min(100, Math.max(0, (1 - active.dist / total) * 100)) + '%';
  }

  function nearestText(fix) {
    let best = Infinity;
    for (const cam of allCams) {
      if (Math.abs(cam.lat - fix.lat) > 0.1 || Math.abs(cam.lon - fix.lon) > 0.12) continue;
      const d = Geo.distance(fix, cam);
      if (d < best) best = d;
    }
    if (!allCams.length) return 'המאגר לא נטען — אין התרעות';
    if (best === Infinity) return 'הדרך פנויה · אין מצלמות ב-10 ק״מ הקרובים';
    const f = fmtDist(best);
    return 'הדרך פנויה · המצלמה הקרובה במרחק ' + f.n + ' ' + f.u;
  }

  /* ---------------- מהירות מותרת ---------------- */
  function maybeFetchLimit(fix) {
    if (limitBusy || demoTimer || fix.speed < Geo.MIN_MOVING) return;
    const now = Date.now();
    const moved = limitAt ? Geo.distance(limitAt, fix) : Infinity;
    if (now - limitTime < 20000 || moved < 350) return;
    limitBusy = true;
    limitTime = now;
    limitAt = { lat: fix.lat, lon: fix.lon };
    Data.fetchLimit(fix.lat, fix.lon)
      .then((v) => { limit = v; })
      .catch(() => { /* משאירים את הערך הקודם */ })
      .finally(() => { limitBusy = false; });
  }

  function renderSpeed(speedKmh, activeCam) {
    const shown = activeCam && activeCam.maxspeed ? activeCam.maxspeed : limit;
    $('speedNum').textContent = String(Math.round(speedKmh));
    $('limitBox').hidden = !shown;
    if (shown) $('limitNum').textContent = String(shown);
    const tol = Number(settings.tolerance) || 0;
    const over = shown != null && speedKmh > shown + tol;
    $('speedBox').classList.toggle('over', shown != null && speedKmh > shown);
    if (over && settings.overspeed && Date.now() - overAt > 30000) {
      overAt = Date.now();
      beep(2, 660);
    }
  }

  /* ---------------- GPS ---------------- */
  function onFix(fix) {
    // כיוון ומהירות: מה-GPS אם יש, אחרת מחושבים מהתזוזה
    if (fix.heading == null || Number.isNaN(fix.heading)) {
      if (prevPos && Geo.distance(prevPos, fix) > 8) {
        heading = Geo.bearing(prevPos, fix);
        if (fix.speed == null) fix.speed = Geo.distance(prevPos, fix) / Math.max(0.5, (fix.time - prevPos.time) / 1000);
        prevPos = fix;
      } else if (!prevPos) prevPos = fix;
      fix.heading = heading;
    } else {
      heading = fix.heading;
      prevPos = fix;
    }
    if (fix.speed == null || Number.isNaN(fix.speed)) fix.speed = 0;
    lastFix = fix;

    const speedKmh = fix.speed * 3.6;
    showMe(fix);
    const res = engine.update(fix, allCams, settings);
    handleEvents(res.events);
    renderAlert(res.active, res.radius, speedKmh);
    renderSpeed(speedKmh, res.active && res.active.cam);
    if (!res.active) setStatus(nearestText(fix), allCams.length ? 'ok' : 'bad');
    maybeFetchLimit(fix);
  }

  function startGps() {
    if (!('geolocation' in navigator)) {
      setStatus('המכשיר לא תומך באיתור מיקום', 'bad');
      return;
    }
    setStatus('מחפש אות GPS…', 'warn');
    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const c = pos.coords;
        onFix({ lat: c.latitude, lon: c.longitude, speed: c.speed, heading: c.heading, time: pos.timestamp || Date.now() });
      },
      (err) => {
        if (err.code === 1) {
          setStatus('אין הרשאת מיקום. אשר גישה למיקום בהגדרות הדפדפן וטען מחדש.', 'bad');
        } else {
          setStatus('אין אות GPS כרגע — מנסה שוב…', 'warn');
        }
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 }
    );
  }

  function stopGps() {
    if (watchId != null) navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }

  async function keepAwake() {
    try {
      if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    } catch (e) { /* לא נתמך — המסך עלול לכבות */ }
  }

  function begin() {
    started = true;
    $('welcome').hidden = true;
    unlockAudio();
    keepAwake();
  }

  /* ---------------- הדגמה ---------------- */
  function startDemo() {
    begin();
    stopGps();
    engine.reset();
    following = true;
    $('btnCenter').hidden = true;

    const center = map.getCenter();
    const here = { lat: center.lat, lon: center.lng };
    let cam = null;
    let best = Infinity;
    for (const c of dbCams) {
      if (c.type !== 'speed') continue;
      const d = Geo.distance(here, c);
      if (d < best) { best = d; cam = c; }
    }
    let temp = null;
    if (!cam) {
      temp = { id: 'demo', lat: here.lat, lon: here.lon, type: 'speed', maxspeed: 80, dir: null, name: null };
      cam = temp;
      allCams = allCams.concat([temp]);
    }
    const dir = cam.dir != null ? cam.dir : 0;
    let pos = Geo.destination(cam, dir + 180, 1300);
    let travelled = 0;
    const step = 12.5; // 90 קמ״ש, עדכון כל חצי שנייה
    if (meMarker) map.setView([pos.lat, pos.lon], 16);
    say('הדגמה. נוסעים לעבר מצלמת מהירות');
    toast('הדגמה: נסיעה במהירות 90 קמ״ש לעבר מצלמה');

    demoTimer = setInterval(() => {
      travelled += step;
      pos = Geo.destination(pos, dir, step);
      onFix({ lat: pos.lat, lon: pos.lon, speed: 25, heading: dir, time: Date.now() });
      if (travelled > 1700) {
        clearInterval(demoTimer);
        demoTimer = null;
        if (temp) allCams = allCams.filter((c) => c !== temp);
        engine.reset();
        prevPos = null;
        heading = null;
        renderAlert(null);
        renderSpeed(0, null);
        toast('ההדגמה הסתיימה. עוברים למיקום האמיתי שלך.');
        startGps();
      }
    }, 500);
  }

  /* ---------------- ממשק ---------------- */
  function toast(text) {
    const el = $('toast');
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3500);
  }

  function saveSettings() {
    Data.writeJSON(SETTINGS_KEY, settings);
  }

  function syncSettingsUi() {
    document.querySelectorAll('.seg').forEach((seg) => {
      const key = seg.dataset.setting;
      seg.querySelectorAll('button').forEach((b) => {
        b.setAttribute('aria-pressed', String(String(settings[key]) === b.dataset.v));
      });
    });
    document.querySelectorAll('input[data-setting]').forEach((inp) => {
      inp.checked = !!settings[inp.dataset.setting];
    });
    $('dbInfo').textContent = dbLabel();
  }

  function bindUi() {
    $('btnStart').onclick = () => {
      begin();
      startGps();
    };
    $('btnDemo').onclick = startDemo;

    $('btnCenter').onclick = () => {
      following = true;
      $('btnCenter').hidden = true;
      if (lastFix) map.setView([lastFix.lat, lastFix.lon], Math.max(map.getZoom(), 15));
    };

    $('btnMute').onclick = () => {
      muted = !muted;
      $('btnMute').setAttribute('aria-pressed', String(muted));
      $('btnMute').setAttribute('aria-label', muted ? 'הפעל התרעות קוליות' : 'השתק התרעות');
      $('icoSound').toggleAttribute('hidden', muted);
      $('icoMuted').toggleAttribute('hidden', !muted);
      if (muted && 'speechSynthesis' in window) speechSynthesis.cancel();
      toast(muted ? 'ההתרעות הקוליות מושתקות' : 'ההתרעות הקוליות פעילות');
    };

    $('btnSettings').onclick = () => {
      syncSettingsUi();
      $('sheetSettings').hidden = false;
    };

    $('btnReport').onclick = () => {
      if (!lastFix) {
        toast('אין עדיין מיקום. אפשר לדווח אחרי שה-GPS מתייצב.');
        return;
      }
      $('sheetReport').hidden = false;
    };

    document.querySelectorAll('[data-report]').forEach((b) => {
      b.onclick = () => {
        if (!lastFix) return;
        Data.addReport(b.dataset.report, lastFix.lat, lastFix.lon, lastFix.speed >= Geo.MIN_MOVING ? lastFix.heading : null);
        rebuildCams();
        $('sheetReport').hidden = true;
        beep(1, 880);
        toast('הדיווח נשמר. תודה!');
      };
    });

    document.querySelectorAll('.sheet').forEach((sheet) => {
      sheet.addEventListener('click', (e) => {
        if (e.target === sheet || e.target.hasAttribute('data-close')) sheet.hidden = true;
      });
    });

    document.querySelectorAll('.seg button').forEach((b) => {
      b.onclick = () => {
        settings[b.parentElement.dataset.setting] = b.dataset.v;
        saveSettings();
        syncSettingsUi();
        applyTheme();
      };
    });
    document.querySelectorAll('input[data-setting]').forEach((inp) => {
      inp.onchange = () => {
        settings[inp.dataset.setting] = inp.checked;
        saveSettings();
      };
    });

    $('btnRefresh').onclick = async () => {
      const b = $('btnRefresh');
      b.classList.add('loading');
      b.textContent = 'מעדכן…';
      await loadCameras(true);
      b.classList.remove('loading');
      b.textContent = 'עדכן עכשיו';
      $('dbInfo').textContent = dbLabel();
    };

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && started) {
        keepAwake();
        applyTheme();
      }
    });
    if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = pickVoice;
  }

  function init() {
    bindUi();
    if (typeof L === 'undefined') {
      showDb('bad', 'המפה לא נטענה. בדוק את החיבור לאינטרנט וטען מחדש.');
      $('btnStart').disabled = true;
      $('btnDemo').disabled = true;
      return;
    }
    initMap();
    syncSettingsUi();
    loadCameras(false);
  }

  init();
})();
