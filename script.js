/**
 * ==========================================
 *   script.js — المنطق المشترك — ورق
 * ==========================================
 */

const STORAGE_KEY = 'waraq_books';

const sampleBooks = [
  { id:'b1', title:'ألف ليلة وليلة', author:'مجهول', desc:'مجموعة من الحكايات الشعبية العربية والفارسية والهندية المدهشة التي تحكيها شهرزاد لإنقاذ حياتها.', cover:'https://covers.openlibrary.org/b/id/10521270-L.jpg', pdf:'', rating:5, date:new Date('2024-01-15').toISOString(), views:1420, coverId:null, pdfId:null },
  { id:'b2', title:'عمارة يعقوبيان', author:'علاء الأسواني', desc:'رواية مصرية تصوّر حياة سكان عمارة يعقوبيان في وسط القاهرة وما يعكسونه من مشاكل اجتماعية وسياسية.', cover:'https://covers.openlibrary.org/b/id/8236199-L.jpg', pdf:'', rating:4, date:new Date('2024-02-10').toISOString(), views:980, coverId:null, pdfId:null },
  { id:'b3', title:'مئة عام من العزلة', author:'غابرييل غارسيا ماركيز', desc:'ملحمة روائية عن عائلة بوينديا عبر أجيال متعاقبة في مدينة ماكوندو الخيالية.', cover:'https://covers.openlibrary.org/b/id/8228461-L.jpg', pdf:'', rating:5, date:new Date('2024-03-05').toISOString(), views:2100, coverId:null, pdfId:null },
  { id:'b4', title:'الخيميائي', author:'باولو كويلو', desc:'رحلة فتى أندلسي بحثاً عن كنز مدفون عند أهرامات مصر، تمزج بين الفلسفة والروحانية.', cover:'https://covers.openlibrary.org/b/id/9255566-L.jpg', pdf:'', rating:5, date:new Date('2024-03-20').toISOString(), views:1750, coverId:null, pdfId:null },
  { id:'b5', title:'في الطريق', author:'جاك كيرواك', desc:'رواية كلاسيكية تصف رحلات عبر الولايات المتحدة وتعدّ ركيزة أدب جيل البيت.', cover:'https://covers.openlibrary.org/b/id/8226090-L.jpg', pdf:'', rating:4, date:new Date('2024-04-01').toISOString(), views:630, coverId:null, pdfId:null },
  { id:'b6', title:'الأمير الصغير', author:'أنطوان دو سانت-إكزوبيري', desc:'قصة شعرية فلسفية تحكي عن أمير صغير يجوب الكواكب ويتعلم دروساً عميقة عن الحياة والحب.', cover:'https://covers.openlibrary.org/b/id/8479576-L.jpg', pdf:'', rating:5, date:new Date('2024-04-15').toISOString(), views:1890, coverId:null, pdfId:null }
];

function getBooks() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) { localStorage.setItem(STORAGE_KEY, JSON.stringify(sampleBooks)); return sampleBooks; }
    return JSON.parse(data);
  } catch { return sampleBooks; }
}
function saveBooks(books) { localStorage.setItem(STORAGE_KEY, JSON.stringify(books)); }
function addBook(book) {
  const books = getBooks();
  book.date = new Date().toISOString(); book.views = 0;
  book.coverId = book.coverId || null; book.pdfId = book.pdfId || null;
  books.unshift(book); saveBooks(books); return book;
}
function deleteBook(id) {
  if (typeof Files !== 'undefined') Files.deleteByBook(id);
  saveBooks(getBooks().filter(b => b.id !== id));
}
function incrementViews(id) {
  const books = getBooks(); const b = books.find(b => b.id === id);
  if (b) { b.views = (b.views||0)+1; saveBooks(books); }
}
function renderStars(r) { return '★'.repeat(r)+'☆'.repeat(5-r); }
function formatDate(iso) { return new Date(iso).toLocaleDateString('ar-EG',{year:'numeric',month:'long',day:'numeric'}); }
function showToast(msg, type='') {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id='toast'; t.className='toast'; document.body.appendChild(t); }
  t.textContent = msg; t.className = 'toast '+type; void t.offsetWidth; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3500);
}

/* ── مساعدات رفع الملفات ── */
function handleCoverUpload(input, areaId, imgId, nameId, previewId) {
  if (!input.files[0]) return;
  const file = input.files[0];
  const reader = new FileReader();
  reader.onload = e => {
    const img=document.getElementById(imgId), name=document.getElementById(nameId),
          wrap=document.getElementById(previewId), area=document.getElementById(areaId);
    if(img) img.src=e.target.result;
    if(name) name.textContent='✅ '+file.name;
    if(wrap) wrap.style.display='block';
    if(area){ area.style.borderColor='var(--green)';
      area.querySelector('.file-upload-icon').textContent='🖼️';
      area.querySelector('.file-upload-text').textContent=file.name; }
  };
  reader.readAsDataURL(file);
}
function handlePdfUpload(input, areaId, nameId) {
  if (!input.files[0]) return;
  const file=input.files[0], area=document.getElementById(areaId), nameEl=document.getElementById(nameId);
  if(area){ area.style.borderColor='var(--green)';
    area.querySelector('.file-upload-icon').textContent='✅';
    area.querySelector('.file-upload-text').textContent=file.name; }
  if(nameEl){ nameEl.textContent='📄 '+file.name+' ('+(file.size/1024/1024).toFixed(2)+' MB)'; nameEl.style.display='block'; }
}
function resetUploadArea(areaId, icon='📄', text='انقر لرفع ملف') {
  const area=document.getElementById(areaId); if(!area) return;
  area.style.borderColor='';
  area.querySelector('.file-upload-icon').textContent=icon;
  area.querySelector('.file-upload-text').textContent=text;
}

/* ── خط أنابيب النشر المتطور ── */
class PublishPipeline {
  constructor({ titleId, authorId, descId, coverInputId, pdfInputId, ratingName, btnSelector }) {
    this.f = { titleId, authorId, descId, coverInputId, pdfInputId, ratingName };
    this.btnSel = btnSelector; this.errors = []; this.warnings = [];
  }
  _collect() {
    return {
      title   : document.getElementById(this.f.titleId)?.value.trim()||'',
      author  : document.getElementById(this.f.authorId)?.value.trim()||'',
      desc    : document.getElementById(this.f.descId)?.value.trim()||'',
      rating  : parseInt(document.querySelector(`input[name="${this.f.ratingName}"]:checked`)?.value||'3'),
      pdfFile : document.getElementById(this.f.pdfInputId)?.files[0]||null,
      coverFile: document.getElementById(this.f.coverInputId)?.files[0]||null,
    };
  }
  _validate(data) {
    this.errors=[]; this.warnings=[];
    if(!data.title)   this.errors.push('عنوان الكتاب مطلوب');
    if(!data.author)  this.errors.push('اسم المؤلف مطلوب');
    if(!data.pdfFile) this.errors.push('يرجى رفع ملف PDF');
    if(data.pdfFile && data.pdfFile.size > 50*1024*1024) this.warnings.push('حجم PDF كبير — قد يستغرق وقتاً');
    if(!data.coverFile) this.warnings.push('لا توجد صورة غلاف — سيُعرض أيقونة افتراضية');
    return this.errors.length===0;
  }
  async _storeFiles(data, bookId) {
    const res = { pdfData:null, coverData:null, pdfId:null, coverId:null };
    if (typeof Files !== 'undefined') {
      // انتظار جاهزية IndexedDB أولاً
      await Files._ready;
      if (data.pdfFile)   { const u = await Files.store(data.pdfFile,   'pdf',   bookId); res.pdfData   = u.data; res.pdfId   = u.id; }
      if (data.coverFile) { const u = await Files.store(data.coverFile, 'cover', bookId); res.coverData = u.data; res.coverId = u.id; }
    } else {
      if (data.pdfFile)   res.pdfData   = await this._read(data.pdfFile);
      if (data.coverFile) res.coverData = await this._read(data.coverFile);
    }
    return res;
  }
  _read(file){ return new Promise(r=>{ const fr=new FileReader(); fr.onload=e=>r(e.target.result); fr.readAsDataURL(file); }); }
  _resetForm() {
    [this.f.titleId,this.f.authorId,this.f.descId].forEach(id=>{ const el=document.getElementById(id); if(el) el.value=''; });
    const ci=document.getElementById(this.f.coverInputId); if(ci) ci.value='';
    const pi=document.getElementById(this.f.pdfInputId);   if(pi) pi.value='';
    ['f_cover_preview','a_cover_preview'].forEach(id=>{ const el=document.getElementById(id); if(el) el.style.display='none'; });
    ['f_pdf_name','a_pdf_name'].forEach(id=>{ const el=document.getElementById(id); if(el) el.style.display='none'; });
    resetUploadArea(this.f.coverInputId?.replace('_input','_area'),'🖼️','انقر لرفع صورة الغلاف');
    resetUploadArea(this.f.pdfInputId?.replace('_input','_area'),'📄','انقر لرفع ملف PDF');
  }
  // ── بناء معاينة التأكيد (قبل الرفع) ──
  _buildConfirmPreview() {
    const data = this._collect();
    if (!this._validate(data)) {
      this.errors.forEach((e,i) => setTimeout(() => showToast('⚠️ '+e, 'error'), i*400));
      return null;
    }

    // معاينة الكتاب
    const coverSrc = data.coverFile ? URL.createObjectURL(data.coverFile) : null;
    const coverHTML = coverSrc
      ? `<img src="${coverSrc}" style="width:60px;min-width:60px;height:84px;border-radius:6px;object-fit:cover;border:1px solid var(--border)">`
      : `<div class="no-cover-thumb">📖</div>`;

    const bookHTML = `
      ${coverHTML}
      <div class="confirm-book-details">
        <div class="ctitle">${data.title}</div>
        <div class="cauthor">✍️ ${data.author}</div>
        <div class="cdesc">${data.desc || 'بدون وصف'}</div>
        <div class="confirm-stars" style="margin-top:0.4rem">${renderStars(data.rating)} (${data.rating}/5)</div>
      </div>`;

    // قائمة الملفات
    const pdfRow = data.pdfFile
      ? `<div class="confirm-file-row">
           <span class="cfile-icon">📄</span>
           <span class="cfile-name">${data.pdfFile.name}</span>
           <span class="cfile-size">${(data.pdfFile.size/1024/1024).toFixed(2)} MB</span>
           <span class="cfile-ok">✓</span>
         </div>`
      : `<div class="confirm-file-row"><span class="cfile-icon">📄</span><span class="cfile-name">لا يوجد ملف PDF</span><span class="cfile-warn">✗</span></div>`;

    const coverRow = data.coverFile
      ? `<div class="confirm-file-row">
           <span class="cfile-icon">🖼️</span>
           <span class="cfile-name">${data.coverFile.name}</span>
           <span class="cfile-size">${(data.coverFile.size/1024).toFixed(0)} KB</span>
           <span class="cfile-ok">✓</span>
         </div>`
      : `<div class="confirm-file-row"><span class="cfile-icon">🖼️</span><span class="cfile-name">بدون غلاف</span><span class="cfile-warn" style="color:#e67e22">ℹ</span></div>`;

    return { bookHTML, filesHTML: pdfRow + coverRow, data };
  }

  // ── الرفع الفعلي مع شريط تقدم ──
  async runWithProgress(fillEl, labelEl, onSuccess) {
    const steps = [
      { pct: 15,  label: 'التحقق من البيانات...' },
      { pct: 35,  label: 'قراءة ملف PDF...' },
      { pct: 60,  label: 'قراءة صورة الغلاف...' },
      { pct: 80,  label: 'حفظ في المستودع...' },
      { pct: 95,  label: 'تسجيل الكتاب...' },
      { pct: 100, label: 'اكتمل! 🎉' },
    ];
    const setProgress = (pct, label) => {
      if (fillEl)  fillEl.style.width  = pct + '%';
      if (labelEl) labelEl.textContent = label;
    };
    const delay = (ms) => new Promise(r => setTimeout(r, ms));

    if (typeof PubTracker !== 'undefined') PubTracker.begin();
    const data = this._collect();
    if (!this._validate(data)) {
      if (typeof PubTracker !== 'undefined') PubTracker.fail(this.errors.join(' | '));
      this.errors.forEach((e,i) => setTimeout(() => showToast('⚠️ '+e, 'error'), i*400));
      return;
    }

    try {
      setProgress(steps[0].pct, steps[0].label);
      if (typeof PubTracker !== 'undefined') PubTracker.stepDone('التحقق من البيانات');
      await delay(300);

      setProgress(steps[1].pct, steps[1].label);
      await delay(250);

      setProgress(steps[2].pct, steps[2].label);
      await delay(250);

      const bookId = 'b' + Date.now();
      const fr = await this._storeFiles(data, bookId);
      if (typeof PubTracker !== 'undefined') PubTracker.stepDone('رفع الملفات', { hasPdf: !!fr.pdfData, hasCover: !!fr.coverData });

      setProgress(steps[3].pct, steps[3].label);
      await delay(200);

      const book = {
        id: bookId, title: data.title, author: data.author, desc: data.desc,
        rating: data.rating, cover: fr.coverData || '', pdf: fr.pdfData || '',
        coverId: fr.coverId, pdfId: fr.pdfId
      };
      if (typeof PubTracker !== 'undefined') PubTracker.stepDone('بناء سجل الكتاب');

      setProgress(steps[4].pct, steps[4].label);
      await delay(200);

      addBook(book);
      if (typeof Activity !== 'undefined') Activity.track('book_added', { bookId, title: data.title });
      if (typeof PubTracker !== 'undefined') PubTracker.complete(data.title);

      setProgress(steps[5].pct, steps[5].label);
      await delay(800); // وقت كافٍ لرؤية "اكتمل 🎉" قبل إغلاق النافذة

      this._resetForm();
      showToast('✅ تم نشر الكتاب بنجاح! يمكنك الآن قراءته في المكتبة.', 'success');
      if (typeof onSuccess === 'function') onSuccess(book);

    } catch(err) {
      console.error('خطأ في النشر:', err);
      if (typeof PubTracker !== 'undefined') PubTracker.fail(err.message);

      // رسالة خطأ تفصيلية
      let errMsg = 'حدث خطأ أثناء النشر';
      if (err.name === 'QuotaExceededError') errMsg = 'مساحة التخزين ممتلئة — احذف بعض الكتب';
      else if (err.message && err.message.includes('فشل قراءة')) errMsg = 'فشل قراءة الملف — تأكد من صحته';
      else if (err.message) errMsg = err.message.slice(0, 60);

      if (labelEl) {
        labelEl.textContent = '❌ ' + errMsg;
        labelEl.style.color = 'var(--red)';
      }
      if (fillEl) fillEl.style.background = 'var(--red)';

      // زر "حاول مجدداً" بدلاً من تجميد الواجهة
      setTimeout(() => {
        const actions = fillEl?.closest('.confirm-modal')?.querySelector('.confirm-actions')
                     || document.getElementById('confirmActions')
                     || document.getElementById('adminConfirmActions');
        const progress = fillEl?.closest('.upload-progress')
                      || document.getElementById('uploadProgress')
                      || document.getElementById('adminUploadProgress');
        if (actions)  { actions.style.display  = 'flex'; }
        if (progress) { progress.classList.remove('active'); }
        if (fillEl)   { fillEl.style.width = '0%'; fillEl.style.background = ''; }
        if (labelEl)  { labelEl.textContent = 'جاري الرفع...'; labelEl.style.color = ''; }
      }, 2500);

      showToast('❌ ' + errMsg, 'error');
    }
  }

  async run(onSuccess) {
    if(typeof PubTracker!=='undefined') PubTracker.begin();
    const data = this._collect();
    if(typeof PubTracker!=='undefined') PubTracker.stepDone('جمع البيانات',{title:data.title});
    if(!this._validate(data)) {
      if(typeof PubTracker!=='undefined') PubTracker.fail(this.errors.join(' | '));
      this.errors.forEach((e,i)=>setTimeout(()=>showToast('⚠️ '+e,'error'),i*400)); return;
    }
    if(typeof PubTracker!=='undefined') PubTracker.stepDone('التحقق من البيانات');
    this.warnings.forEach((w,i)=>setTimeout(()=>showToast('ℹ️ '+w,''),i*500));
    const btn=document.querySelector(this.btnSel);
    if(btn){ btn.dataset.defaultText=btn.textContent; btn.textContent='⏳ جاري الرفع...'; btn.disabled=true; }
    try {
      const bookId='b'+Date.now();
      showToast('📤 جاري رفع الملفات...','');
      const fr=await this._storeFiles(data,bookId);
      if(typeof PubTracker!=='undefined') PubTracker.stepDone('رفع الملفات',{hasPdf:!!fr.pdfData,hasCover:!!fr.coverData});
      const book={ id:bookId, title:data.title, author:data.author, desc:data.desc,
                   rating:data.rating, cover:fr.coverData||'', pdf:fr.pdfData||'',
                   coverId:fr.coverId, pdfId:fr.pdfId };
      if(typeof PubTracker!=='undefined') PubTracker.stepDone('بناء سجل الكتاب');
      addBook(book);
      if(typeof Activity!=='undefined') Activity.track('book_added',{bookId,title:data.title});
      if(typeof PubTracker!=='undefined') PubTracker.complete(data.title);
      this._resetForm();
      showToast('✅ تم نشر الكتاب بنجاح!','success');
      if(btn){ btn.textContent=btn.dataset.defaultText||'نشر الكتاب'; btn.disabled=false; }
      if(typeof onSuccess==='function') onSuccess(book);
    } catch(err) {
      console.error('خطأ في النشر:',err);
      if(typeof PubTracker!=='undefined') PubTracker.fail(err.message);
      showToast('❌ حدث خطأ أثناء النشر','error');
      if(btn){ btn.textContent=btn.dataset.defaultText||'نشر الكتاب'; btn.disabled=false; }
    }
  }
}

/* ── بطاقة الكتاب ── */
function createBookCard(book, index) {
  const card=document.createElement('div'); card.className='book-card';
  card.style.animationDelay=(index*0.06)+'s';
  const coverHTML=book.cover
    ?`<img class="book-cover" src="${book.cover}" alt="${book.title}" onerror="this.parentElement.innerHTML='<div class=\\'book-cover-placeholder\\'>📖</div>'">`
    :`<div class="book-cover-placeholder">📖</div>`;
  card.innerHTML=`${coverHTML}
    <div class="book-info">
      <div class="book-title">${book.title}</div>
      <div class="book-author">✍️ ${book.author}</div>
      <div class="book-desc">${book.desc||'لا يوجد وصف'}</div>
      <div class="book-rating"><span class="stars">${renderStars(book.rating)}</span><span class="rating-num">(${book.rating}/5)</span></div>
    </div>
    <a class="read-btn" href="reader.html?id=${book.id}" onclick="if(typeof Activity!=='undefined')Activity.track('book_view',{bookId:'${book.id}'})">📖 اقرأ الآن</a>`;
  return card;
}
