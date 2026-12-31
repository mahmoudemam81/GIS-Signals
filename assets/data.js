/* ============================================================
   طبقة البيانات — Data layer
   الكيانات الستة: Cell / Section / Page / Signal / Path / Step
   + التخزين المحلي والتصدير والاستيراد والنسخة الاحتياطية
   ============================================================ */
var GISData = (function () {
  'use strict';

  var KEY = 'gis500.v2';
  var BKEY = 'gis500.backups.v1';
  var MAX_BACKUPS = 5;
  /* نسخة البيانات الأولية — بتزيد مع كل دفعة إشارات جديدة */
  var SEED_VERSION = 3;

  /* أسماء الحقول كما هي في مخطط البيانات بالظبط */
  var SCHEMA = {
    Cell:    { code: 'الكود', name: 'الاسم', type: 'النوع', voltage: 'الجهد', approvedDrawing: 'رسمة معتمدة', notes: 'ملاحظات' },
    Section: { code: 'الكود', name: 'الاسم', document: 'المستند', fromPage: 'من صفحة – إلى صفحة', toPage: 'إلى صفحة' },
    Page:    { number: 'رقم الصفحة في الـPDF', sheet: 'رقم الشيت', doc: 'رقم المستند', ref: 'مرجع الشيت', title: 'العنوان', image: 'صورة الصفحة' },
    Signal:  { label: 'التسمية بالإنجليزي', arabic: 'الشرح', type: 'النوع', fromTerminal: 'من ترمينال (الشريط)', fromPin: 'من طرف', toTerminal: 'إلى ترمينال (الشريط)', toPin: 'إلى طرف', deviceRef: 'مرجع الجهاز', page: 'الصفحة' },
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
      version: 2,
      seedVersion: SEED_VERSION,
      userTouched: false,
      cells: [
        { id: 'B03', code: '=B03', name: 'المحول الرئيسى', type: 'محول رئيسى', voltage: '500kV',
          approvedDrawing: 'assets/img/sld-b03.png', notes: 'خلية المحول الرئيسى — دائرة مزدوجة' },
        { id: 'B01', code: '=B01', name: 'محول ربط', type: 'محول ربط', voltage: '500kV',
          approvedDrawing: 'assets/img/sld-b01.png', notes: 'الرسمة المعتمدة B01 — EXISTING 220kV BAY No.5' },
        { id: 'B06', code: '=B06', name: 'الخط الهوائى الخارجى', type: 'خط هوائى', voltage: '500kV',
          approvedDrawing: 'assets/img/sld-b06.png', notes: 'الرسمة المعتمدة B06 — خط هوائى مع CVT' }
      ],
      sections: [
        { id: 'R1-B03', cellId: 'B03', code: 'R1', name: 'MAIN 1',
          document: '(4)G55072-A02307', fromPage: 3, toPage: 45 },
        { id: 'R2-B03', cellId: 'B03', code: 'R2', name: 'MAIN 2',
          document: '(4)G55072-A02307', fromPage: 47, toPage: 85 },
        { id: 'LCC-B03', cellId: 'B03', code: 'LCC', name: 'LCC',
          document: '(3)E50115-A5733-S406-R', fromPage: 22, toPage: 22 },
        { id: 'BCP-B03', cellId: 'B03', code: 'BCP', name: 'BCP',
          document: '', fromPage: null, toPage: null }
      ],
      pages: [
        { id: 'P7', sectionId: 'R1-B03', number: 7, sheet: 2, doc: '(4)G55072-A02307-S2306-A', ref: '=B03+R1 /NAM2',
          title: 'Processing circuits 7SS523 — =B03+R1 /NAM2', image: 'assets/img/page07.png' },
        { id: 'P8', sectionId: 'R1-B03', number: 8, sheet: 3, doc: '(4)G55072-A02307-S2306-A', ref: '=B03+R1 /NAM3',
          title: 'Processing circuits B.failur & synch-check 7VK611 — /NAM3', image: 'assets/img/page08.png' },
        { id: 'P9', sectionId: 'R1-B03', number: 9, sheet: 4, doc: '(4)G55072-A02307-S2306-A', ref: '=B03+R1 /NAM4',
          title: 'Processing circuits — =B03+R1 /NAM4', image: 'assets/img/page09.png' },
        { id: 'P6', sectionId: 'R1-B03', number: 6, sheet: 1, doc: '(4)G55072-A02307-S2306-A', ref: '=B03+R1 /NAM1',
          title: 'Alarm signals — =B03+R1 /NAM1', image: 'assets/img/page06.png' },
        { id: 'P22', sectionId: 'LCC-B03', number: 22, sheet: 2, doc: '(3)E50115-A5733-S406-R', ref: '=B03 +S1',
          title: 'Interlocking conditions =B03.B', image: 'assets/img/page22.png' }
      ],
      signals: [
        { id: 'S01', cellId: 'B03', page: 22, label: 'release circuit breaker =B03.B-Q02 closing', arabic: 'أمر إقفال القاطع', type: 'command', deviceRef: '=B03.B-Q02', fromTerminal: '', toTerminal: '' },
        { id: 'S02', cellId: 'B03', page: 22, label: 'release circuit breaker =B03.B-Q02 open', arabic: 'أمر فتح القاطع', type: 'command', deviceRef: '=B03.B-Q02', fromTerminal: '', toTerminal: '' },
        { id: 'S03', cellId: 'B03', page: 22, label: 'release line isolator =B03.B-Q92', arabic: 'أمر تشغيل سكشنير الخط', type: 'command', deviceRef: '=B03.B-Q92', fromTerminal: '', toTerminal: '' },
        { id: 'S04', cellId: 'B03', page: 22, label: 'release BB isolator =B03.B-Q2', arabic: 'أمر تشغيل سكشنير الباص بار', type: 'command', deviceRef: '=B03.B-Q2', fromTerminal: '', toTerminal: '' },
        { id: 'S05', cellId: 'B03', page: 22, label: 'release maintenance earthing switch =B03.B-Q53/-Q54', arabic: 'أمر تشغيل مفتاح الأرضي', type: 'command', deviceRef: '=B03.B-Q53/-Q54', fromTerminal: '', toTerminal: '' },
        { id: 'S06', cellId: 'B03', page: 22, label: '=B03.B-Q2 closed', arabic: 'حالة القاطع: مقفول', type: 'status', deviceRef: '=B03.B-Q2', fromTerminal: '', toTerminal: '' },
        { id: 'S07', cellId: 'B03', page: 22, label: '=B03.B-Q2 open', arabic: 'حالة القاطع: مفتوح', type: 'status', deviceRef: '=B03.B-Q2', fromTerminal: '', toTerminal: '' },
        { id: 'S08', cellId: 'B03', page: 22, label: '=B03.B-Q92 open', arabic: 'سكشنير الخط مفتوح', type: 'status', deviceRef: '=B03.B-Q92', fromTerminal: '', toTerminal: '' },
        { id: 'S09', cellId: 'B03', page: 22, label: '=B03.A-Q91 closed', arabic: 'سكشنير الخط مقفول', type: 'status', deviceRef: '=B03.A-Q91', fromTerminal: '', toTerminal: '' },
        { id: 'S10', cellId: 'B03', page: 22, label: '=B00-Q25 open', arabic: 'سكشنير الباص بار مفتوح', type: 'status', deviceRef: '=B00-Q25', fromTerminal: '', toTerminal: '' },
        { id: 'S11', cellId: 'B03', page: 22, label: '=B03.A-Q8 open', arabic: 'مفتاح الأرضي مفتوح', type: 'status', deviceRef: '=B03.A-Q8', fromTerminal: '', toTerminal: '' },
        { id: 'S12', cellId: 'B03', page: 22, label: 'selector switch BCU/Mimic -S205 "Mimic" position', arabic: 'مفتاح الاختيار على وضع المحاكاة', type: 'status', deviceRef: '-S205', fromTerminal: '', toTerminal: '' },
        { id: 'S13', cellId: 'B03', page: 22, label: 'General de-interlocking key switch -S201 "on"', arabic: 'مفتاح إلغاء التعشيق العام مفعّل', type: 'status', deviceRef: '-S201', fromTerminal: '', toTerminal: '' },
        { id: 'S14', cellId: 'B03', page: 22, label: 'Earthing release key switch -S204 "on"', arabic: 'مفتاح تشغيل الأرضي مفعّل', type: 'status', deviceRef: '-S204', fromTerminal: '', toTerminal: '' },
        { id: 'S15', cellId: 'B03', page: 22, label: 'PS side lock-out relay not operated ***)', arabic: 'ريلاي القفل الجانبي لم يعمل', type: 'alarm', deviceRef: 'P5', fromTerminal: '', toTerminal: '' },
        { id: 'S16', cellId: 'B03', page: 22, label: 'generator synchronizing running *)', arabic: 'المولد في وضع التزامن', type: 'alarm', deviceRef: 'SYN', fromTerminal: '', toTerminal: '' },
        { id: 'S17', cellId: 'B03', page: 22, label: '3L+ interlocking voltage', arabic: 'جهد التعشيق', type: 'measure', deviceRef: '3L+', fromTerminal: '', toTerminal: '' },
        { id: 'S18', cellId: 'B03', page: 6, label: 'TRIP CIRCUIT SUPERVISION OPERATE TRIP COIL 2', arabic: 'إشراف دائرة الفصل: تشغيل كويل الفصل 2', type: 'alarm', deviceRef: '-K720 /NAZ3.3', fromTerminal: '', fromPin: '', toTerminal: '', toPin: '' },
        { id: 'S19', cellId: 'B03', page: 6, label: 'TRIP CIRCUIT SUPERVISION OPERATE TRIP COIL 1', arabic: 'إشراف دائرة الفصل: تشغيل كويل الفصل 1', type: 'alarm', deviceRef: '-K710 /NAZ3.2', fromTerminal: '', fromPin: '', toTerminal: '', toPin: '' },
        { id: 'S20', cellId: 'B03', page: 6, label: 'TRIP 1 FROM GEN.STATION', arabic: 'فصل 1 من محطة التوليد', type: 'alarm', deviceRef: '-K611a /NAZ1.7 · 7PA26', fromTerminal: '', fromPin: '', toTerminal: '', toPin: '' },
        { id: 'S21', cellId: 'B03', page: 6, label: 'Trip From Adj C.B 500KV BF STAGE 2', arabic: 'فصل من القاطع المجاور 500kV — مرحلة 2 لفشل القاطع', type: 'alarm', deviceRef: '-K613a /NAZ1.6 · 7PA26', fromTerminal: '', fromPin: '', toTerminal: '', toPin: '' },
        { id: 'S22', cellId: 'B03', page: 6, label: 'LOCK OUT OPERATE', arabic: 'تشغيل قفل القاطع (Lock-out)', type: 'alarm', deviceRef: '-K610 /NAZ3.6 · 7PA22', fromTerminal: '', fromPin: '', toTerminal: '', toPin: '' }
,
        { id: 'S23', cellId: 'B03', page: 7, label: 'Q1 ON', arabic: 'حالة القاطع Q1: مغلق (ON)', type: 'status', deviceRef: 'CB 1 · -Q1 · =B03+S1', fromTerminal: '', fromPin: '', toTerminal: '', toPin: '' },
        { id: 'S24', cellId: 'B03', page: 7, label: 'Q1 OFF', arabic: 'حالة القاطع Q1: مفتوح (OFF)', type: 'status', deviceRef: 'CB 1 · -Q1 · =B03+S1', fromTerminal: '', fromPin: '', toTerminal: '', toPin: '' },
        { id: 'S25', cellId: 'B03', page: 7, label: 'Q01 ON', arabic: 'حالة سكشنير الخط Q01: مغلق (ON)', type: 'status', deviceRef: 'CB 1 · -Q01 · =B03+S1', fromTerminal: '', fromPin: '', toTerminal: '', toPin: '' },
        { id: 'S26', cellId: 'B03', page: 7, label: 'Q01 OFF', arabic: 'حالة سكشنير الخط Q01: مفتوح (OFF)', type: 'status', deviceRef: 'CB 1 · -Q01 · =B03+S1', fromTerminal: '', fromPin: '', toTerminal: '', toPin: '' },
        { id: 'S27', cellId: 'B03', page: 7, label: 'TRIP FROM EXTERNAL CIRCUIT BREAKER FAILURE "STAGE 2"', arabic: 'فصل من دائرة فشل القاطع الخارجية — مرحلة 2', type: 'command', deviceRef: '-F304 /NAZ6.5 · 7VK610 → -S304 /NAZ6.1 · 7XV7500', fromTerminal: '', fromPin: '', toTerminal: '', toPin: '' },
        { id: 'S28', cellId: 'B03', page: 8, label: 'SYN.START FOR MANUAL CLOSING', arabic: 'بدء التزامن للإقفال اليدوي', type: 'command', deviceRef: '/NAM3 · BE20 · 7VK611', fromTerminal: '=B03+R1-X00', fromPin: '17', toTerminal: '=B03+R1-X353', toPin: '10' },
        { id: 'S29', cellId: 'B03', page: 8, label: 'BB VT MCB,BB VT ISO.AND FEEDER VT MCB CLOSED FOR SYN.RELEASE', arabic: 'قواطع جهد الباص بار ومحول الجهد ومفتاح عزل الباص مغلقة — إذن التزامن', type: 'status', deviceRef: '/NAM3 · BE19 · 7VK611', fromTerminal: '=B03+R1-X00', fromPin: '18', toTerminal: '=B03+R1-X353', toPin: '9' },
        { id: 'S30', cellId: 'B03', page: 8, label: 'C.B FAULTY', arabic: 'عطل في القاطع', type: 'status', deviceRef: '/NAM3 · BE18 · 7VK611', fromTerminal: '=B03+R1-X00', fromPin: '19', toTerminal: '=B03+R1-X353', toPin: '8' },
        { id: 'S31', cellId: 'B03', page: 8, label: 'C.B CLOSED PHASE L3', arabic: 'القاطع مغلق — الوجه L3', type: 'status', deviceRef: '/NAM3 · BE17 · 7VK611', fromTerminal: '=B03+R1-X00', fromPin: '20', toTerminal: '=B03+R1-X353', toPin: '5' },
        { id: 'S32', cellId: 'B03', page: 8, label: 'C.B CLOSED PHASE L2', arabic: 'القاطع مغلق — الوجه L2', type: 'status', deviceRef: '/NAM3 · BE16 · 7VK611', fromTerminal: '=B03+R1-X00', fromPin: '21', toTerminal: '=B03+R1-X353', toPin: '6' },
        { id: 'S33', cellId: 'B03', page: 8, label: 'C.B CLOSED PHASE L1', arabic: 'القاطع مغلق — الوجه L1', type: 'status', deviceRef: '/NAM3 · BE15 · 7VK611', fromTerminal: '=B03+R1-X00', fromPin: '22', toTerminal: '=B03+R1-X353', toPin: '7' },
        { id: 'S34', cellId: 'B03', page: 8, label: 'BF PROTECTION INITIATION 3 POLE', arabic: 'بدء الحماية لفشل القاطع — ثلاث أوجه', type: 'command', deviceRef: '-F304 /NAZ6.5 · 7VK610 · BE2', fromTerminal: '', fromPin: '', toTerminal: '', toPin: '' },
        { id: 'S35', cellId: 'B03', page: 9, label: 'GIB DIFF.PROTECTION TRIP', arabic: 'فصل الحماية التفاضلية للقاطع (GIB diff. protection)', type: 'command', deviceRef: '-F301 /NAZ2.1 · 7UT612 → -S301 /NAZ2.5 → -K30b /NAZ1.5 · 7PA26', fromTerminal: '', fromPin: '', toTerminal: '', toPin: '' }
      ],
      paths: [
        { id: 'PATH01', cellId: 'B03', name: 'مسار إقفال القاطع — المسار المركّب', startSignal: '' },
        { id: 'PATH-S01', cellId: 'B03', name: 'مسار إشارة: أمر إقفال القاطع', startSignal: 'release circuit breaker =B03.B-Q02 closing' },
        { id: 'PATH-S02', cellId: 'B03', name: 'مسار إشارة: أمر فتح القاطع', startSignal: 'release circuit breaker =B03.B-Q02 open' },
        { id: 'PATH-S03', cellId: 'B03', name: 'مسار إشارة: أمر تشغيل سكشنير الخط', startSignal: 'release line isolator =B03.B-Q92' },
        { id: 'PATH-S04', cellId: 'B03', name: 'مسار إشارة: أمر تشغيل سكشنير الباص بار', startSignal: 'release BB isolator =B03.B-Q2' },
        { id: 'PATH-S05', cellId: 'B03', name: 'مسار إشارة: أمر تشغيل مفتاح الأرضي', startSignal: 'release maintenance earthing switch =B03.B-Q53/-Q54' },
        { id: 'PATH-S06', cellId: 'B03', name: 'مسار إشارة: حالة القاطع: مقفول', startSignal: '=B03.B-Q2 closed' },
        { id: 'PATH-S07', cellId: 'B03', name: 'مسار إشارة: حالة القاطع: مفتوح', startSignal: '=B03.B-Q2 open' },
        { id: 'PATH-S08', cellId: 'B03', name: 'مسار إشارة: سكشنير الخط مفتوح', startSignal: '=B03.B-Q92 open' },
        { id: 'PATH-S09', cellId: 'B03', name: 'مسار إشارة: سكشنير الخط مقفول', startSignal: '=B03.A-Q91 closed' },
        { id: 'PATH-S10', cellId: 'B03', name: 'مسار إشارة: سكشنير الباص بار مفتوح', startSignal: '=B00-Q25 open' },
        { id: 'PATH-S11', cellId: 'B03', name: 'مسار إشارة: مفتاح الأرضي مفتوح', startSignal: '=B03.A-Q8 open' },
        { id: 'PATH-S12', cellId: 'B03', name: 'مسار إشارة: مفتاح الاختيار على وضع المحاكاة', startSignal: 'selector switch BCU/Mimic -S205 "Mimic" position' },
        { id: 'PATH-S13', cellId: 'B03', name: 'مسار إشارة: مفتاح إلغاء التعشيق العام مفعّل', startSignal: 'General de-interlocking key switch -S201 "on"' },
        { id: 'PATH-S14', cellId: 'B03', name: 'مسار إشارة: مفتاح تشغيل الأرضي مفعّل', startSignal: 'Earthing release key switch -S204 "on"' },
        { id: 'PATH-S15', cellId: 'B03', name: 'مسار إشارة: ريلاي القفل الجانبي لم يعمل', startSignal: 'PS side lock-out relay not operated ***)' },
        { id: 'PATH-S16', cellId: 'B03', name: 'مسار إشارة: المولد في وضع التزامن', startSignal: 'generator synchronizing running *)' },
        { id: 'PATH-S17', cellId: 'B03', name: 'مسار إشارة: جهد التعشيق', startSignal: '3L+ interlocking voltage' },
        { id: 'PATH-S18', cellId: 'B03', name: 'مسار إشارة: إشراف دائرة الفصل: تشغيل كويل الفصل 2', startSignal: 'TRIP CIRCUIT SUPERVISION OPERATE TRIP COIL 2' },
        { id: 'PATH-S19', cellId: 'B03', name: 'مسار إشارة: إشراف دائرة الفصل: تشغيل كويل الفصل 1', startSignal: 'TRIP CIRCUIT SUPERVISION OPERATE TRIP COIL 1' },
        { id: 'PATH-S20', cellId: 'B03', name: 'مسار إشارة: فصل 1 من محطة التوليد', startSignal: 'TRIP 1 FROM GEN.STATION' },
        { id: 'PATH-S21', cellId: 'B03', name: 'مسار إشارة: فصل من القاطع المجاور 500kV — مرحلة 2 لفشل القاطع', startSignal: 'Trip From Adj C.B 500KV BF STAGE 2' },
        { id: 'PATH-S22', cellId: 'B03', name: 'مسار إشارة: تشغيل قفل القاطع (Lock-out)', startSignal: 'LOCK OUT OPERATE' }
,
        { id: 'PATH-S23', cellId: 'B03', name: 'مسار إشارة: حالة القاطع Q1: مغلق (ON)', startSignal: 'Q1 ON' },
        { id: 'PATH-S24', cellId: 'B03', name: 'مسار إشارة: حالة القاطع Q1: مفتوح (OFF)', startSignal: 'Q1 OFF' },
        { id: 'PATH-S25', cellId: 'B03', name: 'مسار إشارة: حالة سكشنير الخط Q01: مغلق (ON)', startSignal: 'Q01 ON' },
        { id: 'PATH-S26', cellId: 'B03', name: 'مسار إشارة: حالة سكشنير الخط Q01: مفتوح (OFF)', startSignal: 'Q01 OFF' },
        { id: 'PATH-S27', cellId: 'B03', name: 'مسار إشارة: فصل من دائرة فشل القاطع الخارجية — مرحلة 2', startSignal: 'TRIP FROM EXTERNAL CIRCUIT BREAKER FAILURE "STAGE 2"' },
        { id: 'PATH-S28', cellId: 'B03', name: 'مسار إشارة: بدء التزامن للإقفال اليدوي', startSignal: 'SYN.START FOR MANUAL CLOSING' },
        { id: 'PATH-S29', cellId: 'B03', name: 'مسار إشارة: قواطع جهد الباص بار ومحول الجهد ومفتاح عزل الباص مغلقة — إذن التزامن', startSignal: 'BB VT MCB,BB VT ISO.AND FEEDER VT MCB CLOSED FOR SYN.RELEASE' },
        { id: 'PATH-S30', cellId: 'B03', name: 'مسار إشارة: عطل في القاطع', startSignal: 'C.B FAULTY' },
        { id: 'PATH-S31', cellId: 'B03', name: 'مسار إشارة: القاطع مغلق — الوجه L3', startSignal: 'C.B CLOSED PHASE L3' },
        { id: 'PATH-S32', cellId: 'B03', name: 'مسار إشارة: القاطع مغلق — الوجه L2', startSignal: 'C.B CLOSED PHASE L2' },
        { id: 'PATH-S33', cellId: 'B03', name: 'مسار إشارة: القاطع مغلق — الوجه L1', startSignal: 'C.B CLOSED PHASE L1' },
        { id: 'PATH-S34', cellId: 'B03', name: 'مسار إشارة: بدء الحماية لفشل القاطع — ثلاث أوجه', startSignal: 'BF PROTECTION INITIATION 3 POLE' },
        { id: 'PATH-S35', cellId: 'B03', name: 'مسار إشارة: فصل الحماية التفاضلية للقاطع (GIB diff. protection)', startSignal: 'GIB DIFF.PROTECTION TRIP' }
      ],
      steps: [
        { id: 'ST1', pathId: 'PATH01', order: 1, page: 22, highlight: {x:0.76056, y:0.10867, w:0.05191, h:0.01295},
          text: '=B03.B-Q92 open', arabic: 'سكشنير الخط مفتوح' },
        { id: 'ST2', pathId: 'PATH01', order: 2, page: 22, highlight: {x:0.53119, y:0.11205, w:0.05594, h:0.01126},
          text: '=B03.A-Q91 closed', arabic: 'سكشنير الخط مقفول' },
        { id: 'ST3', pathId: 'PATH01', order: 3, page: 22, highlight: {x:0.52998, y:0.13851, w:0.05473, h:0.05968},
          text: 'BCU synchronizing closing release', arabic: 'إذن الإقفال من وحدة التزامن' },
        { id: 'ST4', pathId: 'PATH01', order: 4, page: 22, highlight: {x:0.35292, y:0.26802, w:0.06801, h:0.02646},
          text: 'selector switch -S205 "Mimic" position', arabic: 'مفتاح الاختيار على وضع المحاكاة' },
        { id: 'ST5', pathId: 'PATH01', order: 5, page: 22, highlight: {x:0.35292, y:0.30124, w:0.06922, h:0.02646},
          text: 'General de-interlocking key switch -S201 "on"', arabic: 'مفتاح إلغاء التعشيق العام مفعّل' },
        { id: 'ST6', pathId: 'PATH01', order: 6, page: 22, highlight: {x:0.05875, y:0.45946, w:0.07243, h:0.02815},
          text: 'release circuit breaker =B03.B-Q02 closing', arabic: 'أمر إقفال القاطع' },
        { id: 'STEP-S01', pathId: 'PATH-S01', order: 1, page: 22, highlight: {x:0.05875, y:0.45946, w:0.07243, h:0.02815},
          text: 'release circuit breaker =B03.B-Q02 closing', arabic: 'أمر إقفال القاطع' },
        { id: 'STEP-S02', pathId: 'PATH-S02', order: 1, page: 22, highlight: {x:0.34366, y:0.47241, w:0.07243, h:0.02984},
          text: 'release circuit breaker =B03.B-Q02 open', arabic: 'أمر فتح القاطع' },
        { id: 'STEP-S03', pathId: 'PATH-S03', order: 1, page: 22, highlight: {x:0.37264, y:0.87162, w:0.06439, h:0.02815},
          text: 'release line isolator =B03.B-Q92', arabic: 'أمر تشغيل سكشنير الخط' },
        { id: 'STEP-S04', pathId: 'PATH-S04', order: 1, page: 22, highlight: {x:0.06519, y:0.87162, w:0.06157, h:0.02815},
          text: 'release BB isolator =B03.B-Q2', arabic: 'أمر تشغيل سكشنير الباص بار' },
        { id: 'STEP-S05', pathId: 'PATH-S05', order: 1, page: 22, highlight: {x:0.70503, y:0.27252, w:0.06439, h:0.04167},
          text: 'release maintenance earthing switch =B03.B-Q53/-Q54', arabic: 'أمر تشغيل مفتاح الأرضي' },
        { id: 'STEP-S06', pathId: 'PATH-S06', order: 1, page: 22, highlight: {x:0.11670, y:0.14640, w:0.05553, h:0.01577},
          text: '=B03.B-Q2 closed', arabic: 'حالة القاطع: مقفول' },
        { id: 'STEP-S07', pathId: 'PATH-S07', order: 1, page: 22, highlight: {x:0.11670, y:0.17962, w:0.05070, h:0.01745},
          text: '=B03.B-Q2 open', arabic: 'حالة القاطع: مفتوح' },
        { id: 'STEP-S08', pathId: 'PATH-S08', order: 1, page: 22, highlight: {x:0.20201, y:0.17962, w:0.05433, h:0.01745},
          text: '=B03.B-Q92 open', arabic: 'سكشنير الخط مفتوح' },
        { id: 'STEP-S09', pathId: 'PATH-S09', order: 1, page: 22, highlight: {x:0.52998, y:0.10980, w:0.05835, h:0.01577},
          text: '=B03.A-Q91 closed', arabic: 'سكشنير الخط مقفول' },
        { id: 'STEP-S10', pathId: 'PATH-S10', order: 1, page: 22, highlight: {x:0.11751, y:0.58502, w:0.04909, h:0.01745},
          text: '=B00-Q25 open', arabic: 'سكشنير الباص بار مفتوح' },
        { id: 'STEP-S11', pathId: 'PATH-S11', order: 1, page: 22, highlight: {x:0.42656, y:0.65146, w:0.05151, h:0.01745},
          text: '=B03.A-Q8 open', arabic: 'مفتاح الأرضي مفتوح' },
        { id: 'STEP-S12', pathId: 'PATH-S12', order: 1, page: 22, highlight: {x:0.87565, y:0.09966, w:0.08209, h:0.03097},
          text: 'selector switch BCU/Mimic -S205 "Mimic" position', arabic: 'مفتاح الاختيار على وضع المحاكاة' },
        { id: 'STEP-S13', pathId: 'PATH-S13', order: 1, page: 22, highlight: {x:0.87565, y:0.13288, w:0.07324, h:0.03041},
          text: 'General de-interlocking key switch -S201 "on"', arabic: 'مفتاح إلغاء التعشيق العام مفعّل' },
        { id: 'STEP-S14', pathId: 'PATH-S14', order: 1, page: 22, highlight: {x:0.75895, y:0.13288, w:0.07243, h:0.03041},
          text: 'Earthing release key switch -S204 "on"', arabic: 'مفتاح تشغيل الأرضي مفعّل' },
        { id: 'STEP-S15', pathId: 'PATH-S15', order: 1, page: 22, highlight: {x:0.29537, y:0.17005, w:0.07887, h:0.02815},
          text: 'PS side lock-out relay not operated ***)', arabic: 'ريلاي القفل الجانبي لم يعمل' },
        { id: 'STEP-S16', pathId: 'PATH-S16', order: 1, page: 22, highlight: {x:0.29457, y:0.10304, w:0.07525, h:0.02984},
          text: 'generator synchronizing running *)', arabic: 'المولد في وضع التزامن' },
        { id: 'STEP-S17', pathId: 'PATH-S17', order: 1, page: 22, highlight: {x:0.11751, y:0.79786, w:0.07565, h:0.01802},
          text: '3L+ interlocking voltage', arabic: 'جهد التعشيق' },
        { id: 'STEP-S18', pathId: 'PATH-S18', order: 1, page: 6, highlight: {x:0.11832, y:0.06334, w:0.11289, h:0.03463},
          text: 'TRIP CIRCUIT SUPERVISION OPERATE TRIP COIL 2', arabic: 'إشراف دائرة الفصل: تشغيل كويل الفصل 2' },
        { id: 'STEP-S19', pathId: 'PATH-S19', order: 1, page: 6, highlight: {x:0.30033, y:0.06334, w:0.10715, h:0.03463},
          text: 'TRIP CIRCUIT SUPERVISION OPERATE TRIP COIL 1', arabic: 'إشراف دائرة الفصل: تشغيل كويل الفصل 1' },
        { id: 'STEP-S20', pathId: 'PATH-S20', order: 1, page: 6, highlight: {x:0.45638, y:0.06123, w:0.09146, h:0.01562},
          text: 'TRIP 1 FROM GEN.STATION', arabic: 'فصل 1 من محطة التوليد' },
        { id: 'STEP-S21', pathId: 'PATH-S21', order: 1, page: 6, highlight: {x:0.55539, y:0.06334, w:0.05192, h:0.03885},
          text: 'Trip From Adj C.B 500KV BF STAGE 2', arabic: 'فصل من القاطع المجاور 500kV — مرحلة 2 لفشل القاطع' },
        { id: 'STEP-S22', pathId: 'PATH-S22', order: 1, page: 6, highlight: {x:0.61576, y:0.06419, w:0.07184, h:0.01689},
          text: 'LOCK OUT OPERATE', arabic: 'تشغيل قفل القاطع (Lock-out)' }
,
        { id: 'STEP-S23', pathId: 'PATH-S23', order: 1, page: 7, highlight: {x:0.19469, y:0.13387, w:0.02717, h:0.01436},
          text: 'Q1 ON', arabic: 'حالة القاطع Q1: مغلق (ON)' },
        { id: 'STEP-S24', pathId: 'PATH-S24', order: 1, page: 7, highlight: {x:0.25506, y:0.13387, w:0.02867, h:0.01436},
          text: 'Q1 OFF', arabic: 'حالة القاطع Q1: مفتوح (OFF)' },
        { id: 'STEP-S25', pathId: 'PATH-S25', order: 1, page: 7, highlight: {x:0.31542, y:0.13387, w:0.02867, h:0.01436},
          text: 'Q01 ON', arabic: 'حالة سكشنير الخط Q01: مغلق (ON)' },
        { id: 'STEP-S26', pathId: 'PATH-S26', order: 1, page: 7, highlight: {x:0.37428, y:0.13387, w:0.03169, h:0.01436},
          text: 'Q01 OFF', arabic: 'حالة سكشنير الخط Q01: مفتوح (OFF)' },
        { id: 'STEP-S27', pathId: 'PATH-S27', order: 1, page: 7, highlight: {x:0.53577, y:0.10135, w:0.10715, h:0.04223},
          text: 'TRIP FROM EXTERNAL CIRCUIT BREAKER FAILURE "STAGE 2"', arabic: 'فصل من دائرة فشل القاطع الخارجية — مرحلة 2' },
        { id: 'STEP-S28', pathId: 'PATH-S28', order: 1, page: 8, highlight: {x:0.18593, y:0.12078, w:0.01388, h:0.14020},
          text: 'SYN.START FOR MANUAL CLOSING', arabic: 'بدء التزامن للإقفال اليدوي' },
        { id: 'STEP-S29', pathId: 'PATH-S29', order: 1, page: 8, highlight: {x:0.23332, y:0.09544, w:0.01962, h:0.18243},
          text: 'BB VT MCB,BB VT ISO.AND FEEDER VT MCB CLOSED FOR SYN.RELEASE', arabic: 'قواطع جهد الباص بار ومحول الجهد ومفتاح عزل الباص مغلقة — إذن التزامن' },
        { id: 'STEP-S30', pathId: 'PATH-S30', order: 1, page: 8, highlight: {x:0.29067, y:0.16385, w:0.00966, h:0.05743},
          text: 'C.B FAULTY', arabic: 'عطل في القاطع' },
        { id: 'STEP-S31', pathId: 'PATH-S31', order: 1, page: 8, highlight: {x:0.34802, y:0.16807, w:0.00936, h:0.10093},
          text: 'C.B CLOSED PHASE L3', arabic: 'القاطع مغلق — الوجه L3' },
        { id: 'STEP-S32', pathId: 'PATH-S32', order: 1, page: 8, highlight: {x:0.40024, y:0.16807, w:0.00936, h:0.10093},
          text: 'C.B CLOSED PHASE L2', arabic: 'القاطع مغلق — الوجه L2' },
        { id: 'STEP-S33', pathId: 'PATH-S33', order: 1, page: 8, highlight: {x:0.45276, y:0.16807, w:0.00936, h:0.10093},
          text: 'C.B CLOSED PHASE L1', arabic: 'القاطع مغلق — الوجه L1' },
        { id: 'STEP-S34', pathId: 'PATH-S34', order: 1, page: 8, highlight: {x:0.67099, y:0.14062, w:0.00966, h:0.14569},
          text: 'BF PROTECTION INITIATION 3 POLE', arabic: 'بدء الحماية لفشل القاطع — ثلاث أوجه' },
        { id: 'STEP-S35', pathId: 'PATH-S35', order: 1, page: 9, highlight: {x:0.45457, y:0.19257, w:0.08210, h:0.01689},
          text: 'GIB DIFF.PROTECTION TRIP', arabic: 'فصل الحماية التفاضلية للقاطع (GIB diff. protection)' }
      ],
      meta: { createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    };
  }

  /* ---------- التخزين ---------- */
  var db = null;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  var seedEvent = null;   /* {kind:'updated'|'pending', from, to} */

  function load() {
    if (db) return db;
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
    if (!raw) { db = seed(); save(); return db; }
    var parsed = null;
    try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
    if (!parsed) { db = seed(); save(); return db; }

    var stored = (typeof parsed.seedVersion === 'number') ? parsed.seedVersion : 0;
    var touched = (parsed.userTouched === true);

    /* بيانات قديمة مااتلمستش: تتستبدل بالجديدة لوحدها */
    if (stored < SEED_VERSION && !touched) {
      var created = (parsed.meta || {}).createdAt || new Date().toISOString();
      db = seed();
      db.meta = { createdAt: created, updatedAt: new Date().toISOString() };
      save();
      seedEvent = { kind: 'updated', from: stored, to: SEED_VERSION };
      return db;
    }

    db = normalize(parsed);
    /* فيه بيانات للمستخدم: تفضل زي ما هي، ويظهر تنبيه */
    if (stored < SEED_VERSION && touched) {
      seedEvent = { kind: 'pending', from: stored, to: SEED_VERSION };
    }
    return db;
  }

  function normalize(o) {
    if (o && o.version !== 2) return seed();
    var s = seed();
    o = o || {};
    ['cells', 'sections', 'pages', 'signals', 'paths', 'steps'].forEach(function (k) {
      if (!Array.isArray(o[k])) o[k] = s[k];
    });
    o.version = 2;
    if (typeof o.seedVersion !== 'number') o.seedVersion = 0;
    if (typeof o.userTouched !== 'boolean') o.userTouched = false;
    o.meta = o.meta || s.meta;
    return o;
  }

  /* أي إضافة أو تعديل أو استيراد من المستخدم */
  function markTouched() {
    if (db) db.userTouched = true;
    return db;
  }

  function seedNotice() { return seedEvent; }

  function seedInfo() {
    var d = load();
    return { current: SEED_VERSION, stored: d.seedVersion, touched: d.userTouched,
             pending: !!(seedEvent && seedEvent.kind === 'pending') };
  }

  /* تحديث البيانات الأولية مع الحفاظ على أي بيانات أدخلها المستخدم */
  function applySeed() {
    backup('قبل تحديث البيانات الأولية');
    var s = seed(), d = load();
    ['cells', 'sections', 'pages', 'signals', 'paths', 'steps'].forEach(function (k) {
      var ids = {};
      s[k].forEach(function (r) { ids[r.id] = true; });
      var extra = (d[k] || []).filter(function (r) { return !ids[r.id]; });
      d[k] = s[k].concat(extra);
    });
    d.seedVersion = SEED_VERSION;
    d.userTouched = true;
    seedEvent = null;
    save();
    return d;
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
    db.userTouched = true;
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
        db.userTouched = true;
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
    SEED_VERSION: SEED_VERSION, seedNotice: seedNotice, seedInfo: seedInfo,
    applySeed: applySeed, markTouched: markTouched,
    exportJSON: exportJSON, importJSON: importJSON, counts: counts, storageInfo: storageInfo,
    backup: backup, backups: backups, restoreBackup: restoreBackup
  };
})();
