/* עין הדרך — מאגר המצלמות: הורדה מ-OpenStreetMap (Overpass), שמירה מקומית ודיווחים אישיים */
(function (root) {
  'use strict';

  const Geo = typeof require !== 'undefined' ? require('./geo.js') : root.Geo;

  const ENDPOINTS = [
    'https://overpass-api.de/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];
  const BBOX = '29.4,34.2,33.4,35.95'; // ישראל
  const CACHE_KEY = 'ein.cameras.v1';
  const REPORTS_KEY = 'ein.reports.v1';
  const MAX_AGE = 7 * 24 * 3600 * 1000; // רענון שבועי
  const MOBILE_TTL = 2 * 3600 * 1000; // דיווח על ניידת פג אחרי שעתיים

  const CAMERA_QUERY = `[out:json][timeout:60];
(
  node["highway"="speed_camera"](${BBOX});
  relation["type"="enforcement"](${BBOX});
)->.a;
.a out body;
node(r.a);
out skel;`;

  const ENFORCEMENT_TYPES = { maxspeed: 'speed', traffic_signals: 'redlight', average_speed: 'average' };

  function parseSpeed(v) {
    if (v == null) return null;
    const n = parseInt(String(v), 10);
    return Number.isFinite(n) && n > 0 && n <= 130 ? n : null;
  }

  /** ממיר תשובת Overpass לרשימת מצלמות אחידה */
  function parseOverpass(json) {
    const nodes = new Map();
    const relations = [];
    for (const el of json.elements || []) {
      if (el.type === 'node') {
        const prev = nodes.get(el.id);
        nodes.set(el.id, prev && prev.tags ? prev : el);
      } else if (el.type === 'relation') relations.push(el);
    }

    const cams = new Map();

    for (const rel of relations) {
      const tags = rel.tags || {};
      const type = ENFORCEMENT_TYPES[tags.enforcement];
      if (!type) continue;
      const members = rel.members || [];
      const fromRef = members.find((m) => m.role === 'from' && m.type === 'node');
      const from = fromRef && nodes.get(fromRef.ref);
      for (const m of members) {
        if (m.role !== 'device' || m.type !== 'node') continue;
        const n = nodes.get(m.ref);
        if (!n || n.lat == null) continue;
        let dir = null;
        if (from && from.lat != null && Geo.distance(from, n) > 3) {
          dir = Math.round(Geo.bearing({ lat: from.lat, lon: from.lon }, { lat: n.lat, lon: n.lon }));
        }
        cams.set('n' + n.id, {
          id: 'n' + n.id,
          lat: n.lat,
          lon: n.lon,
          type,
          maxspeed: parseSpeed(tags.maxspeed) || parseSpeed((n.tags || {}).maxspeed),
          dir,
          name: tags.name || null,
        });
      }
    }

    for (const n of nodes.values()) {
      const tags = n.tags;
      if (!tags || tags.highway !== 'speed_camera' || cams.has('n' + n.id)) continue;
      cams.set('n' + n.id, {
        id: 'n' + n.id,
        lat: n.lat,
        lon: n.lon,
        type: 'speed',
        maxspeed: parseSpeed(tags.maxspeed),
        dir: null,
        name: tags.name || null,
      });
    }
    return [...cams.values()];
  }

  async function overpass(query, timeoutMs) {
    let lastErr;
    for (const url of ENDPOINTS) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(url, {
          method: 'POST',
          body: 'data=' + encodeURIComponent(query),
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          signal: ctrl.signal,
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return await res.json();
      } catch (err) {
        lastErr = err;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastErr || new Error('network');
  }

  function readJSON(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function cached() {
    const c = readJSON(CACHE_KEY);
    return c && Array.isArray(c.cams) ? c : null;
  }

  const SHORT_TYPES = { s: 'speed', r: 'redlight', a: 'average' };

  /** המאגר שמגיע יחד עם האפליקציה (data/cameras.json) — נטען מיד, בלי תלות בשרת חיצוני */
  async function bundled() {
    const res = await fetch('data/cameras.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();
    const cams = json.cams.map((c) => ({
      id: c[0],
      lat: c[1],
      lon: c[2],
      type: SHORT_TYPES[c[3]] || 'speed',
      maxspeed: c[4] || null,
      dir: c[5] < 0 ? null : c[5],
      name: null,
    }));
    return { time: json.time, cams };
  }

  /** מוריד את המאגר מחדש ושומר אותו במכשיר */
  async function refresh() {
    const json = await overpass(CAMERA_QUERY, 45000);
    const cams = parseOverpass(json);
    if (!cams.length) throw new Error('empty');
    const entry = { time: Date.now(), cams };
    writeJSON(CACHE_KEY, entry);
    return entry;
  }

  function isStale(entry) {
    return !entry || Date.now() - entry.time > MAX_AGE;
  }

  /* ---- דיווחים אישיים (נשמרים רק במכשיר הזה) ---- */
  function reports() {
    const list = readJSON(REPORTS_KEY) || [];
    const now = Date.now();
    const live = list.filter((r) => r.type !== 'mobile' || now - r.time < MOBILE_TTL);
    if (live.length !== list.length) writeJSON(REPORTS_KEY, live);
    return live;
  }

  function addReport(type, lat, lon, dir) {
    const list = reports();
    const r = {
      id: 'u' + Date.now(),
      lat,
      lon,
      type,
      maxspeed: null,
      dir: dir == null ? null : Math.round(dir),
      name: null,
      user: true,
      time: Date.now(),
    };
    list.push(r);
    writeJSON(REPORTS_KEY, list);
    return r;
  }

  function removeReport(id) {
    writeJSON(REPORTS_KEY, reports().filter((r) => r.id !== id));
  }

  /* ---- המהירות המותרת בכביש הנוכחי ---- */
  const ROAD_RANK = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential'];

  function pickLimit(json) {
    let best = null;
    let bestRank = 99;
    for (const el of json.elements || []) {
      const tags = el.tags || {};
      const limit = parseSpeed(tags.maxspeed);
      if (!limit) continue;
      const base = String(tags.highway || '').replace('_link', '');
      let rank = ROAD_RANK.indexOf(base);
      if (rank < 0) rank = 50;
      if (rank < bestRank) {
        bestRank = rank;
        best = limit;
      }
    }
    return best;
  }

  async function fetchLimit(lat, lon) {
    const q = `[out:json][timeout:8];way(around:20,${lat.toFixed(5)},${lon.toFixed(5)})["highway"]["maxspeed"];out tags;`;
    return pickLimit(await overpass(q, 9000));
  }

  const api = {
    parseOverpass,
    pickLimit,
    cached,
    bundled,
    refresh,
    isStale,
    reports,
    addReport,
    removeReport,
    fetchLimit,
    readJSON,
    writeJSON,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Data = api;
})(typeof self !== 'undefined' ? self : this);
