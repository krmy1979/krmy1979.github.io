/* עין הדרך — לוגיקת מרחקים, כיוונים והתרעות (ללא תלות בדפדפן, ניתן לבדיקה ב-Node) */
(function (root) {
  'use strict';

  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const deg = (r) => (r * 180) / Math.PI;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /** מרחק במטרים בין שתי נקודות {lat, lon} */
  function distance(a, b) {
    const dLat = rad(b.lat - a.lat);
    const dLon = rad(b.lon - a.lon);
    const s =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
  }

  /** כיוון במעלות (0 = צפון, 90 = מזרח) מנקודה a אל b */
  function bearing(a, b) {
    const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
    const x =
      Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
      Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
    return (deg(Math.atan2(y, x)) + 360) % 360;
  }

  /** הפרש זוויות 0..180 */
  function angleDiff(a, b) {
    const d = Math.abs(a - b) % 360;
    return d > 180 ? 360 - d : d;
  }

  /** נקודה במרחק dist מטרים מ-p בכיוון brg */
  function destination(p, brg, dist) {
    const d = dist / R;
    const b = rad(brg);
    const lat1 = rad(p.lat);
    const lon1 = rad(p.lon);
    const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b));
    const lon2 =
      lon1 +
      Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));
    return { lat: deg(lat2), lon: deg(lon2) };
  }

  /** מרחק ההתרעה: קבוע לפי ההגדרה, או אוטומטי — כ-25 שניות נסיעה */
  function alertRadius(speedMps, setting) {
    if (setting && setting !== 'auto') return Number(setting);
    return clamp((speedMps || 0) * 25, 300, 1000);
  }

  const MIN_MOVING = 2.8; // מ׳/שנ׳ (כ-10 קמ״ש) — מתחת לזה הכיוון לא אמין

  /**
   * מנוע ההתרעות. לכל מצלמה שלבים: alerted → near → passed.
   * update() מחזיר אירועים חדשים ואת המצלמה הפעילה הקרובה ביותר.
   */
  class AlertEngine {
    constructor() {
      this.state = new Map();
    }

    reset() {
      this.state.clear();
    }

    update(fix, cams, settings) {
      const events = [];
      const radius = alertRadius(fix.speed, settings.distance);
      const moving = fix.speed >= MIN_MOVING && fix.heading != null && !Number.isNaN(fix.heading);
      const speedKmh = (fix.speed || 0) * 3.6;

      for (const cam of cams) {
        const st = this.state.get(cam.id);
        // סינון מהיר לפני חישוב מדויק (כ-2.2 ק״מ)
        if (Math.abs(cam.lat - fix.lat) > 0.02 || Math.abs(cam.lon - fix.lon) > 0.025) {
          if (st) this.state.delete(cam.id);
          continue;
        }
        if (cam.type === 'redlight' && settings.redlight === false) continue;

        const d = distance(fix, cam);
        let diff = null;
        let ahead = false;
        if (moving) {
          diff = angleDiff(fix.heading, bearing(fix, cam));
          ahead = diff <= 30 || (d < 150 && diff <= 60);
          // מצלמה שאוכפת את כיוון הנסיעה הנגדי — לא רלוונטית
          if (ahead && cam.dir != null && angleDiff(fix.heading, cam.dir) > 70) ahead = false;
        }

        if (!st) {
          if (d <= radius && ahead) {
            this.state.set(cam.id, { stage: 'alerted', minDist: d, startDist: d, cam, dist: d });
            events.push({ type: 'approach', cam, dist: d });
          }
          continue;
        }

        st.dist = d;
        if (d < st.minDist) st.minDist = d;

        if (st.stage === 'alerted' && d <= 150 && ahead) {
          st.stage = 'near';
          const over = cam.maxspeed != null && speedKmh > cam.maxspeed;
          events.push({ type: 'near', cam, dist: d, over });
        }

        if (st.stage !== 'passed') {
          const passedIt =
            (st.minDist < 120 && d > st.minDist + 40) || (moving && d < 200 && diff > 100);
          const turnedAway = d > st.minDist + 150;
          if (passedIt) {
            st.stage = 'passed';
            events.push({ type: 'passed', cam });
          } else if (turnedAway) {
            st.stage = 'passed';
            events.push({ type: 'cleared', cam });
          }
        }

        if (d > radius + 400) this.state.delete(cam.id);
      }

      let active = null;
      for (const st of this.state.values()) {
        if (st.stage === 'passed') continue;
        if (!active || st.dist < active.dist) active = st;
      }
      return { events, active, radius };
    }
  }

  const api = { distance, bearing, angleDiff, destination, alertRadius, AlertEngine, MIN_MOVING };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Geo = api;
})(typeof self !== 'undefined' ? self : this);
