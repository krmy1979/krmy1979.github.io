/* עין הדרך — חיפוש יעדים וחישוב מסלולים מול שירותים פתוחים של קהילת OpenStreetMap */
(function (root) {
  'use strict';

  const BBOX = { west: 34.2, south: 29.4, east: 35.95, north: 33.4 }; // ישראל
  const ROUTERS = [
    'https://router.project-osrm.org/route/v1/driving/',
    'https://routing.openstreetmap.de/routed-car/route/v1/driving/',
  ];

  async function getJSON(url, timeoutMs) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function uniq(parts) {
    const out = [];
    for (const p of parts) if (p && out.indexOf(p) === -1) out.push(p);
    return out;
  }

  /** חיפוש תוך כדי הקלדה (Photon). near = מיקום נוכחי, כדי להעדיף תוצאות קרובות */
  async function photon(q, near) {
    let url = 'https://photon.komoot.io/api/?limit=7&q=' + encodeURIComponent(q) +
      '&bbox=' + [BBOX.west, BBOX.south, BBOX.east, BBOX.north].join(',');
    if (near) url += '&lat=' + near.lat.toFixed(4) + '&lon=' + near.lon.toFixed(4);
    const json = await getJSON(url, 8000);
    return (json.features || []).map((f) => {
      const p = f.properties || {};
      const street = p.street ? p.street + (p.housenumber ? ' ' + p.housenumber : '') : '';
      const name = p.name || street || p.city || '';
      const sub = uniq([p.name && street !== p.name ? street : '', p.city !== name ? p.city : '', p.district !== name ? p.district : '']);
      return { name, sub: sub.join(', '), lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] };
    }).filter((r) => r.name);
  }

  /** חיפוש מלא (Nominatim) — רק בלחיצה על "חפש", לא בכל אות */
  async function nominatim(q) {
    const url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=7&countrycodes=il,ps&accept-language=he&q=' +
      encodeURIComponent(q);
    const json = await getJSON(url, 9000);
    return (json || []).map((r) => {
      const parts = String(r.display_name || '').split(',').map((s) => s.trim());
      return { name: r.name || parts[0], sub: parts.slice(1, 3).join(', '), lat: Number(r.lat), lon: Number(r.lon) };
    }).filter((r) => r.name && Number.isFinite(r.lat));
  }

  async function search(q, near, full) {
    const text = q.trim();
    if (text.length < 2) return [];
    if (!full) return photon(text, near);
    let out = [];
    try { out = await photon(text, near); } catch (e) { /* עוברים לשירות השני */ }
    if (out.length) return out;
    return nominatim(text);
  }

  /** מסלולי נסיעה (עד שלושה). heading — כיוון הנסיעה הנוכחי, כדי שהמסלול לא יתחיל בפניית פרסה */
  async function routes(from, to, heading) {
    const pts = from.lon.toFixed(6) + ',' + from.lat.toFixed(6) + ';' + to.lon.toFixed(6) + ',' + to.lat.toFixed(6);
    const base = '?overview=full&geometries=geojson&steps=true&alternatives=3';
    const hint = heading != null ? '&bearings=' + Math.round(heading) + ',60;' + '&radiuses=60;unlimited' : '';
    let lastErr;
    for (const extra of hint ? [hint, ''] : ['']) {
      for (const host of ROUTERS) {
        try {
          const json = await getJSON(host + pts + base + extra, 12000);
          if (json.code === 'Ok' && json.routes && json.routes.length) return json.routes;
          lastErr = new Error(json.code || 'no route');
        } catch (e) {
          lastErr = e;
        }
      }
    }
    throw lastErr || new Error('routing');
  }

  root.Route = { search, routes };
})(typeof self !== 'undefined' ? self : this);
