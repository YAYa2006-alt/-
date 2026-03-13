/**
 * مستودع الملفات — ورق
 * IndexedDB — يدعم ملفات PDF كبيرة بدون حد عملي للحجم
 */

class UploadedFile {
  constructor({ id, name, type, size, data, category, bookId, uploadedAt }) {
    this.id         = id || ('file_' + Date.now() + '_' + Math.random().toString(36).slice(2,6));
    this.name       = name;
    this.type       = type;
    this.size       = size;
    this.data       = data;
    this.category   = category;
    this.bookId     = bookId || null;
    this.uploadedAt = uploadedAt || new Date().toISOString();
    this.extension  = name.split('.').pop().toLowerCase();
  }
  get icon() {
    if (this.category === 'pdf') return '📄';
    if (/png|jpg|jpeg|webp/.test(this.extension)) return '🖼️';
    return '📎';
  }
  get sizeFormatted() {
    if (this.size < 1024)        return this.size + ' B';
    if (this.size < 1048576)     return (this.size/1024).toFixed(1) + ' KB';
    return (this.size/1048576).toFixed(2) + ' MB';
  }
  toMeta() {
    return { id:this.id, name:this.name, type:this.type, size:this.size,
      sizeFormatted:this.sizeFormatted, category:this.category, bookId:this.bookId,
      uploadedAt:this.uploadedAt, extension:this.extension, icon:this.icon };
  }
}

class FileStore {
  constructor() {
    if (FileStore._instance) return FileStore._instance;
    FileStore._instance = this;
    this.DB_NAME   = 'waraq_db';
    this.DB_VER    = 1;
    this.S_FILES   = 'files';
    this.S_META    = 'files_meta';
    this._db       = null;
    this._meta     = {};
    this._ready    = this._openDB();
  }

  _openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(this.DB_NAME, this.DB_VER);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(this.S_FILES)) db.createObjectStore(this.S_FILES, { keyPath:'id' });
        if (!db.objectStoreNames.contains(this.S_META))  db.createObjectStore(this.S_META,  { keyPath:'id' });
      };
      req.onsuccess = e => {
        this._db = e.target.result;
        this._loadMeta().then(resolve).catch(resolve);
      };
      req.onerror = () => { console.error('IndexedDB فشل:', req.error); reject(req.error); };
    });
  }

  async _loadMeta() {
    try {
      const all = await this._getAll(this.S_META);
      this._meta = {};
      all.forEach(m => { this._meta[m.id] = m; });
    } catch { this._meta = {}; }
  }

  _getAll(store) {
    return new Promise((res, rej) => {
      const req = this._db.transaction(store,'readonly').objectStore(store).getAll();
      req.onsuccess = () => res(req.result);
      req.onerror   = () => rej(req.error);
    });
  }
  _put(store, val) {
    return new Promise((res, rej) => {
      const req = this._db.transaction(store,'readwrite').objectStore(store).put(val);
      req.onsuccess = () => res();
      req.onerror   = () => rej(req.error);
    });
  }
  _get(store, id) {
    return new Promise((res, rej) => {
      const req = this._db.transaction(store,'readonly').objectStore(store).get(id);
      req.onsuccess = () => res(req.result);
      req.onerror   = () => rej(req.error);
    });
  }
  _del(store, id) {
    return new Promise((res, rej) => {
      const req = this._db.transaction(store,'readwrite').objectStore(store).delete(id);
      req.onsuccess = () => res();
      req.onerror   = () => rej(req.error);
    });
  }

  _readAsDataURL(file) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload  = e => res(e.target.result);
      r.onerror = () => rej(new Error('فشل قراءة الملف: ' + file.name));
      r.readAsDataURL(file);
    });
  }

  async store(file, category, bookId = null) {
    // انتظار فتح IndexedDB
    await this._ready;
    if (!this._db) throw new Error('قاعدة البيانات غير متاحة');

    // قراءة الملف
    let data;
    try {
      data = await this._readAsDataURL(file);
    } catch(e) {
      throw new Error('فشل قراءة الملف "' + file.name + '" — تأكد أن الملف سليم');
    }

    const uf = new UploadedFile({ name:file.name, type:file.type, size:file.size, data, category, bookId });

    // حفظ في IndexedDB
    try {
      await this._put(this.S_FILES, { id:uf.id, data, name:uf.name, type:uf.type, size:uf.size, category, bookId, uploadedAt:uf.uploadedAt });
      const meta = uf.toMeta();
      await this._put(this.S_META, meta);
      this._meta[uf.id] = meta;
    } catch(e) {
      if (e.name === 'QuotaExceededError') throw new Error('مساحة التخزين ممتلئة — احذف بعض الكتب وحاول مجدداً');
      throw new Error('فشل الحفظ في قاعدة البيانات: ' + (e.message || e.name));
    }

    window.dispatchEvent(new CustomEvent('waraq:file_stored', { detail: uf.toMeta() }));
    return uf;
  }

  async getData(id) {
    await this._ready;
    try { const r = await this._get(this.S_FILES, id); return r ? r.data : null; }
    catch { return null; }
  }

  async delete(id) {
    await this._ready;
    await Promise.all([this._del(this.S_FILES, id), this._del(this.S_META, id)]);
    delete this._meta[id];
    window.dispatchEvent(new CustomEvent('waraq:file_deleted', { detail:{ id } }));
  }

  async deleteByBook(bookId) {
    const ids = Object.keys(this._meta).filter(id => this._meta[id].bookId === bookId);
    await Promise.all(ids.map(id => this.delete(id)));
    return ids.length;
  }

  listAll()              { return Object.values(this._meta); }
  listByCategory(cat)    { return this.listAll().filter(f => f.category === cat); }
  listByBook(bookId)     { return this.listAll().filter(f => f.bookId === bookId); }

  getStats() {
    const files = this.listAll();
    const total = files.reduce((s,f) => s+(f.size||0), 0);
    return { total:files.length, pdfs:files.filter(f=>f.category==='pdf').length,
      covers:files.filter(f=>f.category==='cover').length,
      totalSize:(total/1048576).toFixed(2)+' MB', totalSizeRaw:total };
  }

  async clearAll() {
    await this._ready;
    const tx = this._db.transaction([this.S_FILES, this.S_META],'readwrite');
    tx.objectStore(this.S_FILES).clear();
    tx.objectStore(this.S_META).clear();
    this._meta = {};
    return new Promise((res,rej) => { tx.oncomplete=res; tx.onerror=()=>rej(tx.error); });
  }
}

const Files = new FileStore();
