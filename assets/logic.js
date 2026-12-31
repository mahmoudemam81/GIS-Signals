/* ============================================================
   طبقة المنطق — Logic layer
   القواعد فقط: البحث، الفلترة بالنوع، تتبع المسار، التحقق من
   الترمينالات، والعلاقات بين الخلية والقسم والصفحة.
   مفيش أي DOM هنا.
   ============================================================ */
var GISLogic = (function () {
  'use strict';

  var T = GISData.TYPES;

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
    return signals.filter(function (s) { return s.type === key; });
  }

  function countByType(signals) {
    var out = { all: signals.length };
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
  function pageByNumber(data, n) {
    return data.pages.filter(function (p) { return p.number === n; })[0] || null;
  }

  /* ---------- المسار ---------- */
  function pathForSignal(data, signalLabel) {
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

  /* ---------- التحقق من الترمينالات ---------- */
  var TERM_RE = /^=[A-Z]{1,3}[0-9]{1,4}\+[A-Z0-9]{1,6}-[A-Z0-9]{1,6}$/;

  function validateTerminal(term) {
    var t = String(term || '').trim();
    if (!t) return { ok: false, state: 'missing', msg: 'مش محدد' };
    if (!TERM_RE.test(t)) return { ok: false, state: 'bad', msg: 'صيغة غلط — المفروض =B03+R1-X100' };
    return { ok: true, state: 'ok', msg: 'سليم' };
  }

  function validateSignal(s) {
    var a = validateTerminal(s.fromTerminal), b = validateTerminal(s.toTerminal);
    var problems = [];
    if (!a.ok) problems.push('من ترمينال: ' + a.msg);
    if (!b.ok) problems.push('إلى ترمينال: ' + b.msg);
    return { ok: problems.length === 0, problems: problems, from: a, to: b };
  }

  function validationReport(data) {
    var missing = 0, bad = 0, ok = 0;
    data.signals.forEach(function (s) {
      var v = validateSignal(s);
      if (v.ok) { ok++; return; }
      if (v.from.state === 'bad' || v.to.state === 'bad') bad++;
      if (v.from.state === 'missing' || v.to.state === 'missing') missing++;
    });
    return { total: data.signals.length, ok: ok, missing: missing, bad: bad };
  }

  /* ---------- موضع التظليل ---------- */
  function highlightStyle(step) {
    var h = step.highlight || { x: 0, y: 0, w: 0.05, h: 0.02 };
    return { left: (h.x * 100) + '%', top: (h.y * 100) + '%', width: (h.w * 100) + '%', height: (h.h * 100) + '%' };
  }

  return {
    typeMeta: typeMeta, norm: norm,
    searchSignals: searchSignals, filterByType: filterByType, countByType: countByType, query: query,
    cellById: cellById, sectionsOfCell: sectionsOfCell, pagesOfSection: pagesOfSection,
    pagesOfCell: pagesOfCell, signalsOfCell: signalsOfCell, signalsOfPage: signalsOfPage, pageByNumber: pageByNumber,
    pathForSignal: pathForSignal, pathsOfCell: pathsOfCell, stepsOfPath: stepsOfPath, stepNeighbour: stepNeighbour,
    validateTerminal: validateTerminal, validateSignal: validateSignal, validationReport: validationReport,
    highlightStyle: highlightStyle
  };
})();
