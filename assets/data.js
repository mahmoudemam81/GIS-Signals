/* ============================================================
   طبقة البيانات — Data layer
   الكيانات الستة: Cell / Section / Page / Signal / Path / Step
   + التخزين المحلي والتصدير والاستيراد والنسخة الاحتياطية
   ============================================================ */
var GISData = (function () {
  'use strict';

  var KEY = 'gis500.v1';
  var BKEY = 'gis500.backups.v1';
  var MAX_BACKUPS = 5;

  /* أسماء الحقول كما هي في مخطط البيانات بالظبط */
  var SCHEMA = {
    Cell:    { code: 'الكود', name: 'الاسم', type: 'النوع', voltage: 'الجهد', approvedDrawing: 'رسمة معتمدة', notes: 'ملاحظات' },
    Section: { code: 'الكود', name: 'الاسم', document: 'المستند', fromPage: 'من صفحة – إلى صفحة', toPage: 'إلى صفحة' },
    Page:    { number: 'رقم الصفحة', title: 'العنوان', image: 'صورة الصفحة' },
    Signal:  { label: 'التسمية بالإنجليزي', arabic: 'الشرح', type: 'النوع', fromTerminal: 'من ترمينال', toTerminal: 'إلى ترمينال', deviceRef: 'مرجع الجهاز', page: 'الصفحة' },
    Path:    { name: 'الاسم', startSignal: 'إشارة البداية' },
    Step:    { order: 'الترتيب', page: 'الصفحة', highlight: 'مكان التظليل', text: 'النص الإنجليزي', arabic: 'الشرح' }
  };

  var TYPES = [
    { key: 'command', ar: 'أوامر', en: 'Commands',    color: '#2FB6C9' },
    { key: 'status',  ar: 'حالات', en: 'Status',      color: '#5B93E8' },
    { key: 'alarm',   ar: 'إنذار', en: 'Alarm',       color: '#E06B6B' },
    { key: 'measure', ar: 'قياس',  en: 'Measurement', color: '#B486D4' }
  ];

  /* ---------- البيانات الأولية الحقيقية ---------- */
  function seed() {
    return {
      version: 1,
      cells: [
        { id: 'B03', code: '=B03', name: 'المحول الرئيسى', type: 'محول رئيسى', voltage: '500kV',
          approvedDrawing: 'assets/img/sld-b03.png', notes: 'خلية المحول الرئيسى — دائرة مزدوجة' },
        { id: 'B01', code: '=B01', name: 'محول ربط', type: 'محول ربط', voltage: '500kV',
          approvedDrawing: 'assets/img/sld-b01.png', notes: 'الرسمة المعتمدة B01 — EXISTING 220kV BAY No.5' },
        { id: 'B06', code: '=B06', name: 'الخط الهوائى الخارجى', type: 'خط هوائى', voltage: '500kV',
          approvedDrawing: 'assets/img/sld-b06.png', notes: 'الرسمة المعتمدة B06 — خط هوائى مع CVT' }
      ],
      sections: [
        { id: 'LCC-B03', cellId: 'B03', code: 'LCC', name: 'MAIN 1',
          document: '(3)E50115-A5733-S406-R', fromPage: 3, toPage: 45 }
      ],
      pages: [
        { id: 'P22', sectionId: 'LCC-B03', number: 22,
          title: 'Interlocking conditions =B03.B', image: 'assets/img/page22.png' }
      ],
      signals: [
        { id: 'S01', cellId: 'B03', page: 22, label: 'release circuit breaker =B03.B-Q02 closing', arabic: 'أمر إقفال القاطع', type: 'command', deviceRef: '=B03.B-Q02', fromTerminal: '', toTerminal: '' },
        { id: 'S02', cellId: 'B03', page: 22, label: 'release circuit breaker =B03.B-Q02 open', arabic: 'أمر فتح القاطع', type: 'command', deviceRef: '=B03.B-Q02', fromTerminal: '', toTerminal: '' },
        { id: 'S03', cellId: 'B03', page: 22, label: 'release line isolator =B03.B-Q92', arabic: 'أمر تشغيل سكشنير الخط', type: 'command', deviceRef: '=B03.B-Q92', fromTerminal: '', toTerminal: '' },
        { id: 'S04', cellId: 'B03', page: 22, label: 'release BB isolator =B03.B-Q1', arabic: 'أمر تشغيل سكشنير الباص بار', type: 'command', deviceRef: '=B03.B-Q1', fromTerminal: '', toTerminal: '' },
        { id: 'S05', cellId: 'B03', page: 22, label: 'release maintenance earthing switch =B03.B-Q53/-Q54', arabic: 'أمر تشغيل مفتاح الأرضي', type: 'command', deviceRef: '=B03.B-Q53', fromTerminal: '', toTerminal: '' },
        { id: 'S06', cellId: 'B03', page: 22, label: '=B03.B-Q2 closed', arabic: 'حالة القاطع: مقفول', type: 'status', deviceRef: '=B03.B-Q2', fromTerminal: '', toTerminal: '' },
        { id: 'S07', cellId: 'B03', page: 22, label: '=B03.B-Q2 open', arabic: 'حالة القاطع: مفتوح', type: 'status', deviceRef: '=B03.B-Q2', fromTerminal: '', toTerminal: '' },
        { id: 'S08', cellId: 'B03', page: 22, label: '=B03.B-Q92 open', arabic: 'سكشنير الخط مفتوح', type: 'status', deviceRef: '=B03.B-Q92', fromTerminal: '', toTerminal: '' },
        { id: 'S09', cellId: 'B03', page: 22, label: '=B03.A-Q91 closed', arabic: 'سكشنير الخط مقفول', type: 'status', deviceRef: '=B03.A-Q91', fromTerminal: '', toTerminal: '' },
        { id: 'S10', cellId: 'B03', page: 22, label: '=B03.B-Q25 open', arabic: 'سكشنير الباص بار مفتوح', type: 'status', deviceRef: '=B03.B-Q25', fromTerminal: '', toTerminal: '' },
        { id: 'S11', cellId: 'B03', page: 22, label: '=B03.A-Q08 open', arabic: 'مفتاح الأرضي مفتوح', type: 'status', deviceRef: '=B03.A-Q08', fromTerminal: '', toTerminal: '' },
        { id: 'S12', cellId: 'B03', page: 22, label: 'selector switch -S205 "Mimic" position', arabic: 'مفتاح الاختيار على وضع المحاكاة', type: 'status', deviceRef: '-S205', fromTerminal: '', toTerminal: '' },
        { id: 'S13', cellId: 'B03', page: 22, label: 'General de-interlocking key switch -S201 "on"', arabic: 'مفتاح إلغاء التعشيق العام مفعّل', type: 'status', deviceRef: '-S201', fromTerminal: '', toTerminal: '' },
        { id: 'S14', cellId: 'B03', page: 22, label: 'Earthing release key switch -S204 "on"', arabic: 'مفتاح تشغيل الأرضي مفعّل', type: 'status', deviceRef: '-S204', fromTerminal: '', toTerminal: '' },
        { id: 'S15', cellId: 'B03', page: 22, label: 'P5 side lock-out relay not operated', arabic: 'ريلاي القفل الجانبي لم يعمل', type: 'alarm', deviceRef: 'P5', fromTerminal: '', toTerminal: '' },
        { id: 'S16', cellId: 'B03', page: 22, label: 'generator synchronizing running', arabic: 'المولد في وضع التزامن', type: 'alarm', deviceRef: 'SYN', fromTerminal: '', toTerminal: '' },
        { id: 'S17', cellId: 'B03', page: 22, label: '3L+ interlocking voltage', arabic: 'جهد التعشيق', type: 'measure', deviceRef: '3L+', fromTerminal: '', toTerminal: '' }
      ],
      paths: [
        { id: 'PATH01', cellId: 'B03', name: 'مسار إقفال القاطع',
          startSignal: 'release circuit breaker =B03.B-Q02 closing' }
      ],
      steps: [
        { id: 'ST1', pathId: 'PATH01', order: 1, page: 22, highlight: { x: 0.745, y: 0.096, w: 0.053, h: 0.014 },
          text: '=B03.B-Q92 open', arabic: 'سكشنير الخط مفتوح' },
        { id: 'ST2', pathId: 'PATH01', order: 2, page: 22, highlight: { x: 0.551, y: 0.105, w: 0.052, h: 0.014 },
          text: '=B03.A-Q91 closed', arabic: 'سكشنير الخط مقفول' },
        { id: 'ST3', pathId: 'PATH01', order: 3, page: 22, highlight: { x: 0.521, y: 0.130, w: 0.049, h: 0.025 },
          text: 'BCU synchronizing closing release', arabic: 'إذن الإقفال من وحدة التزامن' },
        { id: 'ST4', pathId: 'PATH01', order: 4, page: 22, highlight: { x: 0.352, y: 0.267, w: 0.084, h: 0.024 },
          text: 'selector switch -S205 "Mimic" position', arabic: 'مفتاح الاختيار على وضع المحاكاة' },
        { id: 'ST5', pathId: 'PATH01', order: 5, page: 22, highlight: { x: 0.352, y: 0.299, w: 0.076, h: 0.024 },
          text: 'General de-interlocking key switch -S201 "on"', arabic: 'مفتاح إلغاء التعشيق العام مفعّل' },
        { id: 'ST6', pathId: 'PATH01', order: 6, page: 22, highlight: { x: 0.045, y: 0.448, w: 0.125, h: 0.044 },
          text: 'release circuit breaker =B03.B-Q02 closing', arabic: 'أمر إقفال القاطع' }
      ],
      meta: { createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    };
  }

  /* ---------- التخزين ---------- */
  var db = null;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function load() {
    if (db) return db;
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
    if (!raw) { db = seed(); save(); return db; }
    try {
      var parsed = JSON.parse(raw);
      db = normalize(parsed);
    } catch (e) {
      db = seed();
    }
    return db;
  }

  function normalize(o) {
    var s = seed();
    o = o || {};
    ['cells', 'sections', 'pages', 'signals', 'paths', 'steps'].forEach(function (k) {
      if (!Array.isArray(o[k])) o[k] = s[k];
    });
    o.version = 1;
    o.meta = o.meta || s.meta;
    return o;
  }

  function save() {
    if (!db) return false;
    db.meta = db.meta || {};
    db.meta.updatedAt = new Date().toISOString();
    try { localStorage.setItem(KEY, JSON.stringify(db)); return true; }
    catch (e) { return false; }
  }

  function all() { return load(); }

  function replace(data) {
    backup('قبل الاستيراد');
    db = normalize(clone(data));
    db.meta = db.meta || {};
    db.meta.updatedAt = new Date().toISOString();
    save();
    return db;
  }

  function resetToSeed() {
    backup('قبل إعادة الضبط');
    db = seed();
    save();
    return db;
  }

  /* ---------- النسخة الاحتياطية ---------- */
  function backups() {
    try { return JSON.parse(localStorage.getItem(BKEY) || '[]'); } catch (e) { return []; }
  }

  function backup(reason) {
    if (!db) return null;
    var list = backups();
    list.unshift({ ts: new Date().toISOString(), reason: reason || 'يدوي', size: JSON.stringify(db).length, data: clone(db) });
    while (list.length > MAX_BACKUPS) list.pop();
    try { localStorage.setItem(BKEY, JSON.stringify(list)); } catch (e) { return null; }
    return list[0];
  }

  function restoreBackup(ts) {
    var list = backups();
    for (var i = 0; i < list.length; i++) {
      if (list[i].ts === ts) {
        backup('قبل الاستعادة');
        db = normalize(clone(list[i].data));
        save();
        return db;
      }
    }
    return null;
  }

  /* ---------- التصدير / الاستيراد ---------- */
  function exportJSON() {
    return JSON.stringify(load(), null, 2);
  }

  function importJSON(text) {
    var obj = JSON.parse(text);
    var need = ['cells', 'sections', 'pages', 'signals', 'paths', 'steps'];
    var missing = need.filter(function (k) { return !Array.isArray(obj[k]); });
    if (missing.length) throw new Error('ملف غير صالح — ناقص: ' + missing.join(', '));
    replace(obj);
    return { counts: counts() };
  }

  function counts() {
    var d = load();
    return {
      cells: d.cells.length, sections: d.sections.length, pages: d.pages.length,
      signals: d.signals.length, paths: d.paths.length, steps: d.steps.length
    };
  }

  function storageInfo() {
    var used = 0;
    try { used = (localStorage.getItem(KEY) || '').length; } catch (e) {}
    return { bytes: used, updatedAt: (load().meta || {}).updatedAt || '', backups: backups().length };
  }

  return {
    SCHEMA: SCHEMA, TYPES: TYPES,
    all: all, load: load, save: save, replace: replace, resetToSeed: resetToSeed, seed: seed,
    exportJSON: exportJSON, importJSON: importJSON, counts: counts, storageInfo: storageInfo,
    backup: backup, backups: backups, restoreBackup: restoreBackup
  };
})();
