(function () {
  "use strict";
  var CATS = window.CATEGORIES || {};
  var ARTS = (window.ARTICLES || []).slice().sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); });
  var LEVELS = { 3: "ראיות חזקות", 2: "ראיות בינוניות", 1: "ראיות ראשוניות" };
  var $ = function (id) { return document.getElementById(id); };
  var state = { cat: "all", q: "" };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function cat(a) { return CATS[a.category] || { name: "", color: "#131a2b" }; }
  function cvar(a) { return ' style="--c:' + cat(a).color + '"'; }
  function fmtDate(d) {
    try { return new Date(d).toLocaleDateString("he-IL", { day: "numeric", month: "long", year: "numeric" }); }
    catch (e) { return d; }
  }
  function allText(a) {
    var t = [a.title, a.summary].concat(a.lede || []);
    (a.sections || []).forEach(function (s) {
      t.push(s.h || "", s.pull || "");
      t = t.concat(s.p || [], s.list || [], s.after || []);
    });
    (a.lessons || []).forEach(function (l) { t.push(l.t, l.h, l.p); });
    return t.concat([a.caveat, a.wonder || ""], a.bottom || []).join(" ");
  }
  function readMin(a) { return Math.max(1, Math.round(allText(a).split(/\s+/).length / 180)); }
  function evHtml(level) {
    return '<span class="ev"><span class="meter" data-level="' + level + '" aria-hidden="true"><i></i><i></i><i></i></span>' +
      esc(LEVELS[level] || "") + "</span>";
  }
  function metaHtml(a) {
    return '<div class="meta">' + evHtml(a.level) + "<span>" + readMin(a) + " דקות קריאה</span><span>" + fmtDate(a.date) + "</span></div>";
  }

  /* איורים: צורות פשוטות בלבן על צבע התחום */
  var W = 'fill="#fff"', S = 'fill="none" stroke="#fff" stroke-linecap="round"';
  var ART = {
    sucker: function () {
      var d = "M20 262 C130 262 236 236 270 166 C296 110 262 62 220 70 C188 76 182 112 208 120";
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".12"/>' +
        '<path d="' + d + '" ' + S + ' stroke-width="40"/>' +
        '<path d="' + d + '" fill="none" stroke="#000" stroke-opacity=".3" stroke-linecap="round" stroke-width="15" stroke-dasharray="0 36"/>' +
        '<circle cx="120" cy="120" r="7" ' + W + ' opacity=".7"/><circle cx="92" cy="150" r="5" ' + W + ' opacity=".55"/>' +
        '<circle cx="146" cy="160" r="4" ' + W + ' opacity=".55"/><path d="M60 100 H84 M330 210 H366" ' + S + ' stroke-width="4" opacity=".5"/>';
    },
    tube: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<path d="M160 40 H240 M168 40 V222 A32 32 0 0 0 232 222 V40" ' + S + ' stroke-width="9" stroke-linejoin="round"/>' +
        '<rect x="176" y="70" width="48" height="176" rx="20" ' + W + ' opacity=".18"/>' +
        '<rect x="176" y="112" width="48" height="13" rx="4" ' + W + ' opacity=".55"/>' +
        '<rect x="176" y="148" width="48" height="15" rx="4" ' + W + '/>' +
        '<rect x="176" y="186" width="48" height="13" rx="4" ' + W + ' opacity=".55"/>' +
        '<path d="M92 118 H140 M92 155 H140 M92 192 H140" ' + S + ' stroke-width="5" opacity=".6"/>' +
        '<path d="M300 100 A60 60 0 1 1 300 200 M300 200 l-4 -20 M300 200 l20 -2" ' + S + ' stroke-width="6" opacity=".6"/>';
    },
    slingshot: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".12"/>' +
        '<path d="M168 150 L344 44 M168 150 L356 114 M168 150 L356 186 M168 150 L344 256" ' + S + ' stroke-width="4"/>' +
        '<path d="M222 118 Q232 150 222 182 M262 94 Q278 150 262 206 M302 70 Q324 150 302 230 M344 44 Q372 150 344 256" ' + S + ' stroke-width="3" opacity=".8"/>' +
        '<path d="M168 150 H132 M96 150 H30" ' + S + ' stroke-width="4"/>' +
        '<path d="M30 120 V180" ' + S + ' stroke-width="10" opacity=".6"/>' +
        '<path d="M124 144 L138 128 L152 138 M122 156 L138 172 L152 162 M104 144 L90 128 L76 140 M106 156 L90 172 L76 160" ' + S + ' stroke-width="4" stroke-linejoin="round"/>' +
        '<ellipse cx="108" cy="150" rx="15" ry="11" ' + W + '/>' +
        '<circle cx="127" cy="150" r="8" ' + W + '/>' +
        '<path d="M60 96 H104 M52 210 H100" ' + S + ' stroke-width="4" opacity=".5"/>';
    },
    beetle: function () {
      var h = '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".12"/>' +
        '<path d="M20 236 H380" ' + S + ' stroke-width="8" opacity=".6"/>' +
        '<path d="M250 196 L266 232 M214 200 L214 232 M178 196 L162 232" ' + S + ' stroke-width="9"/>' +
        '<path d="M318 150 C338 128 350 122 362 124 M318 162 C340 156 354 158 364 166" ' + S + ' stroke-width="6"/>' +
        '<ellipse cx="208" cy="162" rx="66" ry="40" ' + W + '/>' +
        '<ellipse cx="284" cy="162" rx="22" ry="24" ' + W + '/>' +
        '<circle cx="312" cy="160" r="15" ' + W + '/>' +
        '<path d="M146 150 H262" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="4"/>' +
        '<circle cx="316" cy="156" r="4" fill="#000" fill-opacity=".4"/>';
      return h + '<circle cx="124" cy="160" r="9" ' + W + '/>' +
        '<circle cx="98" cy="154" r="11" ' + W + ' opacity=".85"/>' +
        '<circle cx="68" cy="148" r="13" ' + W + ' opacity=".65"/>' +
        '<circle cx="34" cy="140" r="15" ' + W + ' opacity=".45"/>';
    },
    seahorse: function () {
      var h = '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".12"/>' +
        '<path d="M150 96 C196 96 214 150 196 190 C182 222 150 236 150 258 C150 282 192 284 192 262 C192 250 176 248 174 258" ' + S + ' stroke-width="22"/>' +
        '<circle cx="146" cy="82" r="28" ' + W + '/>' +
        '<path d="M124 78 L72 94 L76 108 L128 100 Z" ' + W + '/>' +
        '<path d="M140 56 L148 36 L160 58 Z" ' + W + '/>' +
        '<path d="M206 138 L236 126 L232 162 Z" ' + W + ' opacity=".8"/>' +
        '<circle cx="138" cy="78" r="5" fill="#000" fill-opacity=".4"/>';
      return h + '<path d="M270 150 H292 V128 M310 128 V150 H332 M332 168 H310 V190 M292 190 V168 H270" ' + S + ' stroke-width="9" stroke-linejoin="round"/>' +
        '<circle cx="301" cy="159" r="7" ' + W + ' opacity=".85"/>';
    },
    glide: function () {
      var h = '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".12"/>' +
        '<rect x="0" y="0" width="40" height="300" ' + W + ' opacity=".85"/>' +
        '<path d="M40 60 H96" ' + S + ' stroke-width="12" opacity=".85"/>' +
        '<path d="M120 300 V250 M200 300 V262 M280 300 V250" ' + S + ' stroke-width="4" opacity=".6"/>' +
        '<path d="M110 262 L120 248 L130 262 M190 274 L200 260 L210 274 M270 262 L280 248 L290 262" ' + S + ' stroke-width="4" opacity=".6"/>' +
        '<path d="M176 128 L132 98 M176 160 L130 188 M244 132 L284 100 M244 160 L286 190" ' + S + ' stroke-width="11"/>' +
        '<circle cx="128" cy="95" r="11" ' + W + '/><circle cx="126" cy="191" r="11" ' + W + '/>' +
        '<circle cx="288" cy="97" r="11" ' + W + '/><circle cx="290" cy="193" r="11" ' + W + '/>' +
        '<path d="M262 146 C300 140 322 162 344 146 S372 130 380 140" ' + S + ' stroke-width="14"/>' +
        '<ellipse cx="212" cy="146" rx="56" ry="23" ' + W + '/>' +
        '<ellipse cx="140" cy="146" rx="27" ry="21" ' + W + '/>' +
        '<circle cx="130" cy="136" r="4" fill="#000" fill-opacity=".4"/><circle cx="130" cy="156" r="4" fill="#000" fill-opacity=".4"/>';
      return h;
    },
    chameleon: function () {
      var h = '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".12"/>' +
        '<path d="M20 236 H380" ' + S + ' stroke-width="10" opacity=".7"/>' +
        '<path d="M150 200 L138 232 M236 202 L248 232" ' + S + ' stroke-width="10"/>' +
        '<path d="M112 172 C70 176 44 150 52 118 C58 94 88 88 100 106 C110 122 92 136 82 126" ' + S + ' stroke-width="12"/>' +
        '<path d="M104 176 C112 120 170 92 226 102 C262 108 284 128 290 150 C292 180 262 206 222 208 C170 212 124 206 104 176 Z" ' + W + '/>' +
        '<path d="M262 112 C276 84 304 74 322 82 C344 100 356 128 350 150 C334 170 302 172 282 162 Z" ' + W + '/>' +
        '<circle cx="318" cy="120" r="15" fill="#000" fill-opacity=".3"/>' +
        '<circle cx="321" cy="118" r="5" ' + W + '/>';
      [[150, 140], [176, 128], [202, 140], [163, 160], [189, 152], [215, 162], [176, 180], [202, 176]].forEach(function (d) {
        h += '<circle cx="' + d[0] + '" cy="' + d[1] + '" r="6" fill="#000" fill-opacity=".22"/>';
      });
      return h;
    },
    nectar: function () {
      var h = '<circle cx="230" cy="150" r="140" ' + W + ' opacity=".12"/>' +
        '<path d="M66 300 C68 256 74 232 84 214" ' + S + ' stroke-width="8" opacity=".7"/>' +
        '<path d="M50 150 L132 176 L130 200 L62 228 C80 200 78 176 50 150 Z" ' + W + ' opacity=".85"/>' +
        '<path d="M300 300 L330 196 L352 206 Z" ' + W + ' opacity=".7"/>' +
        '<path d="M292 132 C300 76 336 42 374 30 C362 78 340 118 312 150 Z" ' + W + ' opacity=".8"/>' +
        '<path d="M276 128 C262 84 270 46 290 20 C304 60 306 96 300 134 Z" ' + W + ' opacity=".55"/>' +
        '<ellipse cx="296" cy="168" rx="56" ry="32" ' + W + ' transform="rotate(28 296 168)"/>' +
        '<circle cx="246" cy="134" r="27" ' + W + '/>' +
        '<path d="M226 142 L150 182" ' + S + ' stroke-width="6"/>' +
        '<path d="M150 182 L128 190 M150 182 L132 198" ' + S + ' stroke-width="3"/>' +
        '<circle cx="240" cy="128" r="6" fill="#000" fill-opacity=".4"/>';
      return h + '<path d="M106 120 L112 136 M84 108 L86 126 M128 138 L138 150" ' + S + ' stroke-width="4" opacity=".6"/>';
    },
    trunk: function () {
      var h = '<circle cx="200" cy="330" r="190" ' + W + ' opacity=".12"/>' +
        '<ellipse cx="96" cy="120" rx="62" ry="84" ' + W + ' opacity=".75"/><ellipse cx="304" cy="120" rx="62" ry="84" ' + W + ' opacity=".75"/>' +
        '<ellipse cx="200" cy="112" rx="72" ry="78" ' + W + '/>' +
        '<path d="M200 150 C200 210 196 236 226 250 C250 260 272 246 270 224" fill="none" stroke="#fff" stroke-width="42" stroke-linecap="round"/>' +
        '<circle cx="172" cy="100" r="8" fill="#000" fill-opacity=".35"/><circle cx="228" cy="100" r="8" fill="#000" fill-opacity=".35"/>' +
        '<path d="M184 178 H216 M182 200 H216 M186 222 H218" stroke="#000" stroke-opacity=".18" stroke-width="4" stroke-linecap="round" fill="none"/>';
      [[300, 196], [318, 214], [296, 232], [330, 190], [322, 240]].forEach(function (d) {
        h += '<rect x="' + d[0] + '" y="' + d[1] + '" width="11" height="11" rx="2" ' + W + ' opacity=".85"/>';
      });
      return h + '<path d="M282 206 L292 202 M284 222 L294 224" ' + S + ' stroke-width="4" opacity=".7"/>';
    },
    star: function () {
      var h = '<circle cx="200" cy="330" r="190" ' + W + ' opacity=".12"/>', pts = [], tips = [];
      for (var i = 0; i < 10; i++) {
        var ang = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? 46 : 118;
        var x = Math.round(200 + rad * Math.cos(ang)), y = Math.round(152 + rad * Math.sin(ang));
        pts.push(x + "," + y);
        if (!(i % 2)) tips.push([Math.round(200 + 100 * Math.cos(ang)), Math.round(152 + 100 * Math.sin(ang))]);
      }
      h += '<polygon points="' + pts.join(" ") + '" ' + W + ' stroke="#fff" stroke-width="26" stroke-linejoin="round"/>';
      tips.forEach(function (t) { h += '<circle cx="' + t[0] + '" cy="' + t[1] + '" r="7" fill="#000" fill-opacity=".4"/>'; });
      return h;
    },
    brain: function () {
      var pts = [[200,150],[120,95],[285,90],[310,180],[230,235],[125,215],[70,150],[200,60]];
      var links = [[0,1],[0,2],[0,3],[0,4],[0,5],[1,6],[5,6],[1,7],[2,7],[2,3],[3,4],[4,5]];
      var h = '<circle cx="200" cy="150" r="130" ' + W + ' opacity=".12"/><circle cx="200" cy="150" r="85" ' + W + ' opacity=".12"/>';
      links.forEach(function (l) {
        h += '<line x1="' + pts[l[0]][0] + '" y1="' + pts[l[0]][1] + '" x2="' + pts[l[1]][0] + '" y2="' + pts[l[1]][1] + '" ' + S + ' stroke-width="3" opacity=".55"/>';
      });
      pts.forEach(function (p, i) { h += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i ? 11 : 20) + '" ' + W + "/>"; });
      return h;
    },
    olive: function () {
      var h = '<circle cx="300" cy="80" r="150" ' + W + ' opacity=".12"/>' +
        '<path d="M60 250 C150 210 250 150 345 50" ' + S + ' stroke-width="6"/>';
      [[120,222,-30],[175,190,-35],[232,150,-40],[285,105,-45]].forEach(function (l, i) {
        h += '<ellipse cx="' + l[0] + '" cy="' + (l[1] - 30) + '" rx="34" ry="13" ' + W + ' opacity=".9" transform="rotate(' + (l[2] - 25) + " " + l[0] + " " + (l[1] - 30) + ')"/>';
        h += '<ellipse cx="' + (l[0] + 22) + '" cy="' + (l[1] + 22) + '" rx="34" ry="13" ' + W + ' opacity=".6" transform="rotate(' + (l[2] + 55) + " " + (l[0] + 22) + " " + (l[1] + 22) + ')"/>';
        if (i % 2) h += '<ellipse cx="' + (l[0] - 38) + '" cy="' + (l[1] + 6) + '" rx="13" ry="18" ' + W + "/>";
      });
      return h;
    },
    knee: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<path d="M160 0 L240 0 L240 78 C262 84 274 100 274 116 C274 134 258 142 200 142 C142 142 126 134 126 116 C126 100 138 84 160 78 Z" ' + W + '/>' +
        '<path d="M128 150 C150 162 174 160 196 152 L196 160 C172 168 148 168 128 160 Z" ' + W + ' opacity=".6"/>' +
        '<path d="M204 152 C226 160 250 162 272 150 L272 160 C252 168 228 168 204 160 Z" ' + W + ' opacity=".6"/>' +
        '<path d="M128 170 L272 170 C274 190 258 204 240 210 L240 300 L160 300 L160 210 C142 204 126 190 128 170 Z" ' + W + ' opacity=".9"/>';
    },
    path: function () {
      return '<circle cx="300" cy="85" r="52" ' + W + ' opacity=".95"/>' +
        '<circle cx="300" cy="85" r="95" ' + W + ' opacity=".12"/>' +
        '<path d="M0 300 L0 215 C70 170 120 250 195 205 C265 163 310 200 400 140 L400 300 Z" ' + W + ' opacity=".22"/>' +
        '<path d="M0 300 L0 255 C90 215 150 280 230 240 C300 205 340 235 400 200 L400 300 Z" ' + W + ' opacity=".35"/>' +
        '<path d="M20 268 C100 232 150 285 232 246 C296 216 335 238 385 214" ' + S + ' stroke-width="5" stroke-dasharray="2 16"/>';
    },
    foot: function () {
      var h = '<circle cx="200" cy="330" r="190" ' + W + ' opacity=".12"/><ellipse cx="200" cy="225" rx="46" ry="40" ' + W + '/>';
      [-70, -36, 0, 36, 70].forEach(function (a) {
        h += '<g transform="rotate(' + a + ' 200 225)"><rect x="191" y="95" width="18" height="110" rx="9" ' + W + ' opacity=".85"/>' +
          '<ellipse cx="200" cy="92" rx="24" ry="30" ' + W + '/>' +
          '<path d="M183 84h34M181 94h38M183 104h34" stroke="#000" stroke-opacity=".18" stroke-width="3" fill="none"/></g>';
      });
      return h;
    },
    wing: function () {
      var h = '<circle cx="90" cy="70" r="120" ' + W + ' opacity=".12"/>';
      for (var i = 0; i < 7; i++) {
        h += '<path d="M70 ' + (70 + i * 6) + ' C' + (190 + i * 8) + " " + (40 + i * 26) + " " + (300 - i * 6) + " " + (70 + i * 30) + " " + (350 - i * 26) + " " + (120 + i * 26) + '" ' + S + ' stroke-width="' + (16 - i) + '" opacity="' + (1 - i * 0.1) + '"/>';
      }
      return h + '<circle cx="66" cy="74" r="20" ' + W + "/>";
    },
    fish: function () {
      return '<path d="M0 230 C80 200 140 260 220 235 C300 210 340 245 400 225 L400 300 L0 300 Z" ' + W + ' opacity=".2"/>' +
        '<ellipse cx="185" cy="140" rx="105" ry="52" ' + W + '/><path d="M278 140 L350 92 L338 140 L350 188 Z" ' + W + ' opacity=".9"/>' +
        '<path d="M160 92 C185 60 215 62 228 96 Z" ' + W + ' opacity=".8"/><circle cx="118" cy="128" r="9" fill="#000" fill-opacity=".35"/>' +
        '<circle cx="60" cy="80" r="10" ' + S + ' stroke-width="4" opacity=".7"/><circle cx="40" cy="48" r="6" ' + S + ' stroke-width="3" opacity=".6"/>';
    },
    gear: function () {
      var h = '<circle cx="200" cy="330" r="190" ' + W + ' opacity=".12"/>';
      [[130, 165, 0, 1], [270, 150, 9, .85]].forEach(function (g) {
        for (var i = 0; i < 12; i++) {
          h += '<rect x="' + (g[0] - 9) + '" y="' + (g[1] - 78) + '" width="18" height="26" rx="5" ' + W + ' opacity="' + g[3] + '" transform="rotate(' + (i * 30 + g[2]) + " " + g[0] + " " + g[1] + ')"/>';
        }
        h += '<circle cx="' + g[0] + '" cy="' + g[1] + '" r="58" ' + W + ' opacity="' + g[3] + '"/>' +
          '<circle cx="' + g[0] + '" cy="' + g[1] + '" r="20" fill="#000" fill-opacity=".25"/>';
      });
      return h;
    },
    hammer: function () {
      return '<circle cx="200" cy="330" r="190" ' + W + ' opacity=".12"/>' +
        '<path d="M0 300 L0 246 C80 226 150 244 220 238 C300 232 350 220 400 242 L400 300 Z" ' + W + ' opacity=".2"/>' +
        '<path d="M20 150 C30 96 110 84 150 120 C168 138 168 176 146 194 C104 226 14 208 20 150 Z" ' + W + '/>' +
        '<circle cx="118" cy="118" r="13" ' + W + '/><circle cx="118" cy="118" r="6" fill="#000" fill-opacity=".35"/>' +
        '<path d="M150 168 L206 112 L236 150" ' + S + ' stroke-width="16" stroke-linejoin="round"/>' +
        '<path d="M186 100 C198 84 218 84 228 100" ' + S + ' stroke-width="5" opacity=".7"/>' +
        '<circle cx="244" cy="160" r="20" ' + W + '/>' +
        '<path d="M300 226 C262 220 256 168 290 150 C326 132 364 160 356 196 C350 218 330 228 300 226 Z" ' + W + '/>' +
        '<path d="M306 200 C290 196 290 174 306 170 C322 168 332 184 322 194" stroke="#000" stroke-opacity=".22" stroke-width="5" fill="none" stroke-linecap="round"/>' +
        '<circle cx="270" cy="134" r="9" ' + S + ' stroke-width="4" opacity=".8"/><circle cx="252" cy="116" r="5" ' + S + ' stroke-width="3" opacity=".6"/>' +
        '<path d="M276 112 L286 92 M300 118 L318 100 M262 96 L262 78" ' + S + ' stroke-width="4" opacity=".7"/>';
    },
    claw: function () {
      return '<circle cx="200" cy="330" r="190" ' + W + ' opacity=".12"/>' +
        '<path d="M0 300 L0 250 C80 228 150 246 220 240 C300 234 350 222 400 244 L400 300 Z" ' + W + ' opacity=".2"/>' +
        '<path d="M40 190 C40 130 110 105 170 125 L262 158 C250 176 236 184 214 186 L176 190 C150 232 40 240 40 190 Z" ' + W + '/>' +
        '<path d="M150 112 C180 70 235 72 268 138 C240 126 200 118 150 112 Z" ' + W + ' opacity=".85"/>' +
        '<circle cx="158" cy="118" r="9" fill="#000" fill-opacity=".3"/>' +
        '<path d="M276 150 H300" ' + S + ' stroke-width="5" stroke-dasharray="3 10" opacity=".8"/>' +
        '<circle cx="332" cy="150" r="26" ' + S + ' stroke-width="5"/><circle cx="332" cy="150" r="42" ' + S + ' stroke-width="3" opacity=".45"/>' +
        '<circle cx="323" cy="141" r="6" ' + W + ' opacity=".8"/>';
    },
    jelly: function () {
      var h = '<circle cx="200" cy="330" r="190" ' + W + ' opacity=".12"/>' +
        '<path d="M110 150 C110 40 290 40 290 150 C270 138 250 138 230 150 C210 138 190 138 170 150 C150 138 130 138 110 150 Z" ' + W + '/>';
      [130, 165, 200, 235, 270].forEach(function (x, i) {
        h += '<path d="M' + x + ' 156 C' + (x - 12) + ' 185 ' + (x + 12) + ' 205 ' + x + ' ' + (236 + (i % 2) * 22) + '" ' + S + ' stroke-width="5" opacity=".75"/>';
      });
      return h + '<ellipse cx="200" cy="182" rx="118" ry="16" ' + S + ' stroke-width="4" stroke-dasharray="4 12" opacity=".7"/>' +
        '<circle cx="338" cy="78" r="10" ' + S + ' stroke-width="4" opacity=".7"/><circle cx="60" cy="56" r="6" ' + S + ' stroke-width="3" opacity=".6"/>';
    },
    shell: function () {
      var h = '<circle cx="200" cy="330" r="190" ' + W + ' opacity=".12"/>' +
        '<path d="M0 300 L0 240 C70 215 130 232 200 228 C280 224 340 210 400 236 L400 300 Z" ' + W + ' opacity=".25"/>' +
        '<path d="M92 232 C120 150 165 78 200 70 C235 78 280 150 308 232 Z" ' + W + '/>';
      [104, 136, 168, 200, 232, 264, 296].forEach(function (x) {
        h += '<path d="M200 76 L' + x + ' 230" stroke="#000" stroke-opacity=".18" stroke-width="4" fill="none" stroke-linecap="round"/>';
      });
      return h + '<circle cx="330" cy="70" r="10" ' + S + ' stroke-width="4" opacity=".7"/><circle cx="356" cy="40" r="6" ' + S + ' stroke-width="3" opacity=".6"/>';
    },
    scallop: function () {
      var h = '<circle cx="200" cy="330" r="190" ' + W + ' opacity=".12"/>' +
        '<path d="M176 236 L224 236 L232 258 L168 258 Z" ' + W + ' opacity=".8"/>' +
        '<path d="M200 244 C120 236 62 180 70 120 C96 70 150 52 200 52 C250 52 304 70 330 120 C338 180 280 236 200 244 Z" ' + W + '/>';
      [[78, 128], [112, 84], [156, 62], [200, 56], [244, 62], [288, 84], [322, 128]].forEach(function (r) {
        h += '<path d="M200 238 L' + r[0] + ' ' + r[1] + '" stroke="#000" stroke-opacity=".18" stroke-width="4" fill="none" stroke-linecap="round"/>';
      });
      [[60, 150], [76, 100], [116, 62], [166, 40], [234, 40], [284, 62], [324, 100], [340, 150]].forEach(function (e) {
        h += '<circle cx="' + e[0] + '" cy="' + e[1] + '" r="9" ' + W + '/><circle cx="' + e[0] + '" cy="' + e[1] + '" r="4" fill="#000" fill-opacity=".4"/>';
      });
      return h;
    },
    eyes: function () {
      var h = '<circle cx="200" cy="330" r="190" ' + W + ' opacity=".12"/>';
      [[-1, 150], [-1, 185], [1, 150], [1, 185]].forEach(function (l) {
        h += '<path d="M' + (200 + l[0] * 95) + " " + l[1] + " L" + (200 + l[0] * 160) + " " + (l[1] - 70) + " L" + (200 + l[0] * 185) + " " + (l[1] + 60) + '" ' + S + ' stroke-width="9" stroke-linejoin="round" opacity=".7"/>';
      });
      h += '<rect x="95" y="95" width="210" height="150" rx="62" ' + W + '/>';
      [[168, 160, 27], [232, 160, 27], [118, 150, 13], [282, 150, 13]].forEach(function (e) {
        h += '<circle cx="' + e[0] + '" cy="' + e[1] + '" r="' + e[2] + '" fill="#000" fill-opacity=".35"/>' +
          '<circle cx="' + (e[0] - e[2] / 3) + '" cy="' + (e[1] - e[2] / 3) + '" r="' + (e[2] / 4) + '" ' + W + ' opacity=".8"/>';
      });
      return h;
    },
    cat: function () {
      var h = '<circle cx="200" cy="330" r="190" ' + W + ' opacity=".12"/>' +
        '<path d="M112 128 L120 44 L182 92 Z" ' + W + '/><path d="M288 128 L280 44 L218 92 Z" ' + W + '/>' +
        '<ellipse cx="200" cy="150" rx="98" ry="78" ' + W + '/>' +
        '<ellipse cx="162" cy="138" rx="11" ry="15" fill="#000" fill-opacity=".35"/><ellipse cx="238" cy="138" rx="11" ry="15" fill="#000" fill-opacity=".35"/>' +
        '<path d="M190 168 L210 168 L200 180 Z" fill="#000" fill-opacity=".3"/>' +
        '<path d="M176 196 L176 236 C176 268 224 268 224 236 L224 196 Z" ' + W + ' opacity=".85"/>';
      [[188, 212], [200, 212], [212, 212], [188, 226], [200, 226], [212, 226], [194, 240], [206, 240]].forEach(function (d) {
        h += '<circle cx="' + d[0] + '" cy="' + d[1] + '" r="3" fill="#000" fill-opacity=".28"/>';
      });
      return h + '<path d="M96 160 H52 M98 176 L56 188 M304 160 H348 M302 176 L344 188" ' + S + ' stroke-width="4" opacity=".7"/>';
    },
    beak: function () {
      var h = '<circle cx="250" cy="150" r="130" ' + W + ' opacity=".12"/>' +
        '<rect x="40" y="0" width="70" height="300" ' + W + ' opacity=".9"/>' +
        '<path d="M60 40 V90 M88 120 V190 M62 220 V270" stroke="#000" stroke-opacity=".18" stroke-width="5" stroke-linecap="round" fill="none"/>' +
        '<path d="M300 300 C290 240 262 200 236 176 L290 120 C340 170 362 240 360 300 Z" ' + W + ' opacity=".85"/>' +
        '<path d="M268 92 C300 60 340 56 366 70 C340 80 322 96 312 118 Z" ' + W + ' opacity=".8"/>' +
        '<circle cx="258" cy="138" r="52" ' + W + '/>' +
        '<path d="M214 118 L114 142 L216 158 Z" ' + W + '/>' +
        '<circle cx="246" cy="128" r="9" fill="#000" fill-opacity=".35"/>';
      return h + '<path d="M128 96 L146 112 M124 190 L144 174 M136 142 H150" ' + S + ' stroke-width="5" opacity=".75"/>';
    },
    balloon: function () {
      var h = '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".12"/>' +
        '<path d="M40 300 C70 250 96 236 128 232 L150 300 Z" ' + W + ' opacity=".85"/>' +
        '<path d="M214 176 C230 120 290 96 316 44 M214 176 C246 132 318 124 356 78 M214 176 C222 116 262 80 268 26" ' + S + ' stroke-width="3" opacity=".9"/>' +
        '<path d="M186 196 L160 176 L146 196 M184 206 L156 204 L144 226 M190 214 L172 232 L168 254 M200 216 L200 240 L212 256" ' + S + ' stroke-width="5" stroke-linejoin="round"/>' +
        '<ellipse cx="192" cy="200" rx="15" ry="12" ' + W + '/>' +
        '<ellipse cx="216" cy="182" rx="21" ry="17" ' + W + ' transform="rotate(-38 216 182)"/>';
      return h + '<path d="M70 60 V96 M56 78 H84 M110 130 V154 M98 142 H122 M330 190 V218 M316 204 H344" ' + S + ' stroke-width="4" opacity=".6"/>';
    },
    snake: function () {
      var h = '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".12"/>' +
        '<rect x="0" y="0" width="46" height="300" ' + W + ' opacity=".85"/>' +
        '<path d="M46 70 H112" ' + S + ' stroke-width="12" opacity=".85"/>' +
        '<path d="M120 110 C170 60 190 170 236 130 S290 90 318 150 S340 200 356 196" ' + S + ' stroke-width="20"/>' +
        '<circle cx="124" cy="106" r="15" ' + W + '/>' +
        '<circle cx="120" cy="102" r="4" fill="#000" fill-opacity=".4"/>';
      return h + '<path d="M150 200 C190 190 230 214 270 236 M196 236 C226 232 250 246 276 262 M330 232 L344 246" ' + S + ' stroke-width="4" opacity=".6"/>';
    },
    glass: function () {
      var h = '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".12"/>' +
        '<path d="M40 250 C120 150 250 90 372 78 C330 170 220 250 60 270 Z" ' + W + ' opacity=".16"/>' +
        '<path d="M150 196 C112 214 96 240 104 262 M250 196 C288 214 304 240 296 262 M160 128 C128 112 110 92 108 70 M240 128 C272 112 290 92 292 70" ' + S + ' stroke-width="12" opacity=".5"/>' +
        '<ellipse cx="200" cy="158" rx="64" ry="78" ' + W + ' opacity=".3"/>' +
        '<ellipse cx="200" cy="158" rx="64" ry="78" ' + S + ' stroke-width="4"/>' +
        '<circle cx="172" cy="88" r="14" ' + W + '/><circle cx="228" cy="88" r="14" ' + W + '/>' +
        '<path d="M166 168 C176 140 228 140 236 168 C240 196 216 206 198 198 C182 206 160 194 166 168 Z" ' + W + '/>';
      return h + '<circle cx="200" cy="124" r="9" ' + W + ' opacity=".8"/>';
    },
    eel: function () {
      var h = '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".12"/>' +
        '<path d="M52 196 C100 150 140 230 190 190 S270 150 322 176" ' + S + ' stroke-width="26"/>' +
        '<circle cx="330" cy="178" r="19" ' + W + '/>' +
        '<circle cx="336" cy="172" r="4" fill="#000" fill-opacity=".4"/>' +
        '<path d="M214 40 L184 96 H212 L190 142 L246 80 H216 L236 40 Z" ' + W + '/>';
      return h + '<path d="M96 112 L84 132 H98 L88 150 M300 96 L288 116 H302 L292 134 M120 250 C160 240 200 262 240 250 M270 244 C290 238 310 246 330 240" ' + S + ' stroke-width="4" opacity=".65"/>';
    },
    tongue: function () {
      return '<circle cx="240" cy="330" r="180" ' + W + ' opacity=".12"/>' +
        '<ellipse cx="240" cy="218" rx="78" ry="54" ' + W + '/>' +
        '<circle cx="207" cy="162" r="25" ' + W + '/><circle cx="273" cy="162" r="25" ' + W + '/>' +
        '<circle cx="204" cy="160" r="9" fill="#000" fill-opacity=".35"/><circle cx="270" cy="160" r="9" fill="#000" fill-opacity=".35"/>' +
        '<path d="M178 220 C150 200 140 150 132 104" ' + S + ' stroke-width="14"/>' +
        '<circle cx="131" cy="96" r="15" ' + W + '/>' +
        '<ellipse cx="112" cy="74" rx="17" ry="8" ' + W + ' opacity=".6" transform="rotate(40 112 74)"/>' +
        '<ellipse cx="144" cy="70" rx="17" ry="8" ' + W + ' opacity=".6" transform="rotate(-60 144 70)"/>';
    },
    moon: function () {
      var h = '<circle cx="230" cy="130" r="150" ' + W + ' opacity=".1"/><path d="M250 50 A95 95 0 1 0 320 205 A75 75 0 1 1 250 50 Z" ' + W + '/>';
      [[90,70,7],[130,150,4],[60,200,5],[150,60,3],[340,80,4],[100,250,3]].forEach(function (s) { h += '<circle cx="' + s[0] + '" cy="' + s[1] + '" r="' + s[2] + '" ' + W + ' opacity=".8"/>'; });
      return h;
    },
    drops: function () {
      var h = '<circle cx="200" cy="320" r="170" ' + W + ' opacity=".12"/>';
      [[200,150,1.5,1],[110,120,.9,.75],[295,110,1,.75],[140,225,.6,.6],[270,230,.7,.6]].forEach(function (d) {
        h += '<path transform="translate(' + d[0] + " " + d[1] + ") scale(" + d[2] + ')" d="M0 -48 C22 -14 32 4 32 20 A32 32 0 0 1 -32 20 C-32 4 -22 -14 0 -48 Z" ' + W + ' opacity="' + d[3] + '"/>';
      });
      return h;
    },
    plate: function () {
      return '<circle cx="200" cy="150" r="125" ' + W + ' opacity=".18"/><circle cx="200" cy="150" r="100" ' + W + '/>' +
        '<circle cx="200" cy="150" r="68" fill="#000" fill-opacity=".1"/>' +
        '<rect x="52" y="60" width="8" height="180" rx="4" ' + W + ' opacity=".85"/><path d="M40 60v50a16 16 0 0 0 32 0V60" ' + S + ' stroke-width="7" opacity=".85"/>' +
        '<rect x="340" y="120" width="8" height="120" rx="4" ' + W + ' opacity=".85"/><path d="M344 60c-20 10-22 50 0 66Z" ' + W + ' opacity=".85"/>';
    },
    smile: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<circle cx="200" cy="150" r="100" ' + S + ' stroke-width="12"/>' +
        '<circle cx="165" cy="122" r="12" ' + W + '/><circle cx="235" cy="122" r="12" ' + W + '/>' +
        '<path d="M150 172 Q200 228 250 172" ' + S + ' stroke-width="12"/>' +
        '<rect x="118" y="178" width="164" height="10" rx="5" ' + W + ' opacity=".6" transform="rotate(-8 200 183)"/>';
    },
    bond: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<circle cx="155" cy="150" r="78" ' + S + ' stroke-width="16"/><circle cx="245" cy="150" r="78" ' + S + ' stroke-width="16" opacity=".75"/>' +
        '<circle cx="200" cy="150" r="14" ' + W + '/>';
    },
    heart: function () {
      var d = "M0 34 C-60 -6 -46 -58 -14 -58 C-4 -58 0 -50 0 -44 C0 -50 4 -58 14 -58 C46 -58 60 -6 0 34 Z";
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<path transform="translate(200 165) scale(2.1)" d="' + d + '" ' + W + '/>' +
        '<path transform="translate(95 90) scale(.7)" d="' + d + '" ' + W + ' opacity=".6"/>' +
        '<path transform="translate(315 100) scale(.55)" d="' + d + '" ' + W + ' opacity=".6"/>';
    },
    germs: function () {
      var h = '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>';
      [[110,90,30,62],[250,80,-20,50],[190,160,70,70],[300,180,15,56],[100,200,-40,52],[230,240,5,44],[330,90,60,36]].forEach(function (g, i) {
        h += '<rect x="' + (g[0] - g[3] / 2) + '" y="' + (g[1] - 13) + '" width="' + g[3] + '" height="26" rx="13" ' + W + ' opacity="' + (i % 2 ? .7 : 1) + '" transform="rotate(' + g[2] + " " + g[0] + " " + g[1] + ')"/>';
      });
      [[160,60],[60,140],[280,130],[160,250],[350,240]].forEach(function (c) { h += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="9" ' + W + ' opacity=".55"/>'; });
      return h;
    },
    wave: function () {
      var h = "";
      [40, 75, 110, 145].forEach(function (r, i) { h += '<circle cx="200" cy="150" r="' + r + '" ' + S + ' stroke-width="' + (6 - i) + '" opacity="' + (.8 - i * .18) + '"/>'; });
      return h + '<circle cx="186" cy="150" r="17" ' + W + '/><circle cx="216" cy="150" r="13" ' + W + '/>' +
        '<path d="M0 262 C30 262 40 250 60 262 S90 274 110 262 S135 240 155 262 S178 292 200 262 S222 226 244 262 S262 282 280 262 S305 254 330 262 S370 262 400 262" ' + S + ' stroke-width="4" opacity=".85"/>';
    },
    peanut: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<g transform="rotate(-35 200 150)"><circle cx="150" cy="150" r="58" ' + W + '/><circle cx="250" cy="150" r="58" ' + W + '/><rect x="150" y="108" width="100" height="84" ' + W + '/></g>' +
        '<circle cx="85" cy="85" r="12" ' + W + ' opacity=".6"/><circle cx="320" cy="215" r="16" ' + W + ' opacity=".6"/><circle cx="330" cy="80" r="9" ' + W + ' opacity=".5"/>';
    },
    pill: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<g transform="rotate(-30 200 150)"><rect x="95" y="105" width="210" height="90" rx="45" ' + W + '/>' +
        '<path d="M200 105 h60 a45 45 0 0 1 0 90 h-60 Z" fill="#000" fill-opacity=".18"/></g>' +
        '<circle cx="95" cy="225" r="26" ' + W + ' opacity=".85"/><line x1="77" y1="225" x2="113" y2="225" stroke="#000" stroke-opacity=".2" stroke-width="4"/>' +
        '<circle cx="320" cy="70" r="18" ' + W + ' opacity=".6"/>';
    },
    wineglass: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<path d="M140 50 h120 c0 70 -20 110 -60 110 c-40 0 -60 -40 -60 -110 Z" ' + W + '/>' +
        '<path d="M144 96 h112 c-6 40 -24 60 -56 60 c-32 0 -50 -20 -56 -60 Z" fill="#000" fill-opacity=".16"/>' +
        '<rect x="194" y="158" width="12" height="78" ' + W + '/>' +
        '<rect x="150" y="234" width="100" height="12" rx="6" ' + W + '/>' +
        '<path d="M290 150 l14 -18 l12 30 l14 -44 l12 32 h22" ' + S + ' stroke-width="6" opacity=".75"/>' +
        '<path d="M48 150 h22 l12 -30 l14 44 l12 -14" ' + S + ' stroke-width="6" opacity=".75"/>';
    },
    cup: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<path d="M110 130 h160 v50 a80 80 0 0 1 -160 0 Z" ' + W + '/>' +
        '<path d="M270 148 h18 a26 26 0 0 1 0 52 h-24" ' + S + ' stroke-width="12"/>' +
        '<ellipse cx="190" cy="132" rx="72" ry="9" fill="#000" fill-opacity=".16"/>' +
        '<rect x="90" y="264" width="200" height="10" rx="5" ' + W + ' opacity=".7"/>' +
        '<path d="M160 104 C146 86 174 72 160 50 M192 104 C178 86 206 72 192 50 M224 104 C210 86 238 72 224 50" ' + S + ' stroke-width="6" opacity=".7"/>';
    },
    can: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<g transform="rotate(-12 200 150)">' +
        '<rect x="150" y="70" width="100" height="170" rx="16" ' + W + '/>' +
        '<ellipse cx="200" cy="72" rx="42" ry="9" fill="#000" fill-opacity=".18"/>' +
        '<rect x="150" y="125" width="100" height="56" fill="#000" fill-opacity=".12"/>' +
        '<rect x="212" y="22" width="9" height="58" rx="4" ' + W + ' opacity=".85"/></g>' +
        '<circle cx="90" cy="95" r="12" ' + W + ' opacity=".6"/><circle cx="320" cy="210" r="16" ' + W + ' opacity=".6"/><circle cx="318" cy="85" r="8" ' + W + ' opacity=".5"/>';
    },
    salt: function () {
      var h = '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<g transform="rotate(35 200 150)">' +
        '<path d="M160 120 h80 l12 120 a14 14 0 0 1 -14 14 h-76 a14 14 0 0 1 -14 -14 Z" ' + W + '/>' +
        '<path d="M158 108 a42 42 0 0 1 84 0 Z" ' + W + ' opacity=".8"/>' +
        '<circle cx="185" cy="88" r="4" fill="#000" fill-opacity=".25"/><circle cx="200" cy="80" r="4" fill="#000" fill-opacity=".25"/><circle cx="215" cy="88" r="4" fill="#000" fill-opacity=".25"/>' +
        '</g>';
      [[285,52,6],[312,78,5],[300,30,4],[338,55,5],[330,104,4],[355,88,3]].forEach(function (g) { h += '<circle cx="' + g[0] + '" cy="' + g[1] + '" r="' + g[2] + '" ' + W + ' opacity=".8"/>'; });
      return h;
    },
    clock: function () {
      var h = '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<circle cx="200" cy="150" r="100" ' + W + '/>' +
        '<path d="M200 150 L130.7 190 A80 80 0 1 1 269.3 190 Z" fill="#000" fill-opacity=".16"/>' +
        '<line x1="200" y1="150" x2="200" y2="92" stroke="#000" stroke-opacity=".45" stroke-width="8" stroke-linecap="round"/>' +
        '<line x1="200" y1="150" x2="236" y2="171" stroke="#000" stroke-opacity=".45" stroke-width="8" stroke-linecap="round"/>' +
        '<circle cx="200" cy="150" r="9" fill="#000" fill-opacity=".45"/>';
      [[200,62],[288,150],[200,238],[112,150]].forEach(function (t) { h += '<circle cx="' + t[0] + '" cy="' + t[1] + '" r="5" fill="#000" fill-opacity=".3"/>'; });
      return h + '<circle cx="85" cy="70" r="11" ' + W + ' opacity=".6"/><circle cx="325" cy="235" r="14" ' + W + ' opacity=".6"/>';
    },
    calendar: function () {
      var h = '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<rect x="90" y="70" width="220" height="180" rx="14" ' + W + ' opacity=".25"/>' +
        '<rect x="90" y="70" width="220" height="42" rx="14" ' + W + '/>' +
        '<line x1="135" y1="55" x2="135" y2="88" ' + S + ' stroke-width="9"/><line x1="265" y1="55" x2="265" y2="88" ' + S + ' stroke-width="9"/>';
      for (var r = 0; r < 3; r++) for (var c = 0; c < 5; c++) {
        var i = r * 5 + c, x = 120 + c * 40, y = 140 + r * 38;
        h += i === 8 ? '<circle cx="' + x + '" cy="' + y + '" r="10" ' + S + ' stroke-width="4" opacity=".7"/>'
                     : '<circle cx="' + x + '" cy="' + y + '" r="11" ' + W + ' opacity="' + (i < 12 ? 1 : .45) + '"/>';
      }
      return h;
    },
    gift: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<rect x="115" y="140" width="170" height="110" rx="8" ' + W + '/>' +
        '<rect x="100" y="105" width="200" height="40" rx="8" ' + W + ' opacity=".8"/>' +
        '<rect x="188" y="105" width="24" height="145" fill="#000" fill-opacity=".18"/>' +
        '<path d="M200 105 C170 50 115 70 200 105 C285 70 230 50 200 105 Z" ' + S + ' stroke-width="9"/>' +
        '<circle cx="80" cy="70" r="10" ' + W + ' opacity=".6"/><circle cx="330" cy="75" r="14" ' + W + ' opacity=".6"/><circle cx="340" cy="220" r="8" ' + W + ' opacity=".5"/>';
    },
    honeycomb: function () {
      var h = '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>';
      var hex = "M0 -40 L34.6 -20 L34.6 20 L0 40 L-34.6 20 L-34.6 -20 Z";
      [[130.8,90],[200,90],[269.2,90],[96.2,150],[165.4,150],[234.6,150],[303.8,150],[130.8,210],[200,210],[269.2,210]].forEach(function (c, i) {
        h += '<path transform="translate(' + c[0] + " " + c[1] + ')" d="' + hex + '" ' + S + ' stroke-width="6" opacity="' + (i % 3 ? .9 : .6) + '"/>';
      });
      [[165.4,110],[234.6,110],[200,130],[165.4,190],[234.6,190],[200,170]].forEach(function (c) { h += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="9" ' + W + '/>'; });
      return h;
    },
    meteor: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<path d="M0 248 Q100 236 200 246 T400 240 V300 H0 Z" ' + W + ' opacity=".3"/>' +
        '<path d="M0 262 Q100 250 200 260 T400 254" ' + S + ' stroke-width="5" opacity=".85"/>' +
        '<line x1="345" y1="28" x2="238" y2="135" ' + S + ' stroke-width="20" stroke-linecap="round" opacity=".3"/>' +
        '<line x1="318" y1="22" x2="232" y2="108" ' + S + ' stroke-width="7" stroke-linecap="round" opacity=".5"/>' +
        '<line x1="352" y1="58" x2="266" y2="144" ' + S + ' stroke-width="7" stroke-linecap="round" opacity=".5"/>' +
        '<path d="M178 150 L196 126 L226 122 L246 142 L242 172 L218 188 L190 180 Z" ' + W + '/>' +
        '<circle cx="70" cy="60" r="5" ' + W + ' opacity=".7"/><circle cx="120" cy="110" r="3.5" ' + W + ' opacity=".7"/><circle cx="60" cy="170" r="4" ' + W + ' opacity=".6"/>';
    },
    hat: function () {
      var d = "M143 166.5 L86 199.4 L105 232.3 L181 232.3 L200 199.4 L257 232.3 L314 199.4 L295 166.5 L257 166.5 L257 100.6 L200 67.7 L181 100.6 L143 100.6 Z";
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<path transform="translate(-150 -70) rotate(-60 200 150)" d="' + d + '" ' + S + ' stroke-width="5" stroke-linejoin="round" opacity=".45"/>' +
        '<path transform="translate(150 70) rotate(120 200 150)" d="' + d + '" ' + S + ' stroke-width="5" stroke-linejoin="round" opacity=".45"/>' +
        '<path d="' + d + '" ' + W + '/>';
    },
    ozone: function () {
      return '<circle cx="200" cy="165" r="140" ' + W + ' opacity=".1"/>' +
        '<circle cx="200" cy="165" r="70" ' + W + '/>' +
        '<path d="M133 87 A105 105 0 1 0 267 87" ' + S + ' stroke-width="12" opacity=".7"/>' +
        '<path d="M160 68 A105 105 0 0 1 240 68" ' + S + ' stroke-width="5" stroke-dasharray="3 13" opacity=".7"/>' +
        '<circle cx="330" cy="50" r="18" ' + W + ' opacity=".85"/>' +
        '<line x1="312" y1="64" x2="238" y2="118" ' + S + ' stroke-width="5" opacity=".6"/>';
    },
    jars: function () {
      var jar = function (x, o) {
        return '<g transform="translate(' + x + ' 0)" opacity="' + o + '">' +
          '<rect x="-30" y="96" width="60" height="16" rx="5" ' + W + '/>' +
          '<rect x="-36" y="116" width="72" height="104" rx="16" ' + W + '/>' +
          '<rect x="-36" y="146" width="72" height="42" fill="#000" fill-opacity=".12"/></g>';
      };
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<ellipse cx="200" cy="224" rx="150" ry="18" ' + W + ' opacity=".3"/>' +
        jar(110, ".6") + jar(200, "1") + jar(290, ".6");
    },
    sweet: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<ellipse cx="200" cy="222" rx="135" ry="20" ' + W + ' opacity=".3"/>' +
        '<rect x="105" y="130" width="84" height="90" rx="22" ' + W + '/>' +
        '<ellipse cx="147" cy="146" rx="30" ry="9" fill="#000" fill-opacity=".1"/>' +
        '<rect x="213" y="130" width="84" height="90" rx="22" ' + S + ' stroke-width="6" stroke-dasharray="4 14" opacity=".8"/>' +
        '<circle cx="320" cy="70" r="12" ' + W + ' opacity=".6"/><circle cx="85" cy="80" r="9" ' + W + ' opacity=".6"/>';
    },
    envelope: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<rect x="90" y="95" width="220" height="140" rx="12" ' + W + '/>' +
        '<path d="M96 104 L200 178 L304 104" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<circle cx="310" cy="95" r="26" ' + W + ' opacity=".85"/><path d="M298 95 l9 9 l16 -18" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<circle cx="80" cy="70" r="10" ' + W + ' opacity=".6"/><circle cx="330" cy="235" r="13" ' + W + ' opacity=".6"/>';
    },
    wheat: function () {
      var h = '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<path d="M200 270 V70" ' + S + ' stroke-width="8"/>' +
        '<ellipse cx="200" cy="52" rx="14" ry="26" ' + W + '/>';
      [100, 140, 180].forEach(function (y) {
        h += '<ellipse cx="174" cy="' + y + '" rx="13" ry="26" transform="rotate(-32 174 ' + y + ')" ' + W + '/>' +
          '<ellipse cx="226" cy="' + y + '" rx="13" ry="26" transform="rotate(32 226 ' + y + ')" ' + W + '/>';
      });
      return h + '<path d="M200 250 C170 240 150 215 146 190" ' + S + ' stroke-width="6" opacity=".7"/>' +
        '<circle cx="90" cy="90" r="11" ' + W + ' opacity=".6"/><circle cx="318" cy="225" r="14" ' + W + ' opacity=".6"/>';
    },
    note: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<path d="M160 215 V85 L270 62 V192" ' + S + ' stroke-width="10" stroke-linejoin="round"/>' +
        '<path d="M160 112 L270 89" ' + S + ' stroke-width="10"/>' +
        '<ellipse cx="136" cy="215" rx="28" ry="20" transform="rotate(-18 136 215)" ' + W + '/>' +
        '<ellipse cx="246" cy="192" rx="28" ry="20" transform="rotate(-18 246 192)" ' + W + '/>' +
        '<circle cx="85" cy="85" r="10" ' + W + ' opacity=".6"/><circle cx="325" cy="235" r="13" ' + W + ' opacity=".6"/>';
    },
    vent: function () {
      var h = '<circle cx="200" cy="120" r="140" ' + W + ' opacity=".1"/>' +
        '<path d="M0 262 Q100 246 200 258 T400 252 V300 H0 Z" ' + W + ' opacity=".3"/>' +
        '<path d="M150 262 L172 150 L190 162 L200 132 L214 158 L228 148 L252 262 Z" ' + W + '/>';
      [[200,104,17,.85],[214,70,23,.6],[192,30,29,.35]].forEach(function (c) { h += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '" ' + W + ' opacity="' + c[3] + '"/>'; });
      [[62,258,182,-7],[88,260,160,3],[112,262,198,8],[292,260,188,-6],[318,258,162,4],[344,256,202,9]].forEach(function (w) {
        h += '<line x1="' + w[0] + '" y1="' + w[1] + '" x2="' + (w[0] + w[3]) + '" y2="' + w[2] + '" ' + S + ' stroke-width="9" opacity=".75"/>' +
          '<ellipse cx="' + (w[0] + w[3]) + '" cy="' + (w[2] - 10) + '" rx="8" ry="15" ' + W + '/>';
      });
      return h;
    },
    cigarette: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<rect x="104" y="150" width="88" height="28" rx="6" transform="rotate(14 192 178)" ' + W + '/>' +
        '<rect x="104" y="150" width="30" height="28" rx="6" transform="rotate(14 192 178)" fill="#000" fill-opacity=".16"/>' +
        '<rect x="208" y="150" width="88" height="28" rx="6" transform="rotate(-14 208 178)" ' + W + '/>' +
        '<path d="M200 196 V222 M184 200 L174 220 M216 200 L226 220" ' + S + ' stroke-width="6" opacity=".8"/>' +
        '<path d="M290 112 C276 94 304 82 290 62" ' + S + ' stroke-width="6" opacity=".5"/>' +
        '<circle cx="110" cy="85" r="10" ' + W + ' opacity=".6"/><circle cx="285" cy="235" r="13" ' + W + ' opacity=".6"/>';
    },
    peg: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<path d="M30 84 Q200 112 370 84" ' + S + ' stroke-width="6"/>' +
        '<rect x="112" y="70" width="18" height="70" rx="6" ' + W + ' opacity=".6"/>' +
        '<rect x="270" y="70" width="18" height="70" rx="6" ' + W + ' opacity=".6"/>' +
        '<path d="M200 118 V168" ' + S + ' stroke-width="5" stroke-dasharray="2 12" opacity=".7"/>' +
        '<g transform="rotate(62 200 222)"><rect x="176" y="170" width="20" height="104" rx="7" ' + W + '/>' +
        '<rect x="204" y="170" width="20" height="104" rx="7" ' + W + '/>' +
        '<circle cx="200" cy="214" r="11" ' + S + ' stroke-width="6"/></g>' +
        '<path d="M60 262 H340" ' + S + ' stroke-width="5" opacity=".45"/>';
    },
    chair: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<path d="M130 60 V170 H250" ' + S + ' stroke-width="16" stroke-linejoin="round"/>' +
        '<path d="M140 170 L116 256 M240 170 L264 256" ' + S + ' stroke-width="12"/>' +
        '<rect x="122" y="160" width="136" height="20" rx="10" ' + W + '/>' +
        '<path d="M282 256 H384" ' + S + ' stroke-width="6" stroke-dasharray="2 16"/>' +
        '<path d="M40 262 H370" ' + S + ' stroke-width="5" opacity=".45"/>' +
        '<circle cx="320" cy="78" r="26" ' + W + ' opacity=".9"/>' +
        '<circle cx="70" cy="80" r="10" ' + W + ' opacity=".6"/>';
    },
    window: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<rect x="112" y="48" width="176" height="204" rx="10" ' + S + ' stroke-width="10"/>' +
        '<path d="M200 48 V252 M112 150 H288" ' + S + ' stroke-width="6" opacity=".7"/>' +
        '<path d="M96 262 H304" ' + S + ' stroke-width="10"/>' +
        '<path d="M200 244 V170" ' + S + ' stroke-width="9"/>' +
        '<circle cx="200" cy="128" r="44" ' + W + ' opacity=".9"/>' +
        '<circle cx="166" cy="152" r="26" ' + W + ' opacity=".8"/><circle cx="234" cy="152" r="26" ' + W + ' opacity=".8"/>' +
        '<circle cx="70" cy="80" r="10" ' + W + ' opacity=".6"/><circle cx="335" cy="225" r="13" ' + W + ' opacity=".6"/>';
    },
    table: function () {
      var h = '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<circle cx="200" cy="150" r="78" ' + W + '/>';
      [[200, 38], [312, 150], [200, 262], [88, 150]].forEach(function (c, i) {
        h += '<rect x="' + (c[0] - (i % 2 ? 11 : 30)) + '" y="' + (c[1] - (i % 2 ? 30 : 11)) + '" width="' + (i % 2 ? 22 : 60) + '" height="' + (i % 2 ? 60 : 22) + '" rx="11" ' + W + ' opacity=".85"/>';
      });
      [[200, 104], [246, 150], [200, 196], [154, 150]].forEach(function (c) {
        h += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="19" fill="#000" fill-opacity=".12"/>';
      });
      return h + '<circle cx="200" cy="150" r="9" fill="#000" fill-opacity=".12"/>' +
        '<circle cx="62" cy="62" r="10" ' + W + ' opacity=".6"/><circle cx="340" cy="246" r="13" ' + W + ' opacity=".6"/>';
    },
    swarm: function () {
      var h = '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>', n = 0;
      ["1...1", "1..1.", "1.1..", "11...", "1.1..", "1..1.", "1...1"].forEach(function (row, y) {
        row.split("").forEach(function (c, x) {
          if (c === "1") h += '<circle cx="' + (140 + x * 30) + '" cy="' + (60 + y * 30) + '" r="12" ' + W + ' opacity="' + (n++ % 3 ? 1 : .8) + '"/>';
        });
      });
      [[62, 236], [88, 262], [330, 240], [352, 208], [318, 270]].forEach(function (c) { h += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="12" ' + S + ' stroke-width="4" opacity=".6"/>'; });
      return h;
    },
    sprout: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<path d="M200 262 V128" ' + S + ' stroke-width="12"/>' +
        '<path d="M200 170 Q128 168 112 104 Q184 100 200 170 Z" ' + W + '/>' +
        '<path d="M200 132 Q266 124 288 62 Q216 62 200 132 Z" ' + W + ' opacity=".85"/>' +
        '<path d="M96 262 H304" ' + S + ' stroke-width="12"/>' +
        '<path d="M136 284 H264" ' + S + ' stroke-width="8" opacity=".5"/>';
    },
    eye: function () {
      return '<circle cx="200" cy="330" r="190" ' + W + ' opacity=".12"/>' +
        '<path d="M56 150 Q200 36 344 150 Q200 264 56 150 Z" ' + W + '/>' +
        '<circle cx="200" cy="150" r="54" fill="#000" fill-opacity=".3"/>' +
        '<circle cx="200" cy="150" r="24" fill="#000" fill-opacity=".45"/>' +
        '<circle cx="182" cy="132" r="9" ' + W + ' opacity=".9"/>' +
        '<path d="M92 84 L76 62 M150 56 L142 30 M250 56 L258 30 M308 84 L324 62" ' + S + ' stroke-width="7" opacity=".7"/>';
    },
    led: function () {
      var h = '<circle cx="200" cy="120" r="140" ' + W + ' opacity=".1"/>' +
        '<path d="M152 178 V118 A48 48 0 0 1 248 118 V178 Z" ' + W + '/>' +
        '<rect x="138" y="178" width="124" height="18" rx="6" ' + W + '/>' +
        '<path d="M178 196 V282 M222 196 V262" ' + S + ' stroke-width="9"/>' +
        '<path d="M176 150 H192 V124 H224" fill="none" stroke="#000" stroke-opacity=".3" stroke-linecap="round" stroke-width="7"/>';
      [[200,52,200,22],[136,74,114,52],[264,74,286,52],[112,128,82,128],[288,128,318,128]].forEach(function (r) {
        h += '<line x1="' + r[0] + '" y1="' + r[1] + '" x2="' + r[2] + '" y2="' + r[3] + '" ' + S + ' stroke-width="8" opacity=".75"/>';
      });
      return h;
    },
    award: function () {
      var pts = '', i, r, t;
      for (i = 0; i < 10; i++) { r = i % 2 ? 19 : 44; t = -Math.PI / 2 + i * Math.PI / 5; pts += (200 + r * Math.cos(t)).toFixed(1) + ',' + (132 + r * Math.sin(t)).toFixed(1) + ' '; }
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<rect x="95" y="60" width="210" height="150" rx="14" ' + W + '/>' +
        '<polygon points="' + pts + '" fill="#000" fill-opacity=".16"/>' +
        '<path d="M176 210 L176 262 L200 244 L224 262 L224 210 Z" ' + W + ' opacity=".8"/>' +
        '<line x1="325" y1="232" x2="352" y2="150" ' + S + ' stroke-width="12" opacity=".7"/>' +
        '<circle cx="70" cy="80" r="10" ' + W + ' opacity=".6"/><circle cx="62" cy="225" r="13" ' + W + ' opacity=".6"/>';
    },
    tenfold: function () {
      var h = '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' + '<circle cx="200" cy="150" r="16" ' + W + '/>';
      for (var i = 0; i < 10; i++) {
        var a = i * Math.PI / 5, b = a + Math.PI / 10;
        h += '<circle cx="' + (200 + 62 * Math.cos(a)).toFixed(1) + '" cy="' + (150 + 62 * Math.sin(a)).toFixed(1) + '" r="10" ' + W + '/>';
        h += '<circle cx="' + (200 + 105 * Math.cos(b)).toFixed(1) + '" cy="' + (150 + 105 * Math.sin(b)).toFixed(1) + '" r="7" ' + W + ' opacity=".75"/>';
        h += '<circle cx="' + (200 + 132 * Math.cos(a)).toFixed(1) + '" cy="' + (150 + 132 * Math.sin(a)).toFixed(1) + '" r="4" ' + W + ' opacity=".5"/>';
      }
      return h;
    },
    pulsar: function () {
      var h = '<circle cx="200" cy="120" r="140" ' + W + ' opacity=".1"/>' +
        '<path d="M200 120 L40 30 L70 4 Z" ' + W + ' opacity=".45"/>' +
        '<path d="M200 120 L360 210 L330 236 Z" ' + W + ' opacity=".45"/>' +
        '<ellipse cx="200" cy="120" rx="78" ry="20" fill="none" stroke="#fff" stroke-width="5" opacity=".6" transform="rotate(-30 200 120)"/>' +
        '<circle cx="200" cy="120" r="34" ' + W + '/>' +
        '<path d="M40 268 H90 L100 232 L110 268 H190 L200 232 L210 268 H290 L300 232 L310 268 H360" ' + S + ' stroke-width="7"/>';
      return h;
    },
    helix: function () {
      var h = '<circle cx="200" cy="150" r="130" ' + W + ' opacity=".1"/>', a = 'M', b = 'M', x, y1, y2, i;
      for (i = 0; i <= 60; i++) {
        x = 50 + i * 5; y1 = 150 + 62 * Math.sin(i / 60 * Math.PI * 3); y2 = 300 - y1;
        a += (i ? ' L' : '') + x + ' ' + y1.toFixed(1); b += (i ? ' L' : '') + x + ' ' + y2.toFixed(1);
        if (i % 4 === 2) h += '<line x1="' + x + '" y1="' + y1.toFixed(1) + '" x2="' + x + '" y2="' + y2.toFixed(1) + '" ' + S + ' stroke-width="5" opacity=".55"/>';
      }
      return h + '<path d="' + b + '" ' + S + ' stroke-width="11" opacity=".7"/><path d="' + a + '" ' + S + ' stroke-width="11"/>';
    },
    battery: function () {
      return '<circle cx="200" cy="150" r="140" ' + W + ' opacity=".1"/>' +
        '<rect x="70" y="95" width="240" height="120" rx="18" fill="none" stroke="#fff" stroke-width="12"/>' +
        '<rect x="316" y="128" width="22" height="54" rx="7" ' + W + '/>' +
        '<rect x="92" y="117" width="44" height="76" rx="6" ' + W + '/>' +
        '<rect x="146" y="117" width="44" height="76" rx="6" ' + W + ' opacity=".35"/>' +
        '<rect x="200" y="117" width="44" height="76" rx="6" ' + W + ' opacity=".18"/>' +
        '<path d="M205 28 L180 62 H200 L190 84 L222 48 H202 Z" ' + W + ' opacity=".85"/>' +
        '<path d="M120 250 H280 M262 236 L280 250 L262 264" ' + S + ' stroke-width="8" opacity=".7"/>';
    },
    molecule: function () {
      var n = [[105,205,30],[185,125,40],[285,165,26],[300,70,18],[215,235,16],[70,110,14],[345,225,14]];
      var l = [[0,1],[1,2],[2,3],[1,4],[0,5],[2,6],[0,4]];
      var h = '<circle cx="185" cy="125" r="120" ' + W + ' opacity=".1"/>';
      l.forEach(function (x) {
        h += '<line x1="' + n[x[0]][0] + '" y1="' + n[x[0]][1] + '" x2="' + n[x[1]][0] + '" y2="' + n[x[1]][1] + '" ' + S + ' stroke-width="8" opacity=".6"/>';
      });
      n.forEach(function (c, i) { h += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '" ' + W + ' opacity="' + (i < 3 ? 1 : .8) + '"/>'; });
      return h;
    }
  };
  function artHtml(a) {
    var f = ART[a.art] || ART.molecule;
    return '<svg class="art" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + f() + "</svg>";
  }

  /* תחומים */
  function renderCats() {
    var html = '<button class="cat" type="button" data-cat="all">הכול</button>';
    Object.keys(CATS).forEach(function (k) {
      html += '<button class="cat" type="button" data-cat="' + k + '" style="--c:' + CATS[k].color + '">' + esc(CATS[k].name) + "</button>";
    });
    $("cats").innerHTML = html;
    $("cats").addEventListener("click", function (e) {
      var b = e.target.closest(".cat");
      if (!b) return;
      state.cat = b.dataset.cat;
      if (location.hash && location.hash !== "#home") location.hash = "home"; else renderList();
    });
  }

  function matches(a) {
    if (state.cat !== "all" && a.category !== state.cat) return false;
    if (!state.q) return true;
    var hay = (allText(a) + " " + cat(a).name).toLowerCase();
    return state.q.toLowerCase().split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
  }

  function cardHtml(a) {
    return '<a class="card" href="#' + a.id + '"' + cvar(a) + ">" +
      '<div class="card-art">' + artHtml(a) + "</div>" +
      '<div class="card-body"><span class="tag">' + esc(cat(a).name) + "</span>" +
      "<h3>" + esc(a.title) + "</h3><p>" + esc(a.summary) + "</p>" + metaHtml(a) + "</div></a>";
  }

  function renderList() {
    document.querySelectorAll(".cat").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.cat === state.cat));
    });
    var items = ARTS.filter(matches);
    var filtered = state.cat !== "all" || !!state.q;
    var lead = "", rest = items;
    if (!filtered && items.length) {
      var a = items[0];
      rest = items.slice(1);
      lead = '<a class="lead" href="#' + a.id + '"' + cvar(a) + ">" +
        '<div class="lead-text"><span class="kicker">' + esc(cat(a).name) + "</span>" +
        "<h2>" + esc(a.title) + "</h2><p>" + esc(a.summary) + "</p>" + metaHtml(a) +
        '<span class="lead-read">לקריאת הכתבה</span></div>' +
        '<div class="lead-art">' + artHtml(a) + "</div></a>";
    }
    $("lead").innerHTML = lead;
    $("grid").innerHTML = rest.map(cardHtml).join("");
    $("listTitle").textContent = state.q ? "תוצאות חיפוש" : (state.cat === "all" ? "עוד כתבות" : CATS[state.cat].name);
    $("count").textContent = items.length === 1 ? "כתבה אחת" : items.length + " כתבות";
    $("empty").hidden = items.length > 0;
    document.querySelector(".list-head").hidden = items.length === 0 || (!filtered && rest.length === 0);
  }

  function ps(arr, cls) {
    return (arr || []).map(function (p, i) {
      return "<p" + (cls && i === 0 ? ' class="' + cls + '"' : "") + ">" + esc(p) + "</p>";
    }).join("");
  }

  function renderArticle(a) {
    var body = ps(a.lede, "lede");
    (a.sections || []).forEach(function (s) {
      if (s.pull) { body += '<p class="pull">' + esc(s.pull) + "</p>"; return; }
      body += "<h2>" + esc(s.h) + "</h2>" + ps(s.p) +
        (s.list ? "<ul>" + s.list.map(function (li) { return "<li>" + esc(li) + "</li>"; }).join("") + "</ul>" : "") + ps(s.after);
    });
    var others = ARTS.filter(function (x) { return x.id !== a.id; }).slice(0, 3);
    var v = $("articleView");
    v.setAttribute("style", "--c:" + cat(a).color);
    $("progress").style.setProperty("--c", cat(a).color);
    v.innerHTML =
      '<header class="a-hero"><div class="wrap a-hero-in"><div>' +
      '<a class="back" href="#home">חזרה לכל הכתבות</a>' +
      '<p class="kicker">' + esc(cat(a).name) + "</p>" +
      "<h1>" + esc(a.title) + "</h1>" +
      '<p class="sub">' + esc(a.summary) + "</p>" + metaHtml(a) +
      '</div><div class="a-hero-art">' + artHtml(a) + "</div></div></header>" +
      '<div class="a-body">' + body +
      '<div class="box"><h2>מה חשוב לזכור</h2><p>' + esc(a.caveat) + "</p></div>" +
      '<div class="box bottom"><h2>בשורה התחתונה</h2><ul>' +
      (a.bottom || []).map(function (b) { return "<li>" + esc(b) + "</li>"; }).join("") + "</ul></div>" +
      ((a.lessons || []).length ? '<section class="lessons"><h2>מה לומדים מזה לחיים</h2>' +
        '<p class="lessons-note">אלה מסקנות שלנו מהסיפור של המחקר, ולא ממצאים מדעיים.</p><ol>' +
        a.lessons.map(function (l) {
          return '<li><span class="l-tag">' + esc(l.t) + "</span><h3>" + esc(l.h) + "</h3><p>" + esc(l.p) + "</p></li>";
        }).join("") + "</ol></section>" : "") +
      (a.wonder ? '<section class="wonder"><p class="verse">מָה רַבּוּ מַעֲשֶׂיךָ ה\', כֻּלָּם בְּחָכְמָה עָשִׂיתָ</p>' +
        '<p class="verse-src">תהילים ק"ד, כ"ד</p><p>' + esc(a.wonder) + "</p></section>" : "") +
      '<div class="box"><h2>כמה אפשר לסמוך על זה?</h2>' + evHtml(a.level) + '<p class="why">' + esc(a.levelWhy) + "</p></div>" +
      (function () {
        var list = [a.source].concat(a.moreSources || []);
        return '<details class="refs"><summary>מראי מקום (' + list.length + ")</summary>" +
          '<p class="refs-note">המחקרים והמקורות שהכתבה נשענת עליהם. הראשון הוא המחקר המרכזי.</p><ol>' +
          list.map(function (r) {
            return "<li>" + (r.note ? '<span class="refs-what">' + esc(r.note) + "</span>" : "") +
              '<cite dir="ltr">' + esc(r.cite) + "</cite>" +
              '<a href="' + esc(r.url) + '" target="_blank" rel="noopener" dir="ltr">' + esc(r.url) + "</a></li>";
          }).join("") + "</ol></details></div>";
      })() +
      (others.length ? '<section class="more"><h2>כדאי לקרוא גם</h2><div class="grid">' + others.map(cardHtml).join("") + "</div></section>" : "");
    document.title = a.title + " | מגזין קסאומר";
  }

  function onScroll() {
    var bar = $("progress");
    if ($("articleView").hidden) { bar.style.transform = "scaleX(0)"; return; }
    var max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = "scaleX(" + (max > 0 ? Math.min(1, window.scrollY / max) : 0) + ")";
  }

  function route() {
    var id = decodeURIComponent((location.hash || "").slice(1));
    var a = ARTS.filter(function (x) { return x.id === id; })[0];
    $("listView").hidden = !!a;
    $("articleView").hidden = !a;
    if (a) renderArticle(a);
    else { document.title = "מגזין קסאומר"; renderList(); }
    window.scrollTo(0, 0);
    onScroll();
  }

  renderCats();
  $("q").addEventListener("input", function (e) {
    state.q = e.target.value.trim();
    if (location.hash && location.hash !== "#home") location.hash = "home"; else renderList();
  });
  $("searchForm").addEventListener("submit", function (e) { e.preventDefault(); });
  $("clearBtn").addEventListener("click", function () {
    state.q = ""; state.cat = "all"; $("q").value = ""; renderList();
  });
  window.addEventListener("hashchange", route);
  window.addEventListener("scroll", onScroll, { passive: true });
  route();
})();
