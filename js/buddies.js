// buddies.js — Çalışma Arkadaşı Sayfası

// ─── KULLANICI ───
var _aktifKullanici = null;

async function _aktifKullaniciyiYukle() {
  if (_aktifKullanici) return _aktifKullanici;
  var isim = localStorage.getItem('userName') || '';
  var email = localStorage.getItem('userEmail') || '';

  if (window.sb) {
    try {
      var res = await window.sb.auth.getUser();
      if (res.data && res.data.user) {
        var uid = res.data.user.id;
        email = res.data.user.email || email;
        var pr = await window.sb.from('profiles')
          .select('first_name, last_name, department, class_year')
          .eq('id', uid).single();
        if (pr.data) {
          isim = ((pr.data.first_name||'') + ' ' + (pr.data.last_name||'')).trim();
          var bolum = pr.data.department || '';
          var sinif = pr.data.class_year ? String(pr.data.class_year) : '';
          var parts = isim.split(' ').filter(Boolean);
          var av = parts.length >= 2 ? (parts[0][0]+parts[parts.length-1][0]).toUpperCase() : isim.substring(0,2).toUpperCase() || '?';
          var renkPaleti = ['#1d3a8a','#c8102e','#059669','#7c3aed','#0e7490','#d97706','#e7961e','#be185d'];
          var hash = 0; for(var i=0;i<uid.length;i++) hash+=uid.charCodeAt(i);
          var renk = renkPaleti[hash % renkPaleti.length];
          _aktifKullanici = { isim: isim, bolum: bolum, sinif: sinif, avatar: av, renk: renk };
          return _aktifKullanici;
        }
      }
    } catch(e) {}
  }

  // fallback localStorage
  var parts = isim.split(' ').filter(Boolean);
  var av = parts.length >= 2 ? (parts[0][0]+parts[parts.length-1][0]).toUpperCase() : isim.substring(0,2).toUpperCase() || '?';
  var renkPaleti = ['#1d3a8a','#c8102e','#059669','#7c3aed','#0e7490','#d97706'];
  var hash = 0; for(var i=0;i<email.length;i++) hash+=email.charCodeAt(i);
  _aktifKullanici = {
    isim: isim || 'Kullanıcı',
    bolum: localStorage.getItem('userDept') || '',
    sinif: localStorage.getItem('userYear') || '',
    avatar: av || '?',
    renk: renkPaleti[hash % renkPaleti.length]
  };
  return _aktifKullanici;
}

function getAktifKullanici() {
  return _aktifKullanici || {
    isim: localStorage.getItem('userName') || '',
    bolum: '', sinif: '', avatar: '?', renk: '#1d3a8a'
  };
}

function getLang() { return localStorage.getItem('lang') || 'tr'; }
function t(tr, en)  { return getLang() === 'en' ? en : tr; }

function _yontemLabel(ym) {
  if (!ym) return '';
  var y = ym.toLowerCase();
  if (y.includes('online'))                    return '🖥️ Online';
  if (y.includes('esnek') || y.includes('flex')) return '🔀 ' + t('Esnek', 'Flexible');
  if (y.includes('yüz') || y.includes('person')) return '🏫 ' + t('Yüz Yüze', 'In-Person');
  return ym;
}


function istekSilYeni(btn) {
  var requestId = btn.getAttribute('data-request-id');
  if (!requestId) return;
  istekSil(requestId);
  // Kartı DOM'dan kaldır
  var kart = btn.closest('.buddy-card');
  if (kart) kart.remove();
}

async function istekSil(requestId) {
  if (!window.sb) return;
  if (!confirm(t('İsteği silmek istediğinize emin misiniz?', 'Are you sure you want to delete this request?'))) return;
  await window.sb.from('study_requests').delete().eq('id', requestId);
  kendiIsteklerimiYukle();
  panoyuYukle();
}

var renkler   = ['#b45309','#0e7490','#be185d','#7c3aed','#065f46','#9f1239'];
var renkIdx   = 0;
var istekSay  = 200;

// ─── SEKME GEÇİŞİ ───
function sekmeGec(btn, sekme) {
  document.querySelectorAll('.buddy-tab').forEach(function(b) { b.classList.remove('aktif'); });
  btn.classList.add('aktif');
  document.getElementById('sekme-eslesme').style.display      = sekme === 'eslesme'      ? '' : 'none';
  document.getElementById('sekme-gelen').style.display        = sekme === 'gelen'        ? '' : 'none';
  document.getElementById('sekme-eslesmelerim').style.display = sekme === 'eslesmelerim' ? '' : 'none';
}

// ─── KART SEÇİM TOGGLE ───
function toggleZaman(el) {
  var p = el.parentElement;
  Array.from(p.children).forEach(function(c) {
    c.style.border     = '1.5px solid #e2e8f4';
    c.style.background = '';
    c.classList.remove('secili-kart');
  });
  el.style.border     = '2px solid #003087';
  el.style.background = '#EAF0FF';
  el.classList.add('secili-kart');
}

// ─── EŞLEŞMELER FİLTRE ───
function filterBuddies(btn, courseFilter) {
  btn.closest('.filter-pills').querySelectorAll('.pill').forEach(function(p) { p.classList.remove('active'); });
  btn.classList.add('active');
  document.querySelectorAll('.buddy-card').forEach(function(card) {
    var goster = courseFilter === 'All'   ? true
               : courseFilter === 'Benim' ? card.getAttribute('data-benim') === '1'
               : (card.getAttribute('data-course') || '').includes(courseFilter);
    card.style.display = goster ? '' : 'none';
  });
}

// ─── EŞLEŞTİR (panodaki kartlara "Eşleş" butonu) ───
async function eslestir(btn, targetUserId) {
  btn.disabled    = true;
  btn.textContent = '⏳ ' + t('Gönderiliyor...','Sending...');

  if (window.sb) {
    try {
      var res = await window.sb.auth.getUser();
      if (res.data && res.data.user) {
        var benimId   = res.data.user.id;
        var kart      = btn.closest('[data-request-id]');
        var requestId = kart ? kart.getAttribute('data-request-id') : null;

        if (!requestId) {
          btn.disabled = false;
          btn.textContent = '🤝 ' + t('Eşleş','Match');
          return;
        }

        // Mevcut open isteği pending yap — matcher benim
        var { error } = await window.sb.from('study_requests')
          .update({ matcher_id: benimId, status: 'pending' })
          .eq('id', requestId)
          .eq('status', 'open'); // sadece hâlâ open ise güncelle

        if (error) throw error;

        // Kartı DOM'dan kaldır
        if (kart) {
          kart.style.opacity = '0';
          kart.style.transition = 'opacity 0.3s';
          setTimeout(function() { kart.remove(); }, 300);
        }
      }
    } catch(e) {
      btn.disabled = false;
      btn.textContent = '🤝 ' + t('Eşleş','Match');
      return;
    }
  }

  bildirimGoster(t('Eşleşme isteği gönderildi! Karşı taraf onaylarsa bildirim alacaksınız.',
                   'Match request sent! You will be notified when accepted.'));
}

// ─── GELEN İSTEK: ONAYLA ───
async function istekOnayla(id) {
  if (!window._statusKontrol('buddy')) return;
  var kart = document.getElementById(id);
  if (!kart) return;

  var btn = kart.querySelector('.btn-primary');
  if (btn) { btn.disabled = true; btn.textContent = '⏳'; }

  if (window.sb) {
    try {
      var res = await window.sb.auth.getUser();
      if (res.data && res.data.user) {
        var benimId   = res.data.user.id;
        var requestId = kart.getAttribute('data-request-id');

        if (requestId) {
          // İsteği matched yap
          await window.sb.from('study_requests')
            .update({ status: 'matched' })
            .eq('id', requestId);

          // study_matches'e ekle
          var reqRes = await window.sb.from('study_requests')
            .select('requester_id, course, study_method')
            .eq('id', requestId).single();
          if (reqRes.data) {
            await window.sb.from('study_matches').insert({
              student1_id:  reqRes.data.requester_id,
              student2_id:  benimId,
              course:       reqRes.data.course || '',
              study_method: reqRes.data.study_method || ''
            });
          }
        }
      }
    } catch(e) {
      if (btn) { btn.disabled = false; btn.textContent = '✓ ' + t('Kabul Et','Accept'); }
      return;
    }
  }

  kart.style.opacity    = '0';
  kart.style.transition = 'opacity 0.3s';
  setTimeout(function() {
    kart.remove();
    _galenSayisiGuncelle(-1);
    _bosEkranKontrol();
    eslesmeleriniYukle();
    panoyuYukle(); // karşı tarafın kartı da panodan gitsin
  }, 300);

  bildirimGoster(t('İstek kabul edildi! Eşleşmelerim sekmesine eklendi.',
                   'Request accepted! Added to My Matches.'));
}

// ─── GELEN İSTEK: REDDET ───
// Y reddedince requester'ın isteği tekrar panoya düşer (status='open', matcher_id=null)
function istekReddet(id) {
  var kart = document.getElementById(id);
  if (!kart) return;

  var requestId = kart.getAttribute('data-request-id');
  if (requestId && window.sb) {
    // status='open' ve matcher_id=null yap → pano'ya geri döner
    window.sb.from('study_requests')
      .update({ status: 'open', matcher_id: null })
      .eq('id', requestId);
  }

  kart.style.opacity    = '0';
  kart.style.transition = 'opacity 0.3s';
  setTimeout(function() {
    kart.remove();
    _galenSayisiGuncelle(-1);
    _bosEkranKontrol();
    // Pano'yu yenile — istek geri geldi
    panoyuYukle();
  }, 300);

  bildirimGoster(t('İstek reddedildi.','Request declined.'));
}

function _galenSayisiGuncelle(delta) {
  var el = document.getElementById('gelen-sayi');
  if (!el) return;
  var n = Math.max(0, (parseInt(el.textContent) || 0) + delta);
  el.textContent = String(n);
  el.className = 'buddy-tab-sayi' + (n > 0 ? ' bekleyen' : '');

  // Sidebar buddy-badge'i de güncelle
  var sideBadge = document.getElementById('buddy-badge');
  if (sideBadge) {
    if (n > 0) {
      sideBadge.textContent = n > 9 ? '9+' : n;
      sideBadge.style.display = 'inline-flex';
    } else {
      sideBadge.style.display = 'none';
    }
  }
}

function _bosEkranKontrol() {
  var liste = document.getElementById('gelen-liste');
  var bos   = document.getElementById('gelen-bos');
  if (!liste || !bos) return;
  var kalan = liste.querySelectorAll('.gelen-kart').length;
  bos.style.display = kalan === 0 ? '' : 'none';
}

// ─── BİLDİRİM TOAST ───
function bildirimGoster(mesaj) {
  var toast = document.createElement('div');
  toast.className   = 'buddy-toast';
  toast.textContent = '🔔 ' + mesaj;
  document.body.appendChild(toast);
  setTimeout(function() { toast.classList.add('goster'); }, 10);
  setTimeout(function() {
    toast.classList.remove('goster');
    setTimeout(function() { toast.remove(); }, 400);
  }, 3500);
}

// ─── MODAL ───
function modalAc() {
  var sel = document.getElementById('buddy-ders');
  if (sel) sel.options[0].text = t('Ders seç...', 'Select course...');
  document.getElementById('buddy-modal').classList.add('show');
}
function modalKapat() {
  document.getElementById('buddy-modal').classList.remove('show');
  document.querySelectorAll('#buddy-modal .secili-kart').forEach(function(el) {
    el.style.border = '1.5px solid #e2e8f4'; el.style.background = ''; el.classList.remove('secili-kart');
  });
  var sel = document.getElementById('buddy-ders');
  var inp = document.getElementById('buddy-konu');
  var dig = document.getElementById('buddy-ders-diger');
  if (sel) sel.value = '';
  if (inp) inp.value = '';
  if (dig) { dig.value = ''; dig.style.display = 'none'; }
}

function buddyDersChange(sel) {
  sel.style.borderColor = '#e2e8f4';
  var dig = document.getElementById('buddy-ders-diger');
  if (dig) dig.style.display = sel.value === 'diger' ? '' : 'none';
}

// ─── YENİ KART OLUŞTUR ───
function kartOlustur(kullanici, ders, konu, zamanStr) {
  istekSay++;
  var id   = 'istek-' + istekSay;
  var kart = document.createElement('div');
  kart.className = 'card buddy-card';
  kart.setAttribute('data-course', ders);
  kart.setAttribute('data-benim', '1');
  kart.setAttribute('data-id', id);
  kart.innerHTML =
    '<div style="display:flex;align-items:flex-start;gap:12px">' +
      '<div class="avatar" style="background:' + kullanici.renk + ';width:42px;height:42px;font-size:14px">' + kullanici.avatar + '</div>' +
      '<div style="flex:1">' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">' +
          '<div style="font-weight:700;font-size:14px">' + kullanici.isim + '</div>' +
          '<span class="badge-benim">' + t('Benim İsteğim','My Request') + '</span>' +
        '</div>' +
        '<div style="font-size:12px;color:#7a8baa;margin-bottom:6px">' + kullanici.bolum + ' · ' + kullanici.sinif + '. ' + t('Sınıf','Year') + '</div>' +
        '<div style="font-size:13px;margin-bottom:4px">📚 ' + ders + (konu ? ' — ' + konu : '') + '</div>' +
        '<div style="font-size:12px;color:#7a8baa;margin-bottom:12px">🕐 ' + zamanStr + '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
          '<button class="btn-outline" style="padding:5px 12px;font-size:12px;opacity:0.55;cursor:default" disabled>' +
            t('Eşleşme Bekleniyor...','Awaiting Match...') +
          '</button>' +
          '<button class="btn-outline istek-sil-btn" style="padding:5px 12px;font-size:12px;color:var(--red);border-color:var(--red);display:none" onclick="istekSilYeni(this)">' +
            '🗑 <span class="tr">İsteği Sil</span><span class="en">Delete</span>' +
          '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  return kart;
}

// ─── EŞLEŞMEYİ ARA (submit) ───
// ─── EŞLEŞMEYİ ARA (submit) ───
// Supabase'e study_requests insert eder, sayfa yenilenince de görünür
async function eslesmeyiAra() {
  if (!window._statusKontrol('buddy')) return;
  var sel  = document.getElementById('buddy-ders');
  var inp  = document.getElementById('buddy-konu');
  var dig  = document.getElementById('buddy-ders-diger');
  var ders = sel ? sel.value : '';
  var konu = inp ? inp.value.trim() : '';

  if (ders === 'diger') {
    ders = dig ? dig.value.trim() : '';
    if (!ders) { if (dig) { dig.style.borderColor = '#c8102e'; dig.focus(); } return; }
    if (dig) dig.style.borderColor = '';
  }

  if (!ders) { if (sel) sel.style.borderColor = '#c8102e'; return; }

  var zamanEl  = document.querySelector('#buddy-modal .zaman-grid .secili-kart');
  var zamanStr = '';
  if (zamanEl) {
    var isimEl = zamanEl.querySelector('.zaman-isim');
    if (isimEl) {
      var trEl = isimEl.querySelector('.tr');
      zamanStr = trEl ? trEl.textContent : isimEl.textContent.trim();
    }
  }
  if (!zamanStr) zamanStr = t('Esnek','Flexible');

  var yontemEl = document.querySelector('#buddy-modal .yontem-grid .secili-kart');
  var yontem   = yontemEl ? (yontemEl.getAttribute('data-yontem') || 'esnek') : 'esnek';

  // Supabase'e kaydet — pano isteği, matcher_id null, status 'open'
  if (window.sb) {
    try {
      var res = await window.sb.auth.getUser();
      if (res.data && res.data.user) {
        await window.sb.from('study_requests').insert({
          requester_id:   res.data.user.id,
          matcher_id:     null,
          course:         ders,
          topic:          konu || null,
          preferred_time: zamanStr,
          study_method:   yontem,
          status:         'open'
        });
      }
    } catch(e) {}
  }

  var kullanici = getAktifKullanici();
  var kart = kartOlustur(kullanici, ders, konu, zamanStr);
  // Supabase'den yeni eklenen kaydın id'sini al ve sil butonuna ata
  if (window.sb) {
    window.sb.auth.getUser().then(function(res2) {
      if (!res2.data.user) return;
      window.sb.from('study_requests').select('id').eq('requester_id', res2.data.user.id)
        .eq('status','open').order('created_at',{ascending:false}).limit(1)
        .then(function(r) {
          if (r.data && r.data.length) {
            var silBtn = kart.querySelector('.istek-sil-btn');
            if (silBtn) {
              silBtn.style.display = '';
              silBtn.setAttribute('data-request-id', r.data[0].id);
            }
          }
        });
    });
  }
  var grid = document.getElementById('eslesme-grid');
  if (grid) {
    var bos = document.getElementById('eslesme-bos');
    if (bos) bos.style.display = 'none';
    grid.insertBefore(kart, grid.firstChild);
  }

  var sayi = document.querySelectorAll('.buddy-card').length;
  document.getElementById('eslesme-sayi').textContent = String(sayi);

  var pills = document.querySelector('#sekme-eslesme .filter-pills');
  if (pills && !pills.querySelector('.pill-benim')) {
    var pill = document.createElement('div');
    pill.className = 'pill pill-benim';
    pill.onclick = function() { filterBuddies(this, 'Benim'); };
    pill.innerHTML = '<span class="tr">Benim</span><span class="en">Mine</span>';
    pills.appendChild(pill);
  }

  bildirimGoster(t('İsteğiniz oluşturuldu! Eşleşme bulununca bildirim alacaksınız.',
                   'Your request is created! You will be notified when matched.'));
  modalKapat();
}
// ─── SUPABASE: Gelen İstekleri Yükle ────────────────────────
// Bana gönderilen eşleşme istekleri: matcher_id=benimId AND status='pending'
async function galenIstekleriYukle() {
  if (!window.sb) return;
  try {
    var res = await window.sb.auth.getUser();
    if (!res.data || !res.data.user) return;
    var benimId = res.data.user.id;

    var { data: istekler } = await window.sb
      .from('study_requests')
      .select('id, requester_id, course, topic, preferred_time, study_method')
      .eq('matcher_id', benimId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(20);

    if (!istekler || !istekler.length) return;

    // Gönderenlerin profillerini çek
    var requesterIds = istekler.map(function(r) { return r.requester_id; });
    var { data: profiller } = await window.sb
      .from('profiles')
      .select('id, first_name, last_name, department, class_year')
      .in('id', requesterIds);

    var profilMap = {};
    (profiller || []).forEach(function(p) { profilMap[p.id] = p; });

    var liste   = document.getElementById('gelen-liste');
    var bos     = document.getElementById('gelen-bos');
    var sayiEl  = document.getElementById('gelen-sayi');
    if (!liste) return;

    // Statik kartları temizle (demo kartları)
    liste.querySelectorAll('.gelen-kart').forEach(function(k) { k.remove(); });

    var renkler = ['#003087','#1a5e38','#7c3aed','#0e7490','#d97706','#be185d'];

    istekler.forEach(function(istek, i) {
      var profil = profilMap[istek.requester_id] || {};
      var isim = ((profil.first_name||'') + ' ' + (profil.last_name||'')).trim() || 'Bilinmiyor';
      var parts = isim.split(' ').filter(Boolean);
      var av = parts.length >= 2 ? (parts[0][0]+parts[parts.length-1][0]).toUpperCase() : isim.substring(0,2).toUpperCase();
      var hash = 0; for(var j=0;j<istek.requester_id.length;j++) hash+=istek.requester_id.charCodeAt(j);
      var renk = renkler[hash % renkler.length];
      var bolum = profil.department || '';
      var sinif = profil.class_year || '';
      var kartId = 'gelen-supabase-' + i;

      var kart = document.createElement('div');
      kart.className = 'card gelen-kart';
      kart.id = kartId;
      kart.setAttribute('data-request-id', istek.id);
      kart.innerHTML =
        '<div style="display:flex;align-items:flex-start;gap:12px">' +
          '<div class="avatar" style="background:'+renk+';width:42px;height:42px;font-size:14px">'+av+'</div>' +
          '<div style="flex:1">' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">' +
              '<div style="font-weight:700;font-size:14px">'+isim+'</div>' +
              '<span class="badge-bekliyor"><span class="tr">Bekliyor</span><span class="en">Pending</span></span>' +
            '</div>' +
            (bolum ? '<div style="font-size:12px;color:var(--muted);margin-bottom:4px">'+bolum+(sinif?' · '+sinif+'. '+t('Sınıf','Year'):'')+'</div>' : '') +
            '<div style="font-size:13px;margin-bottom:3px">📚 '+(istek.course||'')+(istek.topic?' — '+istek.topic:'')+'</div>' +
            (istek.preferred_time ? '<div style="font-size:12px;color:var(--muted);margin-bottom:12px">🕐 '+istek.preferred_time+'</div>' : '') +
            '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
              '<button class="btn-primary" style="padding:7px 16px;font-size:13px" onclick="istekOnayla(\''+kartId+'\')">'+
                '✓ <span class="tr">Kabul Et</span><span class="en">Accept</span>'+
              '</button>' +
              '<button class="btn-outline" style="padding:6px 14px;font-size:13px;color:var(--red);border-color:var(--red)" onclick="istekReddet(\''+kartId+'\')">'+
                '✕ <span class="tr">Reddet</span><span class="en">Decline</span>'+
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      liste.appendChild(kart);
    });

    // Sayaç güncelle
    var toplamGelen = liste.querySelectorAll('.gelen-kart').length;
    if (sayiEl) sayiEl.textContent = String(toplamGelen);
    if (bos) bos.style.display = toplamGelen > 0 ? 'none' : '';

    // Sidebar buddy badge güncelle
    var sideBadge = document.getElementById('buddy-badge');
    if (sideBadge) {
      if (toplamGelen > 0) {
        sideBadge.textContent = toplamGelen > 9 ? '9+' : toplamGelen;
        sideBadge.style.display = 'inline-flex';
      } else {
        sideBadge.style.display = 'none';
      }
    }

  } catch(e) {}
}



// ─── SUPABASE: Kendi Açık İsteklerimi Yükle (Pano) ──────────
// Eşleşmeler sekmesinin üstünde "Benim İsteğim" olarak görünür.
// Sadece status='open' olanlar — matched olanlar eslesmeleriniYukle'de.
async function kendiIsteklerimiYukle() {
  if (!window.sb) return;
  try {
    var res = await window.sb.auth.getUser();
    if (!res.data || !res.data.user) return;
    var benimId = res.data.user.id;

    var { data: istekler } = await window.sb
      .from('study_requests')
      .select('id, course, topic, preferred_time, study_method, status')
      .eq('requester_id', benimId)
      .eq('status', 'open')
      .order('created_at', { ascending: false });

    if (!istekler || !istekler.length) return;

    var grid = document.getElementById('eslesme-grid');
    if (!grid) return;
    grid.querySelectorAll('[data-benim="1"]').forEach(function(k) { k.remove(); });

    var kullanici = getAktifKullanici();

    istekler.forEach(function(istek) {
      var kart = document.createElement('div');
      kart.className = 'card buddy-card';
      kart.setAttribute('data-benim', '1');
      kart.setAttribute('data-course', istek.course || '');
      kart.setAttribute('data-request-id', istek.id);
      kart.innerHTML =
        '<div style="display:flex;align-items:flex-start;gap:12px">' +
          '<div class="avatar" style="background:' + kullanici.renk + ';width:42px;height:42px;font-size:14px">' + kullanici.avatar + '</div>' +
          '<div style="flex:1">' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">' +
              '<div style="font-weight:700;font-size:14px">' + kullanici.isim + '</div>' +
              '<span class="badge-benim"><span class="tr">Benim İsteğim</span><span class="en">My Request</span></span>' +
            '</div>' +
            '<div style="font-size:12px;color:var(--muted);margin-bottom:4px">' + kullanici.bolum + ' · ' + kullanici.sinif + '. <span class="tr">Sınıf</span><span class="en">Year</span></div>' +
            '<div style="font-size:13px;margin-bottom:4px">📚 ' + (istek.course||'') + (istek.topic ? ' — ' + istek.topic : '') + '</div>' +
            (istek.preferred_time ? '<div style="font-size:12px;color:var(--muted);margin-bottom:3px">🕐 ' + istek.preferred_time + '</div>' : '') +
            (istek.study_method ? '<div style="font-size:12px;color:var(--muted);margin-bottom:12px">' + _yontemLabel(istek.study_method) + '</div>' : '<div style="margin-bottom:12px"></div>') +
            '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
              '<button class="btn-outline" style="padding:5px 12px;font-size:12px;opacity:0.55;cursor:default" disabled>' +
                '<span class="tr">Eşleşme Bekleniyor...</span><span class="en">Awaiting Match...</span>' +
              '</button>' +
              '<button class="btn-outline" style="padding:5px 12px;font-size:12px;color:var(--red);border-color:var(--red)" onclick="istekSil(\'' + istek.id + '\')">' +
                '🗑 <span class="tr">İsteği Sil</span><span class="en">Delete</span>' +
              '</button>' +
            '</div>'
          '</div>' +
        '</div>';
      grid.insertBefore(kart, grid.firstChild);
    });

    var sayi   = grid.querySelectorAll('.buddy-card').length;
    var sayiEl = document.getElementById('eslesme-sayi');
    if (sayiEl) sayiEl.textContent = String(sayi);
    var bos = document.getElementById('eslesme-bos');
    if (bos) bos.style.display = sayi > 0 ? 'none' : '';

  } catch(e) {}
}

// ─── SUPABASE: Pano — Herkese Açık Açık İstekler ───────────
// Eşleşmeler sekmesinin "diğer öğrenciler" kısmı.
// status='open' AND matcher_id IS NULL AND requester_id != benimId
async function panoyuYukle() {
  if (!window.sb) return;
  try {
    var res = await window.sb.auth.getUser();
    if (!res.data || !res.data.user) return;
    var benimId = res.data.user.id;

    var { data: istekler } = await window.sb
      .from('study_requests')
      .select('id, requester_id, course, topic, preferred_time, study_method')
      .eq('status', 'open')
      .is('matcher_id', null)
      .neq('requester_id', benimId)
      .order('created_at', { ascending: false })
      .limit(30);

    if (!istekler) return;

    var requesterIds = istekler.map(function(r) { return r.requester_id; });
    var profilMap = {};
    if (requesterIds.length > 0) {
      var { data: profiller } = await window.sb
        .from('profiles')
        .select('id, first_name, last_name, department, class_year')
        .in('id', requesterIds);
      (profiller || []).forEach(function(p) { profilMap[p.id] = p; });
    }

    var grid = document.getElementById('eslesme-grid');
    if (!grid) return;
    // Sadece pano kartlarını temizle (data-benim='0')
    grid.querySelectorAll('[data-benim="0"]').forEach(function(k) { k.remove(); });

    // Mevcut eşleşmeleri çek — tekrar eşleşme engeli için
    var eslesmisIds = new Set();
    var em1r = await window.sb.from('study_matches').select('student2_id').eq('student1_id', benimId);
    var em2r = await window.sb.from('study_matches').select('student1_id').eq('student2_id', benimId);
    ((em1r && em1r.data) || []).forEach(function(e) { eslesmisIds.add(e.student2_id); });
    ((em2r && em2r.data) || []).forEach(function(e) { eslesmisIds.add(e.student1_id); });

    var renkPaleti = ['#003087','#1a5e38','#7c3aed','#0e7490','#d97706','#be185d'];

    istekler.forEach(function(istek) {
      var profil = profilMap[istek.requester_id] || {};
      var isim   = ((profil.first_name||'') + ' ' + (profil.last_name||'')).trim() || 'Öğrenci';
      var parts  = isim.split(' ').filter(Boolean);
      var av     = parts.length >= 2 ? (parts[0][0]+parts[parts.length-1][0]).toUpperCase() : isim.substring(0,2).toUpperCase();
      var hash   = 0; for(var j=0;j<istek.requester_id.length;j++) hash+=istek.requester_id.charCodeAt(j);
      var renk   = renkPaleti[hash % renkPaleti.length];
      var bolum  = profil.department || '';
      var sinif  = profil.class_year || '';
      var zatenEslesti = eslesmisIds.has(istek.requester_id);

      var yontemLabel = _yontemLabel(istek.study_method || '');

      var kart = document.createElement('div');
      kart.className = 'card buddy-card';
      kart.setAttribute('data-benim', '0');
      kart.setAttribute('data-course', istek.course || '');
      kart.setAttribute('data-request-id', istek.id);
      kart.setAttribute('data-user-id', istek.requester_id);
      kart.innerHTML =
        '<div style="display:flex;align-items:flex-start;gap:12px">' +
          '<div class="avatar" style="background:'+renk+';width:42px;height:42px;font-size:14px">'+av+'</div>' +
          '<div style="flex:1">' +
            '<div style="font-weight:700;font-size:14px;margin-bottom:4px">'+isim+'</div>' +
            (bolum ? '<div style="font-size:12px;color:var(--muted);margin-bottom:4px">'+bolum+(sinif?' · '+sinif+'. '+t('Sınıf','Year'):'')+'</div>' : '') +
            '<div style="font-size:13px;margin-bottom:3px">\uD83D\uDCDA '+(istek.course||'')+(istek.topic?' \u2014 '+istek.topic:'')+'</div>' +
            (istek.preferred_time ? '<div style="font-size:12px;color:var(--muted);margin-bottom:3px">\uD83D\uDD50 '+istek.preferred_time+'</div>' : '') +
            (yontemLabel ? '<div style="font-size:12px;color:var(--muted);margin-bottom:12px">'+yontemLabel+'</div>' : '<div style="margin-bottom:12px"></div>') +
            '<div style="display:flex;gap:8px">' +
              (zatenEslesti
                ? '<button class="btn-outline" style="padding:7px 16px;font-size:13px;opacity:0.5;cursor:default" disabled>' + t('' + t('✅ Zaten Eşleşildi','✅ Already Matched') + '','✅ Already Matched') + '</button>'
                : '<button class="btn-primary" style="padding:7px 16px;font-size:13px" onclick="eslestir(this,\''+istek.requester_id+'\')">\uD83E\uDD1D <span class=\"tr\">E\u015fle\u015f</span><span class=\"en\">Match</span></button>'
              ) +
            '</div>' +
          '</div>' +
        '</div>';
      grid.appendChild(kart);
    });

    var sayi   = grid.querySelectorAll('.buddy-card').length;
    var sayiEl = document.getElementById('eslesme-sayi');
    if (sayiEl) sayiEl.textContent = String(sayi);
    var bos = document.getElementById('eslesme-bos');
    if (bos) bos.style.display = sayi > 0 ? 'none' : '';

  } catch(e) {}
}

// ─── SUPABASE: Eşleşmelerim Yükle ───────────────────────────
// study_matches tablosundan student1_id veya student2_id = benimId olanlar
async function eslesmeleriniYukle() {
  if (!window.sb) return;
  try {
    var res = await window.sb.auth.getUser();
    if (!res.data || !res.data.user) return;
    var benimId = res.data.user.id;

    // student1 veya student2 olarak yer alan eşleşmeler
    var { data: m1 } = await window.sb.from('study_matches')
      .select('id, student1_id, student2_id, course, study_method, created_at')
      .eq('student1_id', benimId)
      .order('created_at', { ascending: false });
    var { data: m2 } = await window.sb.from('study_matches')
      .select('id, student1_id, student2_id, course, study_method, created_at')
      .eq('student2_id', benimId)
      .order('created_at', { ascending: false });

    var eslesmeler = (m1 || []).concat(m2 || []);
    var liste = document.getElementById('eslesmelerim-liste');
    var bos   = document.getElementById('eslesmelerim-bos');
    var sayiEl = document.getElementById('eslesmelerim-sayi');
    if (!liste) return;

    liste.innerHTML = '';

    if (eslesmeler.length === 0) {
      if (bos) bos.style.display = '';
      if (sayiEl) sayiEl.textContent = '0';
      return;
    }
    if (bos) bos.style.display = 'none';
    if (sayiEl) sayiEl.textContent = String(eslesmeler.length);

    // Karşı kişilerin profillerini çek
    var karsiIds = eslesmeler.map(function(e) {
      return e.student1_id === benimId ? e.student2_id : e.student1_id;
    });
    var { data: profiller } = await window.sb
      .from('profiles')
      .select('id, first_name, last_name, department, class_year')
      .in('id', karsiIds);
    var profilMap = {};
    (profiller || []).forEach(function(p) { profilMap[p.id] = p; });

    var renkPaleti = ['#003087','#1a5e38','#7c3aed','#0e7490','#d97706','#be185d'];

    eslesmeler.forEach(function(e) {
      var karsiId = e.student1_id === benimId ? e.student2_id : e.student1_id;
      var profil  = profilMap[karsiId] || {};
      var isim    = ((profil.first_name||'') + ' ' + (profil.last_name||'')).trim() || 'Öğrenci';
      var parts   = isim.split(' ').filter(Boolean);
      var av      = parts.length >= 2 ? (parts[0][0]+parts[parts.length-1][0]).toUpperCase() : isim.substring(0,2).toUpperCase();
      var hash    = 0; for(var j=0;j<karsiId.length;j++) hash+=karsiId.charCodeAt(j);
      var renk    = renkPaleti[hash % renkPaleti.length];
      var bolum   = profil.department || '';
      var tarih   = e.created_at ? new Date(e.created_at).toLocaleDateString('tr-TR') : '';

      var kart = document.createElement('div');
      kart.className = 'card buddy-card';
      kart.innerHTML =
        '<div style="display:flex;align-items:flex-start;gap:12px">' +
          '<div class="avatar" style="background:'+renk+';width:42px;height:42px;font-size:14px">'+av+'</div>' +
          '<div style="flex:1">' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">' +
              '<div style="font-weight:700;font-size:14px">'+isim+'</div>' +
              '<span class="badge-kabul">✅ <span class="tr">Eşleşildi</span><span class="en">Matched</span></span>' +
            '</div>' +
            (bolum ? '<div style="font-size:12px;color:var(--muted);margin-bottom:4px">'+bolum+'</div>' : '') +
            '<div style="font-size:13px;margin-bottom:3px">📚 '+(e.course||'')+'</div>' +
            (tarih ? '<div style="font-size:12px;color:var(--muted);margin-bottom:12px">📅 '+tarih+'</div>' : '<div style="margin-bottom:12px"></div>') +
            '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
              '<button class="btn-primary" style="padding:7px 16px;font-size:13px" onclick="window.location.href=\'../html/messages.html?userId='+karsiId+'\'">' +
                '\uD83D\uDCAC <span class="tr">Mesajlaş</span><span class="en">Message</span>' +
              '</button>' +
              '<button class="btn-outline" style="padding:7px 16px;font-size:13px" onclick="window.location.href=\'../html/live.html?buddyId='+karsiId+'&roomId=match-'+e.id+'\">' +
                '\uD83C\uDFA5 <span class="tr">Canlı Ders</span><span class="en">Live Class</span>' +
              '</button>' +
            '</div>'
          '</div>' +
        '</div>';
      liste.appendChild(kart);
    });

  } catch(e) {}
}

// Supabase hazır olunca her iki fonksiyonu çalıştır + Realtime kur
function _buddiesBaslat() {
  if (!window.sb) {
    setTimeout(_buddiesBaslat, 200);
    return;
  }
  _aktifKullaniciyiYukle().then(function() {
    kendiIsteklerimiYukle();
    panoyuYukle();
    galenIstekleriYukle();
    eslesmeleriniYukle();
    _buddiesRealtimeBaslat();
  });
}

// _buddiesRealtimeBaslat() — study_requests tablosunu dinle
// Yeni istek gelince veya durum değişince listeleri yenile
async function _buddiesRealtimeBaslat() {
  if (!window.sb) return;
  try {
    var res = await window.sb.auth.getUser();
    if (!res.data || !res.data.user) return;

    window.sb.channel('buddies-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'study_requests' }, function() {
        panoyuYukle();
        galenIstekleriYukle();
        kendiIsteklerimiYukle();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'study_requests' }, function() {
        panoyuYukle();
        galenIstekleriYukle();
        kendiIsteklerimiYukle();
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'study_matches' }, function() {
        eslesmeleriniYukle();
      })
      .subscribe();
  } catch(e) {}
}

// Supabase hazır olunca hemen başlat
var _buddyInitRetry = 0;
function _buddyBaslatHizli() {
  if (window.sb) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', _buddiesBaslat);
    } else {
      _buddiesBaslat();
    }
  } else if (_buddyInitRetry++ < 30) {
    setTimeout(_buddyBaslatHizli, 100);
  }
}
_buddyBaslatHizli();

// ─── KULLANICI REHBERİ (ONBOARDING) ─────────────────────────────────────────

function baslatBuddiesTuru() {
  const turTamamlandi = localStorage.getItem('buddiesTuruTamamlandi');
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
      localStorage.setItem('buddiesTuruTamamlandi', 'evet');
      driverObj.destroy();
    },
    steps: [
      {
        element: '.buddy-tabs',
        popover: { title: 'Çalışma Arkadaşı 🤝', description: 'Eşleşme tekliflerini, gelen istekleri ve mevcut çalışma arkadaşlarını bu sekmelerden yönetebilirsin.', side: 'bottom', align: 'start' }
      },
      {
        element: '#sekme-eslesme',
        popover: { title: 'Eşleşme Teklifleri ✨', description: 'Seninle aynı dersi çalışmak isteyen öğrencileri burada görürsün. "Eşleş" butonuna tıklayarak bağlantı kurabilirsin.', side: 'top', align: 'center' }
      },
      {
        element: '.filter-pills',
        popover: { title: 'Ders Filtresi 📚', description: 'Belirli bir ders için eşleşme bulmak istiyorsan filtre butonlarını kullanabilirsin.', side: 'bottom', align: 'center' }
      },
      {
        element: '#sekme-eslesmelerim',
        popover: { title: 'Eşleşmelerim 💛', description: 'Kabul ettiğin çalışma arkadaşlarını buradan görebilir, onlarla mesajlaşmaya başlayabilirsin.', side: 'bottom', align: 'start' }
      },
    ]
  });

  driverObj.drive();
}

window.addEventListener('load', () => {
  setTimeout(baslatBuddiesTuru, 800);
});

// Dil değişince kartları yeniden çiz
document.addEventListener('langChanged', function() {
  eslesmeyiAra();
  eslesmeleriniYukle();
});