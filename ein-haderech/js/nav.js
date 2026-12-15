/* עין הדרך — לוגיקת ניווט: הוראות בעברית, הצמדה למסלול, התקדמות וסטייה (ללא תלות בדפדפן) */
(function (root) {
  'use strict';

  const Geo = typeof require !== 'undefined' ? require('./geo.js') : root.Geo;

  const ORDINAL = ['', 'הראשונה', 'השנייה', 'השלישית', 'הרביעית', 'החמישית', 'השישית', 'השביעית', 'השמינית'];
  const TURN = { right: 'ימינה', left: 'שמאלה' };

  function sideOf(mod) {
    if (!mod) return null;
    if (mod.indexOf('right') !== -1) return 'right';
    if (mod.indexOf('left') !== -1) return 'left';
    return null;
  }

  function roadName(step) {
    if (step.name) return step.name;
    if (step.ref) return 'כביש ' + String(step.ref).split(';')[0].trim();
    return '';
  }

  /** הוראה בעברית + סוג האיקון, מתוך צעד בפורמט OSRM */
  function instruction(step) {
    const m = step.maneuver || {};
    const mod = m.modifier || '';
    const side = sideOf(mod);
    const name = roadName(step);
    const to = name ? ' אל ' + name : '';
    const on = name ? ' ב' + name : '';
    const arrow = (kind) => ({ kind, side: side || 'right' });

    switch (m.type) {
      case 'depart':
        return { text: 'צא לדרך' + on, icon: { kind: 'straight' } };
      case 'arrive':
        return { text: 'הגעת ליעד', icon: { kind: 'arrive' } };
      case 'roundabout':
      case 'rotary':
        return {
          text: 'בכיכר, צא ביציאה ' + (ORDINAL[m.exit] || m.exit || 'הקרובה') + to,
          icon: { kind: 'roundabout', exit: m.exit || '' },
        };
      case 'roundabout turn':
        return {
          text: 'בכיכר, ' + (side ? 'פנה ' + TURN[side] : 'המשך ישר') + to,
          icon: { kind: 'roundabout', exit: '' },
        };
      case 'exit roundabout':
      case 'exit rotary':
        return { text: 'צא מהכיכר' + to, icon: { kind: 'straight' } };
      case 'merge':
        return { text: 'השתלב' + (side ? ' ' + TURN[side] : '') + to, icon: arrow('slight') };
      case 'on ramp':
        return { text: 'עלה לכביש' + (side ? ' מ' + (side === 'right' ? 'ימין' : 'שמאל') : '') + to, icon: arrow('slight') };
      case 'off ramp': {
        const dest = step.destinations ? ' לכיוון ' + String(step.destinations).split(',')[0].trim() : to;
        return { text: 'רד ביציאה' + (side ? ' ' + TURN[side] : '') + dest, icon: arrow('slight') };
      }
      case 'fork':
        return { text: 'בהתפצלות, היצמד ' + (side === 'left' ? 'לשמאל' : 'לימין') + to, icon: arrow('slight') };
      case 'end of road':
        return { text: 'בסוף הדרך פנה ' + TURN[side || 'right'] + to, icon: arrow('turn') };
      case 'new name':
        return { text: 'המשך ישר' + on, icon: { kind: 'straight' } };
      default:
        if (mod === 'uturn') return { text: 'בצע פניית פרסה', icon: { kind: 'uturn' } };
        if (!side) return { text: 'המשך ישר' + on, icon: { kind: 'straight' } };
        if (mod.indexOf('slight') === 0) return { text: 'פנה קלות ' + TURN[side] + to, icon: arrow('slight') };
        if (mod.indexOf('sharp') === 0) return { text: 'פנה חדות ' + TURN[side] + to, icon: arrow('sharp') };
        return { text: 'פנה ' + TURN[side] + to, icon: arrow('turn') };
    }
  }

  /** מכין מסלול OSRM לעבודה: נקודות, מרחקים מצטברים וצעדים עם מיקום לאורך המסלול */
  function prepareRoute(osrm) {
    const coords = osrm.geometry.coordinates.map((c) => ({ lon: c[0], lat: c[1] }));
    const cum = [0];
    for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + Geo.distance(coords[i - 1], coords[i]));
    const total = cum[cum.length - 1] || 1;
    const scale = osrm.distance > 0 ? total / osrm.distance : 1;
    const steps = [];
    let at = 0;
    for (const leg of osrm.legs || []) {
      for (const st of leg.steps || []) {
        const ins = instruction(st);
        steps.push({
          at: at * scale,
          length: st.distance * scale,
          duration: st.duration,
          type: (st.maneuver || {}).type,
          name: roadName(st),
          text: ins.text,
          icon: ins.icon,
        });
        at += st.distance;
      }
    }
    return { coords, cum, total, distance: osrm.distance, duration: osrm.duration, steps };
  }

  /** הנקודה הקרובה ביותר על המסלול. מחפש קודם סביב המיקום הקודם, כדי לא לקפוץ לקטע אחר */
  function snap(route, p, hintIdx) {
    const c = route.coords;
    const kx = 111320 * Math.cos((p.lat * Math.PI) / 180);
    const ky = 110540;
    let best = null;
    const scan = (from, to) => {
      for (let i = Math.max(1, from); i <= Math.min(c.length - 1, to); i++) {
        const ax = (c[i - 1].lon - p.lon) * kx;
        const ay = (c[i - 1].lat - p.lat) * ky;
        const dx = (c[i].lon - c[i - 1].lon) * kx;
        const dy = (c[i].lat - c[i - 1].lat) * ky;
        const len2 = dx * dx + dy * dy;
        const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
        const d = Math.hypot(ax + t * dx, ay + t * dy);
        if (!best || d < best.dist) best = { idx: i, t, dist: d };
      }
    };
    if (hintIdx != null) scan(hintIdx - 8, hintIdx + 120);
    if (!best || best.dist > 60) scan(1, c.length - 1);
    if (!best) return null;
    const a = c[best.idx - 1];
    const b = c[best.idx];
    best.lat = a.lat + (b.lat - a.lat) * best.t;
    best.lon = a.lon + (b.lon - a.lon) * best.t;
    best.s = route.cum[best.idx - 1] + (route.cum[best.idx] - route.cum[best.idx - 1]) * best.t;
    best.bearing = Geo.distance(a, b) > 0.5 ? Geo.bearing(a, b) : null;
    return best;
  }

  /** מיקום וכיוון בנקודה s מטרים לאורך המסלול (לסימולציה) */
  function pointAt(route, s) {
    const cum = route.cum;
    const d = Math.max(0, Math.min(route.total, s));
    let lo = 1;
    let hi = cum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] < d) lo = mid + 1;
      else hi = mid;
    }
    const a = route.coords[lo - 1];
    const b = route.coords[lo];
    const seg = cum[lo] - cum[lo - 1];
    const t = seg > 0 ? (d - cum[lo - 1]) / seg : 0;
    return {
      lat: a.lat + (b.lat - a.lat) * t,
      lon: a.lon + (b.lon - a.lon) * t,
      bearing: seg > 0.5 ? Geo.bearing(a, b) : null,
    };
  }

  /** היכן אנחנו במסלול: הצעד הנוכחי, הפנייה הבאה, ומה נשאר */
  function progress(route, s) {
    const steps = route.steps;
    let i = 0;
    while (i + 1 < steps.length && steps[i + 1].at <= s + 5) i++;
    const cur = steps[i];
    const next = steps[i + 1] || null;
    let remainTime = 0;
    for (let j = i + 1; j < steps.length; j++) remainTime += steps[j].duration;
    if (cur) remainTime += cur.duration * (1 - Math.min(1, Math.max(0, (s - cur.at) / Math.max(1, cur.length))));
    return {
      stepIdx: i,
      nextIdx: next ? i + 1 : -1,
      next,
      distToNext: next ? Math.max(0, next.at - s) : 0,
      remainDist: Math.max(0, route.total - s),
      remainTime,
    };
  }

  /** המצלמות שנמצאות על המסלול ובכיוון הנסיעה, לפי הסדר */
  function camsOnRoute(route, cams, maxDist) {
    const out = [];
    const lim = maxDist || 40;
    for (const cam of cams) {
      const sn = snap(route, cam, null);
      if (!sn || sn.dist > lim) continue;
      if (cam.dir != null && sn.bearing != null && Geo.angleDiff(cam.dir, sn.bearing) > 70) continue;
      out.push({ cam, s: sn.s });
    }
    return out.sort((a, b) => a.s - b.s);
  }

  function spokenDist(d) {
    if (d >= 950) {
      const km = Math.round(d / 100) / 10;
      return (km === 1 ? 'קילומטר' : km + ' קילומטר');
    }
    return Math.max(50, Math.round(d / 50) * 50) + ' מטר';
  }

  /**
   * מלווה נסיעה: מצמיד למסלול, מחליט מה לומר ומתי, ומזהה סטייה והגעה.
   * לכל פנייה שלושה שלבים: מרחוק, מקרוב, ועכשיו — והמרחקים גדלים עם המהירות.
   */
  class Guide {
    constructor(route) {
      this.route = route;
      this.hint = null;
      this.target = -1;
      this.stage = 0;
      this.off = 0;
      this.arrived = false;
    }

    update(fix) {
      const route = this.route;
      const sn = snap(route, fix, this.hint);
      if (!sn) return null;
      const v = fix.speed || 0;
      const onRoute = sn.dist <= 45;

      if (onRoute) {
        this.hint = sn.idx;
        this.off = 0;
      } else if (v > 2) {
        this.off++;
      }

      const prog = progress(route, sn.s);
      let speak = null;

      if (onRoute && prog.next) {
        const d = prog.distToNext;
        const fast = v > 19;
        const far = fast ? 800 : 350;
        const near = fast ? 300 : 120;
        const now = Math.max(30, v * 2.5);
        const isArrive = prog.next.type === 'arrive';
        const lead = (dist) =>
          isArrive ? 'בעוד ' + spokenDist(dist) + ' תגיע ליעד' : 'בעוד ' + spokenDist(dist) + ', ' + prog.next.text;

        if (prog.nextIdx !== this.target) {
          this.target = prog.nextIdx;
          this.stage = 0;
          if (d > far * 1.5) {
            speak = 'המשך ' + spokenDist(d);
            this.stage = 0.5;
          }
        }
        if (this.stage < 3 && d <= now) {
          speak = prog.next.text;
          this.stage = 3;
          if (isArrive) this.arrived = true;
        } else if (this.stage < 2 && d <= near) {
          speak = lead(d);
          this.stage = 2;
        } else if (this.stage < 1 && d <= far) {
          speak = lead(d);
          this.stage = 1;
        }
      }
      if (prog.remainDist < 25 && onRoute) this.arrived = true;

      return { snap: sn, onRoute, prog, speak, offRoute: this.off >= 3, arrived: this.arrived };
    }
  }

  const api = { instruction, prepareRoute, snap, pointAt, progress, camsOnRoute, spokenDist, Guide };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Nav = api;
})(typeof self !== 'undefined' ? self : this);
