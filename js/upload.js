// upload.js — Not Yükle Sayfası
// Supabase: window.sb (supabase-client.js'den gelir)

var uploadState = {
  dosya:      null,
  dosyaBlob:  null,
  dosyaTip:   '',
  dosyaAd:    '',
  dosyaBase64: null,
  erisimTipi: 'free',
  fiyatTipi:  'satin'
};

var notlarimFiltre = 'hepsi';

// Demo verisi — Supabase'den gelen gerçek veriyle birleşir
var notVerisi = []; // Dinamik — localStorage + Supabase'den yüklenir

function getLang() { return localStorage.getItem('lang') || 'tr'; }


// ─── SUPABASE: Gerçek notları çek, demo veriyle birleştir ────
async function loadNotlarimFromDB() {
  if (!window.sb) { setTimeout(loadNotlarimFromDB, 100); return; }
  var res = await window.sb.auth.getUser();
  var user = res.data.user;
  if (!user) return;

  var { data: dbNotes } = await window.sb
    .from('notes')
    .select('id, title, course, status, rejection_reason, created_at, storage_path')
    .eq('uploader_id', user.id)
    .order('created_at', { ascending: false });

  if (!dbNotes || !dbNotes.length) return;

  notVerisi = dbNotes.map(function (n) {
    var tarih = new Date(n.created_at).toLocaleDateString('tr-TR');
    // Supabase'den gelen status kullan
    var durum  = n.status === 'approved' ? 'yayin' : n.status;
    var redNot = n.rejection_reason || '';
    // durum normalizasyonu
    if (durum === 'approved')  durum = 'yayin';
    if (durum === 'rejected')  durum = 'reddedildi';
    if (durum === 'pending')   durum = 'bekliyor';
    return {
      id:          n.id,
      baslik:      n.title,
      baslikEN:    n.title,
      ders:        n.course || '—',
      tarihTR:     tarih,
      tarihEN:     tarih,
      durum:       durum,
      sayfaTR:     '—',
      sayfaEN:     '—',
      redTR:       redNot,
      redEN:       redNot,
      storagePath: n.storage_path || null
    };
  });

  renderNotlarimKartlar();
  // Badge sayısını güncelle
  var elTab = document.getElementById('notlarim-toplam-sayi');
  if (elTab) elTab.textContent = notVerisi.length;
}


// ─── SUPABASE: Notu kaydet ───────────────────────────────────
async function saveNoteToSupabase(baslik, ders, konu, aciklama, erisim, fiyat) {
  if (!window.sb) return null;
  var res = await window.sb.auth.getUser();
  var user = res.data.user;
  if (!user) return null;

  var profil = await window.sb
    .from('profiles')
    .select('first_name, last_name')
    .eq('id', user.id)
    .single();
  var ad = profil.data
    ? (profil.data.first_name || '') + ' ' + (profil.data.last_name || '')
    : user.email;

  // Dosyayı Supabase Storage'a yükle
  var storagePath = null;
  if (uploadState.dosyaBlob && uploadState.dosyaAd) {
    try {
      var safeName = uploadState.dosyaAd
        .replace(/\s+/g, '_')
        .replace(/[çÇ]/g, 'c').replace(/[ğĞ]/g, 'g').replace(/[ıİ]/g, 'i')
        .replace(/[öÖ]/g, 'o').replace(/[şŞ]/g, 's').replace(/[üÜ]/g, 'u')
        .replace(/[^a-zA-Z0-9._-]/g, '_');
      var path = user.id + '/' + Date.now() + '_' + safeName;
      var { data: upData, error: upErr } = await window.sb.storage
        .from('notes')
        .upload(path, uploadState.dosyaBlob, {
          contentType: uploadState.dosyaTip || 'application/octet-stream',
          upsert: false
        });
      if (!upErr && upData) storagePath = upData.path;
    } catch(e) { console.warn('Storage yükleme hatası:', e); }
  }

  var { data, error } = await window.sb
    .from('notes')
    .insert({
      user_id:       user.id,
      uploader_id:   user.id,
      uploader_name: ad.trim(),
      title:         baslik,
      course:        ders,
      description:   konu ? (aciklama ? konu + '\n' + aciklama : konu) : aciklama,
      access_type:   erisim,
      is_free:       erisim === 'free',
      price:         fiyat || 0,
      status:        'pending',
      storage_path:  storagePath
    })
    .select()
    .single();

  if (error) { console.error('Note kayıt hatası:', error.message); return null; }
  return data;
}


// ─── SEKME GEÇİŞİ ────────────────────────────────────────────
function uploadSekme(btn, sekmeId) {
  document.querySelectorAll('.buddy-tab').forEach(function (b) { b.classList.remove('aktif'); });
  btn.classList.add('aktif');
  document.getElementById('sekme-yukle').style.display    = sekmeId === 'sekme-yukle'    ? '' : 'none';
  document.getElementById('sekme-notlarim').style.display = sekmeId === 'sekme-notlarim' ? '' : 'none';
  if (sekmeId === 'sekme-notlarim') {
    loadNotlarimFromDB(); // Supabase'den çeker, içten render eder
  }
}


// ─── NOTLARIM FİLTRE ─────────────────────────────────────────
function filterNotlarim(btn, filtre) {
  btn.closest('.filter-pills').querySelectorAll('.pill').forEach(function (p) { p.classList.remove('active'); });
  btn.classList.add('active');
  notlarimFiltre = filtre;
  renderNotlarimKartlar();
}


// ─── NOTLARIM KARTLARI ───────────────────────────────────────
function renderNotlarimKartlar() {
  var liste = document.getElementById('notlarim-liste');
  var bos   = document.getElementById('notlarim-bos');
  if (!liste) return;

  var lang    = getLang();
  var sayilar = { yayin: 0, bekliyor: 0, reddedildi: 0 };
  notVerisi.forEach(function (n) {
    if (sayilar[n.durum] !== undefined) sayilar[n.durum]++;
  });
  var toplam = notVerisi.length;

  var ids = { hepsi: 'pill-sayi-hepsi', yayin: 'pill-sayi-yayin',
              bekliyor: 'pill-sayi-bekliyor', reddedildi: 'pill-sayi-reddedildi' };
  Object.keys(ids).forEach(function (k) {
    var el = document.getElementById(ids[k]);
    if (el) el.textContent = k === 'hepsi' ? toplam : sayilar[k];
  });
  var elTab = document.getElementById('notlarim-toplam-sayi');
  if (elTab) elTab.textContent = toplam;

  var filtreli = notlarimFiltre === 'hepsi'
    ? notVerisi
    : notVerisi.filter(function (n) { return n.durum === notlarimFiltre; });

  if (!filtreli.length) {
    liste.innerHTML = '';
    if (bos) { bos.style.display = ''; if (typeof setLang === 'function') setLang(lang); }
    return;
  }
  if (bos) bos.style.display = 'none';

  liste.innerHTML = filtreli.map(function (n) {
    var baslik = lang === 'en' && n.baslikEN ? n.baslikEN : n.baslik;
    var tarih  = lang === 'en' && n.tarihEN  ? n.tarihEN  : n.tarihTR;
    var sayfa  = lang === 'en' && n.sayfaEN  ? n.sayfaEN  : (n.sayfaTR || '');

    var badge = '';
    if (n.durum === 'yayin')      badge = '<span class="badge-yayin">\u2705 '     + (lang === 'en' ? 'Approved' : 'Onayland\u0131')    + '</span>';
    if (n.durum === 'bekliyor')   badge = '<span class="badge-bekliyor">\uD83D\uDD50 '  + (lang === 'en' ? 'Pending'   : 'Bekliyor')   + '</span>';
    if (n.durum === 'reddedildi') badge = '<span class="badge-durum-red">\u274C ' + (lang === 'en' ? 'Rejected'  : 'Reddedildi') + '</span>';

    var extraHTML = '';
    var redHTML = '';
    if (n.durum === 'yayin') {
      var goruntuleBtn = n.storagePath
        ? '<button onclick="notGoruntule(\'' + n.storagePath + '\')" style="margin-top:6px;padding:5px 12px;background:var(--blue);color:#fff;border:none;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600">📄 ' + (lang === 'en' ? 'View File' : 'Dosyayı Görüntüle') + '</button>'
        : '';
      extraHTML = '<div style="margin-top:8px;padding:6px 10px;border-radius:6px;background:#dcfce7;color:#15803d;font-size:11px">✅ ' +
        (lang === 'en' ? 'Approved by admin. Visible to all students.' : 'Admin tarafından onaylandı. Tüm öğrenciler görebilir.') + '</div>' +
        goruntuleBtn;
    }
    if (n.durum === 'bekliyor') {
      extraHTML = '<button onclick="notSil(\'' + n.id + '\')" style="margin-top:8px;padding:5px 12px;background:transparent;color:var(--red);border:1.5px solid var(--red);border-radius:6px;cursor:pointer;font-size:12px;font-weight:600">🗑 ' +
        (lang === 'en' ? 'Delete Request' : 'Notu Sil') + '</button>';
    }
    if (n.durum === 'reddedildi' && (n.redTR || n.redEN)) {
      var redMetin = lang === 'en' && n.redEN ? n.redEN : n.redTR;
      redHTML = '<div class="notlarim-red-aciklama">⚠️ ' + redMetin + '</div>';
    }
    return (
      '<div class="notlarim-kart ' + n.durum + '">' +
        '<div class="notlarim-kart-alt">' +
          '<span class="badge badge-blue">' + n.ders + '</span>' + badge +
        '</div>' +
        '<div class="notlarim-kart-baslik">' + baslik + '</div>' +
        '<div class="notlarim-kart-meta">' +
          '<span>📄 ' + sayfa + '</span><span>🕐 ' + tarih + '</span>' +
        '</div>' +
        redHTML + extraHTML +
      '</div>'
    );
  }).join('');
}


// ─── NOT SİL (öğrenci - bekliyor durumu) ───────────────────
async function notSil(noteId) {
  if (!noteId || !window.sb) return;
  var onay = confirm(t('Bu notu silmek istediğinize emin misiniz? Bu işlem geri alınamaz.', 'Are you sure you want to delete this note? This cannot be undone.'));
  if (!onay) return;
  try {
    // Önce storage_path'i al
    var { data: notData } = await window.sb.from('notes').select('storage_path').eq('id', noteId).single();
    // DB'den sil
    var { error } = await window.sb.from('notes').delete().eq('id', noteId);
    if (error) { alert(t('Silinemedi: ', 'Could not delete: ') + error.message); return; }
    // Storage'dan da sil
    if (notData && notData.storage_path) {
      await window.sb.storage.from('notes').remove([notData.storage_path]);
    }
    loadNotlarimFromDB();
  } catch(e) {
    alert(t('Bir hata oluştu.', 'An error occurred.'));
  }
}

// ─── DOSYA GÖRÜNTÜLE (öğrenci - notlarım) ───────────────────
async function notGoruntule(storagePath) {
  if (!storagePath || !window.sb) {
    alert(t('Dosya bulunamadı.', 'File not found.'));
    return;
  }
  var { data } = window.sb.storage.from('notes').getPublicUrl(storagePath);
  if (!data || !data.publicUrl) {
    alert(t('Dosya açılamadı.', 'Could not open file.'));
    return;
  }
  var fileName = storagePath.split('/').pop() || 'dosya';
  var isOffice = /\.(doc|docx|ppt|pptx|xls|xlsx)$/i.test(fileName);
  if (isOffice) {
    var viewerUrl = 'https://docs.google.com/gview?url=' + encodeURIComponent(data.publicUrl) + '&embedded=true';
    window.open(viewerUrl, '_blank');
  } else {
    window.open(data.publicUrl, '_blank');
  }
}


// ─── TEKRAR YÜKLE ────────────────────────────────────────────
function tekrarYukle(baslik) {
  var tabs = document.querySelectorAll('.buddy-tab');
  if (tabs[0]) uploadSekme(tabs[0], 'sekme-yukle');
  var inp = document.getElementById('not-baslik');
  if (inp) { inp.value = baslik; inp.focus(); }
}


// ─── DRAG & DROP ─────────────────────────────────────────────
function uploadDragOver(e) {
  e.preventDefault();
  var z = document.getElementById('upload-drop-zone');
  if (z) z.classList.add('drag-over');
}

function uploadDragLeave() {
  var z = document.getElementById('upload-drop-zone');
  if (z) z.classList.remove('drag-over');
}

function uploadDrop(e) {
  e.preventDefault();
  var z = document.getElementById('upload-drop-zone');
  if (z) z.classList.remove('drag-over');
  if (e.dataTransfer.files.length > 0) handleUploadFile(e.dataTransfer.files[0]);
}

function triggerFileInput() {
  var inp = document.getElementById('upload-file-input');
  if (inp) inp.click();
}

function onFileInputChange(input) {
  if (input.files.length > 0) handleUploadFile(input.files[0]);
}

function handleUploadFile(file) {
  var izinli = ['.pdf', '.jpg', '.jpeg', '.png', '.doc', '.docx', '.ppt', '.pptx'];
  if (!izinli.some(function (e) { return file.name.toLowerCase().endsWith(e); })) {
    showUploadMsg('❌ ' + t('Sadece PDF, görsel (JPG, PNG) veya Office dosyası (DOC, DOCX, PPT, PPTX) yükleyebilirsiniz.',
      'Only PDF, image (JPG, PNG) or Office files (DOC, DOCX, PPT, PPTX) are allowed.'), 'error');
    return;
  }
  if (file.size > 50 * 1024 * 1024) {
    showUploadMsg('❌ ' + t("Dosya 50MB'dan büyük olamaz.", 'File cannot exceed 50MB.'), 'error');
    return;
  }
  uploadState.dosya      = file;
  uploadState.dosyaBlob  = file;
  // Base64 olarak oku (admin önizleme için)
  uploadState.dosyaBase64 = null;
  uploadState.dosyaTip    = file.type;
  uploadState.dosyaAd     = file.name;
  if (file.size < 4 * 1024 * 1024) { // 4MB altı → localStorage'a sığar
    var reader = new FileReader();
    reader.onload = function(e) { uploadState.dosyaBase64 = e.target.result; };
    reader.readAsDataURL(file);
  }
  var icon    = file.type === 'application/pdf' ? '📄' : '🖼️';
  var boyut   = file.size > 1048576
    ? (file.size / 1048576).toFixed(1) + ' MB'
    : (file.size / 1024).toFixed(0) + ' KB';
  var z = document.getElementById('upload-drop-zone');
  if (z) {
    z.innerHTML =
      '<div style="text-align:center;padding:10px">' +
        '<div style="font-size:32px;margin-bottom:8px">' + icon + '</div>' +
        '<div style="font-weight:600;font-size:13px;color:var(--text);word-break:break-all">' + file.name + '</div>' +
        '<div style="font-size:12px;color:var(--muted);margin-top:4px">' + boyut + '</div>' +
        '<button onclick="temizleDosya(event)" style="margin-top:10px;font-size:12px;' +
          'color:var(--red);background:none;border:none;cursor:pointer">✕ ' +
          t('Kaldır', 'Remove') + '</button>' +
      '</div>';
  }
}

function temizleDosya(e) {
  e.stopPropagation();
  uploadState.dosya      = null;
  uploadState.dosyaBlob  = null;
  uploadState.dosyaBase64 = null;
  uploadState.dosyaTip   = '';
  uploadState.dosyaAd    = '';
  var inp = document.getElementById('upload-file-input');
  if (inp) inp.value = '';
  renderDropZone();
}

function renderDropZone() {
  var z = document.getElementById('upload-drop-zone');
  if (!z) return;
  z.innerHTML =
    '<div style="color:var(--muted)">' +
      '<div style="font-size:32px;margin-bottom:8px">📄</div>' +
      '<div style="font-weight:600;font-size:13px;margin-bottom:4px">' +
        '<span class="tr">PDF veya Görsel</span><span class="en">PDF or Image</span>' +
      '</div>' +
      '<div style="font-size:12px;margin-bottom:12px">max. 50MB</div>' +
      '<button class="btn-outline" onclick="event.stopPropagation();triggerFileInput()" ' +
        'style="font-size:12px;padding:6px 14px">' +
        '<span class="tr">Dosya Seç</span><span class="en">Choose File</span>' +
      '</button>' +
    '</div>';
  if (typeof setLang === 'function') setLang(getLang());
}


// ─── ERİŞİM TİPİ ─────────────────────────────────────────────
function secErisim(tip) {
  uploadState.erisimTipi = tip;
  var free = document.getElementById('erisim-free');
  var paid = document.getElementById('erisim-paid');
  var opts = document.getElementById('paid-options');
  if (tip === 'free') {
    if (free) { free.style.border = '2px solid var(--blue)';     free.classList.add('secili-kart'); }
    if (paid) { paid.style.border = '1.5px solid var(--border)'; paid.classList.remove('secili-kart'); }
    if (opts)   opts.style.display = 'none';
  } else {
    if (paid) { paid.style.border = '2px solid var(--blue)';     paid.classList.add('secili-kart'); }
    if (free) { free.style.border = '1.5px solid var(--border)'; free.classList.remove('secili-kart'); }
    if (opts)   opts.style.display = 'block';
  }
}

function secFiyatTipi(tip, el) {
  uploadState.fiyatTipi = tip;
  document.querySelectorAll('.fiyat-tipi-btn').forEach(function (b) {
    b.style.border = '1.5px solid var(--border)'; b.style.fontWeight = '500';
    b.classList.remove('secili-kart');
  });
  el.style.border = '2px solid var(--blue)'; el.style.fontWeight = '700';
  el.classList.add('secili-kart');
  var wrap = document.getElementById('fiyat-input-wrap');
  if (wrap) wrap.style.display = tip === 'satin' ? 'block' : 'none';
}


// ─── VALİDASYON ──────────────────────────────────────────────
function validateForm() {
  var baslik = document.getElementById('not-baslik');
  var ders   = document.getElementById('not-ders');
  var errors = [];
  if (!baslik || !baslik.value.trim()) {
    errors.push(t('Not başlığı zorunludur.', 'Note title is required.'));
    if (baslik) baslik.style.borderColor = 'var(--red)';
  } else { if (baslik) baslik.style.borderColor = ''; }
  if (!ders || !ders.value) {
    errors.push(t('Ders seçimi zorunludur.', 'Course selection is required.'));
    if (ders) ders.style.borderColor = 'var(--red)';
  } else { if (ders) ders.style.borderColor = ''; }
  if (!uploadState.dosya) {
    errors.push(t('Dosya yüklenmesi zorunludur.', 'A file is required.'));
    showUploadMsg('❌ ' + t('Lütfen bir dosya seçin.', 'Please select a file.'), 'error');
  }
  if (uploadState.erisimTipi === 'paid' && uploadState.fiyatTipi === 'satin') {
    var fiyat = document.getElementById('not-fiyat');
    if (!fiyat || !fiyat.value || parseFloat(fiyat.value) <= 0) {
      errors.push(t('Geçerli bir fiyat girin.', 'Enter a valid price.'));
      if (fiyat) fiyat.style.borderColor = 'var(--red)';
    } else { if (fiyat) fiyat.style.borderColor = ''; }
  }
  return errors;
}


// ─── TASLAK ──────────────────────────────────────────────────
function taslakKaydet() {
  var baslik = document.getElementById('not-baslik');
  if (!baslik || !baslik.value.trim()) {
    showUploadMsg('⚠️ ' + t('Taslak için en az bir başlık girin.',
      'Enter at least a title for the draft.'), 'warn');
    return;
  }
  showUploadMsg('✅ ' + t('Taslak kaydedildi!', 'Draft saved!'), 'success');
}


// ─── YÜKLE & GÖNDER ──────────────────────────────────────────
async function yukleveGonder() {
  var errors = validateForm();
  if (errors.length > 0) { showUploadMsg('❌ ' + errors[0], 'error'); return; }

  var btn = document.getElementById('yukle-btn');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ ' + t('Yükleniyor...', 'Uploading...'); }

  var baslik   = document.getElementById('not-baslik').value.trim();
  var dersSelect = document.getElementById('not-ders');
  var ders = dersSelect ? dersSelect.value : '';
  if (ders === 'diger') {
    var digerEl = document.getElementById('not-ders-diger');
    ders = digerEl ? digerEl.value.trim() : '';
    if (!ders) {
      if (digerEl) { digerEl.style.borderColor = '#c8102e'; digerEl.focus(); }
      if (btn) { btn.disabled = false; btn.innerHTML = '📤 <span class="tr">Yükle ve Onaya Gönder</span><span class="en">Upload &amp; Submit</span>'; }
      return;
    }
    if (digerEl) digerEl.style.borderColor = '';
  }
  var konu     = (document.getElementById('not-konu') || {}).value || '';
  var aciklama = (document.getElementById('not-aciklama') || {}).value || '';
  var fiyat    = uploadState.erisimTipi === 'paid' && uploadState.fiyatTipi === 'satin'
    ? parseFloat((document.getElementById('not-fiyat') || {}).value || 0) : 0;

  // Supabase'e kaydet (her durumda — ücretli/ücretsiz fark etmez)
  var savedNote = await saveNoteToSupabase(
    baslik, ders, konu, aciklama, uploadState.erisimTipi, fiyat
  );

  // Ortak ID
  var ortakId = savedNote && savedNote.id ? savedNote.id : ('note-' + Date.now());
  var yukleyenAd = localStorage.getItem('userName') || '';

  // Local listeye ekle
  notVerisi.unshift({
    id:       ortakId,
    baslik:   baslik, baslikEN: baslik,
    ders:     ders,
    tarihTR:  new Date().toLocaleDateString('tr-TR'),
    tarihEN:  new Date().toLocaleDateString('tr-TR'),
    durum:    'bekliyor',
    sayfaTR:  '—', sayfaEN: '—'
  });

  // Öğrenci kendi notlarını localStorage'a kaydet
  try {
    var ogrNotlar = JSON.parse(localStorage.getItem('aunest_ogrenci_notlar') || '[]');
    ogrNotlar.unshift({
      id: ortakId, baslik: baslik, ders: ders,
      yukleyen: yukleyenAd,
      yukleyenEmail: localStorage.getItem('userEmail') || '',
      tarih: new Date().toLocaleDateString('tr-TR'),
      durum: 'bekliyor'
    });
    localStorage.setItem('aunest_ogrenci_notlar', JSON.stringify(ogrNotlar));
  } catch(e) {}

  // Admin'e localStorage ile bildir
  try {
    var adminBekleyen = JSON.parse(localStorage.getItem('aunest_admin_bekleyen_notlar') || '[]');
    adminBekleyen.unshift({
      id: ortakId, baslik: baslik, ders: ders,
      yukleyen: yukleyenAd,
      tarih: new Date().toLocaleDateString('tr-TR'),
      erisim: uploadState.erisimTipi === 'paid' ? 'paid' : 'free',
      fiyat: fiyat || 0,
      konu: konu,
      aciklama: aciklama,
      dosyaBase64: uploadState.dosyaBase64 || null,
      dosyaTip:    uploadState.dosyaTip || '',
      dosyaAd:     uploadState.dosyaAd || ''
    });
    localStorage.setItem('aunest_admin_bekleyen_notlar', JSON.stringify(adminBekleyen));
  } catch(e) {}

  showUploadMsg('✅ ' + t(
    'Notunuz gönderildi! Admin onayından sonra yayınlanacak.',
    'Your note was submitted! It will be published after admin review.'
  ), 'success');

  if (btn) {
    btn.disabled = false;
    btn.innerHTML = '📤 <span class="tr">Yükle ve Onaya Gönder</span>' +
                    '<span class="en">Upload &amp; Submit</span>';
    if (typeof setLang === 'function') setLang(getLang());
  }

  setTimeout(function () {
    resetForm();
    var tabs = document.querySelectorAll('.buddy-tab');
    if (tabs[1]) uploadSekme(tabs[1], 'sekme-notlarim');
  }, 1800);
}

function resetForm() {
  ['not-baslik', 'not-konu', 'not-aciklama', 'not-fiyat'].forEach(function (id) {
    var el = document.getElementById(id); if (el) el.value = '';
  });
  var ders = document.getElementById('not-ders'); if (ders) ders.value = '';
  uploadState.dosya = null;
  var inp = document.getElementById('upload-file-input'); if (inp) inp.value = '';
  renderDropZone();
  uploadState.erisimTipi = 'free';
  secErisim('free');
}


// ─── MESAJ GÖSTERİCİ ─────────────────────────────────────────
function showUploadMsg(msg, type) {
  var el = document.getElementById('upload-msg');
  if (!el) return;
  el.className     = 'upload-msg-' + (type || 'error');
  el.style.display = 'block';
  el.textContent   = msg;
  if (type === 'success') setTimeout(function () { el.style.display = 'none'; }, 4000);
}


// ─── DİL DEĞİŞİNCE ───────────────────────────────────────────
document.addEventListener('langChanged', function () {
  var sekme = document.getElementById('sekme-notlarim');
  if (sekme && sekme.style.display !== 'none') renderNotlarimKartlar();
});


// ─── INIT ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', function () {
  // Ders dropdown "Diğer" toggle
  var dersDD = document.getElementById('not-ders');
  if (dersDD) dersDD.addEventListener('change', function() {
    var w = document.getElementById('not-ders-diger-wrap');
    if (w) w.style.display = this.value === 'diger' ? 'block' : 'none';
  });

  secErisim('free');
  var satinBtn = document.querySelector('.fiyat-tipi-btn');
  if (satinBtn) secFiyatTipi('satin', satinBtn);

  // Sayfa açılınca badge sayısını Supabase'den çek — retry ile
  var _uploadBadgeRetry = 0;
  function _notlarimSayiYukle() {
    if (!window.sb) {
      if (_uploadBadgeRetry++ < 30) setTimeout(_notlarimSayiYukle, 100);
      return;
    }
    window.sb.auth.getUser().then(function(res) {
      if (!res.data || !res.data.user) return;
      window.sb.from('notes')
        .select('id', { count: 'exact', head: true })
        .eq('uploader_id', res.data.user.id)
        .then(function(r) {
          var elTab = document.getElementById('notlarim-toplam-sayi');
          if (elTab) elTab.textContent = r.count || 0;
        });
    });
  }
  _notlarimSayiYukle();
  // Sayfa açılınca notlarım içeriğini de önceden yükle
  loadNotlarimFromDB();
});


// ─── KULLANICI REHBERİ (ONBOARDING) ─────────────────────────────────────────

function baslatUploadTuru() {
  const turTamamlandi = localStorage.getItem('uploadTuruTamamlandi');
  if (turTamamlandi === 'evet' || !window.driver) return;

  const driverObj = window.driver.js.driver({
    showProgress: true,
    animate: true,
    allowClose: true,
    doneBtnText: t('Bitir', 'Done'),
    closeBtnText: t('Kapat', 'Close'),
    nextBtnText: t('İleri', 'Next') + ' ➔',
    prevBtnText: '⬅ ' + t('Geri', 'Back'),
    onDestroyStarted: () => {
      localStorage.setItem('uploadTuruTamamlandi', 'evet');
      driverObj.destroy();
    },
    steps: [
      {
        element: '.buddy-tabs',
        popover: { title: 'Not Yönetimi 📤', description: 'Not yüklemek için "Not Yükle" sekmesini, yüklediğin notları görmek için "Notlarım" sekmesini kullanabilirsin.', side: 'bottom', align: 'start' }
      },
      {
        element: '#sekme-yukle',
        popover: { title: 'Not Yükleme Formu 📝', description: 'Burada not başlığı, ders kodu, açıklama ve fiyat bilgilerini girerek notunu platforma ekleyebilirsin.', side: 'bottom', align: 'center' }
      },
      {
        element: '#dropzone, #drop-area, .drop-zone',
        popover: { title: 'Dosya Yükleme 📁', description: 'PDF formatındaki notunu buraya sürükleyebilir veya tıklayarak bilgisayarından seçebilirsin.', side: 'top', align: 'center' }
      },
      {
        element: '#sekme-notlarim',
        popover: { title: 'Notlarım 📋', description: 'Yüklediğin notların onay durumunu, indirme sayısını ve değerlendirmelerini buradan takip edebilirsin.', side: 'top', align: 'start' }
      },
    ]
  });

  driverObj.drive();
}

window.addEventListener('load', () => {
  setTimeout(baslatUploadTuru, 800);
});

// ─── POLLING: Not durumu değişince yenile (3sn) ─────────────
(function() {
  var _pollRetry = 0;
  var _oncekiDurumlar = {};

  function _notDurumKontrol() {
    if (!window.sb) {
      if (_pollRetry++ < 30) setTimeout(_notDurumKontrol, 100);
      return;
    }
    window.sb.auth.getUser().then(function(res) {
      if (!res.data || !res.data.user) return;
      var userId = res.data.user.id;

      window.sb.from('notes')
        .select('id, status')
        .eq('uploader_id', userId)
        .then(function(r) {
          if (!r.data) return;
          var degisiklikVar = false;
          r.data.forEach(function(n) {
            if (_oncekiDurumlar[n.id] && _oncekiDurumlar[n.id] !== n.status) {
              degisiklikVar = true;
            }
            _oncekiDurumlar[n.id] = n.status;
          });
          if (degisiklikVar) loadNotlarimFromDB();
        });

      // 3 saniyede bir kontrol et
      setTimeout(_notDurumKontrol, 3000);
    });
  }
  _notDurumKontrol();
})();