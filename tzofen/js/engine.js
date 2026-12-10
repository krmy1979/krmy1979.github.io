/* צופן — מנוע החישוב. פונקציות טהורות בלבד, בלי DOM. */
const Engine = (() => {
  const HEB = 'אבגדהוזחטיכלמנסעפצקרשת';
  const SOFIT = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
  const STD = [1,2,3,4,5,6,7,8,9,10,20,30,40,50,60,70,80,90,100,200,300,400];
  const GADOL_SOFIT = { 'ך': 500, 'ם': 600, 'ן': 700, 'ף': 800, 'ץ': 900 };
  const HEB_VOWELS = 'אהוי';
  const LAT_VOWELS = 'AEIOU';
  const MASTERS = [11, 22, 33];

  const digitSum = n => String(Math.abs(n)).split('').reduce((a, c) => a + Number(c), 0);
  function reduce(n, keepMasters = true) {
    while (n > 9 && !(keepMasters && MASTERS.includes(n))) n = digitSum(n);
    return n;
  }
  const base = n => (n > 9 ? digitSum(n) : n); // 11→2, 22→4, 33→6

  /* ----- שם ----- */
  function parseName(raw) {
    const clean = (raw || '').normalize('NFC').replace(/[֑-ׇ]/g, ''); // הסרת ניקוד וטעמים
    const heb = [], lat = [];
    for (const ch of clean) {
      if (SOFIT[ch] || HEB.includes(ch)) heb.push(ch);
      else if (/[a-zA-Z]/.test(ch)) lat.push(ch.toUpperCase());
    }
    const script = heb.length >= lat.length && heb.length ? 'he' : (lat.length ? 'lat' : null);
    return { script, letters: script === 'he' ? heb : lat };
  }

  function nameNumbers(parsed) {
    if (!parsed.script) return null;
    let all = 0, vow = 0, con = 0;
    const digits = Array(10).fill(0);
    for (const ch of parsed.letters) {
      let v, isVowel;
      if (parsed.script === 'he') {
        const b = SOFIT[ch] || ch;
        v = reduce(STD[HEB.indexOf(b)], false); // מספר קטן
        isVowel = HEB_VOWELS.includes(b);
      } else {
        v = ((ch.charCodeAt(0) - 65) % 9) + 1; // פיתגורס
        isVowel = LAT_VOWELS.includes(ch);
      }
      all += v; digits[v]++;
      if (isVowel) vow += v; else con += v;
    }
    const missing = [], present = [];
    for (let d = 1; d <= 9; d++) (digits[d] ? present : missing).push(d);
    let dominant = 1;
    for (let d = 2; d <= 9; d++) if (digits[d] > digits[dominant]) dominant = d;
    return {
      expression: reduce(all), expressionRaw: all,
      soul: vow ? reduce(vow) : null, soulRaw: vow,
      personality: con ? reduce(con) : null, personalityRaw: con,
      missing, dominant, dominantCount: digits[dominant], count: parsed.letters.length
    };
  }

  /* ----- גימטריה ----- */
  function gematria(letters) {
    let std = 0, gadol = 0, katan = 0, siduri = 0;
    for (const ch of letters) {
      const b = SOFIT[ch] || ch, i = HEB.indexOf(b);
      if (i < 0) continue;
      std += STD[i];
      gadol += GADOL_SOFIT[ch] || STD[i];
      katan += reduce(STD[i], false);
      siduri += i + 1;
    }
    return { std, gadol, katan, siduri, katanReduced: reduce(katan, false) };
  }
  const sefiraIndex = g => ((g - 1) % 10) + 1;
  function to22(n) { while (n > 22) n = digitSum(n); return n; }
  const cardFromLetter = ch => HEB.indexOf(SOFIT[ch] || ch); // א→0 (השוטה) … ת→21

  /* ----- תאריך ----- */
  function validDate(d, m, y) {
    const t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
  }
  function lifePath(d, m, y) {
    const sum = reduce(d) + reduce(m) + reduce(digitSum(y));
    return { value: reduce(sum), raw: sum };
  }
  const birthdayNumber = d => reduce(d);
  const personalYear = (d, m, nowYear) => reduce(reduce(d, false) + reduce(m, false) + reduce(digitSum(nowYear), false), false);

  function zodiacIndex(d, m) {
    // גבולות: היום האחרון של כל מזל, לפי חודש
    const lastDay = [19, 18, 20, 19, 20, 20, 22, 22, 22, 22, 21, 21];
    // אינדקס 0=טלה. ינואר עד 19 = גדי(9)
    const signAtStart = [9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8];
    return d <= lastDay[m - 1] ? signAtStart[m - 1] : (signAtStart[m - 1] + 1) % 12;
  }

  function tarotBirth(d, m, y) {
    let n = d + m + y;
    n = digitSum(n);
    while (n > 22) n = digitSum(n);
    const cards = [];
    if (n === 22) { cards.push(0, 4); }
    else if (n === 19) { cards.push(19, 10, 1); }
    else if (n >= 10) { cards.push(n, digitSum(n)); }
    else cards.push(n);
    return { sum: n, cards };
  }
  function tarotYear(d, m, nowYear) {
    let n = digitSum(d + m + nowYear);
    while (n > 22) n = digitSum(n);
    return n === 22 ? 0 : n;
  }

  /* ----- לוח עברי ----- */
  const HEB_MONTH_KEYS = [
    ['tishri', 'tishri'], ['heshvan', 'heshvan'], ['kislev', 'kislev'], ['tevet', 'tevet'],
    ['shevat', 'shevat'], ['adar', 'adar'], ['nisan', 'nisan'], ['iyar', 'iyar'],
    ['sivan', 'sivan'], ['tamuz', 'tamuz'], ['tammuz', 'tamuz'], ['av', 'av'], ['elul', 'elul']
  ];
  function hebNumeral(n) {
    n = n % 1000;
    const H = [[400,'ת'],[300,'ש'],[200,'ר'],[100,'ק'],[90,'צ'],[80,'פ'],[70,'ע'],[60,'ס'],[50,'נ'],[40,'מ'],[30,'ל'],[20,'כ'],[10,'י'],[9,'ט'],[8,'ח'],[7,'ז'],[6,'ו'],[5,'ה'],[4,'ד'],[3,'ג'],[2,'ב'],[1,'א']];
    let s = '';
    for (const [v, ch] of H) {
      while (n >= v) {
        if (n === 15) { s += 'טו'; n = 0; break; }
        if (n === 16) { s += 'טז'; n = 0; break; }
        s += ch; n -= v;
      }
    }
    return s.length > 1 ? s.slice(0, -1) + '״' + s.slice(-1) : s + '׳';
  }
  function hebrewDate(d, m, y, afterSunset) {
    try {
      const t = new Date(Date.UTC(y, m - 1, d + (afterSunset ? 1 : 0), 12));
      const parts = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).formatToParts(t);
      const get = k => (parts.find(p => p.type === k) || {}).value;
      const mName = String(get('month') || '');
      const low = mName.toLowerCase();
      const hit = HEB_MONTH_KEYS.find(([k]) => low.startsWith(k));
      if (!hit) return null;
      const day = parseInt(get('day'), 10), year = parseInt(get('year'), 10);
      if (!day || !year || year < 3000) return null;
      let suffix = '';
      if (/adar\s+ii/i.test(mName)) suffix = ' ב׳'; else if (/adar\s+i/i.test(mName)) suffix = ' א׳';
      return { key: hit[1], day, year, suffix, dayStr: hebNumeral(day), yearStr: hebNumeral(year), weekday: t.getUTCDay() };
    } catch (e) { return null; }
  }

  /* ----- לוח סיני ----- */
  function chineseYear(d, m, y) {
    let cy = null, exact = false;
    if (d && m) {
      try {
        const t = new Date(Date.UTC(y, m - 1, d, 12));
        const parts = new Intl.DateTimeFormat('en-u-ca-chinese', { year: 'numeric', timeZone: 'UTC' }).formatToParts(t);
        const r = parts.find(p => p.type === 'relatedYear');
        if (r && Math.abs(parseInt(r.value, 10) - y) <= 1) { cy = parseInt(r.value, 10); exact = true; }
      } catch (e) { /* נופלים לקירוב */ }
      if (cy === null) cy = (m === 1 || (m === 2 && d < 5)) ? y - 1 : y;
    } else if (m) {
      cy = m === 1 ? y - 1 : y; exact = m > 2;
    } else cy = y;
    return { year: cy, animal: ((cy - 4) % 12 + 12) % 12, element: ((cy % 10) + 10) % 10, exact };
  }

  return { reduce, base, digitSum, parseName, nameNumbers, gematria, sefiraIndex, to22, cardFromLetter,
    validDate, lifePath, birthdayNumber, personalYear, zodiacIndex, tarotBirth, tarotYear,
    hebrewDate, hebNumeral, chineseYear, SOFIT, HEB };
})();

if (typeof module !== 'undefined') module.exports = Engine;
