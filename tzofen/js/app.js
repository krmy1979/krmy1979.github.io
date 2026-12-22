/* צופן — ממשק: טופס, בניית המפה והצגתה. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const N = n => DATA.numbers[n];
  const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  const NOW_YEAR = new Date().getFullYear();

  /* ----- מילוי תיבות הבחירה ----- */
  const opt = (v, t) => `<option value="${v}">${t}</option>`;
  $('day').innerHTML = opt('', 'יום: לא ידוע') + Array.from({ length: 31 }, (_, i) => opt(i + 1, i + 1)).join('');
  $('month').innerHTML = opt('', 'חודש: לא ידוע') + MONTHS.map((m, i) => opt(i + 1, m)).join('');
  let ys = opt('', 'שנה: לא ידוע');
  for (let y = NOW_YEAR; y >= 1900; y--) ys += opt(y, y);
  $('year').innerHTML = ys;

  /* ----- רכיבי תצוגה ----- */
  function numCard(n, label, what, text, calc) {
    const d = N(n);
    return `<article class="card num">
      <div class="big">${n}${d.master ? '<small>מאסטר</small>' : ''}</div>
      <div>
        <p class="what">${label}${calc ? ` · <span class="calc">${calc}</span>` : ''}</p>
        <h3><em>${d.title}</em></h3>
        <p>${what ? what + ' ' : ''}${text}</p>
        <div class="pair">
          <div><span class="k">מתנות</span><span>${d.gifts}</span></div>
          <div><span class="k sh">אתגרים</span><span>${d.shadow}</span></div>
        </div>
      </div>
    </article>`;
  }
  const tcardFace = i => Tarot.face(Tarot.deck[i]);
  function tcardRow(i, role, why) {
    const c = DATA.tarot[i];
    return `<article class="card tc">${tcardFace(i)}
      <div><p class="role">${role}</p><h3>${c.name}</h3>
      <p>${c.birth}</p>
      <div class="pair"><div><span class="k">באור</span><span>${c.light}</span></div><div><span class="k sh">בצל</span><span>${c.shadow}</span></div></div>
      ${why ? `<p class="hint">${why}</p>` : ''}</div></article>`;
  }
  const sec = (id, kicker, title, intro, body) =>
    `<section class="sec" id="${id}"><header><p class="kicker">${kicker}</p><h2>${title}</h2>${intro ? `<p>${intro}</p>` : ''}</header>${body}</section>`;

  /* ----- בניית המודל ----- */
  function build() {
    const first = $('first').value.trim(), last = $('last').value.trim(), mother = $('mother').value.trim();
    const d = +$('day').value || null, m = +$('month').value || null, y = +$('year').value || null;
    const full = [first, last].filter(Boolean).join(' ');
    const parsed = Engine.parseName(full), pFirst = Engine.parseName(first);
    if (!first) return { error: 'כתבו שם פרטי כדי להתחיל.' };
    if (!parsed.script || parsed.letters.length < 2) return { error: 'השם צריך לכלול לפחות שתי אותיות, בעברית או באנגלית.' };
    if (d && m && y) {
      if (!Engine.validDate(d, m, y)) return { error: 'התאריך שנבחר אינו קיים בלוח השנה. בדקו את היום והחודש.' };
      if (new Date(y, m - 1, d) > new Date()) return { error: 'התאריך שנבחר עוד לא הגיע. בדקו את השנה.' };
    } else if (d && m && !Engine.validDate(d, m, 2000)) return { error: 'התאריך שנבחר אינו קיים בלוח השנה. בדקו את היום והחודש.' };

    const M = { first, last, full, mother, d, m, y, parsed, pFirst, hasFull: !!(d && m && y), hasDM: !!(d && m) };
    M.nn = Engine.nameNumbers(parsed);
    M.he = parsed.script === 'he';
    if (M.he) M.gem = Engine.gematria(parsed.letters);
    if (M.hasFull) {
      M.lp = Engine.lifePath(d, m, y);
      M.maturity = Engine.reduce(M.lp.value + M.nn.expression);
      M.tarot = Engine.tarotBirth(d, m, y);
      M.heb = Engine.hebrewDate(d, m, y, $('sunset').checked);
    }
    if (d) M.bday = Engine.birthdayNumber(d);
    if (M.hasDM) {
      M.py = Engine.personalYear(d, m, NOW_YEAR);
      M.ty = Engine.tarotYear(d, m, NOW_YEAR);
      M.zod = Engine.zodiacIndex(d, m);
    }
    if (y) M.cn = Engine.chineseYear(d, m, y);

    // מאזן יסודות
    const el = { 'אש': 0, 'אדמה': 0, 'אוויר': 0, 'מים': 0 };
    if (M.he) for (const ch of parsed.letters) { const L = DATA.letters[Engine.SOFIT[ch] || ch]; if (L && L.el) el[L.el]++; }
    if (M.zod != null) el[DATA.zodiac[M.zod].el] += 2;
    if (M.heb) el[DATA.hebMonths[M.heb.key].el] += 2;
    M.el = el; M.elTotal = Object.values(el).reduce((a, b) => a + b, 0);
    M.elTop = DATA.elementsOrder.reduce((a, b) => (el[b] > el[a] ? b : a));
    return M;
  }

  /* ----- פרקים ----- */
  function summary(M) {
    const cores = [];
    if (M.lp) cores.push(['נתיב חיים', M.lp.value]);
    cores.push(['גורל', M.nn.expression]);
    if (M.nn.soul) cores.push(['נשמה', M.nn.soul]);
    if (M.nn.personality) cores.push(['אישיות', M.nn.personality]);
    if (M.bday) cores.push(['יום לידה', M.bday]);
    const freq = {};
    cores.forEach(([, v]) => { const b = Engine.base(v); freq[b] = (freq[b] || 0) + 1; });
    const top = Object.keys(freq).sort((a, b) => freq[b] - freq[a])[0];
    const lead = cores[0];
    M.cores = cores; M.topNum = freq[top] >= 2 ? +top : lead[1];
    let p1;
    if (freq[top] >= 2) p1 = `המספר <b>${top}</b> חוזר ${freq[top]} פעמים במספרי הליבה, ולכן "${N(top).title}" הוא הקו הבולט במפה. ${N(top).core}`;
    else p1 = `מספרי הליבה שונים זה מזה, סימן לאישיות רב־צדדית. הציר המרכזי הוא מספר ה${lead[0]} <b>${lead[1]}</b>, "${N(lead[1]).title}". ${N(lead[1]).core}`;
    let p2 = '';
    if (M.nn.soul && M.nn.personality) p2 = `${N(M.nn.soul).soul} ${N(M.nn.personality).outer}`;
    let p3 = '';
    if (M.elTotal >= 3) p3 = `היסוד הבולט במפה הוא <b>${M.elTop}</b>: ${DATA.elementText[M.elTop]}`;
    const note = M.hasFull ? '' : `<p class="note" style="margin-block-start:var(--s4)"><b>בלי תאריך לידה מלא</b> אין מספר נתיב חיים. במקומו, מספר הגורל שנגזר מהשם הופך לציר המרכזי, וקלף השם מחליף את קלף הלידה. במסורת היהודית השם עצמו נחשב לשורש האדם, כך שהמפה עומדת גם על השם לבדו.</p>`;
    M.lead = [['הקו הבולט במפה', p1], ['בפנים ומבחוץ', p2], ['היסוד הבולט', p3], ['בלי תאריך לידה מלא', M.hasFull ? '' : 'אין מספר נתיב חיים. במקומו, מספר הגורל שנגזר מהשם הופך לציר המרכזי, וקלף השם מחליף את קלף הלידה. במסורת היהודית השם עצמו נחשב לשורש האדם, כך שהמפה עומדת גם על השם לבדו.']]
      .filter(x => x[1]).map(([k, t]) => ({ k, t: t.replace(/<[^>]+>/g, '') }));
    return `<section class="sec fade" id="summary" style="padding-block-start:var(--s6)"><div class="card">
      <p class="kicker" style="color:var(--gold-dim);font-family:var(--serif)">הצופן של</p>
      <h2 class="hero-name"><bdi>${esc(M.full)}</bdi></h2>
      <div class="core-row">${cores.map(([k, v]) => `<div class="core"><b>${v}</b><span>${k}</span></div>`).join('')}</div>
      <p class="lead">${p1}</p>${p2 ? `<p class="lead">${p2}</p>` : ''}${p3 ? `<p class="lead">${p3}</p>` : ''}${note}
      <div class="send"><button type="button" class="btn wa" id="send"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/></svg><span>שלח את הקריאה בוואטסאפ</span></button>
        <p class="hint">קריאה מפורטת עם הסברים, דוח מעוצב או כרטיס תמונה, ישר למי שהקריאה נעשתה עבורו.</p></div>
      <div class="actions"><button type="button" class="btn ghost" id="copy">העתק דוח מלא</button><button type="button" class="btn ghost" id="again">ניתוח חדש</button></div>
    </div></section>`;
  }

  function numerology(M) {
    const nn = M.nn; let h = '';
    if (M.lp) h += numCard(M.lp.value, 'מספר נתיב החיים', 'המספר החשוב במפה, מתאריך הלידה המלא.', N(M.lp.value).path + ' ' + N(M.lp.value).core, `${M.d}.${M.m}.${M.y} → ${M.lp.raw} → ${M.lp.value}`);
    h += numCard(nn.expression, 'מספר הגורל (הביטוי)', 'מכל אותיות השם: הכישרונות והכיוון.', N(nn.expression).core, `${nn.expressionRaw} → ${nn.expression}`);
    if (nn.soul) h += numCard(nn.soul, 'מספר הנשמה', '', N(nn.soul).soul, `${nn.soulRaw} → ${nn.soul}`);
    if (nn.personality) h += numCard(nn.personality, 'מספר האישיות', '', N(nn.personality).outer, `${nn.personalityRaw} → ${nn.personality}`);
    if (M.bday) h += numCard(M.bday, 'מספר יום הלידה', 'כישרון טבעי שבא איתך.', N(M.bday).core, `${M.d} → ${M.bday}`);
    if (M.maturity) h += numCard(M.maturity, 'מספר הבגרות', 'נתיב חיים + גורל: מה שמתבהר מאמצע החיים.', N(M.maturity).path, `${M.lp.value} + ${nn.expression} → ${M.maturity}`);
    if (M.py) h += `<article class="card num"><div class="big">${M.py}</div><div><p class="what">שנה אישית ${NOW_YEAR}</p><h3><em>${DATA.personalYear[M.py].split(':')[0]}</em></h3><p>${DATA.personalYear[M.py].split(':').slice(1).join(':').trim()}</p></div></article>`;
    if (nn.count >= 6 && nn.missing.length) h += `<article class="card"><h3 class="sub" style="margin-block-start:0">מספרים חסרים בשם</h3><p>הספרות <b style="color:var(--gold)">${nn.missing.join(', ')}</b> אינן מופיעות באותיות השם. בנומרולוגיה אלה "שיעורים": תכונות שלא באות בקלות וכדאי לפתח.</p><div class="pair">${nn.missing.map(n => `<div><span class="k">${n} · ${N(n).title}</span><span>${N(n).gifts}</span></div>`).join('')}</div></article>`;
    const method = M.he
      ? 'השם חושב בשיטת המספר הקטן (א=1 … ט=9, י=1 וכן הלאה). מספר הנשמה מהאותיות אהו״י, ומספר האישיות משאר האותיות.'
      : 'השם חושב בשיטה הפיתגוראית (A=1 … I=9, J=1 וכן הלאה). מספר הנשמה מהתנועות AEIOU, ומספר האישיות מהעיצורים.';
    return sec('numerology', 'פרק ראשון', 'נומרולוגיה', method, h);
  }

  function kabbalah(M) {
    let h = '';
    if (M.he) {
      const g = M.gem, si = Engine.sefiraIndex(g.std), s = DATA.sefirot[si];
      h += `<div class="card"><h3 class="sub" style="margin-block-start:0">גימטריה של <bdi>${esc(M.full)}</bdi></h3>
        <div class="kv"><div><span>מספר הכרחי (רגיל)</span><b>${g.std}</b></div><div><span>מספר גדול (סופיות)</span><b>${g.gadol}</b></div><div><span>מספר סידורי</span><b>${g.siduri}</b></div><div><span>מספר קטן</span><b>${g.katan}</b></div></div></div>`;
      h += `<article class="card num"><div class="big">${si}</div><div><p class="what">הספירה של השם · <span class="calc">${g.std} → ${si}</span></p><h3><em>${s.name}</em> · ${s.q}</h3><p>${s.text}</p><div class="pair"><div><span class="k">מידה לעבודה</span><span>${Deep.WORK[si]}</span></div></div><p class="hint">הגימטריה מתמקמת על מחזור עשר הספירות. זהו שיוך סמלי מקובל ולא פסיקה קבלית.</p></div></article>`;
      const pm = Engine.parseName(M.mother);
      if (M.mother && pm.script === 'he' && M.pFirst.script === 'he') {
        const tot = Engine.gematria(M.pFirst.letters).std + Engine.gematria(pm.letters).std;
        h += `<div class="card"><h3 class="sub" style="margin-block-start:0"><bdi>${esc(M.first)}</bdi> בן/בת <bdi>${esc(M.mother)}</bdi></h3><p>כך נקרא אדם בתפילה ובברכה, על שם אמו. הגימטריה המשותפת: <b style="color:var(--gold)">${tot}</b>, ובספירות: <b style="color:var(--gold)">${DATA.sefirot[Engine.sefiraIndex(tot)].name}</b>.</p></div>`;
      }
      if (M.pFirst.script === 'he') {
        h += `<h3 class="sub">אותיות השם <bdi>${esc(M.first)}</bdi> לפי ספר יצירה</h3><div class="letters">` + M.pFirst.letters.map((ch, i) => {
          const b = Engine.SOFIT[ch] || ch, L = DATA.letters[b];
          return `<div class="ltr${i === 0 ? ' first' : ''}"><span class="g">${ch}</span><div><p class="t">${L.name} · אות ${DATA.letterClass[L.cls]} · ${L.attr}${i === 0 ? ' · האות הפותחת' : ''}</p><p>${L.mean}</p></div></div>`;
        }).join('') + `</div><p class="hint">ספר יצירה מחלק את האותיות לשלוש אמות (אוויר, מים, אש), שבע כפולות (זוגות של הפכים) ושתים־עשרה פשוטות (מזל וחוש). האות הפותחת נחשבת לחזקה בשם.</p>`;
      }
    } else {
      h += `<p class="note">השם הוזן באותיות לועזיות. כדי לקבל גימטריה, ספירה ופירוש אותיות לפי ספר יצירה, <b>כתבו את השם בעברית</b> ופענחו שוב.</p>`;
    }
    if (M.heb) {
      const hm = DATA.hebMonths[M.heb.key], wd = DATA.weekdays[M.heb.weekday];
      h += `<h3 class="sub">התאריך העברי</h3><div class="card"><h3 style="font-size:24px;color:var(--gold-soft)">${M.heb.dayStr} ב${hm.name}${M.heb.suffix} ${M.heb.yearStr}</h3>
        <p style="margin-block:var(--s3)">${hm.text}</p>
        <div class="kv"><div><span>אות החודש</span><b>${hm.letter}</b></div><div><span>מזל</span><b>${hm.mazal}</b></div><div><span>שבט</span><b>${hm.tribe}</b></div><div><span>חוש</span><b>${hm.sense}</b></div></div>
        <p class="hint">לפי ספר יצירה ומסורת האר״י.</p></div>
        <div class="card"><p class="what" style="color:var(--muted);font-size:14px">יום הלידה בשבוע · כוכב היום: ${wd.planet}</p><h3 style="font-size:21px;color:var(--gold)">${wd.name}</h3><p>${wd.text}</p><p class="hint">על פי מסכת שבת קנו ע״א, בעיבוד חופשי.</p></div>`;
    } else if (!M.hasFull) {
      h += `<p class="note" style="margin-block-start:var(--s4)">התאריך העברי, אות החודש, השבט והחוש מחושבים רק כשיש תאריך לידה מלא.</p>`;
    }
    return sec('kabbalah', 'פרק שני', 'קבלה וגימטריה', 'ערך האותיות, עשר הספירות וחכמת האותיות של ספר יצירה.', h);
  }

  function tarot(M) {
    let h = '<div class="tcards">';
    if (M.tarot) {
      const roles = M.tarot.cards.length === 1 ? ['קלף האישיות והנשמה (אותו קלף)'] : M.tarot.cards.length === 3 ? ['קלף אישיות ונשמה', 'קלף אישיות ונשמה', 'קלף אישיות ונשמה'] : ['קלף האישיות: מה שבאת ללמוד', 'קלף הנשמה: התכלית העמוקה'];
      M.tarot.cards.forEach((c, i) => { h += tcardRow(c, roles[i], i === 0 ? `חישוב: <span class="calc">${M.d} + ${M.m} + ${M.y} = ${M.d + M.m + M.y} → ${M.tarot.sum}</span>` : ''); });
    }
    if (M.he) {
      const n = Engine.to22(M.gem.std), ci = n - 1;
      h += tcardRow(ci, M.tarot ? 'קלף השם' : 'קלף השם: הקלף המרכזי שלך', `הגימטריה ${M.gem.std} מצטמצמת ל־${n}, האות ה־${n} היא ${DATA.tarot[ci].letter}.`);
      const fi = Engine.cardFromLetter(M.pFirst.letters[0] || M.parsed.letters[0]);
      if (fi >= 0 && fi !== ci) h += tcardRow(fi, 'קלף האות הפותחת', `האות הראשונה בשם היא ${DATA.tarot[fi].letter}.`);
    }
    if (M.ty != null) h += tcardRow(M.ty, `קלף השנה ${NOW_YEAR}`, 'יום + חודש הלידה + השנה הנוכחית.');
    h += '</div>';
    if (!M.tarot && !M.he) h += `<p class="note">קלפי לידה דורשים תאריך מלא, וקלף השם דורש שם בעברית. אפשר בינתיים לשלוף קלפים למטה.</p>`;
    h += `<h3 class="sub">שליפת שלושה קלפים</h3><p style="color:var(--muted)">חשבו על שאלה. שלושה קלפים נשלפו באקראי מתוך 78: הקישו על כל קלף כדי להפוך אותו.</p>
      <div class="draw" id="draw"></div><div class="reading" id="reading" aria-live="polite"></div>
      <div class="actions"><button type="button" class="btn ghost" id="reshuffle">ערבב ושלוף מחדש</button></div>`;
    return sec('tarot', 'פרק שלישי', 'טארוט', 'קלפי הלידה וקלף השם נבחרים מ־22 קלפי הארקנה הגדולה, והאות העברית של כל קלף מופיעה בפינתו. השליפה נעשית מהחפיסה המלאה: 78 קלפים.', h);
  }

  function worlds(M) {
    let h = '';
    if (M.zod != null) { const z = DATA.zodiac[M.zod]; h += `<article class="card num"><div class="big" style="font-size:40px">${z.sym}︎</div><div><p class="what">גלגל המזלות המערבי · יסוד ${z.el} · שליט: ${z.ruler}</p><h3><em>מזל ${z.name}</em></h3><p>${z.text}</p></div></article>`; }
    if (M.heb) { const hm = DATA.hebMonths[M.heb.key]; h += `<article class="card num"><div class="big" style="font-size:40px">${hm.letter}</div><div><p class="what">המזל העברי, לפי חודש הלידה</p><h3><em>מזל ${hm.mazal}</em> · חודש ${hm.name}</h3><p>המזל העברי נקבע לפי החודש העברי ולא לפי השמש, ולכן לפעמים הוא שונה מהמזל המערבי.</p></div></article>`; }
    if (M.cn) { const c = DATA.chinese[M.cn.animal]; h += `<article class="card num"><div class="big" style="font-size:30px;padding-block-start:10px">${M.cn.year}</div><div><p class="what">גלגל המזלות הסיני · יסוד ${DATA.chineseElements[M.cn.element]}</p><h3><em>שנת ה${c.name}</em></h3><p>${c.text}</p>${M.cn.exact ? '' : '<p class="hint">השנה הסינית מתחילה בינואר או בפברואר. בלי תאריך מלא, מי שנולד בתחילת השנה עשוי להשתייך לחיה הקודמת.</p>'}</div></article>`; }
    if (M.elTotal >= 3) {
      const max = Math.max(...Object.values(M.el));
      h += `<div class="card"><h3 class="sub" style="margin-block-start:0">מאזן ארבעת היסודות</h3><div class="bars">${DATA.elementsOrder.map(e => `<div class="bar"><span>${e}</span><i><u style="width:${M.el[e] / max * 100}%"></u></i><b>${M.el[e]}</b></div>`).join('')}</div><p class="hint">נספר מאותיות השם (לפי ספר יצירה), מהמזל המערבי ומהמזל העברי. ${M.el[M.elTop] ? `הבולט: ${M.elTop}. ${DATA.elementText[M.elTop]}` : ''}</p></div>`;
    }
    if (!h) h = `<p class="note">הפרק הזה נשען על תאריך הלידה. אפילו שנת לידה בלבד תוסיף את המזל הסיני, ויום וחודש יוסיפו את המזל המערבי.</p>`;
    return sec('worlds', 'פרק רביעי', 'עולמות נוספים', 'אסטרולוגיה מערבית, מזל עברי, גלגל המזלות הסיני ומאזן היסודות.', h);
  }

  /* ----- שליפת קלפים ----- */
  const CAPS = ['מה שמאחור', 'מה שעכשיו', 'מה שמבקש לבוא'];
  function deal() {
    const deck = Tarot.deck.map((_, i) => i);
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const pick = deck.slice(0, 3);
    $('reading').innerHTML = '';
    $('draw').innerHTML = pick.map((c, i) => `<button type="button" class="slot" data-i="${i}" data-c="${c}" aria-label="הפוך קלף: ${CAPS[i]}">
      <div class="flip"><div class="face back">✦</div><div class="face front">${tcardFace(c)}</div></div><span class="cap">${CAPS[i]}</span></button>`).join('');
    $('draw').querySelectorAll('.slot').forEach(b => b.addEventListener('click', () => {
      if (b.classList.contains('open')) return;
      b.classList.add('open');
      const c = Tarot.deck[+b.dataset.c], i = +b.dataset.i;
      const p = document.createElement('p'); p.className = 'card fade'; p.style.order = i;
      p.innerHTML = `<b>${CAPS[i]} · ${c.name}${c.suit ? ` (סדרת ה${c.suit}, יסוד ה${c.el})` : ''}.</b> ${c.light} <span style="color:var(--muted)">לשים לב: ${c.shadow}</span>`;
      $('reading').appendChild(p);
    }));
  }

  /* ----- תקציר להעתקה ----- */
  function plain(M) {
    const L = [`צופן — ${M.full}`];
    if (M.lp) L.push(`נתיב חיים: ${M.lp.value} (${N(M.lp.value).title})`);
    L.push(`גורל: ${M.nn.expression} (${N(M.nn.expression).title})`);
    if (M.nn.soul) L.push(`נשמה: ${M.nn.soul} (${N(M.nn.soul).title})`);
    if (M.nn.personality) L.push(`אישיות: ${M.nn.personality} (${N(M.nn.personality).title})`);
    if (M.he) L.push(`גימטריה: ${M.gem.std} · ספירה: ${DATA.sefirot[Engine.sefiraIndex(M.gem.std)].name}`);
    if (M.heb) { const hm = DATA.hebMonths[M.heb.key]; L.push(`תאריך עברי: ${M.heb.dayStr} ב${hm.name}${M.heb.suffix} ${M.heb.yearStr} · מזל ${hm.mazal}`); }
    if (M.tarot) L.push(`קלפי לידה: ${M.tarot.cards.map(c => DATA.tarot[c].name).join(', ')}`);
    if (M.zod != null) L.push(`מזל מערבי: ${DATA.zodiac[M.zod].name}`);
    if (M.cn) L.push(`מזל סיני: ${DATA.chinese[M.cn.animal].name}`);
    return L.join('\n');
  }

  /* ----- הרצה ----- */
  $('form').addEventListener('submit', e => {
    e.preventDefault();
    const M = build();
    $('err').textContent = M.error || '';
    if (M.error) { $('out').hidden = true; return; }
    const nav = `<nav class="nav" aria-label="פרקי המפה"><a href="#summary">תקציר</a><a href="#life">תחומי חיים</a><a href="#numerology">נומרולוגיה</a><a href="#kabbalah">קבלה</a><a href="#tarot">טארוט</a><a href="#worlds">עולמות נוספים</a></nav>`;
    $('out').innerHTML = nav + summary(M) + Deep.render(M) + numerology(M) + kabbalah(M) + tarot(M) + worlds(M);
    $('out').hidden = false;
    deal();
    Deep.bind(M);
    $('reshuffle').addEventListener('click', deal);
    $('send').addEventListener('click', () => Share.open(M));
    $('again').addEventListener('click', () => { $('form').scrollIntoView({ behavior: 'smooth' }); $('first').focus({ preventScroll: true }); });
    $('copy').addEventListener('click', async ev => {
      const b = ev.currentTarget;
      try { await navigator.clipboard.writeText(plain(M) + '\n' + Deep.plain(M)); b.textContent = 'הועתק'; }
      catch (x) { b.textContent = 'ההעתקה נחסמה בדפדפן'; }
      setTimeout(() => { b.textContent = 'העתק דוח מלא'; }, 2000);
    });
    $('out').querySelectorAll('.nav a').forEach(a => a.addEventListener('click', ev => {
      ev.preventDefault();
      const t = document.querySelector(a.getAttribute('href'));
      if (t) t.scrollIntoView({ behavior: 'smooth' });
    }));
    $('summary').scrollIntoView({ behavior: 'smooth' });
  });
})();
