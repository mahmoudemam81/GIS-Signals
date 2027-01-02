/* ============================================================
   طبقة العرض — UI layer
   رسم الشاشات والأحداث فقط. كل القواعد في logic.js
   ============================================================ */
var UI = (function () {
  'use strict';

  var state = {
    tab: 'home',
    manualSec: null,
    manualPage: null,
    textsQ: '',
    textsPage: null,
    openSec: null,
    cellId: 'B03',
    q: '',
    type: 'all',
    pathId: 'PATH01',
    stepIndex: 0,
    zoom: (window.innerWidth<=820?1:1.25)
  };

  var $ = function (sel) { return document.querySelector(sel); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function localStamp(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso).slice(0, 16).replace('T', ' ');
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function L(s) { return '<span class="ltr" dir="ltr">' + '\u200E' + esc(s) + '</span>'; }

  /* مستند المانيوال + رقم الشيت — في اتجاه LTR كامل عشان الأقواس ماتتقلبش */
  function sheetHtml(d, n) {
    var t = GISLogic.sheetLabel(d, n);
    return t ? ('<span class="ltr" dir="ltr">' + esc(t) + '</span>') : '';
  }

  var TABS = [
    { id: 'home',     ar: 'الرئيسية',        en: 'Home' },
    { id: 'signals',  ar: 'الإشارات',        en: 'Signals' },
    { id: 'manual',   ar: 'المانيوال',       en: 'Manual' },
    { id: 'texts',    ar: 'بحث في الشيتات',  en: 'Sheet text' },
    { id: 'trace',    ar: 'تتبع المسار',     en: 'Path trace' },
    { id: 'drawings', ar: 'الرسمة المعتمدة', en: 'Approved SLD' },
    { id: 'settings', ar: 'الإعدادات',       en: 'Settings' }
  ];
  var SINGLE = false;   /* نسخة الملف الواحد: الـPDF مش مضموم */
  /* PDF الأصلي لكل قسم (نسخة الفولدر) */
  var PDFS = {
    'R1-B03': 'assets/pdf/B03-r1-r2.pdf',
    'R2-B03': 'assets/pdf/B03-r1-r2.pdf',
    'LCC-B03': 'assets/pdf/B03-S1-lcc.pdf',
    'BCP-B03': 'assets/pdf/B03-U1-bcp.pdf',
    'R1-B01': 'assets/pdf/B01-r1-r2-r3.pdf',
    'R2-B01': 'assets/pdf/B01-r1-r2-r3.pdf',
    'R3-B01': 'assets/pdf/B01-r1-r2-r3.pdf',
    'LCC-B01': 'assets/pdf/B01-U1-lcc.pdf',
    'BCP-B01': 'assets/pdf/B01-S1-bcp.pdf',
    'R1-B06': 'assets/pdf/B06-r1-r2.pdf',
    'R2-B06': 'assets/pdf/B06-r1-r2.pdf',
    'LCC-B06': 'assets/pdf/B06-S1-lcc.pdf',
    'BCP-B06': 'assets/pdf/B06-U1-bcp.pdf'
  };

  function subFor() {
    var d = GISData.all();
    if (state.tab === 'signals') {
      var c = GISLogic.cellById(d, state.cellId);
      return 'شروط التعشيق ' + L((c ? c.code : '') + '.B');
    }
    if (state.tab === 'trace') {
      var pt = d.paths.filter(function (x) { return x.id === state.pathId; })[0] || d.paths[0];
      var st = pt ? GISLogic.stepsOfPath(d, pt.id) : [];
      var cur = st[state.stepIndex] || st[0];
      var num = cur ? cur.page : 22;
      var sec = GISLogic.sectionOfPage(d, num);
      return sheetHtml(d, num) + ' · ' + L(sec ? sec.code : '');
    }
    if (state.tab === 'home') {
      var hc = GISLogic.cellById(d, state.cellId);
      return 'صفحة البداية — خلايا وأقسام ' + L(hc ? hc.code : '');
    }
    if (state.tab === 'manual') {
      var ms = GISLogic.sectionById(d, state.manualSec || 'R1-B03');
      if (!ms) return 'المانيوال';
      var mp = state.manualPage ? GISLogic.pageByNumber(d, state.manualPage) : null;
      if (mp) {
        return L(ms.code) + ' · ' + L(mp.doc || '') +
          ' · ' + L('Sheet ' + (mp.sheet != null ? mp.sheet : mp.number));
      }
      return L(ms.code) + ' · ' + L(ms.document || '');
    }
    if (state.tab === 'texts') return 'بحث نصي في شيتات المانيوال';
    if (state.tab === 'drawings') return 'الرسمة المعتمدة للخلية';
    return 'التخزين والنسخ الاحتياطي';
  }

  function toast(msg, kind) {
    var el = $('#toast');
    el.textContent = msg;
    el.className = 'toast show ' + (kind || '');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.className = 'toast'; }, 2600);
  }

  /* ---------------- header + tabs ---------------- */
  /* ---------------- تنبيه البيانات الأولية ---------------- */
  function seedBar() {
    var el = document.querySelector('#seedbar');
    if (!el) return;
    var n = GISData.seedNotice();
    if (!n || n.kind !== 'pending') { el.className = 'seedbar'; el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.className = 'seedbar show';
    el.innerHTML = '<span class="sb-txt">فيه بيانات أولية جديدة، تقدر تحدّثها من الإعدادات</span>' +
      '<button class="mini" id="seedGo">افتح الإعدادات</button>' +
      '<button class="mini ghost" id="seedX" aria-label="إخفاء">×</button>';
    el.querySelector('#seedGo').addEventListener('click', function () {
      state.tab = 'settings'; render();
      var b = document.querySelector('#btnSeedApply');
      if (b) b.focus({ preventScroll: true });
    });
    el.querySelector('#seedX').addEventListener('click', function () {
      el.className = 'seedbar'; el.hidden = true; el.innerHTML = '';
    });
  }

  function renderShell() {
    var tab = TABS.filter(function (t) { return t.id === state.tab; })[0];
    $('#hdr-title').textContent = tab.ar;
    $('#hdr-sub').innerHTML = subFor();
    $('#tabs').innerHTML = TABS.map(function (t) {
      return '<button class="tab' + (t.id === state.tab ? ' active' : '') + '" data-tab="' + t.id + '">' +
        '<span class="tab-ar">' + t.ar + '</span><span class="tab-en ltr" dir="ltr">' + t.en + '</span></button>';
    }).join('');
    $('#tabs').querySelectorAll('.tab').forEach(function (b) {
      b.addEventListener('click', function () { state.tab = b.dataset.tab; render(); });
    });
  }

  function statusBar() {
    var info = GISData.storageInfo();
    var t = info.updatedAt ? new Date(info.updatedAt) : new Date();
    var hh = ('0' + t.getHours()).slice(-2), mm = ('0' + t.getMinutes()).slice(-2);
    var c = GISData.counts();
    var on = navigator.onLine;
    $('#status').innerHTML =
      '<span class="st-state"><span class="led' + (on ? ' on' : '') + '"></span>' +
        (on ? 'متصل — محفوظ تلقائيًا' : 'أوفلاين — محفوظ تلقائيًا') + '</span>' +
      '<span class="grow"></span>' +
      '<span class="st-item">آخر حفظ ' + L(hh + ':' + mm) + '</span>' +
      '<span class="st-item">' + L(c.signals) + ' إشارة · ' + L(c.steps) + ' خطوات</span>';
  }

  /* ---------------- signals ---------------- */
  function secCell(d, s) {
    var sec = GISLogic.sectionOfSignal(d, s);
    var cr = GISLogic.crossSection(d, s);
    if (!cr) return '<span class="seccell"><b>' + esc(sec ? sec.code : '—') + '</b></span>';
    var sm = GISLogic.stateMeta(s.vstate || 'complete');
    var inferred = sm.key !== 'complete';
    var why = inferred
      ? ('مستنتج — مش مؤكد: الترمينال ' + cr.terminal + ' ليه إشارة مطابقة في ' + cr.sec.code +
         '، لكن الإشارة دي حالتها «' + sm.ar + '» (' + sm.en + ').')
      : ('مؤكد: الترمينال ' + cr.terminal + ' متطابق مع إشارة في ' + cr.sec.code + '.');
    return '<span class="seccell"><b>' + esc(sec ? sec.code : '—') + '</b>' +
      '<button class="xbadge' + (inferred ? ' inf' : '') + '" data-cross="' + esc(cr.other.id) + '" title="' + esc(why) + '">' +
        '→ ' + esc(cr.sec.code) + (inferred ? '<i>مستنتج</i>' : '') + '</button></span>';
  }

  function renderSignals() {
    var d = GISData.all();
    var all = GISData.all().signals;
    var cell = GISLogic.cellById(d, state.cellId);
    var sigs = GISLogic.signalsOfCell(d, state.cellId);
    var counts = GISLogic.countByType(sigs);
    counts.cross = sigs.filter(function (x) { return !!GISLogic.crossSection(d, x); }).length;
    var shown = GISLogic.query(sigs, state.q, state.type);
    if (state.type === 'cross') shown = GISLogic.searchSignals(sigs, state.q).filter(function (x) { return !!GISLogic.crossSection(d, x); });
    var pages = GISLogic.pagesOfCell(d, state.cellId);

    var chips = d.cells.map(function (c) {
      return '<button class="cell-chip' + (c.id === state.cellId ? ' active' : '') + '" data-cell="' + c.id + '">' +
        L(c.code) + '<span class="cell-name">' + esc(c.name) + '</span></button>';
    }).join('');

    var filters = [{ key: 'all', ar: 'الكل', en: 'All', color: '#17A2B8' }].concat(GISLogic.STATES).concat(GISData.TYPES).map(function (t) {
      var n = counts[t.key] || 0;
      var active = state.type === t.key;
      return '<button class="fchip' + (active ? ' active' : '') + '" data-type="' + t.key + '"' +
        (active ? ' style="--c:' + t.color + '"' : '') + '>' +
        '<span class="fchip-ar">' + t.ar + '</span>' +
        '<span class="fchip-n">' + n + '</span>' +
        '<span class="fchip-en ltr" dir="ltr">' + t.en + '</span></button>';
    }).join('');

    var SIG_LIMIT = state.sigLimit || 200;
    var rows = shown.slice(0, SIG_LIMIT).map(function (s, i) {
      var tm = GISLogic.typeMeta(s.type);
      var sm = GISLogic.stateMeta(s.vstate || 'complete');
      var path = GISLogic.pathForSignal(d, s.label, s.id);
      return '<div class="row' + (i % 2 ? ' alt' : '') + '" data-signal="' + esc(s.id) + '">' +
        '<span class="badge" style="--c:' + tm.color + '"><b>' + tm.ar + '</b><i class="ltr" dir="ltr">' + tm.en + '</i>' +
          (sm.key !== 'complete' ? '<span class="cflag" style="--sc:' + sm.color + '" title="' + esc(s.confirmNote || sm.ar) + '">' + sm.ar + '</span>' : '') + '</span>' +
        secCell(d, s) +
        '<span class="ref" dir="ltr"><b class="dev ltr" dir="ltr">' + esc(s.deviceRef) + '</b>' + termLine(s) + '</span>' +
        '<span class="lbl ltr" dir="ltr">' + esc(s.label) + '</span>' +
        '<span class="ar">' + esc(s.arabic) + '</span>' +
        '<span class="act">' + (path ? '<button class="mini" data-trace="' + esc(s.id) + '">تتبع</button>' : '<span class="muted">—</span>') + '</span>' +
        '</div>';
    }).join('');

    var empty = !shown.length
      ? '<div class="empty"><b>مفيش إشارات مطابقة</b><span>جرّب كلمة تانية أو شيل الفلتر.</span></div>'
      : '';
    var noCellData = !sigs.length
      ? '<div class="empty"><b>مفيش إشارات مسجّلة للخلية ' + esc(state.cellId) + '</b>' +
        '<span>البيانات الأولية فيها شيت LCC وإشاراته للخلية B03. باقي الخلايا عندها الرسمة المعتمدة بس.</span></div>'
      : '';

    /* فلتر الصفحات: مستند المانيوال + أرقام الشيتات المسجّلة منه */
    var groups = {}, order = [];
    pages.forEach(function (p) {
      var k = p.doc || '—';
      if (!groups[k]) { groups[k] = []; order.push(k); }
      groups[k].push(p);
    });
    var pageInfo = pages.length
      ? '<details class="pginfo"><summary>' + L(order.length + ' مستند · ' + pages.length + ' شيت') + '</summary>' +
        order.map(function (k) {
          var g = groups[k].slice().sort(function (a, b) { return (a.sheet || 0) - (b.sheet || 0); });
          var nums = g.map(function (p) { return (p.sheet != null ? p.sheet : p.number); }).join('، ');
          var sc = GISLogic.sectionOfPage(d, g[0].number);
          return '<span class="pgl ltr" dir="ltr">' + esc(k) + ' · ' + (g.length > 1 ? ('Sheets ' + nums) : ('Sheet ' + nums)) + (sc ? ' · ' + sc.code : '') + '</span>';
        }).join('') + '</details>'
      : '<span class="pginfo">مفيش شيتات مسجّلة</span>';

    $('#view').innerHTML =
      '<div class="bar">' +
        '<div class="cells">' + chips + '</div>' +
        '<div class="grow"></div>' +
        '<div class="search"><span class="ico">⌕</span><input id="q" type="search" placeholder="بحث بالتسمية أو الترمينال" value="' + esc(state.q) + '"></div>' +
      '</div>' +
      '<div class="bar sub">' +
        '<div class="filters">' + filters + '</div>' +
        '<div class="grow"></div>' +
        '<div class="meta"><span class="pill teal">' + L(shown.length + ' من ' + sigs.length + ' إشارة') + '</span>' +
        '<span class="pginfo">' + pageInfo + '</span></div>' +
      '</div>' +
      (state.type === 'cross' ? '<div class="cnote">الربط بالقسم التاني هنا <b>مستنتج</b> من تطابق الترمينال في الشيتات — مش مؤكد: كل الإشارات دي حالتها «بدون ترمينال على الشيت». البادج البنفسجي المنقّط معناه استنتاج — وقّف عليه تشوف سبب الاستنتاج.</div>' : '') +
      '<div class="thead">' +
        '<span>النوع</span><span>القسم</span><span>المرجع / الترمينال</span><span>التسمية بالإنجليزي</span><span>الشرح</span>' +
        '<span class="th-act">المسار <i class="ltr" dir="ltr">Path</i></span>' +
      '</div>' +
      '<div class="rows" id="rows">' + (noCellData || rows || '') + empty + '</div>' +
      (shown.length > SIG_LIMIT
        ? '<div class="bar sub"><div class="grow"></div><button class="btn" id="btnMore">عرض ' +
          L(Math.min(200, shown.length - SIG_LIMIT)) + ' كمان (' + L(shown.length - SIG_LIMIT) + ' متبقي)</button></div>'
        : '');

    $('#view').querySelectorAll('.cell-chip').forEach(function (b) {
      b.addEventListener('click', function () { state.cellId = b.dataset.cell; state.type = 'all'; state.sigLimit = 200; render(); });
    });
    $('#view').querySelectorAll('.fchip').forEach(function (b) {
      b.addEventListener('click', function () { state.type = b.dataset.type; state.sigLimit = 200; render(); });
    });
    var bm = $('#btnMore');
    if (bm) bm.addEventListener('click', function () {
      state.sigLimit = (state.sigLimit || 200) + 200;
      render();
    });
    var q = $('#q');
    q.addEventListener('input', function () {
      state.q = q.value;
      var sigs2 = GISLogic.signalsOfCell(GISData.all(), state.cellId);
      var shown2 = GISLogic.query(sigs2, state.q, state.type);
      var rowsEl = $('#rows');
      rowsEl.innerHTML = shown2.map(function (s, i) {
        var tm = GISLogic.typeMeta(s.type);
        var sm = GISLogic.stateMeta(s.vstate || 'complete');
        var path = GISLogic.pathForSignal(GISData.all(), s.label, s.id);
        return '<div class="row' + (i % 2 ? ' alt' : '') + '" data-signal="' + esc(s.id) + '">' +
          '<span class="badge" style="--c:' + tm.color + '"><b>' + tm.ar + '</b><i class="ltr" dir="ltr">' + tm.en + '</i>' +
          (sm.key !== 'complete' ? '<span class="cflag" style="--sc:' + sm.color + '" title="' + esc(s.confirmNote || sm.ar) + '">' + sm.ar + '</span>' : '') + '</span>' +
          secCell(d, s) +
        '<span class="ref" dir="ltr"><b class="dev ltr" dir="ltr">' + esc(s.deviceRef) + '</b>' + termLine(s) + '</span>' +
          '<span class="lbl ltr" dir="ltr">' + esc(s.label) + '</span>' +
          '<span class="ar">' + esc(s.arabic) + '</span>' +
          '<span class="act">' + (path ? '<button class="mini" data-trace="' + esc(s.id) + '">تتبع</button>' : '<span class="muted">—</span>') + '</span>' +
          '</div>';
      }).join('') || '<div class="empty"><b>مفيش إشارات مطابقة</b><span>جرّب كلمة تانية أو شيل الفلتر.</span></div>';
      $('#view').querySelector('.meta').firstChild.innerHTML = L(shown2.length + ' من ' + sigs2.length + ' إشارة');
      bindTraceButtons();
    });
    bindTraceButtons();
    bindCrossButtons();
    /* مفيش focus تلقائي على خانة البحث — الكيبورد بيفتح بس لما المستخدم يدوس عليها */
    var v = q.value; q.value = ''; q.value = v;
  }

  /* سطر الترمينالات تحت مرجع الجهاز: من ... → إلى ... */
  function termLine(s) {
    var d = GISData.all();
    var a = GISLogic.termFull(s, 'from'), b = GISLogic.termFull(s, 'to');
    var t = (a || b) ? (' · ' + (a || '—') + ' → ' + (b || '—')) : '';
    return '<i class="tm" title="' + esc(GISLogic.pageKey(d, s.page)) + '">' + sheetHtml(d, s.page) + esc(t) + '</i>';
  }

  function bindCrossButtons() {
    document.querySelectorAll('[data-cross]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        state.pathId = 'PATH-' + b.dataset.cross; state.stepIndex = 0; state.tab = 'trace'; render();
      });
    });
  }

  function bindTraceButtons() {
    document.querySelectorAll('[data-trace]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var d = GISData.all();
        var s = d.signals.filter(function (x) { return x.id === b.dataset.trace; })[0];
        var p = s ? GISLogic.pathForSignal(d, s.label, s.id) : null;
        if (!p) { toast('مفيش مسار مسجّل للإشارة دي'); return; }
        state.pathId = p.id; state.stepIndex = 0; state.tab = 'trace'; render();
      });
    });
  }

  /* ---------------- trace ---------------- */
  function renderTrace() {
    var d = GISData.all();
    var path = d.paths.filter(function (p) { return p.id === state.pathId; })[0] || d.paths[0];
    if (!path) {
      $('#view').innerHTML = '<div class="empty big"><b>مفيش مسار مسجّل</b><span>روح لشاشة الإشارات واضغط «تتبع» على إشارة عندها مسار.</span></div>';
      return;
    }
    var steps = GISLogic.stepsOfPath(d, path.id);
    if (state.stepIndex >= steps.length) state.stepIndex = 0;
    var cur = steps[state.stepIndex];
    var page = GISLogic.pageByNumber(d, cur.page) || d.pages[0];
    var hs = GISLogic.highlightStyle(cur);

    var list = steps.map(function (s, i) {
      var hot = i === state.stepIndex;
      return '<button class="step' + (hot ? ' hot' : '') + '" data-step="' + i + '">' +
        '<span class="num">' + (i + 1) + '</span>' +
        '<span class="step-body">' +
          '<span class="step-sec">' + (function () { var sc = GISLogic.sectionOfPage(d, s.page); return sc ? esc(sc.code) : ''; })() + '</span>' +
          '<span class="step-ar">' + esc(s.arabic) + '</span>' +
          '<span class="step-en ltr" dir="ltr">' + esc(s.text) + '</span>' +
        '</span></button>';
    }).join('');

    $('#view').innerHTML =
      '<div class="trace">' +
        '<aside class="steps">' +
          '<div class="steps-h"><b>' + esc(path.name) + '</b>' + L(steps.length + ' خطوات') + '</div>' +
          '<div class="step-list">' + list + '</div>' +
        '</aside>' +
        '<section class="viewer-wrap">' +
          '<div class="vbar">' +
            '<div class="nav">' +
              '<button id="prevStep" class="btn"' + (state.stepIndex === 0 ? ' disabled' : '') + '>السابق</button>' +
              '<span class="pos">' + L('خطوة ' + (state.stepIndex + 1) + ' من ' + steps.length) + '</span>' +
              '<button id="nextStep" class="btn primary"' + (state.stepIndex === steps.length - 1 ? ' disabled' : '') + '>التالي</button>' +
            '</div>' +
            '<div class="zoom">' +
              '<span class="zk">التكبير</span><span class="zp" id="zoomPct">' + Math.round(state.zoom * 100) + '%</span>' +
              '<button class="btn sq" id="zOut">−</button>' +
              '<button class="btn sq" id="zIn">+</button>' +
              '<button class="btn" id="zReset">إعادة الضبط</button>' +
            '</div>' +
          '</div>' +
          '<div class="viewer" id="viewer">' +
            '<div class="page" id="page" style="width:' + (state.zoom * 100) + '%">' +
              '<img id="pageImg" src="' + esc(page.image) + '" alt="' + esc(GISLogic.sheetLabel(d, page.number)) + '">' +
              '<div class="hl" id="hl" style="left:' + hs.left + ';top:' + hs.top + ';width:' + hs.width + ';height:' + hs.height + '"></div>' +
            '</div>' +
          '</div>' +
          '<div class="vfoot"><span>' + sheetHtml(d, page.number) + '</span>' +
            '<span class="ltr" dir="ltr">' + esc(page.title) + '</span></div>' +
        '</section>' +
      '</div>';

    $('#view').querySelectorAll('.step').forEach(function (b) {
      b.addEventListener('click', function () {
        state.stepIndex = parseInt(b.dataset.step, 10);
        render();
      });
    });
    var prev = $('#prevStep'), next = $('#nextStep');
    if (prev) prev.addEventListener('click', function () {
      var n = GISLogic.stepNeighbour(steps, state.stepIndex, -1);
      if (n) { state.stepIndex = n.index; render(); }
    });
    if (next) next.addEventListener('click', function () {
      var n = GISLogic.stepNeighbour(steps, state.stepIndex, 1);
      if (n) { state.stepIndex = n.index; render(); }
    });
    $('#zIn').addEventListener('click', function () { setZoom(state.zoom + 0.25); });
    $('#zOut').addEventListener('click', function () { setZoom(state.zoom - 0.25); });
    $('#zReset').addEventListener('click', function () { setZoom(1.25); });
    var pimg = $('#pageImg');
    if (pimg) {
      if (pimg.complete) requestAnimationFrame(centerHighlight);
      else pimg.addEventListener('load', function () { requestAnimationFrame(centerHighlight); });
    }
    requestAnimationFrame(centerHighlight);
  }

  var ZMIN = 1, ZMAX = 4;
  function setZoom(z, keepScroll) {
    state.zoom = Math.min(ZMAX, Math.max(ZMIN, Math.round(z * 100) / 100));
    var p = $('#page');
    if (p) p.style.width = (state.zoom * 100) + '%';
    var zp = $('#zoomPct');
    if (zp) zp.textContent = Math.round(state.zoom * 100) + '%';
    var v = $('#viewer');
    if (v) v.classList.toggle('zoomed', state.zoom > 1.001);
    if (!keepScroll) requestAnimationFrame(centerHighlight);
  }

  function centerHighlight() {
    var v = $('#viewer'), h = $('#hl');
    if (!v || !h) return;
    var vh = v.clientHeight, hh = h.offsetHeight;
    var top = h.offsetTop - (vh - hh) / 2;
    v.scrollTop = Math.max(0, top);
    var vw = v.clientWidth, hw = h.offsetWidth;
    v.scrollLeft = Math.max(0, h.offsetLeft - (vw - hw) / 2);
  }


  /* ---------------- صفحة البداية ---------------- */
  function cellMini(c) {
    return '<img class="cmini" src="' + esc(c.approvedDrawing) + '" alt="' + esc(c.code) + '">';
  }

  function renderHome() {
    var d = GISData.all();
    var shared = GISLogic.sharedCounts(d);
    var cells = d.cells.map(function (c) {
      var secs = GISLogic.sectionsOfCell(d, c.id);
      var active = c.id === state.cellId;
      var status = secs.length ? L(secs.length + ' أقسام') : 'المانيوال لسه';
      return '<button class="cellrow' + (active ? ' on' : '') + '" data-home-cell="' + c.id + '">' +
        '<span class="crow-r">' + cellMini(c) + '</span>' +
        '<span class="crow-t"><b class="ltr" dir="ltr">' + '\u200E' + esc(c.code) + '</b><i>' + esc(c.name) + '</i>' +
          '<small>' + status + ' · ' + L(c.voltage) + '</small></span>' +
        '</button>';
    }).join('');

    var cell = GISLogic.cellById(d, state.cellId);
    var secs = GISLogic.sectionsOfCell(d, state.cellId);
    var secRows = secs.map(function (sc) {
      var st = GISLogic.sectionStats(d, sc);
      var done = st.indexed >= st.total && st.indexed > 0;
      var range = (sc.fromPage && sc.toPage) ? ('صفحات ' + sc.fromPage + ' – ' + sc.toPage) : '—';
      return '<div class="secrow">' +
        '<span class="sbadge">' + esc(sc.code) + '</span>' +
        '<span class="sc-main"><b>' + esc(sc.name) + '</b>' +
          '<i class="ltr" dir="ltr">' + esc(sc.document || '—') + '</i></span>' +
        '<span class="sc-cell"><b>' + L(st.indexed + ' / ' + st.total) + '</b><i>شيت مفهرس / إجمالي</i></span>' +
        '<span class="sc-cell"><b>' + L(range) + '</b><i>مدى الصفحات</i></span>' +
        '<span class="sc-cell"><b>' + L(shared[sc.id] || 0) + '</b><i>إشارات مشتركة</i></span>' +
        '<span class="sc-state ' + (done ? 'ok' : 'wait') + '">' + (done ? 'مفهرس' : 'لسه') + '</span>' +
        '<button class="btn primary sm" data-open-sec="' + sc.id + '">افتح القسم</button>' +
        '</div>';
    }).join('') || '<div class="empty"><b>مفيش أقسام مسجّلة</b><span>الخلية دي عندها الرسمة المعتمدة بس.</span></div>';

    $('#view').innerHTML =
      '<div class="home">' +
        '<aside class="home-cells">' +
          '<div class="home-h">الخلايا <span class="cnt">' + L(d.cells.length) + '</span></div>' +
          cells +
          '<div class="home-note">B01 وB06 عليهم الرسمة المعتمدة بس — الأقسام تظهر لما المانيوال يتفهرس.</div>' +
        '</aside>' +
        '<section class="home-secs">' +
          '<div class="home-h">أقسام الخلية <span class="cnt">' + L(cell ? cell.code : '') + '</span>' +
            '<span class="home-sub">' + L(d.pages.length + ' شيت مفهرس في ' + d.sections.length + ' أقسام') + '</span></div>' +
          '<div class="seclist">' + secRows + '</div>' +
          '<div class="hsum">' +
            '<div class="hs"><b>' + L(GISLogic.signalsOfCell(d, cell ? cell.id : '').length) + '</b><i>إشارة</i></div>' +
            '<div class="hs"><b>' + L(GISLogic.pathsOfCell(d, cell ? cell.id : '').length) + '</b><i>مسار</i></div>' +
            '<div class="hs"><b>' + L(GISLogic.pagesOfCell(d, cell ? cell.id : '').length) + '</b><i>شيت مفهرس</i></div>' +
            '<div class="hs"><b>' + L(d.sections.filter(function (x) { return cell && x.cellId === cell.id; }).length) + '</b><i>قسم</i></div>' +
            '<div class="hs hs-wide"><b class="ltr" dir="ltr">' + esc(localStamp(d.meta && d.meta.updatedAt)) + '</b><i>آخر تحديث للبيانات</i></div>' +
          '</div>' +
        '</section>' +
        '<aside class="home-draw">' +
          '<div class="home-h">الرسمة المعتمدة</div>' +
          (cell ? '<img class="sld" src="' + esc(cell.approvedDrawing) + '" alt="' + esc(cell.code) + '">' : '') +
          '<div class="cinfo">' +
            '<div class="kv2"><span>الاسم</span><b>' + esc(cell ? cell.name : '') + '</b></div>' +
            '<div class="kv2"><span>النوع</span><b>' + esc(cell ? cell.type : '') + '</b></div>' +
            '<div class="kv2"><span>الجهد</span><b class="ltr" dir="ltr">' + esc(cell ? cell.voltage : '') + '</b></div>' +
          '</div>' +
        '</aside>' +
      '</div>';

    $('#view').querySelectorAll('[data-home-cell]').forEach(function (b) {
      b.addEventListener('click', function () { state.cellId = b.dataset.homeCell; render(); });
    });
    $('#view').querySelectorAll('[data-open-sec]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.manualSec = b.dataset.openSec; state.manualPage = null; state.tab = 'manual'; render();
      });
    });
  }

  /* ---------------- المانيوال ---------------- */
  function viewerHtml(d, pageNum, rect) {
    var p = GISLogic.pageByNumber(d, pageNum);
    if (!p) return '';
    var st = rect ? { left: (rect.x * 100) + '%', top: (rect.y * 100) + '%', width: (rect.w * 100) + '%', height: (rect.h * 100) + '%' }
                  : { left: '0', top: '0', width: '0', height: '0' };
    return '<div class="viewer" id="viewer">' +
        '<div class="page" id="page" style="width:' + (state.zoom * 100) + '%">' +
          '<img id="pageImg" draggable="false" src="' + esc(p.image) + '" alt="' + esc(GISLogic.sheetLabel(d, p.number)) + '">' +
          '<div class="hl' + (rect ? '' : ' off') + '" id="hl" style="left:' + st.left + ';top:' + st.top + ';width:' + st.width + ';height:' + st.height + '"></div>' +
        '</div></div>' +
      '<div class="vfoot"><span>' + sheetHtml(d, p.number) + '</span>' +
        '<span class="ltr" dir="ltr">' + esc(p.title || '') + '</span></div>';
  }

  function viewerBar() {
    return '<div class="vbar"><div class="nav"><span class="zk">التكبير</span><span class="zp" id="zoomPct">' + Math.round(state.zoom * 100) + '%</span>' +
      '<button class="btn sq" id="zOut">−</button><button class="btn sq" id="zIn">+</button>' +
      '<button class="btn" id="zReset">إعادة الضبط</button></div></div>';
  }

  function bindViewer() {
    var zi = $('#zIn'), zo = $('#zOut'), zr = $('#zReset');
    if (zi) zi.addEventListener('click', function () { setZoom(state.zoom + 0.25); });
    if (zo) zo.addEventListener('click', function () { setZoom(state.zoom - 0.25); });
    if (zr) zr.addEventListener('click', function () { setZoom(1); });
    bindPinch();
    var pimg = $('#pageImg');
    if (pimg) {
      if (pimg.complete) requestAnimationFrame(centerHighlight);
      else pimg.addEventListener('load', function () { requestAnimationFrame(centerHighlight); });
    }
    requestAnimationFrame(centerHighlight);
  }


  /* ---------- تكبير الإصبعين + تحريك بإصبع + دبل تاف (touch events) ---------- */
  function bindPinch() {
    var v = $('#viewer');
    if (!v || v.dataset.pinch === '1') return;
    v.dataset.pinch = '1';
    var pinch = null;        /* {d0, z0, mid0, sl0, st0} */
    var pan = null;          /* {x, y, sl, st} */
    var lastTap = 0, lastTapXY = null;

    function local(t) { var r = v.getBoundingClientRect(); return { x: t.clientX - r.left, y: t.clientY - r.top }; }
    function dist2(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy) || 1; }
    function mid2(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

    function onStart(e) {
      if (e.target.closest && e.target.closest('.vbar')) return;
      if (e.touches.length >= 2) {
        var a = local(e.touches[0]), b = local(e.touches[1]);
        pinch = { d0: dist2(a, b), z0: state.zoom, mid0: mid2(a, b), sl0: v.scrollLeft, st0: v.scrollTop };
        pan = null;
        v.classList.add('gesturing');
      } else if (e.touches.length === 1) {
        var p = local(e.touches[0]);
        pan = { x: p.x, y: p.y, sl: v.scrollLeft, st: v.scrollTop };
      }
    }

    function onMove(e) {
      if (e.touches.length >= 2 && pinch) {
        e.preventDefault();
        var a = local(e.touches[0]), b = local(e.touches[1]);
        var d = dist2(a, b), m = mid2(a, b);
        var z = Math.min(ZMAX, Math.max(ZMIN, pinch.z0 * (d / pinch.d0)));
        setZoom(z, true);
        var ratio = state.zoom / pinch.z0;
        v.scrollLeft = (pinch.sl0 + pinch.mid0.x) * ratio - m.x;
        v.scrollTop = (pinch.st0 + pinch.mid0.y) * ratio - m.y;
      } else if (e.touches.length === 1 && pan) {
        e.preventDefault();
        var p = local(e.touches[0]);
        if (state.zoom > 1.001) {
          v.scrollLeft = pan.sl - (p.x - pan.x);
          v.scrollTop = pan.st - (p.y - pan.y);
        } else {
          /* الشيت مش مكبّر: سحب الصفحة نفسها بإصبع واحد فوق العارض */
          window.scrollBy(0, pan.y - p.y);
        }
      }
    }

    function onEnd(e) {
      if (e.touches.length === 0) {
        var wasPinch = !!pinch;
        pinch = null; pan = null;
        v.classList.remove('gesturing');
        if (!wasPinch && e.changedTouches && e.changedTouches.length === 1) {
          var p = local(e.changedTouches[0]);
          var now = Date.now();
          if (lastTap && now - lastTap < 320 && lastTapXY && Math.abs(p.x - lastTapXY.x) < 32 && Math.abs(p.y - lastTapXY.y) < 32) {
            var zoomIn = state.zoom <= 1.001;
            setZoom(zoomIn ? 2 : 1, true);
            if (zoomIn) {
              v.scrollLeft = p.x * state.zoom - v.clientWidth / 2;
              v.scrollTop = p.y * state.zoom - v.clientHeight / 2;
            } else { v.scrollLeft = 0; v.scrollTop = 0; }
            lastTap = 0; lastTapXY = null;
            return;
          }
          lastTap = now; lastTapXY = p;
        }
      } else if (e.touches.length === 1) {
        pinch = null;
        var q = local(e.touches[0]);
        pan = { x: q.x, y: q.y, sl: v.scrollLeft, st: v.scrollTop };
      }
    }

    v.addEventListener('touchstart', onStart, { passive: false });
    v.addEventListener('touchmove', onMove, { passive: false });
    v.addEventListener('touchend', onEnd, { passive: false });
    v.addEventListener('touchcancel', onEnd, { passive: false });
    /* ماوس/تراك باد للتحريك بعد التكبير */
    var mpan = null;
    v.addEventListener('mousedown', function (e) {
      if (state.zoom <= 1.001) return;
      mpan = { x: e.clientX, y: e.clientY, sl: v.scrollLeft, st: v.scrollTop };
      v.classList.add('gesturing');
      e.preventDefault();
    });
    window.addEventListener('mousemove', function (e) {
      if (!mpan) return;
      v.scrollLeft = mpan.sl - (e.clientX - mpan.x);
      v.scrollTop = mpan.st - (e.clientY - mpan.y);
    });
    window.addEventListener('mouseup', function () { mpan = null; v.classList.remove('gesturing'); });
  }

  function renderManual() {
    var d = GISData.all();
    var secs = d.sections;
    if (!state.manualSec) state.manualSec = secs.length ? secs[0].id : null;
    var sec = GISLogic.sectionById(d, state.manualSec);
    var pages = sec ? GISLogic.pagesOfSection(d, sec.id) : [];
    var cur = state.manualPage ? GISLogic.pageByNumber(d, state.manualPage) : null;

    var chips = secs.map(function (sc) {
      var st = GISLogic.sectionStats(d, sc);
      return '<button class="fchip' + (sc.id === state.manualSec ? ' active' : '') + '" data-man-sec="' + sc.id + '" style="--c:#2FB6C9">' +
        '<span class="fchip-ar">' + esc(sc.code) + '</span><span class="fchip-n">' + L(st.indexed) + '</span></button>';
    }).join('');

    var rows = pages.map(function (p) {
      return '<button class="prow' + (cur && cur.id === p.id ? ' on' : '') + '" data-man-page="' + p.number + '">' +
        '<span class="psh">' + L('Sheet ' + (p.sheet != null ? p.sheet : p.number)) + '</span>' +
        '<span class="pdoc ltr" dir="ltr">' + esc(p.doc || '') + '</span>' +
        '<span class="ptitle">' + esc(p.title || '') + '</span></button>';
    }).join('') || '<div class="empty"><b>مفيش شيتات مفهرسة للقسم ده</b></div>';

    var pdf = sec ? PDFS[sec.id] : '';
    var pdfBtn = SINGLE
      ? '<span class="muted" title="نسخة الملف الواحد فيها الشيتات بس">الـPDF الأصلي في نسخة الفولدر</span>'
      : (pdf
        ? '<a class="btn" id="pdfBtn" href="' + esc(pdf) + '" target="_blank" rel="noopener">افتح الـPDF الأصلي</a>'
        : '<span class="muted">مفيش PDF مسجّل للقسم</span>');

    $('#view').innerHTML =
      '<div class="bar sub"><div class="filters">' + chips + '</div><div class="grow"></div>' +
        '<div class="meta">' + pdfBtn + '</div></div>' +
      '<div class="manual">' +
        '<aside class="man-list"><div class="home-h">شيتات القسم <span class="cnt">' + L(pages.length) + '</span></div>' +
          '<div class="plist">' + rows + '</div></aside>' +
        '<section class="man-view">' + (cur ? viewerBar() + viewerHtml(d, cur.number, null) : '<div class="empty big"><b>اختار شيت من القايمة</b><span>الشيت يفتح بحجمه الكامل مع التكبير.</span></div>') + '</section>' +
      '</div>';

    $('#view').querySelectorAll('[data-man-sec]').forEach(function (b) {
      b.addEventListener('click', function () { state.manualSec = b.dataset.manSec; state.manualPage = null; render(); });
    });
    $('#view').querySelectorAll('[data-man-page]').forEach(function (b) {
      b.addEventListener('click', function () { state.manualPage = parseInt(b.dataset.manPage, 10); render(); });
    });
    bindViewer();
  }

  /* ---------------- بحث في الشيتات ---------------- */
  function renderTexts() {
    var d = GISData.all();
    var all = d.texts || [];
    var shown = GISLogic.searchTextsAll(d, state.textsQ);
    var cur = state.textsPage ? (all.filter(function (t) { return t.id === state.textsPage; })[0] || null) : null;

    var rows = shown.slice(0, 300).map(function (t) {
      return '<button class="trow' + (cur && cur.id === t.id ? ' on' : '') + '" data-text="' + t.id + '">' +
        '<span class="tsh">' + sheetHtml(d, t.page) + '</span>' +
        '<span class="tlbl ltr" dir="ltr">' + esc(t.label) + '</span>' +
        '<span class="tar">' + esc(t.arabic) + '</span></button>';
    }).join('') || '<div class="empty"><b>مفيش نص مطابق</b><span>جرّب كلمة تانية.</span></div>';

    $('#view').innerHTML =
      '<div class="bar sub"><div class="search"><span class="ico">⌕</span>' +
        '<input id="tq" type="search" placeholder="ابحث في نصوص الشيتات" value="' + esc(state.textsQ) + '"></div>' +
        '<div class="grow"></div><div class="meta">' +
          (shown.length > 300 ? '<span class="muted">ظاهر أول ' + L(300) + ' — ضيّق البحث</span> ' : '') +
          '<span class="pill teal">' + L(shown.length + ' من ' + all.length + ' سطر') + '</span></div></div>' +
      '<div class="texts">' +
        '<aside class="tlist">' + rows + '</aside>' +
        '<section class="man-view">' + (cur ? viewerBar() + viewerHtml(d, cur.page, cur) : '<div class="empty big"><b>اختار سطر</b><span>يفتح على الشيت بتظليل على النص.</span></div>') + '</section>' +
      '</div>';

    var tq = $('#tq');
    tq.addEventListener('input', function () { state.textsQ = tq.value; var v = tq.value; render(); var n = $('#tq'); if (n) { n.value = v; n.focus(); } });
    $('#view').querySelectorAll('[data-text]').forEach(function (b) {
      b.addEventListener('click', function () { state.textsPage = b.dataset.text; render(); });
    });
    bindViewer();
  }

  /* ---------------- drawings ---------------- */
  function renderDrawings() {
    var d = GISData.all();
    var cell = GISLogic.cellById(d, state.cellId);
    var chips = d.cells.map(function (c) {
      return '<button class="cell-chip' + (c.id === state.cellId ? ' active' : '') + '" data-cell="' + c.id + '">' +
        L(c.code) + '<span class="cell-name">' + esc(c.name) + '</span></button>';
    }).join('');
    var secs = GISLogic.sectionsOfCell(d, state.cellId);
    var sigs = GISLogic.signalsOfCell(d, state.cellId);
    var pages = GISLogic.pagesOfCell(d, state.cellId);

    $('#view').innerHTML =
      '<div class="drawings">' +
        '<section class="draw-panel">' +
          '<div class="bar tight"><div class="cells">' + chips + '</div><div class="grow"></div>' +
            '<span class="pill teal">رسمة معتمدة</span></div>' +
          '<div class="draw-wrap"><a class="draw-link" href="' + esc(cell.approvedDrawing) + '" target="_blank" rel="noopener" title="افتح الرسمة بالحجم الكامل">' +
            '<img id="drawImg" src="' + esc(cell.approvedDrawing) + '" alt="الرسمة المعتمدة ' + esc(cell.code) + '"></a></div>' +
          '<div class="draw-hint">دوس على الرسمة تفتحها بالحجم الكامل وتكبّرها بإيدك</div>' +
        '</section>' +
        '<aside class="info">' +
          '<h3>خلية ' + L(cell.code) + '</h3>' +
          '<div class="kv"><span>الاسم</span><b>' + esc(cell.name) + '</b></div>' +
          '<div class="kv"><span>النوع</span><b>' + esc(cell.type) + '</b></div>' +
          '<div class="kv"><span>الجهد</span><b class="ltr" dir="ltr">' + esc(cell.voltage) + '</b></div>' +
          '<div class="kv"><span>ملاحظات</span><b>' + esc(cell.notes) + '</b></div>' +
          '<div class="sep"></div>' +
          '<div class="kv"><span>الأقسام</span><b>' + (secs.length ? secs.map(function (s) { return esc(s.code + ' — ' + s.name); }).join('<br>') : '—') + '</b></div>' +
          '<div class="kv"><span>الشيتات</span><b>' + (pages.length ? pages.map(function (p) { return sheetHtml(d, p.number); }).join('<br>') : '—') + '</b></div>' +
          '<div class="kv"><span>الإشارات</span><b>' + L(sigs.length) + '</b></div>' +
          (function () {
            var docs = [];
            pages.forEach(function (p) { if (p.doc && docs.indexOf(p.doc) < 0) docs.push(p.doc); });
            return docs.length ? ('<div class="kv"><span>المستند</span><b>' + docs.map(function (x) { return L(x); }).join('<br>') + '</b></div>') : '';
          })() +
        '</aside>' +
      '</div>';

    $('#view').querySelectorAll('.cell-chip').forEach(function (b) {
      b.addEventListener('click', function () { state.cellId = b.dataset.cell; render(); });
    });
  }

  /* ---------------- settings ---------------- */
  function renderSettings() {
    var info = GISData.storageInfo();
    var c = GISData.counts();
    var rep = GISLogic.validationReport(GISData.all());
    var bk = GISData.backups();
    var si = GISData.seedInfo();

    var d = GISData.all();
    var secRows = d.sections.map(function (s) {
      var cell = GISLogic.cellById(d, s.cellId);
      var pgs = (d.pages || []).filter(function (p) { return p.sectionId === s.id; });
      var docs = [];
      pgs.forEach(function (p) { if (p.doc && docs.indexOf(p.doc) < 0) docs.push(p.doc); });
      var range = pgs.length
        ? (docs.map(function (x) { return L(x); }).join('<br>') +
           '<div class="muted small">' + pgs.length + ' شيت مسجّل</div>')
        : 'مفيش شيتات مسجّلة';
      var title = (s.name && s.name !== s.code) ? (s.code + ' — ' + s.name) : s.code;
      return '<div class="kv"><span>' + esc(title) + '</span><b>' + range + '</b></div>';
    }).join('');
    var lnk = GISLogic.links(d);
    var linkRows = lnk.length ? ('<div class="lk-head"><span>من قسم</span><span>إلى قسم</span><span>الترمينال</span><span>الإشارة</span><span>الصفحتين</span></div>' +
      lnk.map(function (x) {
        return '<div class="lk"><span>' + esc(x.fromSection.code) + '</span><span>' + esc(x.toSection.code) + '</span>' +
          '<span class="ltr" dir="ltr">' + esc(x.terminal) + '</span>' +
          '<span class="ltr" dir="ltr">' + esc(x.fromSignal.label) + '</span>' +
          '<span>' + sheetHtml(d, x.fromPage) + ' ↔ ' + sheetHtml(d, x.toPage) + '</span></div>';
      }).join('')) :
      '<div class="muted small">مفيش وصلات مسجّلة — لسه الترمينالات (من/إلى) فاضية في كل الإشارات. الجدول هيتعبّى تلقائيًا لما تتحمّل باقي الأقسام بترمينالاتها.</div>';

    var bkRows = bk.length ? bk.map(function (b) {
      var t = new Date(b.ts);
      var s = ('0' + t.getDate()).slice(-2) + '/' + ('0' + (t.getMonth() + 1)).slice(-2) + ' ' +
              ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2);
      return '<div class="bk"><span>' + L(s) + '</span><span>' + esc(b.reason) + '</span>' +
        '<span class="grow"></span><button class="mini" data-restore="' + esc(b.ts) + '">استعادة</button></div>';
    }).join('') : '<div class="muted small">مفيش نسخ احتياطية لسه.</div>';

    $('#view').innerHTML =
      '<div class="settings">' +
        '<div class="card">' +
          '<h3>التخزين</h3>' +
          '<div class="kv"><span>المكان</span><b>localStorage في المتصفح</b></div>' +
          '<div class="kv"><span>حجم البيانات</span><b>' + L((info.bytes / 1024).toFixed(1) + ' KB') + '</b></div>' +
          '<div class="kv"><span>آخر حفظ</span><b>' + L(info.updatedAt ? new Date(info.updatedAt).toLocaleString('en-GB') : '—') + '</b></div>' +
          '<div class="kv"><span>العدد</span><b>' + [ [c.cells,'خلايا'], [c.sections,'أقسام'], [c.pages,'شيتات'], [c.signals,'إشارات'], [c.paths,'مسار'], [c.steps,'خطوات'], [(d.texts||[]).length,'سطور نص'] ].map(function (x) {
            return '<span class="kvseg"><b>' + L(x[0]) + '</b> ' + x[1] + '</span>';
          }).join('<span class="kvdot">·</span>') + '</b></div>' +
        '</div>' +
        '<div class="card">' +
          '<h3>تصدير واستيراد</h3>' +
          '<p class="muted small">ملف JSON واحد فيه كل الكيانات الستة بنفس أسماء الحقول.</p>' +
          '<div class="btns">' +
            '<button class="btn primary" id="btnExport">تصدير JSON</button>' +
            '<label class="btn">استيراد JSON<input id="fileImport" type="file" accept="application/json,.json" hidden></label>' +
          '</div>' +
        '</div>' +
        '<div class="card">' +
          '<h3>النسخة الاحتياطية</h3>' +
          '<p class="muted small">نسخة تلقائية قبل أي استيراد أو إعادة ضبط، وتقدر تعمل نسخة يدوية.</p>' +
          '<div class="btns"><button class="btn" id="btnBackup">نسخة احتياطية الآن</button></div>' +
          '<div class="bk-list">' + bkRows + '</div>' +
        '</div>' +
        '<div class="card">' +
          '<h3>الأقسام <i class="ltr" dir="ltr">Sections</i> — <span class="ltr" dir="ltr">=B03</span></h3>' +
          secRows +
        '</div>' +
        '<div class="card">' +
          '<h3>الوصلات <i class="ltr" dir="ltr">Links</i></h3>' +
          '<p class="muted small">أي ترمينال (من/إلى) متكرر في قسمين مختلفين يبقى وصلة بينهم. الجدول بيتعبّى لوحده لما تتحمّل باقي الأقسام.</p>' +
          linkRows +
        '</div>' +
        '<div class="card">' +
          '<h3>التحقق من الترمينالات</h3>' +
          '<div class="kv"><span>إجمالي الإشارات</span><b>' + L(rep.total) + '</b></div>' +
          '<div class="kv"><span>كامل</span><b class="ok-t">' + L(rep.complete) + '</b></div>' +
          '<div class="kv"><span>بدون ترمينال على الشيت</span><b>' + L(rep.noterm) + '</b></div>' +
          '<div class="kv"><span>يحتاج تأكيد</span><b class="warn-t">' + L(rep.confirm) + '</b></div>' +
          '<div class="kv"><span>صيغة غير معتمدة</span><b class="bad-t">' + L(rep.format) + '</b></div>' +
          '<div class="kv"><span>سطور نص الشيتات (مش إشارات)</span><b>' + L(rep.texts || 0) + '</b></div>' +
          '<p class="muted small">القاعدة: الشريط بالشكل ' + L('=B03+R1-X321') + ' والطرف رقم، وبيتعرضوا مع بعض ' + L('=B03+R1-X321:6') + '. اسم الكابينة (/NAM4.1) يتحفظ في مرجع الجهاز.</p>' +
        '</div>' +
        '<div class="card">' +
          '<h3>البيانات الأولية <i class="ltr" dir="ltr">Seed</i></h3>' +
          '<div class="kv"><span>نسخة البيانات الأولية الحالية</span><b>' + L(si.current) + '</b></div>' +
          '<div class="kv"><span>النسخة المحفوظة عندك</span><b>' + L(si.stored) + '</b></div>' +
          '<div class="kv"><span>فيه بيانات أدخلتها إنت</span><b>' + (si.touched ? 'أيوه — مش هتتلمس' : 'لأ') + '</b></div>' +
          (si.stored < si.current
            ? '<p class="muted small">فيه بيانات أولية أحدث. التحديث بيضيف الجديد وبيحافظ على أي حاجة أدخلتها.</p>' +
              '<div class="btns"><button class="btn primary" id="btnSeedApply">تحديث البيانات الأولية</button></div>'
            : '<p class="muted small">البيانات الأولية محدّثة.</p>') +
        '</div>' +
        '<div class="card danger">' +
          '<h3>إعادة الضبط</h3>' +
          '<p class="muted small">ترجّع البيانات الأولية. بتتعمل نسخة احتياطية قبلها.</p>' +
          '<div class="btns"><button class="btn" id="btnReset">إرجاع البيانات الأولية</button></div>' +
        '</div>' +
        '<div class="card">' +
          '<h3>عن التطبيق</h3>' +
          '<div class="kv"><span>النسخة</span><b>' + L('1.7.0') + '</b></div>' +
          '<div class="kv"><span>النوع</span><b>صفحة واحدة — ملفات static</b></div>' +
          '<div class="kv"><span>أوفلاين</span><b id="swState">—</b></div>' +
          '<p class="muted small">لو النسخة اللي عندك قديمة، اضغط تحديث: بيمسح الكاش ويعيد التحميل من الشبكة.</p>' +
          '<div class="btns"><button class="btn" id="btnUpdate">تحديث التطبيق</button></div>' +
        '</div>' +
      '</div>';

    $('#btnExport').addEventListener('click', function () {
      var blob = new Blob([GISData.exportJSON()], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'gis500-data-' + new Date().toISOString().slice(0, 10) + '.json';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      toast('تم تصدير الملف');
    });
    $('#fileImport').addEventListener('change', function (e) {
      var f = e.target.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var res = GISData.importJSON(String(r.result));
          toast('تم الاستيراد — ' + res.counts.signals + ' إشارة');
          render();
        } catch (err) { toast('ملف غير صالح: ' + err.message, 'bad'); }
      };
      r.readAsText(f);
    });
    $('#btnBackup').addEventListener('click', function () {
      GISData.backup('يدوي'); toast('تم عمل نسخة احتياطية'); render();
    });
    document.querySelectorAll('[data-restore]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (GISData.restoreBackup(b.dataset.restore)) { toast('تم الاستعادة'); render(); }
      });
    });
    var bs = $('#btnSeedApply');
    if (bs) bs.addEventListener('click', function () {
      GISData.applySeed(); toast('تم تحديث البيانات الأولية'); render();
    });
    $('#btnReset').addEventListener('click', function () {
      if (!confirm('إرجاع البيانات الأولية؟ هتتعمل نسخة احتياطية قبلها.')) return;
      GISData.resetToSeed(); toast('تم إرجاع البيانات الأولية'); render();
    });
    var sw = $('#swState');
    if (sw) sw.textContent = ('serviceWorker' in navigator) ? (navigator.serviceWorker.controller ? 'شغّال ومخزّن' : 'مسجّل') : 'مش مدعوم';
    var bu = $('#btnUpdate');
    if (bu) bu.addEventListener('click', function () {
      bu.disabled = true; bu.textContent = 'بيحدّث…';
      var go = function () { location.reload(); };
      var p = ('caches' in window) ? caches.keys().then(function (ks) {
        return Promise.all(ks.map(function (k) { return caches.delete(k); }));
      }) : Promise.resolve();
      p.then(function () {
        return ('serviceWorker' in navigator) ? navigator.serviceWorker.getRegistrations() : [];
      }).then(function (rs) {
        return Promise.all((rs || []).map(function (r) { return r.unregister(); }));
      }).then(go).catch(go);
    });
  }

  /* ---------------- router ---------------- */
  function render() {
    renderShell();
    seedBar();
    if (state.tab === 'home') renderHome();
    else if (state.tab === 'signals') renderSignals();
    else if (state.tab === 'manual') renderManual();
    else if (state.tab === 'texts') renderTexts();
    else if (state.tab === 'trace') renderTrace();
    else if (state.tab === 'drawings') renderDrawings();
    else renderSettings();
    statusBar();
  }

  function init() {
    GISData.load();
    window.addEventListener('online', statusBar);
    window.addEventListener('offline', statusBar);
    render();
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      var loadedAt = Date.now();
      var reloadKey = 'gis500.swReloaded';
      var reloaded = false;
      try { reloaded = sessionStorage.getItem(reloadKey) === '1'; } catch (e) {}
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (reloaded) return;                       /* مرة واحدة في الجلسة */
        if (Date.now() - loadedAt < 60000) return;  /* مش بنعمل reload لصفحة لسه فاتحة */
        reloaded = true;
        try { sessionStorage.setItem(reloadKey, '1'); } catch (e) {}
        location.reload();
      });
      var boot = function () {
        navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
          reg.addEventListener('updatefound', function () {
            var nw = reg.installing;
            if (!nw) return;
            nw.addEventListener('statechange', function () {
              if (nw.state === 'installed' && navigator.serviceWorker.controller) {
                try { sessionStorage.removeItem(reloadKey); } catch (e) {}
                nw.postMessage({ type: 'SKIP_WAITING' });
              }
            });
          });
          setInterval(function () { if (reg.update) { try { reg.update(); } catch (e) {} } }, 30 * 60 * 1000);
        }).catch(function () {});
      };
      /* التسجيل بعد ما الصفحة تبقى تفاعلية — مش أثناء أول رسم */
      var after = function () {
        if (window.requestIdleCallback) requestIdleCallback(boot, { timeout: 4000 });
        else setTimeout(boot, 1200);
      };
      if (document.readyState === 'complete') after();
      else window.addEventListener('load', after);
    }
  }

  return { init: init, render: render, state: state, toast: toast };
})();
