// ═══════════════════════════════════════════════════════════════
// notes.js — Notlar Sayfası (Herkese Açık)
//
// BAĞIMLILIKLAR: supabase UMD, supabase-client.js, shared.js, notes.js
//
// SUPABASE TABLOSU: notes
//   → status='approved' olan notları çeker
//   → is_free/access_type/price: ücret bilgisi
//   → storage_path: Supabase Storage'daki dosya yolu
//
// AKIŞ:
//   1. onayliNotlariYukle() → Supabase'den approved notlar
//   2. Karta tıklanınca:
//      - Ücretsiz + storage_path var → notOnizle() → public URL ile yeni sekme
//      - Ücretli → odemeModalAc()
//   3. Ödeme tamamlanınca → aunest_satilan_notlar localStorage'a kaydedilir
//      → notOnizle() çağrılır
//
// DİL:
//   getLang() / t() → shared.js'den
//   setLang()       → shared.js'den
// ═══════════════════════════════════════════════════════════════

// ─── STATE ───────────────────────────────────────────────────
var _acilacakNot  = null; // Ödeme akışında bekleyen not
var _notlarCache  = [];   // Yüklenen notlar cache'i (filtre için)
var _aramaMetni   = '';   // Arama metni
var _aktifFiltre  = 'all';

// ─── DİL YARDIMCISI (shared.js yoksa fallback) ───────────────
function getLang() { return localStorage.getItem('lang') || 'tr'; }
function t(tr, en) { return getLang() === 'en' ? en : tr; }


// ═══════════════════════════════════════════════════════════════
// SUPABASE — VERİ
// ═══════════════════════════════════════════════════════════════

// onayliNotlariYukle()
// Supabase'den status='approved' notları çeker ve grid'e render eder.
// Sayfa yüklenince ve filtre değişince çağrılır.
async function onayliNotlariYukle() {
  var grid = document.getElementById('notes-grid');
  if (!grid) return;

  grid.innerHTML =
    '<div style="grid-column:1/-1;text-align:center;padding:48px;color:var(--muted);font-size:14px">' +
    '<div style="font-size:36px;margin-bottom:12px">⏳</div>' +
    '<span class="tr">Notlar yükleniyor...</span><span class="en">Loading notes...</span></div>';

  if (!window.sb) {
    setTimeout(onayliNotlariYukle, 200);
    return;
  }

  // Aktif abonelik var mı kontrol et
  var _hasSubscription = false;
  try {
    var authRes = await window.sb.auth.getUser();
    if (authRes.data.user) {
      var subRes = await window.sb.from('subscriptions')
        .select('id').eq('user_id', authRes.data.user.id).eq('status', 'active').limit(1);
      _hasSubscription = !!(subRes.data && subRes.data.length);
    }
  } catch(e) {}
  window._hasSubscription = _hasSubscription;

  var { data: notlar, error } = await window.sb
    .from('notes')
    .select('id, title, course, description, uploader_name, access_type, is_free, price, storage_path, created_at, note_ratings(rating)')
    .eq('status', 'approved')
    .order('created_at', { ascending: false });

  _notlarCache = notlar || [];
  _renderGrid(_notlarFiltrele(_notlarCache));
}

// _notlarFiltrele(notlar) — Aktif filtreye göre not listesini döndürür
function _notlarFiltrele(notlar) {
  // Önce arama filtresi
  var ara = _aramaMetni.toLowerCase().trim();
  if (ara) {
    notlar = notlar.filter(function(n) {
      return (n.title || '').toLowerCase().includes(ara) ||
             (n.course || '').toLowerCase().includes(ara) ||
             (n.uploader_name || '').toLowerCase().includes(ara) ||
             (n.description || '').toLowerCase().includes(ara);
    });
  }
  // Sonra kategori filtresi
  if (_aktifFiltre === 'all')  return notlar;
  if (_aktifFiltre === 'free') return notlar.filter(function(n) { return n.is_free || n.access_type === 'free'; });
  if (_aktifFiltre === 'diger') return notlar.filter(function(n) {
    var c = (n.course || '').toUpperCase();
    return !c.startsWith('CMPE') && !c.startsWith('ISE') && !c.startsWith('SE');
  });
  return notlar.filter(function(n) { return (n.course || '').toUpperCase().startsWith(_aktifFiltre); });
}


// ═══════════════════════════════════════════════════════════════
// RENDER
// ═══════════════════════════════════════════════════════════════

// _renderGrid(notlar) — Grid'i Supabase verisinden doldurur
function _renderGrid(notlar) {
  var grid = document.getElementById('notes-grid');
  if (!grid) return;

  if (!notlar.length) {
    grid.innerHTML =
      '<div style="grid-column:1/-1;text-align:center;padding:60px 20px;color:var(--muted)">' +
      '<div style="font-size:40px;margin-bottom:12px">📄</div>' +
      '<span class="tr">Henüz onaylanmış not yok.</span>' +
      '<span class="en">No approved notes yet.</span></div>';
    if (typeof setLang === 'function') setLang(getLang());
    return;
  }

  var satilanlar = JSON.parse(localStorage.getItem('aunest_satilan_notlar') || '[]');

  // Ders → badge rengi
  var dersRenk = { 'CMPE':'badge-blue', 'ISE':'badge-purple', 'SE':'badge-green', 'EE':'badge-orange' };
  function _dersRenk(course) {
    var dept = (course||'').split(' ')[0].toUpperCase();
    if (dept.startsWith('CMPE')) return 'badge-blue';    // #1f91dc
    if (dept.startsWith('ISE'))  return 'badge-purple';  // #7c3aed
    if (dept.startsWith('SE'))   return 'badge-green';   // #ffa500
    if (dept.length >= 8)        return 'badge-pink';    // #c84153 (uzun: Prompt Engineering vb)
    if (dept.length > 0)         return 'badge-orange';  // #098765 (CHE, PHYS vb kısa kodlar)
    return 'badge-pink';
  }

  grid.innerHTML = '';
  notlar.forEach(function(n) {
    var isFree    = n.is_free || n.access_type === 'free';
    var satinAlindi = satilanlar.indexOf(n.id) >= 0;
    var erisim    = isFree || satinAlindi || window._hasSubscription;
    var deptKey   = (n.course || '').split(' ')[0];
    var badgeClass= _dersRenk(n.course);
    var tarih     = n.created_at ? new Date(n.created_at).toLocaleDateString('tr-TR') : '—';

    var fiyatBadge = isFree
      ? '<span class="badge badge-green">' + t('Ücretsiz','Free') + '</span>'
      : satinAlindi
        ? '<span class="badge badge-green">✅ ' + t('Satın Alındı','Purchased') + '</span>'
        : '<span class="badge badge-orange">' + (n.price||0) + ' ₺</span>';

    var altBilgi = '';
    if (erisim && n.storage_path)
      altBilgi = '<span style="font-size:11px;color:var(--blue);font-weight:600">📄 ' + t('Görüntüle','View') + '</span>';
    else if (erisim && !n.storage_path)
      altBilgi = '<span style="font-size:11px;color:var(--muted)">—</span>';
    else
      altBilgi = '<span style="font-size:11px;color:var(--orange);font-weight:600">🔒 ' + t('Satın Al','Purchase') + '</span>';

    // Ortalama puan hesapla
    var ratings = (n.note_ratings || []);
    var ortPuan = ratings.length ? (ratings.reduce(function(s,r){return s+r.rating;},0)/ratings.length).toFixed(1) : null;
    var puanGoster = ortPuan ? '<span style="font-size:11px;color:#f59e0b;font-weight:600">⭐ ' + ortPuan + ' <span style="color:var(--muted)">(' + ratings.length + ')</span></span>' : '';

    // Yorumlar butonu herkes görebilir, puan sadece erişimi olanlara
    var yorumBtn = '<button data-nid="' + n.id + '" data-ntitle="' + (n.title||'').replace(/"/g,'&quot;') + '" onclick="event.stopPropagation();var b=this;yorumModalAc(b.dataset.nid,b.dataset.ntitle)" style="background:none;border:1px solid var(--border);border-radius:6px;padding:2px 7px;font-size:11px;cursor:pointer;color:var(--muted)">💬</button>';
    var puanBtn = erisim
      ? '<button data-nid="' + n.id + '" data-ntitle="' + (n.title||'').replace(/"/g,'&quot;') + '" onclick="event.stopPropagation();var b=this;ratingModalAc(b.dataset.nid,b.dataset.ntitle)" style="background:none;border:1px solid var(--border);border-radius:6px;padding:2px 7px;font-size:11px;cursor:pointer;color:#f59e0b">⭐ ' + t('Puan','Rate') + '</button>'
      : '';

    var card = document.createElement('div');
    card.className = 'note-card';
    card.id = 'note-pub-' + n.id;
    card.style.cursor = 'pointer';
    card.innerHTML =
      '<div style="display:flex;justify-content:space-between;margin-bottom:7px">' +
        '<span class="badge ' + badgeClass + '">' + (n.course || '—') + '</span>' +
        fiyatBadge +
      '</div>' +
      '<div style="font-weight:700;font-size:13.5px;margin-bottom:3px">' + (n.title || '—') + '</div>' +
      '<div style="font-size:12px;color:var(--muted);margin-bottom:4px;display:flex;gap:8px;align-items:center">' + (n.uploader_name || '') + (puanGoster ? ' · ' + puanGoster : '') + '</div>' +
      (n.description
        ? '<div style="font-size:11px;color:var(--muted);margin-bottom:6px;line-height:1.4">' +
            n.description.substring(0,80) + (n.description.length>80?'…':'') +
          '</div>'
        : '') +
      '<div style="display:flex;justify-content:space-between;align-items:center;' +
           'margin-top:auto;padding-top:8px;border-top:1px solid var(--border)">' +
        '<span style="font-size:11px;color:var(--muted)">' + tarih + '</span>' +
        '<div style="display:flex;gap:6px;align-items:center">' + yorumBtn + (puanBtn ? puanBtn + ' ' : '') + altBilgi + '</div>' +
      '</div>';

    // Tıklama
    (function(not, erisimVar) {
      card.onclick = function() {
        if (erisimVar) notOnizle(not);
        else           odemeModalAc(not);
      };
    })(n, erisim);

    grid.appendChild(card);
  });
}



// ═══════════════════════════════════════════════════════════════
// ARAMA
// ═══════════════════════════════════════════════════════════════
function searchNotes(input) {
  _aramaMetni = input.value || '';
  _renderGrid(_notlarFiltrele(_notlarCache));
}

// ═══════════════════════════════════════════════════════════════
// FİLTRE
// ═══════════════════════════════════════════════════════════════

// filterNotes(btn) — Pill butonlarından çağrılır
// pill'in textContent'i filtre anahtarı olarak kullanılır
// filterPill — HTML'deki onclick="filterPill(this)" için alias
function filterPill(btn) { filterNotes(btn); }

function filterNotes(btn) {
  document.querySelectorAll('.filter-pills .pill').forEach(function(p) { p.classList.remove('active'); });
  btn.classList.add('active');

  var text = btn.textContent.trim().toUpperCase();
  if (text === 'TÜMÜ' || text === 'ALL')             _aktifFiltre = 'all';
  else if (text === 'ÜCRETSİZ' || text === 'FREE')  _aktifFiltre = 'free';
  else if (text === 'DİĞER' || text === 'OTHER')     _aktifFiltre = 'diger';
  else _aktifFiltre = text; // CMPE, ISE, SE

  _renderGrid(_notlarFiltrele(_notlarCache));
}


// ═══════════════════════════════════════════════════════════════
// DOSYA ÖNİZLEME
// ═══════════════════════════════════════════════════════════════

// notOnizle(not)
// storage_path varsa Supabase Storage public URL'ini açar.
// storage_path yoksa bilgi mesajı gösterir.
function notOnizle(not) {
  if (!not.storage_path) {
    alert(t('Dosya önizlemesi mevcut değil.', 'File preview not available.'));
    return;
  }
  if (!window.sb) return;
  var { data } = window.sb.storage.from('notes').getPublicUrl(not.storage_path);
  if (!data || !data.publicUrl) return;
  var fileName = not.storage_path.split('/').pop() || 'dosya';
  var isOffice = /\.(doc|docx|ppt|pptx|xls|xlsx)$/i.test(fileName);
  if (isOffice) {
    window.open('https://docs.google.com/gview?url=' + encodeURIComponent(data.publicUrl) + '&embedded=true', '_blank');
  } else {
    window.open(data.publicUrl, '_blank');
  }
}


// ═══════════════════════════════════════════════════════════════
// ÖDEME MODAL
// ═══════════════════════════════════════════════════════════════

// odemeModalAc(not) — Ücretli not için ödeme formunu açar
function odemeModalAc(not) {
  _acilacakNot = not;
  var elBaslik = document.getElementById('odeme-not-baslik');
  var elDers   = document.getElementById('odeme-not-ders');
  var elFiyat  = document.getElementById('odeme-not-fiyat');
  if (elBaslik) elBaslik.textContent = not.title  || '';
  if (elDers)   elDers.textContent   = not.course || '';
  if (elFiyat)  elFiyat.textContent  = (not.price || 0) + ' ₺';

  ['odeme-kart-no','odeme-kart-tarih','odeme-kart-cvv'].forEach(function(id) {
    var el = document.getElementById(id); if (el) { el.value = ''; el.style.borderColor = ''; }
  });

  var btn = document.getElementById('odeme-not-btn');
  if (btn) btn.onclick = odemeTamamla;
  document.getElementById('odeme-not-modal').classList.add('show');
}

// odemeTamamla() — Kart validasyonu + satın alma simülasyonu
function odemeTamamla() {
  var kartNo = (document.getElementById('odeme-kart-no') || {}).value || '';
  var tarih  = (document.getElementById('odeme-kart-tarih') || {}).value || '';
  var cvv    = (document.getElementById('odeme-kart-cvv') || {}).value || '';

  kartNo = kartNo.replace(/\s/g, '');
  if (kartNo.length < 16) { _odemeHata('odeme-kart-no'); return; }
  if (tarih.trim().length < 4) { _odemeHata('odeme-kart-tarih'); return; }
  if (cvv.trim().length < 3)   { _odemeHata('odeme-kart-cvv');   return; }

  // Border temizle
  ['odeme-kart-no','odeme-kart-tarih','odeme-kart-cvv'].forEach(function(id) {
    var el = document.getElementById(id); if (el) el.style.borderColor = '';
  });

  var btn = document.getElementById('odeme-not-btn');
  var eski = btn ? btn.innerHTML : '';
  if (btn) { btn.innerHTML = '⏳ ' + t('İşleniyor...','Processing...'); btn.disabled = true; }

  setTimeout(function() {
    if (btn) { btn.innerHTML = eski; btn.disabled = false; }
    document.getElementById('odeme-not-modal').classList.remove('show');

    // Satın alınanlar listesine ekle
    if (_acilacakNot) {
      try {
        var list = JSON.parse(localStorage.getItem('aunest_satilan_notlar') || '[]');
        if (list.indexOf(_acilacakNot.id) < 0) list.push(_acilacakNot.id);
        localStorage.setItem('aunest_satilan_notlar', JSON.stringify(list));
      } catch(e) {}

      // Supabase purchases tablosuna yaz
      if (window.sb) {
        var _notId = _acilacakNot.id;
        var _notFiyat = _acilacakNot.price || 0;
        window.sb.auth.getUser().then(function(res) {
          if (!res.data.user) return;
          window.sb.from('purchases').insert({
            user_id:    res.data.user.id,
            note_id:    _notId,
            amount:     _notFiyat,
            created_at: new Date().toISOString()
          }).then(function(r) {
            if (r.error) console.error('purchase kayıt hatası:', r.error);
          });
        });
      }
    }

    // Başarılı modal
    var mesajEl = document.getElementById('odeme-basarili-mesaj');
    if (mesajEl && _acilacakNot) {
      mesajEl.innerHTML = '<strong>' + _acilacakNot.title + '</strong><br>' +
        t('notuna erişiminiz açıldı!', 'note access granted!');
    }
    var basariModal = document.getElementById('odeme-basarili-modal');
    if (basariModal) basariModal.classList.add('show');

    // Kartı güncelle
    if (_acilacakNot) {
      var cardEl = document.getElementById('note-pub-' + _acilacakNot.id);
      if (cardEl) {
        var lockEl = cardEl.querySelector('[style*="color:var(--orange)"]');
        if (lockEl) lockEl.innerHTML = '📄 ' + t('Görüntüle','View');
        var n = _acilacakNot;
        cardEl.onclick = function() { notOnizle(n); };
      }
    }

    // Dosyayı aç
    if (_acilacakNot) notOnizle(_acilacakNot);
    _acilacakNot = null;
  }, 1800);
}

function _odemeHata(id) {
  var el = document.getElementById(id);
  if (el) { el.style.borderColor = '#c8102e'; el.focus(); }
}



// ═══════════════════════════════════════════════════════════════
// PUANLAMA & YORUM
// ═══════════════════════════════════════════════════════════════

var _seciliNoteId   = null;
var _seciliNotTitle = '';
var _seciliYildiz   = 0;


function yorumModalAc(noteId, title) {
  _seciliNoteId   = noteId;
  _seciliNotTitle = title;
  var el = document.getElementById('rating-not-baslik');
  if (el) el.textContent = title;
  // Yıldız ve yorum alanını gizle, sadece yorumları göster
  var starEl = document.getElementById('star-container');
  var commentEl = document.getElementById('rating-comment');
  var sendBtn = document.querySelector('#rating-modal button[onclick="puanGonder()"]');
  if (starEl) starEl.style.display = 'none';
  if (commentEl) commentEl.style.display = 'none';
  if (sendBtn) sendBtn.style.display = 'none';
  // Başlığı değiştir
  var baslik = document.querySelector('#rating-modal .modal-box > div:first-child div');
  if (baslik) baslik.innerHTML = '💬 <span class="tr">Değerlendirmeler</span><span class="en">Reviews</span>';
  yorumlariYukle(noteId);
  var modal = document.getElementById('rating-modal');
  if (modal) modal.style.display = 'flex';
}

function ratingModalAc(noteId, title) {
  _seciliNoteId   = noteId;
  _seciliNotTitle = title;
  _seciliYildiz   = 0;
  var el = document.getElementById('rating-not-baslik');
  if (el) el.textContent = title;
  // Gizlenmiş elemanları geri getir
  var starEl2 = document.getElementById('star-container');
  var commentEl2 = document.getElementById('rating-comment');
  var sendBtn2 = document.querySelector('#rating-modal button[onclick="puanGonder()"]');
  if (starEl2) starEl2.style.display = '';
  if (commentEl2) commentEl2.style.display = '';
  if (sendBtn2) sendBtn2.style.display = '';
  var baslik2 = document.querySelector('#rating-modal .modal-box > div:first-child div');
  if (baslik2) baslik2.innerHTML = '⭐ <span class="tr">Not Puanla</span><span class="en">Rate Note</span>';
  // Yıldızları sıfırla
  document.querySelectorAll('#star-container .star').forEach(function(s) { s.textContent = '☆'; });
  // Yorum alanını temizle
  var yorum = document.getElementById('rating-comment');
  if (yorum) yorum.value = '';
  // Mesajı gizle
  var msg = document.getElementById('rating-msg');
  if (msg) { msg.style.display = 'none'; msg.textContent = ''; }
  // Mevcut yorumları yükle
  yorumlariYukle(noteId);
  // Modalı göster
  var modal = document.getElementById('rating-modal');
  if (modal) modal.style.display = 'flex';
}

function ratingModalKapat() {
  var modal = document.getElementById('rating-modal');
  if (modal) modal.style.display = 'none';
  _seciliNoteId = null;
  _seciliYildiz = 0;
}

function starSec(val) {
  _seciliYildiz = val;
  document.querySelectorAll('#star-container .star').forEach(function(s) {
    s.textContent = parseInt(s.dataset.val) <= val ? '⭐' : '☆';
    s.style.transform = parseInt(s.dataset.val) <= val ? 'scale(1.2)' : 'scale(1)';
  });
}

async function puanGonder() {
  if (!window._statusKontrol('yorum')) return;
  if (!_seciliNoteId) return;
  if (_seciliYildiz === 0) {
    var msg = document.getElementById('rating-msg');
    if (msg) { msg.textContent = 'Lütfen bir yıldız seçin.'; msg.style.display = 'block'; msg.style.background = '#FEF3C7'; msg.style.color = '#92400E'; }
    return;
  }
  if (!window.sb) return;

  var res = await window.sb.auth.getUser();
  if (!res.data.user) {
    var msg = document.getElementById('rating-msg');
    if (msg) { msg.textContent = t('Puan vermek için giriş yapmalısınız.','Please log in to rate.'); msg.style.display = 'block'; }
    return;
  }

  var yorum = (document.getElementById('rating-comment') || {}).value || '';

  var { error } = await window.sb.from('note_ratings').upsert({
    note_id: _seciliNoteId,
    user_id: res.data.user.id,
    rating:  _seciliYildiz,
    comment: yorum.trim() || null
  }, { onConflict: 'note_id,user_id' });

  var msg = document.getElementById('rating-msg');
  if (error) {
    if (msg) { msg.textContent = 'Hata: ' + error.message; msg.style.display = 'block'; msg.style.background = '#FEE2E2'; msg.style.color = '#991B1B'; }
  } else {
    if (msg) { msg.textContent = t('✅ Puanınız kaydedildi!','✅ Rating saved!'); msg.style.display = 'block'; msg.style.background = '#D1FAE5'; msg.style.color = '#065F46'; }
    yorumlariYukle(_seciliNoteId);
    setTimeout(ratingModalKapat, 1500);
  }
}

async function yorumlariYukle(noteId) {
  var el = document.getElementById('rating-yorumlar');
  if (!el || !window.sb) return;
  el.innerHTML = '<div style="font-size:11px;color:var(--muted);text-align:center">Yükleniyor...</div>';

  var { data } = await window.sb.from('note_ratings')
    .select('rating, comment, created_at, user_id')
    .eq('note_id', noteId)
    .order('created_at', { ascending: false })
    .limit(10);

  // Kullanıcı isimlerini ayrıca çek
  if (data && data.length) {
    var userIds = data.map(function(r) { return r.user_id; }).filter(Boolean);
    if (userIds.length) {
      var { data: profiller } = await window.sb.from('profiles')
        .select('id, first_name, last_name').in('id', userIds);
      var profilMap = {};
      (profiller || []).forEach(function(p) { profilMap[p.id] = p; });
      data.forEach(function(r) { r._profil = profilMap[r.user_id] || null; });
    }
  }

  if (!data || !data.length) {
    el.innerHTML = '<div style="font-size:11px;color:var(--muted);text-align:center;padding:8px">' + t('Henüz yorum yok.','No reviews yet.') + '</div>';
    return;
  }

  // Ortalama puan
  var ort = data.reduce(function(s, r) { return s + r.rating; }, 0) / data.length;
  var yildizlar = '';
  for (var i = 1; i <= 5; i++) yildizlar += i <= Math.round(ort) ? '⭐' : '☆';

  el.innerHTML = '<div style="font-size:12px;font-weight:700;margin-bottom:8px;color:var(--text)">' +
    yildizlar + ' ' + ort.toFixed(1) + ' <span style="color:var(--muted);font-weight:400">(' + data.length + ' değerlendirme)</span></div>';

  data.forEach(function(r) {
    var tarih = new Date(r.created_at).toLocaleDateString('tr-TR');
    var yildiz = '';
    for (var i = 1; i <= 5; i++) yildiz += i <= r.rating ? '⭐' : '☆';
    var adSoyad = r._profil ? ((r._profil.first_name || '') + ' ' + (r._profil.last_name || '')).trim() : '—';
    // Yorum yoksa sadece yıldız + isim göster
    el.innerHTML +=
      '<div style="border-top:1px solid var(--border);padding:8px 0;font-size:12px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px">' +
          '<div style="display:flex;align-items:center;gap:6px">' +
            '<span style="font-weight:600;font-size:12px;color:var(--text)">' + adSoyad + '</span>' +
            '<span>' + yildiz + '</span>' +
          '</div>' +
          '<span style="color:var(--muted);font-size:11px">' + tarih + '</span>' +
        '</div>' +
        (r.comment ? '<div style="color:var(--muted);font-size:12px;margin-top:2px">' + r.comment + '</div>' : '') +
      '</div>';
  });
}


// ═══════════════════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', function() {
  // Home sayfasından gelen arama parametresini uygula
  var urlParams = new URLSearchParams(window.location.search);
  var urlQ = urlParams.get('q');
  if (urlQ) {
    var searchEl = document.getElementById('notes-search');
    if (searchEl) {
      searchEl.value = urlQ;
      // Notlar yüklendikten sonra filtrele
      setTimeout(function() { searchNotes(searchEl); }, 600);
    }
  }

  // shared.js'deki genel filterPill'i notes sayfasında override et
  window.filterPill = function(btn) {
    document.querySelectorAll('.filter-pills .pill').forEach(function(p) { p.classList.remove('active'); });
    if (btn) btn.classList.add('active');
    var filtre = btn ? (btn.getAttribute('data-filter') || '') : 'ALL';
    if (filtre === 'ALL' || filtre === 'TÜMÜ' || !filtre) _aktifFiltre = 'all';
    else if (filtre === 'FREE')  _aktifFiltre = 'free';
    else if (filtre === 'DIGER') _aktifFiltre = 'diger';
    else _aktifFiltre = filtre;
    if (_notlarCache.length) {
      _renderGrid(_notlarFiltrele(_notlarCache));
    } else {
      onayliNotlariYukle();
    }
  };

  var _notRetry = 0;
  function _notBaslat() {
    if (window.sb) { onayliNotlariYukle(); }
    else if (_notRetry++ < 30) { setTimeout(_notBaslat, 100); }
  }
  _notBaslat();
});

// ─── KULLANICI REHBERİ (ONBOARDING) ─────────────────────────────────────────

function baslatNotesTuru() {
  const turTamamlandi = localStorage.getItem('notesTuruTamamlandi');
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
      localStorage.setItem('notesTuruTamamlandi', 'evet');
      driverObj.destroy();
    },
    steps: [
      {
        element: '.topbar',
        popover: { title: 'Notlar Sayfası 📄', description: 'Ders notlarını bu sayfadan keşfedebilir, arayabilir ve indirebilirsin.', side: 'bottom', align: 'start' }
      },
      {
        element: '.filter-pills',
        popover: { title: 'Bölüm Filtresi 🎯', description: 'CMPE, ISE, SE veya Ücretsiz filtrelerine tıklayarak aradığın nota çok daha hızlı ulaşabilirsin.', side: 'bottom', align: 'center' }
      },
      {
        element: '#notes-search',
        popover: { title: 'Not Arama 🔍', description: 'Konu adı veya yükleyen ismiyle arama yaparak ihtiyacın olan notu saniyeler içinde bulabilirsin.', side: 'bottom', align: 'center' }
      },
      {
        element: '#notes-grid',
        popover: { title: 'Not Kartları 📚', description: 'Her kart bir notu temsil eder. Ücretsiz notlar direkt görüntülenebilir, ücretli olanlar için satın alma yapabilirsin.', side: 'top', align: 'center' }
      },
    ]
  });

  driverObj.drive();
}

window.addEventListener('load', () => {
  setTimeout(baslatNotesTuru, 800);
});