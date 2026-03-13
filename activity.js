/**
 * ==========================================
 *   نظام تتبع نشاط المستخدم — ورق
 *   Activity Tracker — Session Only (No Persistence)
 *   جميع البيانات تُحذف فور إغلاق أو تحديث الصفحة
 * ==========================================
 */

// ─────────────────────────────────────────
//  كائن: حدث النشاط
// ─────────────────────────────────────────
class ActivityEvent {
  constructor(type, data = {}) {
    this.id        = 'ev_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    this.type      = type;          // نوع الحدث
    this.data      = data;          // بيانات إضافية
    this.timestamp = new Date();    // وقت الحدث بالضبط
    this.page      = window.location.pathname.split('/').pop() || 'index.html';
  }

  toReadable() {
    return `[${this.timestamp.toLocaleTimeString('ar-EG')}] ${this.type} — ${JSON.stringify(this.data)}`;
  }
}

// ─────────────────────────────────────────
//  كائن: جلسة المستخدم
// ─────────────────────────────────────────
class UserSession {
  constructor() {
    this.sessionId   = 'sess_' + Date.now();
    this.startedAt   = new Date();
    this.device      = this._detectDevice();
    this.events      = [];           // قائمة الأحداث
    this.pageVisits  = {};           // عدد زيارات كل صفحة
    this.searchCount = 0;
    this.booksViewed = new Set();
    this.booksAdded  = 0;
    this.clicks      = 0;
    this.scrollDepth = 0;            // أقصى عمق تمرير (%)
    this._active     = true;
    this._idleTimer  = null;
    this._idleSince  = null;
    this._totalIdleMs = 0;
    this.lastActivity = new Date();

    this._startIdleWatch();
  }

  // ─── تسجيل حدث ───
  log(type, data = {}) {
    if (!this._active) return;
    const ev = new ActivityEvent(type, data);
    this.events.push(ev);
    this.lastActivity = new Date();
    this._resetIdle();

    // تحديث الإحصاءات
    switch (type) {
      case 'page_view':
        this.pageVisits[ev.page] = (this.pageVisits[ev.page] || 0) + 1;
        break;
      case 'book_view':
        if (data.bookId) this.booksViewed.add(data.bookId);
        break;
      case 'book_added':
        this.booksAdded++;
        break;
      case 'search':
        this.searchCount++;
        break;
      case 'click':
        this.clicks++;
        break;
      case 'scroll':
        if (data.depth > this.scrollDepth) this.scrollDepth = data.depth;
        break;
    }

    // بث تحديث للواجهة
    window.dispatchEvent(new CustomEvent('waraq:activity', { detail: ev }));
    return ev;
  }

  // ─── حساب مدة الجلسة الفعلية ───
  get activeDurationMs() {
    return (new Date() - this.startedAt) - this._totalIdleMs;
  }

  get activeDurationFormatted() {
    const ms = this.activeDurationMs;
    const s  = Math.floor(ms / 1000);
    const m  = Math.floor(s / 60);
    const h  = Math.floor(m / 60);
    if (h > 0)   return `${h}س ${m % 60}د`;
    if (m > 0)   return `${m}د ${s % 60}ث`;
    return `${s}ث`;
  }

  // ─── خلاصة إحصائية ───
  getSummary() {
    return {
      sessionId    : this.sessionId,
      startedAt    : this.startedAt.toLocaleTimeString('ar-EG'),
      activeDuration: this.activeDurationFormatted,
      device       : this.device,
      totalEvents  : this.events.length,
      pageVisits   : this.pageVisits,
      booksViewed  : [...this.booksViewed],
      booksViewedCount: this.booksViewed.size,
      booksAdded   : this.booksAdded,
      searches     : this.searchCount,
      clicks       : this.clicks,
      scrollDepth  : this.scrollDepth + '%',
      idleTime     : Math.round(this._totalIdleMs / 1000) + 'ث',
      lastActivity : this.lastActivity.toLocaleTimeString('ar-EG'),
    };
  }

  // ─── آخر N أحداث ───
  getRecentEvents(n = 20) {
    return this.events.slice(-n).reverse();
  }

  // ─── اكتشاف الجهاز ───
  _detectDevice() {
    const ua = navigator.userAgent;
    if (/iPad|Tablet/i.test(ua))               return 'آيباد / تابلت';
    if (/iPhone|Android.*Mobile/i.test(ua))    return 'هاتف';
    return 'حاسوب';
  }

  // ─── مراقبة حالة الخمول ───
  _startIdleWatch() {
    const IDLE_THRESHOLD = 30_000; // 30 ثانية بدون نشاط = خامل

    const onActivity = () => {
      if (this._idleSince) {
        this._totalIdleMs += Date.now() - this._idleSince;
        this._idleSince = null;
        window.dispatchEvent(new CustomEvent('waraq:idle', { detail: { idle: false } }));
      }
      this._resetIdle();
    };

    this._resetIdle = () => {
      clearTimeout(this._idleTimer);
      this._idleTimer = setTimeout(() => {
        this._idleSince = Date.now();
        window.dispatchEvent(new CustomEvent('waraq:idle', { detail: { idle: true } }));
      }, IDLE_THRESHOLD);
    };

    ['mousemove','keydown','touchstart','scroll','click'].forEach(ev => {
      document.addEventListener(ev, onActivity, { passive: true });
    });

    this._resetIdle();
  }

  // ─── إيقاف الجلسة (عند مغادرة الصفحة) ───
  end() {
    this._active = false;
    clearTimeout(this._idleTimer);
    this.log('session_end', this.getSummary());
  }
}

// ─────────────────────────────────────────
//  كائن: مدير نشاط الصفحة (Singleton)
// ─────────────────────────────────────────
class ActivityManager {
  constructor() {
    if (ActivityManager._instance) return ActivityManager._instance;
    ActivityManager._instance = this;

    this.session = new UserSession();
    this._bindAutoEvents();
    this.session.log('page_view', { url: location.href });
  }

  // ─── ربط الأحداث التلقائية ───
  _bindAutoEvents() {
    // تتبع النقرات
    document.addEventListener('click', (e) => {
      const el   = e.target.closest('a, button, [data-track]');
      const label = el?.textContent?.trim().slice(0, 40) || 'عنصر';
      this.session.log('click', { element: el?.tagName, label });
    }, { passive: true });

    // تتبع عمق التمرير
    let lastDepth = 0;
    document.addEventListener('scroll', () => {
      const el     = document.documentElement;
      const depth  = Math.round((el.scrollTop / (el.scrollHeight - el.clientHeight || 1)) * 100);
      if (Math.abs(depth - lastDepth) >= 10) {
        lastDepth = depth;
        this.session.log('scroll', { depth });
      }
    }, { passive: true });

    // تتبع وقت إغلاق الصفحة
    window.addEventListener('beforeunload', () => {
      this.session.end();
    });

    // تتبع الرؤية (tab switching)
    document.addEventListener('visibilitychange', () => {
      this.session.log(
        document.hidden ? 'tab_hidden' : 'tab_visible',
        { time: new Date().toLocaleTimeString('ar-EG') }
      );
    });
  }

  // ─── API عامة ───
  track(type, data = {}) {
    return this.session.log(type, data);
  }

  getSummary() {
    return this.session.getSummary();
  }

  getRecentEvents(n = 20) {
    return this.session.getRecentEvents(n);
  }
}

// ─────────────────────────────────────────
//  كائن: متتبع نشاط النشر (upload steps)
// ─────────────────────────────────────────
class PublishTracker {
  constructor(manager) {
    this.mgr   = manager;
    this.steps = [];    // خطوات مكتملة
    this.start = null;
  }

  begin() {
    this.start = Date.now();
    this.steps = [];
    this.mgr.track('publish_start', { time: new Date().toLocaleTimeString('ar-EG') });
  }

  stepDone(stepName, detail = {}) {
    const elapsed = this.start ? Date.now() - this.start : 0;
    this.steps.push({ step: stepName, elapsed, detail });
    this.mgr.track('publish_step', { step: stepName, elapsed, ...detail });
  }

  complete(bookTitle) {
    const total = this.start ? Date.now() - this.start : 0;
    this.mgr.track('publish_complete', {
      bookTitle,
      totalMs  : total,
      totalSec : (total / 1000).toFixed(1),
      steps    : this.steps.map(s => s.step)
    });
    this.steps = [];
    this.start = null;
  }

  fail(reason) {
    this.mgr.track('publish_failed', { reason, steps: this.steps.map(s => s.step) });
    this.steps = [];
    this.start = null;
  }
}

// ─────────────────────────────────────────
//  تهيئة عالمية
// ─────────────────────────────────────────
const Activity = new ActivityManager();
const PubTracker = new PublishTracker(Activity);
