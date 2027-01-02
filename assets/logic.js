/* ============================================================
   طبقة المنطق — Logic layer
   القواعد فقط: البحث، الفلترة بالنوع، تتبع المسار، التحقق من
   الترمينالات، والعلاقات بين الخلية والقسم والصفحة.
   مفيش أي DOM هنا.
   ============================================================ */
var GISLogic = (function () {
  'use strict';

  var T = GISData.TYPES;

  /* حالات التحقق: كامل / بدون ترمينال على الشيت / يحتاج تأكيد / صيغة غير معتمدة */
  var STATES = [
    { key: 'complete', ar: 'كامل', en: 'Complete', color: '#4FBF8B' },
    { key: 'noterm', ar: 'بدون ترمينال', en: 'No terminal on sheet', color: '#7A8794' },
    { key: 'confirm', ar: 'يحتاج تأكيد', en: 'Needs confirm', color: '#E0A24B' },
    { key: 'format', ar: 'صيغة غير معتمدة', en: 'Odd format', color: '#E06B6B' },
    { key: 'cross', ar: 'عابرة للأقسام', en: 'Cross-section', color: '#B486D4' }
  ];
  function stateMeta(k) {
    for (var i = 0; i < STATES.length; i++) if (STATES[i].key === k) return STATES[i];
    return STATES[0];
  }

  function typeMeta(key) {
    for (var i = 0; i < T.length; i++) if (T[i].key === key) return T[i];
    return { key: key, ar: key, en: key, color: '#9FB0BE' };
  }

  /* ---------- تطبيع عربي للبحث ---------- */
  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .toLowerCase()
      .trim();
  }

  /* ---------- البحث ---------- */
  function searchSignals(signals, q) {
    var nq = norm(q);
    if (!nq) return signals.slice();
    var words = nq.split(/\s+/).filter(Boolean);
    return signals.filter(function (s) {
      var hay = norm([s.label, s.arabic, s.deviceRef, s.fromTerminal, s.toTerminal,
                      typeMeta(s.type).ar, typeMeta(s.type).en, s.page].join(' '));
      return words.every(function (w) { return hay.indexOf(w) >= 0; });
    });
  }

  /* ---------- الفلترة بالنوع ---------- */
  function filterByType(signals, key) {
    if (!key || key === 'all') return signals.slice();
    if (key === 'cross') return signals.filter(function (s) { return !!crossSection(GISData.all(), s); });
    if (STATES.some(function (x) { return x.key === key && x.key !== 'cross'; })) return signals.filter(function (s) { return (s.vstate || 'complete') === key; });
    return signals.filter(function (s) { return s.type === key; });
  }

  function countByType(signals) {
    var out = { all: signals.length };
    STATES.forEach(function (x) { out[x.key] = 0; });
    signals.forEach(function (s) { var k = s.vstate || 'complete'; out[k] = (out[k] || 0) + 1; });
    T.forEach(function (t) { out[t.key] = 0; });
    signals.forEach(function (s) { out[s.type] = (out[s.type] || 0) + 1; });
    return out;
  }

  function query(signals, q, typeKey) {
    return filterByType(searchSignals(signals, q), typeKey);
  }

  /* ---------- العلاقات ---------- */
  function cellById(data, id) {
    return data.cells.filter(function (c) { return c.id === id; })[0] || null;
  }
  function sectionsOfCell(data, cellId) {
    return data.sections.filter(function (s) { return s.cellId === cellId; });
  }
  function pagesOfSection(data, sectionId) {
    return data.pages.filter(function (p) { return p.sectionId === sectionId; })
      .sort(function (a, b) { return a.number - b.number; });
  }
  function pagesOfCell(data, cellId) {
    var out = [];
    sectionsOfCell(data, cellId).forEach(function (s) {
      pagesOfSection(data, s.id).forEach(function (p) { out.push(p); });
    });
    return out;
  }
  function signalsOfCell(data, cellId) {
    return data.signals.filter(function (s) { return s.cellId === cellId; });
  }
  function signalsOfPage(data, pageNumber) {
    return data.signals.filter(function (s) { return s.page === pageNumber; });
  }
  var __idxData = null, __idxPages = null, __idxSections = null;
  function idxOf(data) {
    if (__idxData === data && __idxPages) return data;
    var pm = new Map(), sm = new Map();
    (data.pages || []).forEach(function (p) { if (!pm.has(p.number)) pm.set(p.number, p); });
    (data.sections || []).forEach(function (s) { if (!sm.has(s.id)) sm.set(s.id, s); });
    __idxData = data; __idxPages = pm; __idxSections = sm;
    return data;
  }
  function pageByNumber(data, n) {
    idxOf(data);
    return __idxPages.get(n) || null;
  }

  /* ---------- المسار ---------- */
  function pathForSignal(data, signalLabel, signalId) {
    if (signalId) {
      var byId = data.paths.filter(function (p) { return p.id === 'PATH-' + signalId; })[0];
      if (byId) return byId;
    }
    return data.paths.filter(function (p) { return p.startSignal === signalLabel; })[0] || null;
  }
  function pathsOfCell(data, cellId) {
    return data.paths.filter(function (p) { return p.cellId === cellId; });
  }
  function stepsOfPath(data, pathId) {
    return data.steps.filter(function (s) { return s.pathId === pathId; })
      .sort(function (a, b) { return a.order - b.order; });
  }
  function stepNeighbour(steps, index, delta) {
    var i = index + delta;
    if (i < 0 || i >= steps.length) return null;
    return { index: i, step: steps[i] };
  }

  /* ---------- ربط الأقسام بالترمينالات المشتركة ---------- */
  function sectionById(data, id) {
    idxOf(data);
    return __idxSections.get(id) || null;
  }
  /* ترقيم المانيوال نفسه: رقم المستند + رقم الشيت من تايتل بلوك الورقة */
  function sheetLabel(data, pageNumber) {
    var p = pageByNumber(data, pageNumber);
    if (!p) return '';
    if (p.sheet == null) return p.doc || '';
    return (p.doc ? (p.doc + ' · ') : '') + 'Sheet ' + p.sheet;
  }

  /* الـ key الداخلي: مستند + شيت */
  function pageKey(data, pageNumber) {
    var p = pageByNumber(data, pageNumber);
    if (!p) return '';
    return (p.doc || '') + '|' + (p.sheet != null ? p.sheet : pageNumber);
  }

  function pageDoc(data, pageNumber) {
    var p = pageByNumber(data, pageNumber);
    return p ? (p.doc || '') : '';
  }

  /* نفس رقم الشيت متكرر جوه نفس القسم؟ */
  function sheetDuplicated(data, pageNumber) {
    var p = pageByNumber(data, pageNumber);
    if (!p || p.sheet == null) return false;
    return (data.pages || []).filter(function (x) {
      return x.sectionId === p.sectionId && x.sheet === p.sheet;
    }).length > 1;
  }

  function sectionOfPage(data, pageNumber) {
    var p = pageByNumber(data, pageNumber);
    return p ? sectionById(data, p.sectionId) : null;
  }
  /* أي ترمينال (من/إلى) متكرر في قسمين مختلفين = وصلة بين القسمين */
  function links(data) {
    var map = {};
    data.signals.forEach(function (s) {
      [s.fromTerminal, s.toTerminal].forEach(function (t) {
        t = String(t || '').trim();
        if (!t) return;
        var k = t.toUpperCase();
        (map[k] = map[k] || []).push({ signal: s, terminal: t });
      });
    });
    var out = [];
    Object.keys(map).forEach(function (k) {
      var bySec = {}, order = [];
      map[k].forEach(function (it) {
        var sec = sectionOfPage(data, it.signal.page);
        if (!sec) return;
        if (!bySec[sec.id]) { bySec[sec.id] = { sec: sec, items: [] }; order.push(sec.id); }
        bySec[sec.id].items.push(it);
      });
      if (order.length < 2) return;
      for (var i = 0; i < order.length; i++) {
        for (var j = i + 1; j < order.length; j++) {
          var A = bySec[order[i]], B = bySec[order[j]];
          out.push({
            terminal: A.items[0].terminal,
            fromSection: A.sec, toSection: B.sec,
            fromPage: A.items[0].signal.page, toPage: B.items[0].signal.page,
            fromSignal: A.items[0].signal, toSignal: B.items[0].signal
          });
        }
      }
    });
    return out;
  }

  /* ---------- التحقق من الترمينالات ---------- */
  var TERM_RE = /^[=+\-\/A-Z0-9][A-Za-z0-9 .\/+=\-·,…()]{1,60}$/;

  var PIN_RE = /^[0-9A-Za-z][0-9A-Za-z .·…+\-]{0,60}$/;

  function validateTerminal(term) {
    var t = String(term || '').trim();
    if (!t) return { ok: false, state: 'missing', msg: 'مش محدد' };
    if (!TERM_RE.test(t)) return { ok: false, state: 'bad', msg: 'صيغة غلط — المفروض =B03+R1-X321' };
    return { ok: true, state: 'ok', msg: 'سليم' };
  }

  function validatePin(pin) {
    var t = String(pin || '').trim();
    if (!t) return { ok: false, state: 'missing', msg: 'الطرف مش محدد' };
    if (!PIN_RE.test(t)) return { ok: false, state: 'bad', msg: 'رقم الطرف غلط' };
    return { ok: true, state: 'ok', msg: 'سليم' };
  }

  /* الترمينال كامل للعرض: الشريط:الطرف  مثل =B03+R1-X321:6 */
  function termFull(sig, side) {
    var strip = String(sig[side + 'Terminal'] || '').trim();
    var pin = String(sig[side + 'Pin'] || '').trim();
    if (!strip) return '';
    return pin ? (strip + ':' + pin) : strip;
  }

  function validateSide(s, side) {
    var a = validateTerminal(s[side + 'Terminal']), b = validatePin(s[side + 'Pin']);
    return { ok: a.ok && b.ok, strip: a, pin: b };
  }

  function validateSignal(s) {
    var a = validateSide(s, 'from'), b = validateSide(s, 'to');
    var problems = [];
    if (!a.strip.ok) problems.push('من ترمينال: ' + a.strip.msg);
    if (!a.pin.ok) problems.push('من طرف: ' + a.pin.msg);
    if (!b.strip.ok) problems.push('إلى ترمينال: ' + b.strip.msg);
    if (!b.pin.ok) problems.push('إلى طرف: ' + b.pin.msg);
    return { ok: problems.length === 0, problems: problems, from: a, to: b };
  }

  function validationReport(data) {
    var ids = { complete: [], noterm: [], confirm: [], format: [] };
    data.signals.forEach(function (s) {
      var k = s.vstate || 'complete';
      (ids[k] || ids.complete).push(s.id);
    });
    return { total: data.signals.length,
             complete: ids.complete.length, noterm: ids.noterm.length,
             confirm: ids.confirm.length, format: ids.format.length,
             texts: (data.texts || []).length, ids: ids };
  }

  /* ---------- سطور نص الشيتات (مش إشارات) ---------- */
  function textsOfCell(data, cellId) {
    return (data.texts || []).filter(function (t) { return t.cellId === cellId; });
  }
  function textsOfPage(data, pageNumber) {
    return (data.texts || []).filter(function (t) { return t.page === pageNumber; });
  }
  function searchTexts(texts, q) {
    var nq = norm(q);
    if (!nq) return texts.slice();
    var words = nq.split(/\s+/).filter(Boolean);
    return texts.filter(function (t) {
      var hay = norm([t.label, t.arabic, t.page].join(' '));
      return words.every(function (w) { return hay.indexOf(w) >= 0; });
    });
  }
  /* مصدر الإشارة: مستند + شيت + صفحة الـPDF */
  function sourceOf(data, s) {
    var p = pageByNumber(data, s.page);
    return { doc: s.srcDoc || (p ? p.doc : '') || '', sheet: (s.srcSheet != null ? s.srcSheet : (p ? p.sheet : null)),
             pdfPage: (s.srcPdf != null ? s.srcPdf : (p ? p.pdfPage || p.number : s.page)), pageNumber: s.page };
  }

  /* ---------- موضع التظليل ---------- */
  function highlightStyle(step) {
    var h = step.highlight || { x: 0, y: 0, w: 0.05, h: 0.02 };
    return { left: (h.x * 100) + '%', top: (h.y * 100) + '%', width: (h.w * 100) + '%', height: (h.h * 100) + '%' };
  }


  /* ---------- ربط الأقسام ---------- */
  function sectionOfSignal(data, s) {
    return sectionOfPage(data, s.page);
  }
  /* الطرف التاني لو في قسم مختلف: {sec, terminal, pin} */
  function tkey(v) { return (typeof v) + ':' + v; }
  var __cxData = null, __cxIdx = null, __cxMemo = null;
  function cxIdxOf(data) {
    if (__cxData === data && __cxIdx) return;
    var idx = {};
    data.signals.forEach(function (o) {
      var os = sectionOfSignal(data, o);
      var a = o.fromTerminal, b = o.toTerminal;
      if (a) { var k = tkey(a); (idx[k] = idx[k] || []).push({ s: o, sec: os }); }
      if (b && b !== a) { var k2 = tkey(b); (idx[k2] = idx[k2] || []).push({ s: o, sec: os }); }
    });
    __cxData = data; __cxIdx = idx; __cxMemo = {};
  }
  function crossSection(data, s) {
    /* نفس نتيجة النسخة القديمة (أول إشارة مطابقة بترتيب data.signals) بفهرس طرف->إشارات */
    cxIdxOf(data);
    if (Object.prototype.hasOwnProperty.call(__cxMemo, s.id)) return __cxMemo[s.id];
    var own = sectionOfSignal(data, s);
    var res = null;
    if (own) {
      var ends = [
        { t: s.fromTerminal, p: s.fromPin, side: 'from' },
        { t: s.toTerminal, p: s.toPin, side: 'to' }
      ];
      for (var i = 0; i < ends.length && !res; i++) {
        var e = ends[i];
        if (!e.t) continue;
        var list = __cxIdx[tkey(e.t)];
        if (!list) continue;
        for (var j = 0; j < list.length; j++) {
          var it = list[j];
          if (it.s.id === s.id) continue;
          if (!it.sec || it.sec.id === own.id) continue;
          res = { sec: it.sec, terminal: e.t, other: it.s };
          break;
        }
      }
    }
    __cxMemo[s.id] = res;
    return res;
  }
  function crossSignals(data) {
    return data.signals.filter(function (s) { return !!crossSection(data, s); });
  }
  function sharedCounts(data) {
    /* نفس نتيجة النسخة القديمة (مقارنة حرفية بنفس القيمة والنوع) لكن بممرين O(n)
       بدل 6422 x 6422 نداء على pageByNumber. */
    var out = {};
    data.sections.forEach(function (sec) { out[sec.id] = 0; });
    var keyOf = function (v) { return (typeof v) + ':' + v; };
    var idx = {};
    data.signals.forEach(function (o) {
      var os = sectionOfSignal(data, o);
      if (!os) return;
      var oe = [o.fromTerminal, o.toTerminal].filter(Boolean);
      for (var i = 0; i < oe.length; i++) {
        var k = keyOf(oe[i]);
        (idx[k] = idx[k] || {})[os.id] = 1;
      }
    });
    data.signals.forEach(function (s) {
      var own = sectionOfSignal(data, s);
      if (!own) return;
      var ends = [s.fromTerminal, s.toTerminal].filter(Boolean);
      if (!ends.length) return;
      var hit = false;
      for (var i = 0; i < ends.length && !hit; i++) {
        var m = idx[keyOf(ends[i])];
        if (!m) continue;
        for (var sid in m) { if (sid !== own.id) { hit = true; break; } }
      }
      if (hit) out[own.id] = (out[own.id] || 0) + 1;
    });
    return out;
  }
  /* إحصاء قسم: إجمالي الشيتات في المدى + المفهرس فعلًا */
  function sectionStats(data, sec) {
    var pgs = pagesOfSection(data, sec.id);
    var total = (sec.fromPage && sec.toPage) ? (sec.toPage - sec.fromPage + 1) : pgs.length;
    return { indexed: pgs.length, total: Math.max(total, pgs.length), pages: pgs };
  }
  function textsOfSection(data, sectionId) {
    var nums = {};
    pagesOfSection(data, sectionId).forEach(function (p) { nums[p.number] = 1; });
    return (data.texts || []).filter(function (t) { return nums[t.page]; });
  }
  function searchTextsAll(data, q) {
    return searchTexts(data.texts || [], q);
  }

  return {
    typeMeta: typeMeta, norm: norm, STATES: STATES, stateMeta: stateMeta,
    searchSignals: searchSignals, filterByType: filterByType, countByType: countByType, query: query,
    cellById: cellById, sectionsOfCell: sectionsOfCell, pagesOfSection: pagesOfSection,
    pagesOfCell: pagesOfCell, signalsOfCell: signalsOfCell, signalsOfPage: signalsOfPage, pageByNumber: pageByNumber,
    sectionById: sectionById, sectionOfPage: sectionOfPage, links: links,
    sheetLabel: sheetLabel, pageKey: pageKey, pageDoc: pageDoc, sheetDuplicated: sheetDuplicated,
    pathForSignal: pathForSignal, pathsOfCell: pathsOfCell, stepsOfPath: stepsOfPath, stepNeighbour: stepNeighbour,
    validateTerminal: validateTerminal, validatePin: validatePin, termFull: termFull, validateSignal: validateSignal, validationReport: validationReport,
    highlightStyle: highlightStyle,
    textsOfCell: textsOfCell, textsOfPage: textsOfPage, searchTexts: searchTexts, sourceOf: sourceOf,
    sectionOfSignal: sectionOfSignal, crossSection: crossSection, crossSignals: crossSignals,
    sharedCounts: sharedCounts, sectionStats: sectionStats, textsOfSection: textsOfSection, searchTextsAll: searchTextsAll
  };
})();
