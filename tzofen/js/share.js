/* צופן — שליחת הקריאה: כרטיס תמונה מעוצב והודעת וואטסאפ מוכנה. */
const Share = (() => {
  const N = n => DATA.numbers[n];
  const SITE = /^https?:/.test(location.protocol) ? location.origin + location.pathname.replace(/index\.html$/, '') : 'https://krmy1979.github.io/tzofen/';
  const C = { ink: '#0e1220', panel: '#161b2c', line: '#2c3350', gold: '#d9b25f', soft: '#f1dfb3', dim: '#8f7a48', text: '#ece6d6', muted: '#aaa690' };
  const SERIF = '"Frank Ruhl Libre", "David", "Times New Roman", serif', SANS = 'Heebo, Arial, sans-serif';
  const W = 1080, PAD = 96;
  let cur = null; // { M, file, url }

  /* ---------- נתוני הקריאה ---------- */
  function birthCards(M) {
    const out = [];
    if (M.tarot) {
      const n = M.tarot.cards.length;
      const roles = n === 1 ? ['קלף האישיות והנשמה'] : n === 2 ? ['קלף האישיות', 'קלף הנשמה'] : ['קלף לידה', 'קלף לידה', 'קלף לידה'];
      M.tarot.cards.forEach((c, i) => out.push({ i: c, role: roles[i] }));
    }
    if (M.he && out.length < 3) {
      const ci = Engine.to22(M.gem.std) - 1;
      if (!out.some(x => x.i === ci)) out.push({ i: ci, role: 'קלף השם' });
    }
    return out;
  }
  function chips(M) {
    const a = [];
    if (M.zod != null) a.push('מזל ' + DATA.zodiac[M.zod].name);
    if (M.heb) { const hm = DATA.hebMonths[M.heb.key]; a.push(`${M.heb.dayStr} ב${hm.name}${M.heb.suffix}`); }
    if (M.cn) a.push('שנת ה' + DATA.chinese[M.cn.animal].name);
    if (M.he) { a.push('גימטריה ' + M.gem.std); a.push('ספירת ' + DATA.sefirot[Engine.sefiraIndex(M.gem.std)].name); }
    if (M.elTotal >= 3) a.push('יסוד ה' + M.elTop);
    return a;
  }

  /* ---------- ציור הכרטיס ---------- */
  function wrap(ctx, text, max) {
    const words = String(text).split(/\s+/), lines = []; let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (line && ctx.measureText(t).width > max) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function star(ctx, cx, cy, R, r, n) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = Math.PI * i / n - Math.PI / 2, q = i % 2 ? r : R; ctx[i ? 'lineTo' : 'moveTo'](cx + q * Math.cos(a), cy + q * Math.sin(a)); }
    ctx.closePath(); ctx.fill();
  }
  function divider(ctx, y) {
    ctx.strokeStyle = C.dim; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(W / 2 - 200, y); ctx.lineTo(W / 2 - 26, y); ctx.moveTo(W / 2 + 26, y); ctx.lineTo(W / 2 + 200, y); ctx.stroke();
    ctx.fillStyle = C.gold; star(ctx, W / 2, y, 13, 5, 4);
  }
  const artImage = art => new Promise(res => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110" width="400" height="440" fill="none" stroke="${C.soft}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:${C.soft}">${art}</svg>`;
    const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null);
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
  function drawCard(ctx, x, y, w, h, card, img) {
    const g = ctx.createLinearGradient(x, y, x + w * .3, y + h); g.addColorStop(0, '#242c52'); g.addColorStop(1, '#111627');
    ctx.save(); ctx.shadowColor = '#000a'; ctx.shadowBlur = 36; ctx.shadowOffsetY = 16; rr(ctx, x, y, w, h, 18); ctx.fillStyle = g; ctx.fill(); ctx.restore();
    ctx.strokeStyle = C.dim; ctx.lineWidth = 2; rr(ctx, x, y, w, h, 18); ctx.stroke();
    ctx.strokeStyle = '#d9b25f66'; ctx.lineWidth = 1.5; rr(ctx, x + 8, y + 8, w - 16, h - 16, 12); ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = C.gold; ctx.font = `500 24px ${SERIF}`; ctx.fillText(card.num, x + w / 2, y + 44);
    if (card.letter) { ctx.fillStyle = C.dim; ctx.font = `500 26px ${SERIF}`; ctx.fillText(card.letter, x + w - 34, y + 46); }
    const aw = w - 44, ah = aw * 1.1;
    if (img) ctx.drawImage(img, x + 22, y + 58 + (h - 58 - 58 - ah) / 2, aw, ah);
    ctx.fillStyle = C.gold; ctx.font = `500 23px ${SANS}`;
    let nm = card.name; while (ctx.measureText(nm).width > w - 28 && nm.length > 3) nm = nm.slice(0, -1);
    ctx.fillText(nm, x + w / 2, y + h - 26);
  }

  function paint(ctx, H, M, imgs, measure) {
    const cards = birthCards(M), top = M.topNum, maxW = W - PAD * 2;
    ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    if (!measure) {
      ctx.fillStyle = C.ink; ctx.fillRect(0, 0, W, H);
      let g = ctx.createRadialGradient(W / 2, -80, 0, W / 2, -80, 900); g.addColorStop(0, '#273260'); g.addColorStop(1, '#0e122000');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      g = ctx.createRadialGradient(W / 2, H + 120, 0, W / 2, H + 120, 700); g.addColorStop(0, '#3a2f1855'); g.addColorStop(1, '#0e122000');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // כוכבים עדינים, קבועים לפי השם
      let s = 0; for (const ch of M.full) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
      const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
      for (let i = 0; i < 70; i++) { const x = 60 + rnd() * (W - 120), y = 60 + rnd() * (H - 380), r = rnd(); ctx.fillStyle = r > .9 ? '#f1dfb366' : '#f1dfb322'; if (r > .9) star(ctx, x, y, 7, 2.4, 4); else { ctx.beginPath(); ctx.arc(x, y, 1 + r * 1.6, 0, 7); ctx.fill(); } }
      ctx.strokeStyle = C.dim; ctx.lineWidth = 3; rr(ctx, 30, 30, W - 60, H - 60, 30); ctx.stroke();
      ctx.strokeStyle = '#d9b25f55'; ctx.lineWidth = 1.5; rr(ctx, 44, 44, W - 88, H - 88, 20); ctx.stroke();
      ctx.fillStyle = C.gold; [[66, 66], [W - 66, 66], [66, H - 66], [W - 66, H - 66]].forEach(p => star(ctx, p[0], p[1], 12, 4.5, 4));
    }
    let y = 150;
    ctx.fillStyle = C.dim; ctx.font = `500 30px ${SERIF}`; ctx.fillText('א   ·   ז   ·   ת', W / 2, y);
    y += 78; ctx.font = `500 42px ${SERIF}`; ctx.fillText('הצופן של', W / 2, y);

    // השם: מתאים את עצמו לרוחב
    let fs = 132, lines;
    do { ctx.font = `700 ${fs}px ${SERIF}`; lines = wrap(ctx, M.full, maxW); fs -= 6; } while ((lines.length > 2 || lines.some(l => ctx.measureText(l).width > maxW)) && fs > 54);
    fs += 6; ctx.fillStyle = C.soft;
    lines.slice(0, 2).forEach(l => { y += fs * 1.06; ctx.fillText(l, W / 2, y); });
    y += 62; if (!measure) divider(ctx, y);

    // מספרי הליבה
    y += 54;
    const n = M.cores.length, gap = 18, tw = Math.min(178, (maxW - gap * (n - 1)) / n), th = 190, rowW = tw * n + gap * (n - 1);
    M.cores.forEach(([k, v], i) => {
      const x = W / 2 + rowW / 2 - tw - i * (tw + gap); // מימין לשמאל
      if (measure) return;
      rr(ctx, x, y, tw, th, 20); ctx.fillStyle = '#0b0f1bcc'; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = C.gold; ctx.font = `700 92px ${SERIF}`; ctx.fillText(String(v), x + tw / 2, y + 108);
      ctx.fillStyle = C.muted; ctx.font = `400 27px ${SANS}`; ctx.fillText(k, x + tw / 2, y + 158);
    });
    y += th + 84;

    // הקו הבולט
    ctx.fillStyle = C.dim; ctx.font = `500 32px ${SERIF}`; ctx.fillText('הקו הבולט במפה', W / 2, y);
    y += 86; ctx.fillStyle = C.gold; ctx.font = `700 80px ${SERIF}`; ctx.fillText(N(top).title, W / 2, y);
    y += 30; ctx.fillStyle = C.text; ctx.font = `400 38px ${SANS}`;
    wrap(ctx, N(top).core, maxW - 40).forEach(l => { y += 58; ctx.fillText(l, W / 2, y); });
    y += 62; ctx.fillStyle = C.soft; ctx.font = `500 32px ${SANS}`;
    wrap(ctx, 'מתנות: ' + N(top).gifts, maxW - 40).forEach((l, i) => { if (i) y += 48; ctx.fillText(l, W / 2, y); });

    // קלפים
    if (cards.length) {
      y += 76;
      const cw = 220, ch = Math.round(cw * 12 / 7), cg = 46, tot = cw * cards.length + cg * (cards.length - 1);
      cards.forEach((c, i) => {
        const x = W / 2 + tot / 2 - cw - i * (cw + cg);
        if (measure) return;
        drawCard(ctx, x, y, cw, ch, Tarot.deck[c.i], imgs[i]);
        ctx.fillStyle = C.muted; ctx.font = `400 27px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText(c.role, x + cw / 2, y + ch + 46);
      });
      y += ch + 46;
    }

    // תגיות
    const cs = chips(M);
    if (cs.length) {
      y += 64; ctx.font = `500 30px ${SANS}`;
      const ph = 60, px = 28, cgap = 14, rows = [[]]; let rw = 0;
      cs.forEach(t => { const w = ctx.measureText(t).width + px * 2; if (rw + w > maxW && rows[rows.length - 1].length) { rows.push([]); rw = 0; } rows[rows.length - 1].push({ t, w }); rw += w + cgap; });
      rows.forEach(r => {
        const total = r.reduce((a, b) => a + b.w, 0) + cgap * (r.length - 1); let x = W / 2 + total / 2;
        r.forEach(c => { x -= c.w; if (!measure) { rr(ctx, x, y, c.w, ph, ph / 2); ctx.strokeStyle = C.dim; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = C.soft; ctx.fillText(c.t, x + c.w / 2, y + 41); } x -= cgap; });
        y += ph + cgap;
      });
      y -= cgap;
    }
    if (measure) return y;

    // חתימה
    const fy = H - 96;
    ctx.fillStyle = C.dim; ctx.font = `400 25px ${SANS}`; ctx.direction = 'ltr'; ctx.fillText(SITE.replace(/^https?:\/\//, '').replace(/\/$/, ''), W / 2, fy); ctx.direction = 'rtl';
    ctx.fillStyle = C.muted; ctx.font = `400 28px ${SANS}`; ctx.fillText('מפת אישיות לפי השם והתאריך · להתבוננות ולהנאה', W / 2, fy - 48);
    ctx.fillStyle = C.soft; ctx.font = `700 70px ${SERIF}`; ctx.fillText('צופן', W / 2, fy - 104);
    divider(ctx, fy - 196);
    return y;
  }

  async function makeImage(M) {
    try { await Promise.race([Promise.all([document.fonts.load('700 100px "Frank Ruhl Libre"', 'צופן'), document.fonts.load('500 30px Heebo', 'צופן'), document.fonts.load('400 30px Heebo', 'צופן')]), new Promise(r => setTimeout(r, 2500))]); } catch (e) { /* גופן חלופי */ }
    const imgs = await Promise.all(birthCards(M).map(c => artImage(Tarot.deck[c.i].art)));
    const probe = document.createElement('canvas'); probe.width = W; probe.height = 10;
    const end = paint(probe.getContext('2d'), 0, M, imgs, true);
    const H = Math.max(1350, Math.ceil(end + 330));
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    paint(cv.getContext('2d'), H, M, imgs, false);
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    const safe = M.full.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'kria';
    return { canvas: cv, safe, file: new File([blob], `tzofen-${safe}.png`, { type: 'image/png' }) };
  }

  /* ---------- נוסח ההודעה ---------- */
  const PICK = { career: ['💼', 0], love: ['❤️', 0], money: ['💰', 1], energy: ['🌿', 1] };
  function head(M, note) {
    const L = [];
    if (note) L.push(note, '');
    L.push(`✨ *הצופן של ${M.full}* ✨`, M.hasFull ? '_מפת אישיות לפי השם ותאריך הלידה_' : '_מפת אישיות לפי השם_', '', '🔢 *מספרי הליבה*');
    M.cores.forEach(([k, v]) => L.push(`• ${k}: *${v}* · ${N(v).title}`));
    L.push('', `🧭 *הקו הבולט: ${N(M.topNum).title}*`, N(M.topNum).core, `מתנות: ${N(M.topNum).gifts}.`);
    return L;
  }
  function signs(M) {
    const L = [], bc = birthCards(M);
    if (bc.length) L.push('🃏 ' + bc.map(c => `${c.role}: ${DATA.tarot[c.i].name}`).join(' · '));
    const z = [];
    if (M.zod != null) z.push('מזל ' + DATA.zodiac[M.zod].name);
    if (M.heb) z.push('מזל עברי ' + DATA.hebMonths[M.heb.key].mazal);
    if (M.cn) z.push('שנת ה' + DATA.chinese[M.cn.animal].name);
    if (z.length) L.push('⭐ ' + z.join(' · '));
    if (M.heb) { const hm = DATA.hebMonths[M.heb.key]; L.push(`📅 תאריך עברי: ${M.heb.dayStr} ב${hm.name}${M.heb.suffix} ${M.heb.yearStr}`); }
    if (M.he) L.push(`📜 גימטריה ${M.gem.std} · ספירת ${DATA.sefirot[Engine.sefiraIndex(M.gem.std)].name}`);
    return L;
  }
  const tail = () => ['', '_הקריאה נועדה להתבוננות ולהנאה._', 'לקריאה משלך: ' + SITE];
  function textShort(M, note) {
    const L = head(M, note);
    (M.deep || []).forEach(d => { const p = PICK[d.id]; if (!p) return; const b = d.blocks[p[1]] || d.blocks[0]; if (b) L.push('', `${p[0]} *${d.title}*`, `${b.k.split(' · ')[0]}: ${b.t}`); });
    const s = signs(M); if (s.length) L.push('', ...s);
    return L.concat(tail()).join('\n');
  }
  /* כל פרקי הקריאה, עם ההסברים. משמש גם את ההודעה המפורטת וגם את הדוח המעוצב */
  function sections(M) {
    const S = [], add = (title, intro, items) => { if (items.length) S.push({ title, intro, items }); };
    const num = (n, label, what, text) => ({ k: `${label}: ${n} · ${N(n).title}${N(n).master ? ' (מספר מאסטר)' : ''}`, t: `${what ? what + ' ' : ''}${text}\nמתנות: ${N(n).gifts}.\nאתגרים: ${N(n).shadow}.` });
    add('במבט אחד', 'מה שעולה כשמצרפים את כל חלקי המפה.', M.lead || []);

    let a = [];
    const nn = M.nn;
    if (M.lp) a.push(num(M.lp.value, 'נתיב החיים', 'המספר החשוב במפה, מחושב מתאריך הלידה המלא ומתאר את הדרך והשיעור המרכזי.', N(M.lp.value).path + ' ' + N(M.lp.value).core));
    a.push(num(nn.expression, 'הגורל (הביטוי)', 'מחושב מכל אותיות השם ומתאר את הכישרונות ואת הכיוון.', N(nn.expression).core));
    if (nn.soul) a.push(num(nn.soul, 'הנשמה', 'מה שהלב רוצה באמת, גם כשלא אומרים את זה בקול.', N(nn.soul).soul));
    if (nn.personality) a.push(num(nn.personality, 'האישיות', 'הרושם הראשון שנוצר אצל אחרים.', N(nn.personality).outer));
    if (M.bday) a.push(num(M.bday, 'יום הלידה', 'כישרון טבעי שבא איתך.', N(M.bday).core));
    if (M.maturity) a.push(num(M.maturity, 'הבגרות', 'נתיב חיים ועוד גורל: מה שמתבהר מאמצע החיים.', N(M.maturity).path));
    if (M.py) a.push({ k: `השנה האישית ${new Date().getFullYear()}: ${M.py}`, t: DATA.personalYear[M.py] });
    if (nn.count >= 6 && nn.missing.length) a.push({ k: `מספרים חסרים בשם: ${nn.missing.join(', ')}`, t: 'ספרות שאינן מופיעות באותיות השם נחשבות "שיעורים": תכונות שלא באות בקלות וכדאי לפתח.\n' + nn.missing.map(n => `${n} · ${N(n).title}: ${N(n).gifts}.`).join('\n') });
    add('מספרי הליבה', 'כל מספר מאיר צד אחר באישיות: הדרך, הכישרון, הרצון הפנימי והרושם החיצוני.', a);

    (M.deep || []).forEach(d => add(d.title, '', d.blocks.filter(x => !x.fine).map(x => ({ k: x.k, t: x.t }))));
    if (M.compat) add('התאמה עם ' + M.compat.name, M.compat.sum, M.compat.rows.map(x => ({ k: x.k, t: x.t })));

    a = [];
    if (M.he) {
      const g = M.gem, si = Engine.sefiraIndex(g.std), sf = DATA.sefirot[si];
      a.push({ k: `גימטריה של השם: ${g.std}`, t: `מספר גדול (עם סופיות): ${g.gadol} · מספר סידורי: ${g.siduri} · מספר קטן: ${g.katan}.` });
      a.push({ k: `הספירה של השם: ${sf.name} · ${sf.q}`, t: `${sf.text}\nמידה לעבודה: ${Deep.WORK[si]}` });
      if (M.pFirst.script === 'he' && M.pFirst.letters.length) {
        const ch = M.pFirst.letters[0], L = DATA.letters[Engine.SOFIT[ch] || ch];
        if (L) a.push({ k: `האות הפותחת: ${L.name}`, t: `האות הראשונה נחשבת לחזקה בשם. ${L.mean}` });
      }
    }
    if (M.heb) {
      const hm = DATA.hebMonths[M.heb.key], wd = DATA.weekdays[M.heb.weekday];
      a.push({ k: `התאריך העברי: ${M.heb.dayStr} ב${hm.name}${M.heb.suffix} ${M.heb.yearStr}`, t: `${hm.text}\nאות החודש: ${hm.letter} · מזל: ${hm.mazal} · שבט: ${hm.tribe} · חוש: ${hm.sense}.` });
      a.push({ k: `יום הלידה בשבוע: ${wd.name}`, t: wd.text });
    }
    add('קבלה וגימטריה', 'ערך האותיות, עשר הספירות והלוח העברי.', a);

    a = birthCards(M).map(c => { const t = DATA.tarot[c.i]; return { k: `${c.role}: ${t.name}`, t: `${t.birth}\nבאור: ${t.light}\nבצל: ${t.shadow}` }; });
    if (M.ty != null) { const t = DATA.tarot[M.ty]; a.push({ k: `קלף השנה ${new Date().getFullYear()}: ${t.name}`, t: `${t.light}\nלשים לב: ${t.shadow}` }); }
    add('קלפי הטארוט', 'הקלפים שנגזרים מתאריך הלידה ומהשם.', a);

    a = [];
    if (M.zod != null) { const z = DATA.zodiac[M.zod]; a.push({ k: `מזל ${z.name} · יסוד ה${z.el}`, t: z.text }); }
    if (M.heb) { const hm = DATA.hebMonths[M.heb.key]; a.push({ k: `המזל העברי: ${hm.mazal}`, t: 'נקבע לפי החודש העברי ולא לפי השמש, ולכן לפעמים הוא שונה מהמזל המערבי.' }); }
    if (M.cn) { const c = DATA.chinese[M.cn.animal]; a.push({ k: `המזל הסיני: שנת ה${c.name}`, t: c.text }); }
    if (M.elTotal >= 3) a.push({ k: `היסוד הבולט: ${M.elTop}`, t: DATA.elementText[M.elTop] });
    add('מזלות ויסודות', '', a);
    return S;
  }
  function textFull(M, note) {
    const L = [];
    if (note) L.push(note, '');
    L.push(`✨ *הצופן של ${M.full}* ✨`, M.hasFull ? '_קריאה מפורטת לפי השם ותאריך הלידה_' : '_קריאה מפורטת לפי השם_');
    sections(M).forEach(s => {
      L.push('', `*━━ ${s.title} ━━*`); if (s.intro) L.push(`_${s.intro}_`);
      s.items.forEach(x => L.push('', `*${x.k}*`, x.t));
    });
    return L.concat(tail()).join('\n');
  }

  /* ---------- דוח מעוצב: עמודים מצוירים שנארזים לקובץ PDF ---------- */
  function pages(M, cover) {
    const PW = 1240, PH = 1754, MX = 116, TOP = 170, BOT = PH - 170, TW = PW - MX * 2, out = [];
    let ctx, y;
    const blank = frame => {
      const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH; out.push(cv);
      ctx = cv.getContext('2d'); ctx.fillStyle = C.ink; ctx.fillRect(0, 0, PW, PH);
      if (!frame) return;
      const g = ctx.createRadialGradient(PW / 2, -100, 0, PW / 2, -100, 950); g.addColorStop(0, '#222b54'); g.addColorStop(1, '#0e122000');
      ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);
      ctx.strokeStyle = C.dim; ctx.lineWidth = 3; rr(ctx, 40, 40, PW - 80, PH - 80, 28); ctx.stroke();
      ctx.strokeStyle = '#d9b25f44'; ctx.lineWidth = 1.5; rr(ctx, 54, 54, PW - 108, PH - 108, 18); ctx.stroke();
      ctx.fillStyle = C.gold; [[78, 78], [PW - 78, 78], [78, PH - 78], [PW - 78, PH - 78]].forEach(p => star(ctx, p[0], p[1], 12, 4.5, 4));
      ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; y = TOP;
    };
    const need = h => { if (y + h > BOT) blank(true); };
    // שער: כרטיס הקריאה
    blank(false);
    const sc = Math.min((PW - 120) / cover.width, (PH - 120) / cover.height), cw = cover.width * sc, chh = cover.height * sc;
    ctx.drawImage(cover, (PW - cw) / 2, (PH - chh) / 2, cw, chh);
    blank(true);
    sections(M).forEach(s => {
      need(330);
      ctx.fillStyle = C.soft; ctx.font = `700 62px ${SERIF}`; y += 50; ctx.fillText(s.title, PW - MX, y);
      y += 30; ctx.strokeStyle = C.dim; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(MX, y); ctx.lineTo(PW - MX, y); ctx.stroke();
      ctx.fillStyle = C.gold; star(ctx, PW - MX - 8, y, 11, 4, 4);
      y += 18;
      if (s.intro) { ctx.fillStyle = C.muted; ctx.font = `400 32px ${SANS}`; wrap(ctx, s.intro, TW).forEach(l => { y += 48; ctx.fillText(l, PW - MX, y); }); }
      y += 34;
      s.items.forEach(x => {
        ctx.font = `700 38px ${SANS}`; const kl = wrap(ctx, x.k, TW);
        need(kl.length * 54 + 130);
        ctx.fillStyle = C.gold; ctx.font = `700 38px ${SANS}`; kl.forEach(l => { y += 54; ctx.fillText(l, PW - MX, y); });
        y += 8;
        String(x.t).split('\n').forEach(par => {
          ctx.font = `400 36px ${SANS}`;
          wrap(ctx, par, TW).forEach(l => { need(58); y += 58; ctx.fillStyle = C.text; ctx.font = `400 36px ${SANS}`; ctx.fillText(l, PW - MX, y); });
          y += 8;
        });
        y += 30;
      });
      y += 36;
    });
    out.forEach((cv, i) => {
      if (!i) return;
      const c = cv.getContext('2d'); c.direction = 'rtl'; c.textAlign = 'center'; c.fillStyle = C.muted; c.font = `400 24px ${SANS}`;
      c.fillText(`צופן · הקריאה של ${M.full} · עמוד ${i + 1} מתוך ${out.length}`, PW / 2, PH - 96);
    });
    return out;
  }
  async function pdfFrom(canvases) {
    const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
    const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, body, stream) => { offs[n] = len; push(`${n} 0 obj\n${body}\n`); if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); } push('endobj\n'); };
    const jpgs = await Promise.all(canvases.map(c => new Promise(r => c.toBlob(r, 'image/jpeg', .9)).then(b => b.arrayBuffer()).then(b => new Uint8Array(b))));
    const n = canvases.length, total = 2 + n * 3;
    push('%PDF-1.4\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Count ${n} /Kids [${canvases.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
    canvases.forEach((cv, i) => {
      const p = 3 + i * 3, cs = enc.encode('q 595 0 0 842 0 0 cm /Im Do Q');
      obj(p, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im ${p + 2} 0 R >> >> /Contents ${p + 1} 0 R >>`);
      obj(p + 1, `<< /Length ${cs.length} >>`, cs);
      obj(p + 2, `<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpgs[i].length} >>`, jpgs[i]);
    });
    const xo = len;
    push(`xref\n0 ${total + 1}\n0000000000 65535 f \n`);
    for (let i = 1; i <= total; i++) push(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
    push(`trailer\n<< /Size ${total + 1} /Root 1 0 R >>\nstartxref\n${xo}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  async function makePdf(M, img) {
    const blob = await pdfFrom(pages(M, img.canvas));
    return new File([blob], `tzofen-${img.safe}.pdf`, { type: 'application/pdf' });
  }

  /* מספר ישראלי או בינלאומי → הצורה שוואטסאפ מצפה לה. ריק = בלי מספר, null = לא תקין */
  function waPhone(raw) {
    let s = String(raw).replace(/[^\d+]/g, '');
    if (!s) return '';
    if (s[0] === '+') s = s.slice(1); else if (s.startsWith('00')) s = s.slice(2); else if (s[0] === '0') s = '972' + s.slice(1);
    return /^\d{8,15}$/.test(s) ? s : null;
  }
  const waUrl = (phone, text) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  function openUrl(u) { const w = window.open(u, '_blank', 'noopener'); if (!w) location.href = u; }

  /* ---------- החלון ---------- */
  const ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/></svg>';
  function ensure() {
    let d = document.getElementById('share');
    if (d) return d;
    d = document.createElement('dialog'); d.id = 'share'; d.className = 'sheet'; d.setAttribute('aria-labelledby', 'sh-title');
    d.innerHTML = `<div class="sheet-in">
      <header class="sh-head"><div><p class="kicker">שליחת הקריאה</p><h2 id="sh-title"></h2></div><button type="button" class="sh-x" id="sh-x" aria-label="סגירה">×</button></header>
      <div class="sh-prev" id="sh-prev"><p class="hint">מכין את הכרטיס…</p></div>
      <label class="f"><span>מספר הוואטסאפ של מי שמקבל את הקריאה <small>(לא חובה)</small></span>
        <input type="tel" id="sh-phone" dir="ltr" inputmode="tel" autocomplete="off" placeholder="050-1234567"></label>
      <p class="hint">עם מספר, השיחה נפתחת ישר מולו. בלי מספר, בוחרים איש קשר בתוך וואטסאפ.</p>
      <label class="f" style="margin-block-start:var(--s4)"><span>מילים אישיות בראש ההודעה <small>(לא חובה)</small></span>
        <textarea id="sh-note" rows="2" dir="auto"></textarea></label>
      <fieldset class="seg"><legend>מה לשלוח</legend>
        <label><input type="radio" name="sh-len" value="full" checked><span>קריאה מפורטת</span></label>
        <label><input type="radio" name="sh-len" value="short"><span>תקציר קצר</span></label></fieldset>
      <p class="err" id="sh-err" role="alert"></p>
      <button type="button" class="btn wa" id="sh-send">${ICON}<span>שלח הודעה בוואטסאפ</span></button>
      <button type="button" class="btn ghost sh-img" id="sh-pdf" disabled>שלח דוח מעוצב (PDF)</button>
      <button type="button" class="btn ghost sh-img" id="sh-image" disabled>שלח כרטיס תמונה</button>
      <p class="hint sh-status" id="sh-status" role="status"></p>
    </div>`;
    document.body.appendChild(d);
    const $ = id => document.getElementById(id);
    const close = () => (d.close ? d.close() : d.removeAttribute('open'));
    $('sh-x').addEventListener('click', close);
    d.addEventListener('click', e => { if (e.target === d) close(); });

    $('sh-send').addEventListener('click', async () => {
      const M = cur.M, phone = waPhone($('sh-phone').value), note = $('sh-note').value.trim();
      $('sh-err').textContent = ''; $('sh-status').textContent = '';
      if (phone === null) { $('sh-err').textContent = 'המספר לא נראה תקין. כתבו מספר נייד מלא, למשל 050-1234567, או השאירו ריק.'; $('sh-phone').focus(); return; }
      const full = d.querySelector('input[name=sh-len]:checked').value === 'full';
      const text = full ? textFull(M, note) : textShort(M, note);
      const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent), long = encodeURIComponent(text).length > 6000;
      if (!long) { openUrl(waUrl(phone, text)); $('sh-status').textContent = 'וואטסאפ נפתח עם ההודעה מוכנה. נשאר רק ללחוץ שם על שליחה.'; return; }
      // הודעה ארוכה: מעתיקים אותה ליתר ביטחון, ופותחים את וואטסאפ
      let copied = false;
      try { if (navigator.clipboard) { navigator.clipboard.writeText(text).catch(() => {}); copied = true; } } catch (e) { /* בלי העתקה */ }
      if (mobile) {
        location.href = `whatsapp://send?${phone ? 'phone=' + phone + '&' : ''}text=${encodeURIComponent(text)}`;
        $('sh-status').textContent = 'וואטסאפ נפתח עם הקריאה המפורטת.' + (copied ? ' אם ההודעה לא הופיעה שם, היא הועתקה: לחיצה ארוכה והדבקה.' : '');
      } else {
        openUrl(waUrl(phone, head(M, note).join('\n')));
        $('sh-status').textContent = copied ? 'הקריאה המפורטת הועתקה. הדביקו אותה בשיחה שנפתחה בוואטסאפ.' : 'נפתחה הודעה עם עיקרי הקריאה. לקריאה המלאה שלחו את הדוח המעוצב.';
      }
    });

    const sendFile = async (file, url, what) => {
      if (!file) return;
      const note = $('sh-note').value.trim();
      $('sh-err').textContent = '';
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], text: note || `הצופן של ${cur.M.full}` }); $('sh-status').textContent = `${what} לשיתוף. בחרו בוואטסאפ ובאיש הקשר.`; } catch (e) { /* המשתמש ביטל */ }
        return;
      }
      const a = document.createElement('a'); a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
      $('sh-status').textContent = `${what} לשמירה במכשיר. צרפו את הקובץ בשיחת הוואטסאפ.`;
    };
    $('sh-pdf').addEventListener('click', () => sendFile(cur.pdf, cur.pdfUrl, 'הדוח המעוצב עבר'));
    $('sh-image').addEventListener('click', () => sendFile(cur.file, cur.url, 'כרטיס התמונה עבר'));
    return d;
  }

  async function open(M) {
    const d = ensure(), $ = id => document.getElementById(id);
    if (cur) [cur.url, cur.pdfUrl].forEach(u => u && URL.revokeObjectURL(u));
    cur = { M, file: null, url: null, pdf: null, pdfUrl: null };
    $('sh-title').textContent = 'הקריאה של ' + M.full;
    $('sh-note').value = `היי ${M.first}, הנה הקריאה שלך מ"צופן":`;
    $('sh-err').textContent = ''; $('sh-status').textContent = '';
    $('sh-prev').innerHTML = '<p class="hint">מכין את הכרטיס…</p>';
    $('sh-image').disabled = true; $('sh-pdf').disabled = true;
    const canFiles = !!(navigator.canShare && window.File);
    $('sh-image').textContent = canFiles ? 'שלח כרטיס תמונה' : 'שמור כרטיס תמונה';
    $('sh-pdf').textContent = canFiles ? 'שלח דוח מעוצב (PDF)' : 'שמור דוח מעוצב (PDF)';
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    try {
      const img = await makeImage(M);
      if (cur.M !== M) return;
      cur.file = img.file; cur.url = URL.createObjectURL(img.file);
      const im = new Image(); im.alt = `כרטיס מעוצב עם עיקרי הקריאה של ${M.full}`; im.src = cur.url;
      $('sh-prev').innerHTML = ''; $('sh-prev').appendChild(im);
      $('sh-image').disabled = false;
      const pdf = await makePdf(M, img);
      if (cur.M !== M) return;
      cur.pdf = pdf; cur.pdfUrl = URL.createObjectURL(pdf); $('sh-pdf').disabled = false;
    } catch (e) {
      if (cur.file) return;
      $('sh-prev').innerHTML = '<p class="hint">לא הצלחתי להכין את התמונה בדפדפן הזה. הודעת הטקסט זמינה כרגיל.</p>';
    }
  }

  return { open, textShort, textFull, waPhone, makeImage, makePdf, sections };
})();
