/* ============================================================
   طبقة العرض — UI layer
   رسم الشاشات والأحداث فقط. كل القواعد في logic.js
   ============================================================ */
var UI = (function () {
  'use strict';

  var state = {
    tab: 'signals',
    cellId: 'B03',
    q: '',
    type: 'all',
    pathId: 'PATH01',
    stepIndex: 0,
    zoom: 1.25
  };

  var $ = function (sel) { return document.querySelector(sel); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function L(s) { return '<span class="ltr" dir="ltr">' + esc(s) + '</span>'; }

  /* مستند المانيوال + رقم الشيت — في اتجاه LTR كامل عشان الأقواس ماتتقلبش */
  function sheetHtml(d, n) {
    var t = GISLogic.sheetLabel(d, n);
    return t ? ('<span class="ltr" dir="ltr">' + esc(t) + '</span>') : '';
  }

  var TABS = [
    { id: 'signals',  ar: 'الإشارات',       en: 'Signals' },
    { id: 'trace',    ar: 'تتبع المسار',    en: 'Path trace' },
    { id: 'drawings', ar: 'الرسمة المعتمدة', en: 'Approved SLD' },
    { id: 'settings', ar: 'الإعدادات',      en: 'Settings' }
  ];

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
  function renderSignals() {
    var d = GISData.all();
    var all = GISData.all().signals;
    var cell = GISLogic.cellById(d, state.cellId);
    var sigs = GISLogic.signalsOfCell(d, state.cellId);
    var counts = GISLogic.countByType(sigs);
    var shown = GISLogic.query(sigs, state.q, state.type);
    var pages = GISLogic.pagesOfCell(d, state.cellId);

    var chips = d.cells.map(function (c) {
      return '<button class="cell-chip' + (c.id === state.cellId ? ' active' : '') + '" data-cell="' + c.id + '">' +
        L(c.code) + '<span class="cell-name">' + esc(c.name) + '</span></button>';
    }).join('');

    var filters = [{ key: 'all', ar: 'الكل', en: 'All', color: '#17A2B8' }].concat(GISData.TYPES).map(function (t) {
      var n = counts[t.key] || 0;
      var active = state.type === t.key;
      return '<button class="fchip' + (active ? ' active' : '') + '" data-type="' + t.key + '"' +
        (active ? ' style="--c:' + t.color + '"' : '') + '>' +
        '<span class="fchip-ar">' + t.ar + '</span>' +
        '<span class="fchip-n">' + n + '</span>' +
        '<span class="fchip-en ltr" dir="ltr">' + t.en + '</span></button>';
    }).join('');

    var rows = shown.map(function (s, i) {
      var tm = GISLogic.typeMeta(s.type);
      var path = GISLogic.pathForSignal(d, s.label);
      return '<div class="row' + (i % 2 ? ' alt' : '') + '" data-signal="' + esc(s.id) + '">' +
        '<span class="badge" style="--c:' + tm.color + '"><b>' + tm.ar + '</b><i class="ltr" dir="ltr">' + tm.en + '</i></span>' +
        '<span class="ref ltr" dir="ltr">' + esc(s.deviceRef) + termLine(s) + '</span>' +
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
    var pageInfo = pages.length ? order.map(function (k) {
      var g = groups[k].slice().sort(function (a, b) { return (a.sheet || 0) - (b.sheet || 0); });
      var nums = g.map(function (p) { return (p.sheet != null ? p.sheet : p.number); }).join('، ');
      var sc = GISLogic.sectionOfPage(d, g[0].number);
      return '<span class="pgl ltr" dir="ltr">' + esc(k) + ' · ' + (g.length > 1 ? ('Sheets ' + nums) : ('Sheet ' + nums)) + (sc ? ' · ' + sc.code : '') + '</span>';
    }).join('') : '<span class="pgl">مفيش شيتات مسجّلة</span>';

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
      '<div class="thead">' +
        '<span>النوع</span><span>المرجع / الترمينال</span><span>التسمية بالإنجليزي</span><span>الشرح</span>' +
        '<span class="th-act">المسار <i class="ltr" dir="ltr">Path</i></span>' +
      '</div>' +
      '<div class="rows" id="rows">' + (noCellData || rows || '') + empty + '</div>';

    $('#view').querySelectorAll('.cell-chip').forEach(function (b) {
      b.addEventListener('click', function () { state.cellId = b.dataset.cell; state.type = 'all'; render(); });
    });
    $('#view').querySelectorAll('.fchip').forEach(function (b) {
      b.addEventListener('click', function () { state.type = b.dataset.type; render(); });
    });
    var q = $('#q');
    q.addEventListener('input', function () {
      state.q = q.value;
      var sigs2 = GISLogic.signalsOfCell(GISData.all(), state.cellId);
      var shown2 = GISLogic.query(sigs2, state.q, state.type);
      var rowsEl = $('#rows');
      rowsEl.innerHTML = shown2.map(function (s, i) {
        var tm = GISLogic.typeMeta(s.type);
        var path = GISLogic.pathForSignal(GISData.all(), s.label);
        return '<div class="row' + (i % 2 ? ' alt' : '') + '" data-signal="' + esc(s.id) + '">' +
          '<span class="badge" style="--c:' + tm.color + '"><b>' + tm.ar + '</b><i class="ltr" dir="ltr">' + tm.en + '</i></span>' +
          '<span class="ref ltr" dir="ltr">' + esc(s.deviceRef) + termLine(s) + '</span>' +
          '<span class="lbl ltr" dir="ltr">' + esc(s.label) + '</span>' +
          '<span class="ar">' + esc(s.arabic) + '</span>' +
          '<span class="act">' + (path ? '<button class="mini" data-trace="' + esc(s.id) + '">تتبع</button>' : '<span class="muted">—</span>') + '</span>' +
          '</div>';
      }).join('') || '<div class="empty"><b>مفيش إشارات مطابقة</b><span>جرّب كلمة تانية أو شيل الفلتر.</span></div>';
      $('#view').querySelector('.meta').firstChild.innerHTML = L(shown2.length + ' من ' + sigs2.length + ' إشارة');
      bindTraceButtons();
    });
    bindTraceButtons();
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

  function bindTraceButtons() {
    document.querySelectorAll('[data-trace]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var d = GISData.all();
        var s = d.signals.filter(function (x) { return x.id === b.dataset.trace; })[0];
        var p = s ? GISLogic.pathForSignal(d, s.label) : null;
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

  function setZoom(z) {
    state.zoom = Math.min(3, Math.max(0.5, Math.round(z * 100) / 100));
    var p = $('#page');
    if (p) p.style.width = (state.zoom * 100) + '%';
    var zp = $('#zoomPct');
    if (zp) zp.textContent = Math.round(state.zoom * 100) + '%';
    requestAnimationFrame(centerHighlight);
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
          '<div class="draw-wrap"><img id="drawImg" src="' + esc(cell.approvedDrawing) + '" alt="الرسمة المعتمدة ' + esc(cell.code) + '"></div>' +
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
          '<div class="kv"><span>العدد</span><b>' + L(c.cells + ' خلايا · ' + c.sections + ' أقسام · ' + c.pages + ' شيتات · ' + c.signals + ' إشارات · ' + c.paths + ' مسار · ' + c.steps + ' خطوات') + '</b></div>' +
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
          '<div class="kv"><span>سليمة</span><b class="ok-t">' + L(rep.ok) + '</b></div>' +
          '<div class="kv"><span>ناقصة</span><b class="warn-t">' + L(rep.missing) + '</b></div>' +
          '<div class="kv"><span>صيغة غلط</span><b class="bad-t">' + L(rep.bad) + '</b></div>' +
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
          '<div class="kv"><span>النسخة</span><b>' + L('1.2.0') + '</b></div>' +
          '<div class="kv"><span>النوع</span><b>صفحة واحدة — ملفات static</b></div>' +
          '<div class="kv"><span>أوفلاين</span><b id="swState">—</b></div>' +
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
  }

  /* ---------------- router ---------------- */
  function render() {
    renderShell();
    seedBar();
    if (state.tab === 'signals') renderSignals();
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
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  }

  return { init: init, render: render, state: state, toast: toast };
})();
