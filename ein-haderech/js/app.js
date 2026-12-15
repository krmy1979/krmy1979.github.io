/* עין הדרך — ממשק: מפה, GPS, התרעות קוליות, דיווחים והגדרות */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const VERSION = 7;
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

  let map, meMarker;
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

  /* ---------------- מפה (וקטורית, בסגנון ניווט) ---------------- */
  const STYLES = {
    light: 'https://tiles.openfreemap.org/styles/liberty',
    dark: 'https://tiles.openfreemap.org/styles/dark',
  };
  const HEBREW_NAME = ['coalesce', ['get', 'name:he'], ['get', 'name']];
  let styleKey = null;
  let camIndex = new Map();
  let userZoom = null;
  let lastEase = 0;

  function wantDark() {
    if (settings.theme === 'dark') return true;
    if (settings.theme === 'light') return false;
    const h = new Date().getHours();
    return h < 6 || h >= 18;
  }

  function initMap() {
    styleKey = wantDark() ? 'dark' : 'light';
    document.body.classList.toggle('map-dark', styleKey === 'dark');
    map = new maplibregl.Map({
      container: 'map',
      style: STYLES[styleKey],
      center: [34.9, 31.6],
      zoom: 7.2,
      maxPitch: 65,
      attributionControl: { compact: true },
    });
    window.einMap = map;
    map.on('style.load', onStyleLoad);
    map.on('dragstart', () => {
      if (!started) return;
      following = false;
      $('btnCenter').hidden = false;
    });
    map.on('zoomend', (e) => {
      if (e.originalEvent) userZoom = map.getZoom();
    });
    map.on('click', 'cams', (e) => {
      const f = e.features && e.features[0];
      const cam = f && camIndex.get(f.properties.id);
      if (cam) openPopup(cam);
    });
  }

  function applyTheme() {
    const key = wantDark() ? 'dark' : 'light';
    if (!map || key === styleKey) return;
    styleKey = key;
    document.body.classList.toggle('map-dark', key === 'dark');
    map.setStyle(STYLES[key]);
  }

  /** אחרי כל טעינת סגנון: שמות בעברית, פחות עומס, ושכבת המצלמות */
  function onStyleLoad() {
    const layers = (map.getStyle().layers || []);
    for (const layer of layers) {
      try {
        // פחות עומס: בלי נקודות עניין ובלי בניינים בתלת-ממד שמסתירים את הרחובות
        if (/^poi/i.test(layer.id) || layer.type === 'fill-extrusion') {
          map.setLayoutProperty(layer.id, 'visibility', 'none');
          continue;
        }
        const tf = layer.type === 'symbol' && layer.layout && layer.layout['text-field'];
        if (tf && JSON.stringify(tf).indexOf('name') !== -1) {
          map.setLayoutProperty(layer.id, 'text-field', HEBREW_NAME);
          // שמות רחובות: גדולים, צפופים וקריאים יותר
          if (layer['source-layer'] === 'transportation_name') {
            map.setLayerZoomRange(layer.id, 12, 24);
            map.setLayoutProperty(layer.id, 'text-size', ['interpolate', ['linear'], ['zoom'], 12, 11, 15, 14, 18, 19]);
            map.setLayoutProperty(layer.id, 'symbol-spacing', 180);
            map.setPaintProperty(layer.id, 'text-halo-width', 2.2);
            map.setPaintProperty(layer.id, 'text-color', styleKey === 'dark' ? '#ffffff' : '#1b2a33');
            map.setPaintProperty(layer.id, 'text-halo-color', styleKey === 'dark' ? '#10171b' : '#ffffff');
          }
        }
      } catch (e) { /* שכבה שלא ניתנת לשינוי — מדלגים */ }
    }
    const firstLabel = layers.find((l) => l.type === 'symbol');
    try {
      addRouteLayers(firstLabel ? firstLabel.id : undefined);
    } catch (e) { /* בלי קו מסלול — ההוראות עדיין עובדות */ }
    if (!map.getSource('cams')) {
      map.addSource('cams', { type: 'geojson', data: camsGeoJSON() });
      map.addLayer({
        id: 'cams',
        type: 'circle',
        source: 'cams',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 7, 3, 12, 7, 15, 12, 18, 18],
          'circle-color': [
            'match', ['get', 'type'],
            'redlight', TYPES.redlight.color,
            'average', TYPES.average.color,
            'mobile', TYPES.mobile.color,
            TYPES.speed.color,
          ],
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 7, 1, 15, 4],
        },
      });
    }
  }

  function camsGeoJSON() {
    return {
      type: 'FeatureCollection',
      features: allCams.map((cam) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [cam.lon, cam.lat] },
        properties: { id: cam.id, type: cam.type },
      })),
    };
  }

  function rebuildCams() {
    allCams = dbCams.concat(Data.reports());
    camIndex = new Map(allCams.map((c) => [c.id, c]));
    const src = map && map.getSource && map.getSource('cams');
    if (src) src.setData(camsGeoJSON());
  }

  let popup = null;
  function openPopup(cam) {
    const t = TYPES[cam.type] || TYPES.speed;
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
        if (popup) popup.remove();
        rebuildCams();
        toast('הדיווח נמחק');
      };
      el.appendChild(document.createElement('br'));
      el.appendChild(del);
    }
    if (popup) popup.remove();
    popup = new maplibregl.Popup({ offset: 14, closeButton: false })
      .setLngLat([cam.lon, cam.lat])
      .setDOMContent(el)
      .addTo(map);
  }

  function driveZoom(speedKmh) {
    if (userZoom != null) return userZoom;
    if (speedKmh < 50) return 17.3;
    if (speedKmh < 90) return 16.6;
    return 16;
  }

  /** מצלמת ניווט: מוטה, מסתובבת לכיוון הנסיעה, והחץ בשליש התחתון של המסך */
  function followCamera(fix, instant) {
    const now = Date.now();
    const moving = fix.speed >= Geo.MIN_MOVING && fix.heading != null;
    const duration = instant ? 0 : Math.min(1200, Math.max(300, now - lastEase));
    lastEase = now;
    map.easeTo({
      center: [fix.lon, fix.lat],
      bearing: moving ? fix.heading : map.getBearing(),
      pitch: 55,
      zoom: driveZoom(fix.speed * 3.6),
      padding: { top: Math.round(window.innerHeight * 0.18), bottom: $('bottom').offsetHeight, left: 0, right: 0 },
      duration,
      easing: (t) => t,
      essential: true,
    });
  }

  function showMe(fix) {
    const first = !meMarker;
    if (first) {
      const el = document.createElement('div');
      el.className = 'me';
      el.innerHTML = '<svg class="me-arrow" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" class="me-ring"/><path d="M24 9 13 35l11-5 11 5z"/></svg>';
      meMarker = new maplibregl.Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'map' })
        .setLngLat([fix.lon, fix.lat])
        .addTo(map);
    } else {
      meMarker.setLngLat([fix.lon, fix.lat]);
    }
    if (fix.heading != null) meMarker.setRotation(fix.heading);
    if (following) followCamera(fix, first);
  }

  /* ---------------- היכן אני: שם הרחוב והיישוב בעברית ---------------- */
  let whereTime = 0;
  let cityName = '';
  let geoTime = 0;
  let geoAt = null;
  let geoBusy = false;

  function pickName(p) {
    return p['name:he'] || p.name || p['name:nonlatin'] || (p.ref ? 'כביש ' + p.ref : null);
  }

  /** שם הכביש הקרוב ביותר, מתוך נתוני המפה שכבר נטענו (בלי פנייה לשרת) */
  function roadFromTiles(fix) {
    try {
      const sources = map.getStyle().sources || {};
      const sid = Object.keys(sources).find((k) => sources[k].type === 'vector');
      if (!sid) return null;
      const feats = map.querySourceFeatures(sid, { sourceLayer: 'transportation_name' });
      const kx = 111320 * Math.cos((fix.lat * Math.PI) / 180);
      const ky = 110540;
      let best = null;
      let bestD = 40; // מטרים
      for (const f of feats) {
        const name = pickName(f.properties || {});
        const g = f.geometry;
        if (!name || !g) continue;
        const lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
        for (const line of lines) {
          for (let i = 1; i < line.length; i++) {
            const ax = (line[i - 1][0] - fix.lon) * kx;
            const ay = (line[i - 1][1] - fix.lat) * ky;
            const bx = (line[i][0] - fix.lon) * kx;
            const by = (line[i][1] - fix.lat) * ky;
            const dx = bx - ax;
            const dy = by - ay;
            const len2 = dx * dx + dy * dy;
            const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
            const d = Math.hypot(ax + t * dx, ay + t * dy);
            if (d < bestD) {
              bestD = d;
              best = name;
            }
          }
        }
      }
      return best;
    } catch (e) {
      return null;
    }
  }

  function setWhere(road) {
    const text = road || '';
    $('whereRoad').textContent = text || cityName;
    $('whereCity').textContent = text ? cityName : '';
    $('where').hidden = !(text || cityName);
  }

  /** שם היישוב (וגם הרחוב, אם המפה לא סיפקה) משירות הכתובות של OpenStreetMap — לכל היותר פעם ב-20 שניות */
  function lookupAddress(fix, needRoad) {
    const now = Date.now();
    if (geoBusy || now - geoTime < 20000) return;
    if (!needRoad && geoAt && Geo.distance(geoAt, fix) < 1000) return;
    if (needRoad && geoAt && Geo.distance(geoAt, fix) < 60) return;
    geoBusy = true;
    geoTime = now;
    geoAt = { lat: fix.lat, lon: fix.lon };
    const url = 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&accept-language=he&lat=' +
      fix.lat.toFixed(5) + '&lon=' + fix.lon.toFixed(5);
    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const a = (j && j.address) || {};
        cityName = a.city || a.town || a.village || a.municipality || a.suburb || cityName;
        const road = a.road || a.pedestrian || null;
        if (needRoad) setWhere(road);
        else $('whereCity').textContent = $('whereRoad').textContent === cityName ? '' : cityName;
      })
      .catch(() => { /* אין רשת — נשארים עם מה שיש */ })
      .finally(() => { geoBusy = false; });
  }

  function updateWhere(fix) {
    const now = Date.now();
    if (now - whereTime < 1500) return;
    whereTime = now;
    const road = roadFromTiles(fix);
    if (road) setWhere(road);
    lookupAddress(fix, !road);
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

  function useCameras(entry) {
    dbCams = entry.cams;
    dbTime = entry.time;
    rebuildCams();
    showDb('ok', entry.cams.length + ' מצלמות במאגר');
  }

  /** סדר הטעינה: המאגר המצורף לאפליקציה (מיידי) → עותק שמור במכשיר אם חדש יותר → רענון ברקע */
  async function loadCameras(force) {
    if (!dbCams.length) {
      let entry = Data.cached();
      try {
        const b = await Data.bundled();
        if (!entry || b.time > entry.time) entry = b;
      } catch (e) { /* אין קובץ מצורף — ממשיכים עם מה שיש */ }
      if (entry) useCameras(entry);
      else showDb('', 'מוריד את מאגר המצלמות…');
    }
    if (!force && dbCams.length && !Data.isStale({ time: dbTime })) return;
    try {
      useCameras(await Data.refresh());
      if (force) toast('המאגר עודכן: ' + dbCams.length + ' מצלמות');
    } catch (err) {
      if (dbCams.length) {
        if (force) toast('שרת העדכונים עמוס כרגע. המאגר הקיים ממשיך לעבוד.');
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
      if (speechSynthesis.pending) speechSynthesis.cancel();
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

    if (nav.active) fix = navTick(fix);
    const speedKmh = fix.speed * 3.6;
    showMe(fix);
    const res = engine.update(fix, allCams, settings);
    handleEvents(res.events);
    renderAlert(res.active, res.radius, speedKmh);
    renderSpeed(speedKmh, res.active && res.active.cam);
    if (!res.active) setStatus(nearestText(fix), allCams.length ? 'ok' : 'bad');
    maybeFetchLimit(fix);
    updateWhere(fix);
  }

  function watchGps() {
    if (watchId != null) return;
    setStatus('מחפש אות GPS…', 'warn');
    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const c = pos.coords;
        onFix({ lat: c.latitude, lon: c.longitude, speed: c.speed, heading: c.heading, time: pos.timestamp || Date.now() });
      },
      (err) => {
        if (err.code === 1) {
          stopGps();
          showLocation('denied');
        } else {
          setStatus('אין אות GPS כרגע — מנסה שוב…', 'warn');
        }
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 }
    );
  }

  /** מסך אישור המיקום: ask (לפני בקשה), wait, denied, weak */
  function showLocation(state) {
    const icon = document.querySelector('#sheetLocation .loc-icon');
    const btn = $('btnAllowLoc');
    icon.className = 'loc-icon' + (state === 'denied' ? ' bad' : '');
    $('locHelp').hidden = state !== 'denied';
    btn.classList.toggle('loading', state === 'wait');
    btn.textContent = state === 'wait' ? 'מחכה לאישור שלך…' : state === 'ask' ? 'אשר גישה למיקום' : 'נסה שוב';
    if (state === 'denied') {
      $('locTitle').textContent = 'הגישה למיקום חסומה';
      $('locText').textContent = 'המכשיר לא נתן לאפליקציה גישה למיקום. כך פותחים אותה:';
      setStatus('אין גישה למיקום — לחץ כאן לאישור', 'bad');
    } else if (state === 'weak') {
      $('locTitle').textContent = 'לא הצלחנו לקבל מיקום';
      $('locText').textContent = 'האישור התקבל, אבל אין כרגע אות. בדוק ששירותי המיקום דולקים, צא למקום פתוח ונסה שוב.';
    } else {
      $('locTitle').textContent = 'צריך אישור למיקום';
      $('locText').textContent = 'כדי להתריע על מצלמות בדרך, האפליקציה צריכה לדעת איפה אתה. לחץ על הכפתור, ובחלון שייפתח בחר "אפשר".';
    }
    $('status').classList.toggle('tap', state === 'denied');
    $('sheetLocation').hidden = false;
  }

  /** לחיצה על הכפתור מפעילה את חלון האישור של המכשיר */
  function requestLocation() {
    if (!('geolocation' in navigator)) {
      setStatus('המכשיר לא תומך באיתור מיקום', 'bad');
      return;
    }
    showLocation('wait');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        $('sheetLocation').hidden = true;
        $('status').classList.remove('tap');
        toast('המיקום אושר. נסיעה טובה!');
        const c = pos.coords;
        onFix({ lat: c.latitude, lon: c.longitude, speed: c.speed, heading: c.heading, time: pos.timestamp || Date.now() });
        watchGps();
      },
      (err) => showLocation(err.code === 1 ? 'denied' : 'weak'),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
    );
  }

  /** אם המיקום כבר אושר בעבר — מתחילים מיד; אחרת מציגים את כפתור האישור */
  async function startGps() {
    if (!('geolocation' in navigator)) {
      setStatus('המכשיר לא תומך באיתור מיקום', 'bad');
      return;
    }
    let state = 'prompt';
    try {
      if (navigator.permissions && navigator.permissions.query) {
        state = (await navigator.permissions.query({ name: 'geolocation' })).state;
      }
    } catch (e) { /* הדפדפן לא מדווח — מבקשים אישור */ }
    if (state === 'granted') watchGps();
    else {
      setStatus('ממתין לאישור מיקום', 'warn');
      showLocation(state === 'denied' ? 'denied' : 'ask');
    }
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
    $('btnSearch').hidden = nav.active;
    unlockAudio();
    keepAwake();
  }

  /* ---------------- הדגמה ---------------- */
  function startDemo() {
    if (nav.active) endNav(false);
    begin();
    stopGps();
    engine.reset();
    following = true;
    $('btnCenter').hidden = true;

    const center = map.getCenter();
    const here = { lat: center.lat, lon: center.lng };
    userZoom = null;
    let cam = null;
    let best = Infinity;
    // מעדיפים מצלמה שכיוון הנסיעה אליה ידוע, כדי שההדגמה תיסע לאורך הכביש
    for (const c of dbCams) {
      if (c.dir == null) continue;
      const d = Geo.distance(here, c);
      if (d < best) { best = d; cam = c; }
    }
    if (!cam) {
      for (const c of dbCams) {
        const d = Geo.distance(here, c);
        if (d < best) { best = d; cam = c; }
      }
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
    say('הדגמה. נוסעים לעבר מצלמה');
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
        toast('ההדגמה הסתיימה.');
        startGps();
      }
    }, 500);
  }

  /* ---------------- ניווט: חיפוש יעד, בחירת מסלול, הוראות ---------------- */
  const RECENTS_KEY = 'ein.recents.v1';
  const nav = { dest: null, routes: [], sel: 0, active: false, guide: null, sim: null, rerouteAt: 0, busy: false };
  let destMarker = null;
  let searchTimer = null;
  let searchSeq = 0;

  function routeFC(selected) {
    const features = [];
    nav.routes.forEach((r, i) => {
      if ((i === nav.sel) !== selected) return;
      features.push({
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: r.coords.map((c) => [c.lon, c.lat]) },
      });
    });
    return { type: 'FeatureCollection', features };
  }

  function drawRoutes() {
    if (!map || !map.getSource) return;
    const main = map.getSource('route');
    const alt = map.getSource('route-alt');
    if (main) main.setData(routeFC(true));
    if (alt) alt.setData(nav.active ? { type: 'FeatureCollection', features: [] } : routeFC(false));
  }

  function addRouteLayers(beforeId) {
    if (map.getSource('route')) return;
    const line = { 'line-cap': 'round', 'line-join': 'round' };
    map.addSource('route-alt', { type: 'geojson', data: routeFC(false) });
    map.addSource('route', { type: 'geojson', data: routeFC(true) });
    map.addLayer({ id: 'route-alt', type: 'line', source: 'route-alt', layout: line,
      paint: { 'line-color': '#7f97ab', 'line-width': 6, 'line-opacity': 0.75 } }, beforeId);
    map.addLayer({ id: 'route-case', type: 'line', source: 'route', layout: line,
      paint: { 'line-color': '#ffffff', 'line-width': 12 } }, beforeId);
    map.addLayer({ id: 'route', type: 'line', source: 'route', layout: line,
      paint: { 'line-color': '#1f8fff', 'line-width': 8 } }, beforeId);
  }

  function fmtDuration(sec) {
    const m = Math.max(1, Math.round(sec / 60));
    if (m < 60) return m + ' דק׳';
    return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ' שע׳';
  }

  function fmtKm(d) {
    const f = fmtDist(d);
    return f.n + ' ' + f.u;
  }

  /* ----- חיפוש ----- */
  function recents() {
    return Data.readJSON(RECENTS_KEY) || [];
  }

  function addRecent(p) {
    const list = recents().filter((r) => r.name !== p.name || Math.abs(r.lat - p.lat) > 1e-4);
    list.unshift({ name: p.name, sub: p.sub || '', lat: p.lat, lon: p.lon });
    Data.writeJSON(RECENTS_KEY, list.slice(0, 6));
  }

  function renderResults(list, isRecent) {
    const ul = $('searchResults');
    ul.textContent = '';
    for (const p of list) {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      const name = document.createElement('b');
      name.textContent = p.name;
      name.dir = 'auto';
      btn.appendChild(name);
      const sub = document.createElement('span');
      sub.textContent = p.sub || '';
      sub.dir = 'auto';
      if (isRecent) {
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = 'יעד קודם';
        btn.appendChild(tag);
      }
      if (p.sub) btn.appendChild(sub);
      btn.onclick = () => chooseDest(p);
      li.appendChild(btn);
      ul.appendChild(li);
    }
  }

  function showRecents() {
    const list = recents();
    renderResults(list, true);
    $('searchHint').textContent = list.length ? 'בחר יעד קודם, או הקלד יעד חדש.' : 'הקלד כתובת, עיר או שם מקום.';
  }

  function openSearch() {
    $('searchInput').value = '';
    showRecents();
    $('sheetSearch').hidden = false;
    setTimeout(() => $('searchInput').focus(), 60);
  }

  function runSearch(full) {
    const q = $('searchInput').value;
    if (q.trim().length < 2) {
      showRecents();
      return;
    }
    const seq = ++searchSeq;
    $('searchHint').textContent = 'מחפש…';
    Route.search(q, lastFix, full)
      .then((list) => {
        if (seq !== searchSeq) return;
        renderResults(list, false);
        $('searchHint').textContent = list.length ? '' : 'לא נמצאו תוצאות. נסה ניסוח אחר, או לחץ "חפש" במקלדת לחיפוש רחב יותר.';
      })
      .catch(() => {
        if (seq !== searchSeq) return;
        $('searchHint').textContent = 'החיפוש לא זמין כרגע. בדוק את החיבור לאינטרנט ונסה שוב.';
      });
  }

  /* ----- בחירת מסלול ----- */
  function origin() {
    if (lastFix) return { lat: lastFix.lat, lon: lastFix.lon };
    const c = map.getCenter();
    return { lat: c.lat, lon: c.lng };
  }

  function chooseDest(p) {
    $('sheetSearch').hidden = true;
    $('searchInput').blur();
    addRecent(p);
    nav.dest = p;
    if (!lastFix) toast('אין עדיין מיקום — המסלול מחושב ממרכז המפה.');
    else toast('מחשב מסלול…');
    const moving = lastFix && lastFix.speed >= Geo.MIN_MOVING && lastFix.heading != null;
    Route.routes(origin(), p, moving ? lastFix.heading : null)
      .then((list) => {
        nav.routes = list.slice(0, 3).map((r) => {
          const route = Nav.prepareRoute(r);
          route.cams = Nav.camsOnRoute(route, dbCams);
          return route;
        });
        nav.sel = 0;
        showRoutePreview();
      })
      .catch(() => toast('לא הצלחנו לחשב מסלול. השרת עמוס או שאין חיבור — נסה שוב בעוד רגע.'));
  }

  function fitRoute(bottomPad) {
    const r = nav.routes[nav.sel];
    if (!r) return;
    let w = 180, s = 90, e = -180, n = -90;
    for (const c of r.coords) {
      if (c.lon < w) w = c.lon;
      if (c.lon > e) e = c.lon;
      if (c.lat < s) s = c.lat;
      if (c.lat > n) n = c.lat;
    }
    map.fitBounds([[w, s], [e, n]], {
      padding: { top: 120, bottom: bottomPad, left: 48, right: 48 },
      pitch: 0,
      bearing: 0,
      duration: 700,
    });
  }

  function renderRouteList() {
    const box = $('routeList');
    box.textContent = '';
    const minCams = Math.min.apply(null, nav.routes.map((r) => r.cams.length));
    nav.routes.forEach((r, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(i === nav.sel));
      const time = document.createElement('span');
      time.className = 'r-time';
      time.textContent = fmtDuration(r.duration);
      const dist = document.createElement('span');
      dist.className = 'r-dist';
      dist.textContent = fmtKm(r.distance);
      const note = document.createElement('span');
      note.className = 'r-note';
      const cams = document.createElement('b');
      const n = r.cams.length;
      cams.textContent = n === 0 ? 'ללא מצלמות ידועות' : n === 1 ? 'מצלמה אחת בדרך' : n + ' מצלמות בדרך';
      if (n === 0) cams.className = 'good';
      note.appendChild(cams);
      const tags = [];
      if (i === 0 && nav.routes.length > 1) tags.push('המהיר ביותר');
      if (i > 0 && n === minCams && n < nav.routes[0].cams.length) tags.push('הכי מעט מצלמות');
      if (tags.length) note.appendChild(document.createTextNode(' · ' + tags.join(' · ')));
      btn.appendChild(time);
      btn.appendChild(dist);
      btn.appendChild(note);
      btn.onclick = () => {
        nav.sel = i;
        drawRoutes();
        renderRouteList();
        fitRoute($('sheetRoute').firstElementChild.offsetHeight + 24);
      };
      box.appendChild(btn);
    });
  }

  function showRoutePreview() {
    const p = nav.dest;
    following = false;
    $('routeDest').textContent = p.name;
    $('routeDestSub').textContent = p.sub || '';
    if (destMarker) destMarker.remove();
    const el = document.createElement('div');
    el.className = 'dest-pin';
    el.innerHTML = '<svg viewBox="0 0 24 24"><path fill="#ff4d3d" stroke="#fff" stroke-width="1.500" d="M12 2a7 7 0 0 0-7 7c0 5.200 7 13 7 13s7-7.800 7-13a7 7 0 0 0-7-7z"/><circle cx="12" cy="9" r="2.500" fill="#fff"/></svg>';
    destMarker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([p.lon, p.lat]).addTo(map);
    drawRoutes();
    renderRouteList();
    $('sheetRoute').hidden = false;
    fitRoute($('sheetRoute').firstElementChild.offsetHeight + 24);
  }

  function clearRoute() {
    nav.routes = [];
    nav.dest = null;
    drawRoutes();
    if (destMarker) destMarker.remove();
    destMarker = null;
  }

  /* ----- נסיעה ----- */
  const TURN_PATHS = {
    straight: '<path d="M12 20V5"/><path d="M6.500 10.500 12 5l5.500 5.500"/>',
    turn: '<path d="M7 20v-7a3 3 0 0 1 3-3h8"/><path d="M14.500 6.500 18 10l-3.500 3.500"/>',
    slight: '<path d="M9 20v-6l7-7"/><path d="M11 7h5v5"/>',
    sharp: '<path d="M8 20V6l8 8"/><path d="M16 9v5h-5"/>',
    uturn: '<path d="M7 20V9.500a4 4 0 0 1 8 0V17"/><path d="M11.500 13.500 15 17l3.500-3.500"/>',
    arrive: '<path d="M7 21V4"/><path d="M7 5h10l-2 3.500 2 3.500H7"/>',
  };

  function turnIcon(icon) {
    if (icon.kind === 'roundabout') {
      const num = icon.exit ? '<text x="12" y="14.200" text-anchor="middle">' + Number(icon.exit) + '</text>' : '';
      return '<svg viewBox="0 0 24 24"><circle cx="12" cy="11" r="6"/><path d="M12 21v-4"/>' + num + '</svg>';
    }
    const body = TURN_PATHS[icon.kind] || TURN_PATHS.straight;
    const flip = icon.side === 'left' ? ' transform="translate(24 0) scale(-1 1)"' : '';
    return '<svg viewBox="0 0 24 24"><g' + flip + '>' + body + '</g></svg>';
  }

  function renderNav(prog) {
    const next = prog.next;
    const f = fmtDist(next ? prog.distToNext : prog.remainDist);
    $('turnDist').textContent = f.n;
    $('turnUnit').textContent = f.u;
    $('turnText').textContent = next ? next.text : 'המשך ישר';
    $('turnIcon').innerHTML = turnIcon(next ? next.icon : { kind: 'straight' });
    const eta = new Date(Date.now() + prog.remainTime * 1000);
    $('navEta').textContent = eta.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
    $('navSub').textContent = fmtDuration(prog.remainTime) + ' · ' + fmtKm(prog.remainDist);
  }

  function setNavUi(on) {
    document.querySelector('.top').classList.toggle('nav', on);
    $('turn').hidden = !on;
    $('navInfo').hidden = !on;
    $('btnSearch').hidden = on || !started;
  }

  function startNav(simulate) {
    const route = nav.routes[nav.sel];
    if (!route) return;
    $('sheetRoute').hidden = true;
    nav.routes = [route];
    nav.sel = 0;
    nav.active = true;
    nav.guide = new Nav.Guide(route);
    following = true;
    userZoom = null;
    $('btnCenter').hidden = true;
    drawRoutes();
    setNavUi(true);
    renderNav(Nav.progress(route, 0));
    keepAwake();
    say('מתחילים בניווט אל ' + nav.dest.name);
    if (simulate) startSim(route);
    else if (lastFix) onFix(Object.assign({}, lastFix, { time: Date.now() }));
    else startGps();
  }

  function stopSim() {
    if (nav.sim) clearInterval(nav.sim);
    nav.sim = null;
  }

  function endNav(arrived) {
    const wasSim = !!nav.sim;
    stopSim();
    nav.active = false;
    nav.guide = null;
    clearRoute();
    setNavUi(false);
    toast(arrived ? 'הגעת ליעד. נסיעה טובה הלאה!' : 'הניווט הסתיים.');
    if (wasSim) {
      // אחרי שהעדכון הנוכחי מסתיים: מנקים את נתוני הניסיון וחוזרים למיקום האמיתי
      setTimeout(() => {
        engine.reset();
        prevPos = null;
        heading = null;
        lastFix = null;
        renderAlert(null);
        renderSpeed(0, null);
        $('where').hidden = true;
        startGps();
      }, 0);
    }
  }

  /** נסיעת ניסיון לאורך המסלול, במהירות כפולה, כדי לראות ולשמוע את ההוראות בלי לנסוע */
  function startSim(route) {
    stopGps();
    if (demoTimer) {
      clearInterval(demoTimer);
      demoTimer = null;
    }
    engine.reset();
    let s = 0;
    nav.sim = setInterval(() => {
      if (!nav.active) {
        stopSim();
        return;
      }
      const cur = route.steps[Nav.progress(route, s).stepIdx];
      const v = Math.min(30, Math.max(6, cur ? cur.length / Math.max(1, cur.duration) : 14));
      s += v * 0.5;
      const p = Nav.pointAt(route, s);
      onFix({ lat: p.lat, lon: p.lon, speed: v, heading: p.bearing, time: Date.now() });
    }, 250);
  }

  function reroute(fix) {
    const now = Date.now();
    if (nav.busy || now - nav.rerouteAt < 10000 || !nav.dest) return;
    nav.busy = true;
    nav.rerouteAt = now;
    toast('סטית מהמסלול — מחשב מסלול מחדש');
    say('מחשב מסלול מחדש');
    const moving = fix.speed >= Geo.MIN_MOVING && fix.heading != null;
    Route.routes(fix, nav.dest, moving ? fix.heading : null)
      .then((list) => {
        if (!nav.active) return;
        const route = Nav.prepareRoute(list[0]);
        route.cams = Nav.camsOnRoute(route, dbCams);
        nav.routes = [route];
        nav.sel = 0;
        nav.guide = new Nav.Guide(route);
        drawRoutes();
      })
      .catch(() => toast('לא הצלחנו לחשב מסלול חדש. ממשיכים לנסות.'))
      .finally(() => { nav.busy = false; });
  }

  /** עדכון ניווט בכל קריאת מיקום. מחזיר את המיקום המוצמד למסלול, לתצוגה מדויקת יותר */
  function navTick(fix) {
    const r = nav.guide && nav.guide.update(fix);
    if (!r) return fix;
    if (r.speak) say(r.speak);
    renderNav(r.prog);
    if (r.arrived) {
      endNav(true);
      return fix;
    }
    if (r.offRoute && !nav.sim) reroute(fix);
    if (r.onRoute && r.snap.dist <= 35) {
      const useRoad = fix.speed >= Geo.MIN_MOVING && r.snap.bearing != null;
      return Object.assign({}, fix, { lat: r.snap.lat, lon: r.snap.lon, heading: useRoad ? r.snap.bearing : fix.heading });
    }
    return fix;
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
    $('btnAllowLoc').onclick = requestLocation;

    $('btnSearch').onclick = openSearch;
    $('searchInput').addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => runSearch(false), 350);
    });
    $('searchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      clearTimeout(searchTimer);
      runSearch(true);
    });
    $('btnGo').onclick = () => startNav(false);
    $('btnSim').onclick = () => startNav(true);
    $('btnCancelRoute').onclick = () => {
      $('sheetRoute').hidden = true;
      clearRoute();
      following = true;
      if (lastFix) followCamera(lastFix, false);
    };
    $('btnEndNav').onclick = () => endNav(false);
    $('btnOverview').onclick = () => {
      following = false;
      $('btnCenter').hidden = false;
      fitRoute($('bottom').offsetHeight + 40);
    };
    if ('ResizeObserver' in window) {
      new ResizeObserver(() => {
        document.documentElement.style.setProperty('--bottom-h', $('bottom').offsetHeight + 'px');
      }).observe($('bottom'));
    }
    $('status').onclick = () => {
      if ($('status').classList.contains('tap')) showLocation('denied');
    };
    $('versionInfo').textContent = 'גרסה ' + VERSION;

    $('btnCenter').onclick = () => {
      following = true;
      $('btnCenter').hidden = true;
      userZoom = null;
      if (lastFix) followCamera(lastFix, false);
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

  /** בודק אם עלתה גרסה חדשה לאתר, וטוען אותה בלי להסתמך על המטמון של הדפדפן */
  function checkForUpdate() {
    fetch('version.json?' + Date.now(), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j || !(j.v > VERSION)) return;
        let tried = null;
        try { tried = sessionStorage.getItem('ein.update'); } catch (e) { /* ממשיכים */ }
        if (tried === String(j.v)) return;
        try { sessionStorage.setItem('ein.update', String(j.v)); } catch (e) { /* ממשיכים */ }
        location.replace(location.pathname + '?v=' + j.v);
      })
      .catch(() => { /* אין רשת — נשארים בגרסה הנוכחית */ });
  }

  function init() {
    checkForUpdate();
    bindUi();
    if (typeof maplibregl === 'undefined') {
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
