// profile.js — Profil Sayfası

function getLang() {
  return localStorage.getItem('lang') || 'tr';
}

// ─── ÇIKIŞ YAP ───────────────────────────────────────────────
async function cikisYap() {
  if (window.sb) {
    await window.sb.auth.signOut();
  }
  localStorage.removeItem('loggedIn');
  localStorage.removeItem('userRole');
  localStorage.removeItem('userName');
  localStorage.removeItem('userEmail');
  window.location.href = '../html/index.html';
}

// ─── ÖDEME BAŞARILI MODAL ─────────────────────────────────────
function odemeBasarili(plan, fiyat) {
  var lang = getLang();
  var baslik = lang === 'en'
    ? plan + ' Plan Active! 🎉'
    : plan + ' Plan Aktif! 🎉';
  var alt = lang === 'en'
    ? 'All ' + plan + ' features have been unlocked.'
    : 'Tüm ' + plan + ' özelliklerine erişiminiz açıldı.';
  document.getElementById('odeme-baslik').textContent    = baslik;
  document.getElementById('odeme-alt').textContent       = alt;
  document.getElementById('odeme-plan-isim').textContent = plan + ' Plan';
  document.getElementById('odeme-plan-fiyat').textContent= '₺' + fiyat + '/ay';
  document.getElementById('odeme-modal').classList.add('show');
}

// ─── ŞİKAYET FONKSİYONLARI ───────────────────────────────────
function sikayetModalAc() {
  var m = document.getElementById('sikayet-modal');
  if (!m) return;
  m.style.display = 'flex';
  m.classList.add('show');
  var msg = document.getElementById('sikayet-msg');
  var txt = document.getElementById('sikayet-aciklama');
  if (msg) msg.style.display = 'none';
  if (txt) txt.value = '';
}

function sikayetModalKapat() {
  var m = document.getElementById('sikayet-modal');
  if (m) { m.style.display = 'none'; m.classList.remove('show'); }
}

async function sikayetGonder() {
  var kat = document.getElementById('sikayet-kategori');
  var txt = document.getElementById('sikayet-aciklama');
  var msg = document.getElementById('sikayet-msg');
  if (!txt || !txt.value.trim()) {
    if (msg) { msg.textContent = 'Lutfen aciklama yazin.'; msg.style.display = 'block'; msg.style.background = '#FEF3C7'; msg.style.color = '#92400E'; }
    return;
  }

  var adSoyad = '';
  var userId = null;
  if (window.sb) {
    try {
      var res = await window.sb.auth.getUser();
      if (res.data.user) {
        userId = res.data.user.id;
        var profRes = await window.sb.from('profiles').select('first_name, last_name').eq('id', userId).single();
        if (profRes.data) adSoyad = ((profRes.data.first_name || '') + ' ' + (profRes.data.last_name || '')).trim();
        if (!adSoyad) adSoyad = res.data.user.email;
      }
    } catch(e) {}
  }
  if (!adSoyad) adSoyad = localStorage.getItem('userName') || '';

  var sikayetObj = {
    id:       'sk-' + Date.now(),
    kategori: kat ? kat.value : 'diger',
    aciklama: txt.value.trim(),
    tarih:    new Date().toLocaleDateString('tr-TR'),
    durum:    'bekliyor',
    bildiren: adSoyad
  };

  if (window.sb) {
    try {
      await window.sb.from('complaints').insert({
        user_id:    userId,
        bildiren:   adSoyad,
        kategori:   sikayetObj.kategori,
        aciklama:   sikayetObj.aciklama,
        durum:      'bekliyor',
        created_at: new Date().toISOString()
      });
    } catch(e) {}
  }

  try {
    var list = JSON.parse(localStorage.getItem('aunest_sikayetler') || '[]');
    list.unshift(sikayetObj);
    localStorage.setItem('aunest_sikayetler', JSON.stringify(list));
  } catch(e) {}

  if (msg) { msg.textContent = 'Sikayetiniz iletildi!'; msg.style.display = 'block'; msg.style.background = '#D1FAE5'; msg.style.color = '#065F46'; }
  if (txt) txt.value = '';
  setTimeout(sikayetModalKapat, 1500);
}


// ─── PROFİL BİLGİLERİNİ YÜKLE ───────────────────────────────




// ═══════════════════════════════════════════════════════════════
// ABONELİK ÖDEME
// ═══════════════════════════════════════════════════════════════
var _abonePlan = 'Pro';
var _aboneFiyat = '49';
var _abonePlanKey = 'premium_monthly';

function abonelikOdemeAc(plan, fiyat, planKey) {
  _abonePlan    = plan;
  _aboneFiyat   = fiyat;
  _abonePlanKey = planKey;
  document.getElementById('abonelik-modal').classList.remove('show');
  document.getElementById('abone-plan-ad').textContent   = plan + ' Plan';
  document.getElementById('abone-plan-fiyat').textContent = '₺' + fiyat + '/ay';
  ['abone-kart-no','abone-kart-tarih','abone-kart-cvv'].forEach(function(id) {
    var el = document.getElementById(id); if (el) { el.value = ''; el.style.borderColor = ''; }
  });
  var msg = document.getElementById('abone-msg');
  if (msg) msg.style.display = 'none';
  document.getElementById('abone-kart-modal').classList.add('show');
}

async function abonelikOdemeTamamla() {
  var kartNo = (document.getElementById('abone-kart-no') || {}).value || '';
  var tarih  = (document.getElementById('abone-kart-tarih') || {}).value || '';
  var cvv    = (document.getElementById('abone-kart-cvv') || {}).value || '';
  var msg    = document.getElementById('abone-msg');

  kartNo = kartNo.replace(/\s/g, '');
  if (kartNo.length < 16) { document.getElementById('abone-kart-no').style.borderColor = '#c8102e'; return; }
  if (tarih.trim().length < 4) { document.getElementById('abone-kart-tarih').style.borderColor = '#c8102e'; return; }
  if (cvv.trim().length < 3) { document.getElementById('abone-kart-cvv').style.borderColor = '#c8102e'; return; }

  var btn = document.getElementById('abone-odeme-btn');
  if (btn) { btn.textContent = '⏳ İşleniyor...'; btn.disabled = true; }

  setTimeout(async function() {
    if (btn) { btn.disabled = false; btn.innerHTML = '<span class="tr">Abone Ol</span><span class="en">Subscribe</span>'; }

    // Supabase subscriptions tablosuna yaz
    if (window.sb) {
      try {
        var res = await window.sb.auth.getUser();
        if (res.data.user) {
          var bitis = new Date();
          bitis.setMonth(bitis.getMonth() + 1);
          await window.sb.from('subscriptions').insert({
            user_id:    res.data.user.id,
            plan:       _abonePlanKey,
            status:     'active',
            expires_at: bitis.toISOString(),
            created_at: new Date().toISOString()
          });
        }
      } catch(e) { console.error('abonelik kayıt hatası:', e); }
    }

    document.getElementById('abone-kart-modal').classList.remove('show');
    odemeBasarili(_abonePlan, _aboneFiyat);

    // Abonelik kartını güncelle
    var aboneKart = document.querySelector('.abone-kart-bilgi');
    if (aboneKart) {
      aboneKart.querySelector('.abone-plan-adi') && (aboneKart.querySelector('.abone-plan-adi').textContent = _abonePlan + ' Plan');
    }

    // Fatura listesini yenile
    profilIstatistikYukle();
  }, 1800);
}



function abonelikModalAc() {
  // Aktif plana göre modal butonlarını güncelle
  var planAdi = document.getElementById('aktif-plan-adi');
  var aktifPlanText = planAdi ? planAdi.textContent : 'Free Plan';
  // Free butonu
  var freeBtn = document.querySelector('#abonelik-modal .btn-outline[disabled]');
  if (freeBtn) {
    if (aktifPlanText === 'Free Plan') {
      freeBtn.innerHTML = '<span class="tr">Mevcut Plan</span><span class="en">Current Plan</span>';
    } else {
      freeBtn.innerHTML = '<span class="tr">Free\'ye Geç</span><span class="en">Switch to Free</span>';
      freeBtn.disabled = false;
      freeBtn.onclick = function() { abonelikIptalEt(); };
    }
  }
  document.getElementById('abonelik-modal').classList.add('show');
}

async function abonelikIptalEt() {
  if (!window.sb) return;
  if (!confirm('Aboneliğinizi iptal etmek istediğinizden emin misiniz?')) return;
  try {
    var res = await window.sb.auth.getUser();
    if (!res.data.user) return;
    await window.sb.from('subscriptions')
      .update({ status: 'canceled' })
      .eq('user_id', res.data.user.id)
      .eq('status', 'active');

    var planAdi = document.getElementById('aktif-plan-adi');
    var planBitis = document.getElementById('aktif-plan-bitis');
    var planBtn = document.getElementById('plan-degistir-btn');
    var iptalWrap = document.getElementById('iptal-btn-wrap');
    if (planAdi) planAdi.textContent = 'Free Plan';
    if (planBitis) planBitis.innerHTML = '';
    if (planBtn) planBtn.innerHTML = '💳 <span class="tr">Planı Yükselt</span><span class="en">Upgrade Plan</span>';
    if (iptalWrap) iptalWrap.style.display = 'none';
    var rozet = document.getElementById('premium-rozet');
    if (rozet) rozet.style.display = 'none';
    document.getElementById('abonelik-modal').classList.remove('show');
    window._hasSubscription = false;
  } catch(e) { console.error('iptal hatası:', e); }
}

// ═══════════════════════════════════════════════════════════════
// İSTATİSTİKLER & FATURALAR
// ═══════════════════════════════════════════════════════════════
async function profilIstatistikYukle() {
  if (!window.sb) return;
  try {
    var res = await window.sb.auth.getUser();
    if (!res.data.user) return;
    var uid = res.data.user.id;

    // Paralel çek
    var [notRes, aiRes, buddyRes, purchaseRes, subRes] = await Promise.all([
      window.sb.from('notes').select('id', { count: 'exact', head: true }).eq('uploader_id', uid),
      window.sb.from('note_ai_cache').select('id', { count: 'exact', head: true }).eq('user_id', uid),
      window.sb.from('study_matches').select('id', { count: 'exact', head: true })
        .or('student1_id.eq.' + uid + ',student2_id.eq.' + uid),
      window.sb.from('purchases').select('id, amount, created_at, note_id, notes(title)').eq('user_id', uid).order('created_at', { ascending: false }),
      window.sb.from('subscriptions').select('id, created_at, plan, status, expires_at').eq('user_id', uid).eq('status', 'active').order('created_at', { ascending: false }).limit(1)
    ]);

    // İstatistik sayıları
    var el;
    el = document.getElementById('stat-yuklenen');   if (el) el.textContent = notRes.count || 0;
    el = document.getElementById('stat-ai');          if (el) el.textContent = aiRes.count || 0;
    el = document.getElementById('stat-arkadas');     if (el) el.textContent = buddyRes.count || 0;

    // İndirilen — purchases sayısı
    var purchaseCount = (purchaseRes.data || []).length;
    el = document.getElementById('stat-indirilen');  if (el) el.textContent = purchaseCount;


    // Aktif abonelik kartını güncelle
    var aktifSub = (subRes.data || []).find(function(s) { return s.status === 'active'; });
    var planAdi = document.getElementById('aktif-plan-adi');
    var planBitis = document.getElementById('aktif-plan-bitis');
    var planBtn = document.getElementById('plan-degistir-btn');
    var iptalWrap = document.getElementById('iptal-btn-wrap');

    if (aktifSub) {
      var planText = aktifSub.plan === 'premium_monthly' ? 'Pro Plan (Aylık)' : aktifSub.plan === 'premium_yearly' ? 'Pro Plan (Yıllık)' : aktifSub.plan;
      if (planAdi) planAdi.textContent = planText;
      if (planBitis && aktifSub.expires_at) {
        var bitis = new Date(aktifSub.expires_at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
        planBitis.innerHTML = '<span class="tr">' + bitis + "'a kadar</span>" + '<span class="en">Until ' + bitis + '</span>';
      }
      if (planBtn) planBtn.innerHTML = '💳 <span class="tr">Planı Değiştir</span><span class="en">Change Plan</span>';
      if (iptalWrap) iptalWrap.style.display = 'block';
      // Premium rozet
      var rozet = document.getElementById('premium-rozet');
      if (rozet) rozet.style.display = aktifSub.plan === 'premium_yearly' ? 'block' : 'none';
    } else {
      if (planAdi) planAdi.textContent = 'Free Plan';
      if (planBitis) planBitis.innerHTML = '';
      if (planBtn) planBtn.innerHTML = '💳 <span class="tr">Planı Yükselt</span><span class="en">Upgrade Plan</span>';
      if (iptalWrap) iptalWrap.style.display = 'none';
    }

    // Tüm subscriptions (fatura için, canceled dahil)
    var allSubsRes = await window.sb.from('subscriptions')
      .select('id, created_at, plan, status').eq('user_id', uid).order('created_at', { ascending: false });

    // Satın alınan notlar listesi
    var satinEl = document.getElementById('satin-alinan-notlar');
    if (satinEl) {
      var purchases = purchaseRes.data || [];
      if (!purchases.length) {
        satinEl.innerHTML = '<div style="font-size:12px;color:var(--muted);text-align:center;padding:8px"><span class="tr">Henüz satın alınan not yok.</span><span class="en">No purchased notes yet.</span></div>';
      } else {
        satinEl.innerHTML = purchases.map(function(p) {
          var baslik = (p.notes && p.notes.title) ? p.notes.title : 'Not';
          var tarih = p.created_at ? new Date(p.created_at).toLocaleDateString('tr-TR') : '';
          return '<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border)">' +
            '<span style="font-size:13px">' + baslik + '</span>' +
            '<span style="font-size:12px;color:var(--muted)">₺' + (p.amount || 0) + '</span>' +
          '</div>';
        }).join('');
      }
    }

    // Faturalar
    var faturaEl = document.getElementById('fatura-liste');
    if (faturaEl) {
      var subs = allSubsRes.data || [];
      var purs = purchaseRes.data || [];
      var tumFaturalar = [];

      subs.forEach(function(s) {
        tumFaturalar.push({
          baslik: (s.plan === 'premium_monthly' ? 'Pro Plan (Aylık)' : s.plan === 'premium_yearly' ? 'Pro Plan (Yıllık)' : 'Abonelik') + ' — ' + (s.created_at ? new Date(s.created_at).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' }) : ''),
          tarih: s.created_at ? new Date(s.created_at).toLocaleDateString('tr-TR') : '',
          tutar: s.plan === 'premium_monthly' ? 49 : s.plan === 'premium_yearly' ? 399 : 0,
          tip: 'Abonelik'
        });
      });
      purs.forEach(function(p) {
        tumFaturalar.push({
          baslik: (p.notes && p.notes.title) ? p.notes.title : 'Not Satın Alma',
          tarih: p.created_at ? new Date(p.created_at).toLocaleDateString('tr-TR') : '',
          tutar: p.amount || 0,
          tip: 'Tek seferlik'
        });
      });

      if (!tumFaturalar.length) {
        faturaEl.innerHTML = '<div style="text-align:center;padding:16px;color:var(--muted);font-size:13px"><span class="tr">Henüz fatura yok.</span><span class="en">No invoices yet.</span></div>';
      } else {
        faturaEl.innerHTML = tumFaturalar.map(function(f) {
          return '<div style="display:flex;justify-content:space-between;align-items:center;padding:12px;background:var(--gray);border-radius:9px">' +
            '<div>' +
              '<div style="font-weight:600;font-size:13px">' + f.baslik + '</div>' +
              '<div style="font-size:11.5px;color:var(--muted)">' + f.tarih + ' · ' + f.tip + '</div>' +
            '</div>' +
            '<div style="display:flex;align-items:center;gap:8px">' +
              '<span style="font-weight:700;color:var(--green)">₺' + f.tutar + '</span>' +
            '</div>' +
          '</div>';
        }).join('');
      }
    }

  } catch(e) { console.error('profil istatistik hata:', e); }
}


async function adminMesajiKontrolEt() {
  if (!window.sb) return;
  try {
    var res = await window.sb.auth.getUser();
    if (!res.data.user) return;

    // Admin profilini bul
    var { data: adminProfil } = await window.sb.from('profiles')
      .select('id').eq('role', 'admin').limit(1);
    if (!adminProfil || !adminProfil.length) return;
    var adminId = adminProfil[0].id;

    // Admin'den gelen okunmamış mesajları çek
    // Son 7 günde admin mesajı var mı
    var yediGunOnce = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    var { data: mesajlar } = await window.sb.from('messages')
      .select('content, created_at')
      .eq('sender_id', adminId)
      .eq('receiver_id', res.data.user.id)
      .gte('created_at', yediGunOnce)
      .order('created_at', { ascending: false })
      .limit(1);

    if (mesajlar && mesajlar.length) {
      var bildirim = document.getElementById('admin-mesaj-bildirim');
      if (bildirim) bildirim.style.display = 'block';
    }
  } catch(e) {}
}

document.addEventListener('DOMContentLoaded', function() {
  profilYukle();
  var _profRetry = 0;
  function _istatBaslat() {
    if (window.sb) { profilIstatistikYukle(); }
    else if (_profRetry++ < 30) { setTimeout(_istatBaslat, 100); }
  }
  _istatBaslat();
  adminMesajiKontrolEt();
});

async function profilYukle() {
  var ad = '', soyad = '', email = '', rol = '', bolum = '', sinif = '';

  // Supabase'den çek
  if (window.sb) {
    try {
      var res = await window.sb.auth.getUser();
      if (res.data && res.data.user) {
        email = res.data.user.email || '';
        var pr = await window.sb.from('profiles')
          .select('first_name, last_name, role, department, class_year')
          .eq('id', res.data.user.id).single();
        if (pr.data) {
          ad    = pr.data.first_name  || '';
          soyad = pr.data.last_name   || '';
          rol   = pr.data.role        || 'student';
          bolum = pr.data.department  || '';
          sinif = pr.data.class_year  ? String(pr.data.class_year) : '';
        }
      }
    } catch(e) {}
  }

  // Fallback: localStorage
  if (!ad) {
    var fullName = localStorage.getItem('userName') || '';
    var parts = fullName.split(' ');
    ad    = parts[0] || '';
    soyad = parts.slice(1).join(' ') || '';
  }
  if (!email) email = localStorage.getItem('userEmail') || '';
  if (!rol)   rol   = localStorage.getItem('userRole') || 'student';

  // Bölüm email'den çıkar
  if (email.includes('kirbas') || email.includes('karac') || email.includes('mutlu') || email.includes('tan.fevzi'))
    bolum = 'Bilgisayar M\u00fchendisli\u011fi';
  else if (email.includes('sonmez'))
    bolum = 'Bilgi Sistemleri M\u00fchendisli\u011fi';
  else if (email.includes('tokgoz'))
    bolum = 'Yaz\u0131l\u0131m M\u00fchendisli\u011fi';
  else if (email.includes('tuncay'))
    bolum = 'Bilgisayar M\u00fchendisli\u011fi';
  else
    bolum = '';

  var fullAd = ((ad || '') + ' ' + (soyad || '').toUpperCase()).trim();
  var initials = (ad.charAt(0) + soyad.charAt(0)).toUpperCase();
  var renkler = ['#1d3a8a','#c8102e','#059669','#7c3aed','#0e7490','#d97706','#e7961e','#be185d'];
  var hash = 0;
  for (var i = 0; i < fullAd.length; i++) hash += fullAd.charCodeAt(i);
  var renk = renkler[hash % renkler.length];

  // DOM güncelle
  var el;
  el = document.getElementById('profil-avatar');
  if (el) { el.textContent = initials; el.style.background = renk; }

  el = document.getElementById('profil-ad');
  if (el) el.textContent = fullAd || '...';

  el = document.getElementById('profil-email');
  if (el) el.textContent = email;

  el = document.getElementById('profil-input-ad');
  if (el) el.value = ad;

  el = document.getElementById('profil-input-soyad');
  if (el) el.value = soyad.toUpperCase();

  el = document.getElementById('profil-input-email');
  if (el) el.value = email;

  el = document.getElementById('profil-input-bolum');
  if (el) el.value = bolum;

  var sinifEl = document.getElementById('student-class');
  if (sinifEl && sinif) sinifEl.value = sinif;
}
// ─── PROFİL KAYDET ───────────────────────────────────────────
async function profilKaydet() {
  var ad    = (document.getElementById('profil-input-ad')    || {}).value || '';
  var soyad = (document.getElementById('profil-input-soyad') || {}).value || '';
  var bolum = (document.getElementById('profil-input-bolum') || {}).value || '';
  var sinif = (document.getElementById('student-class')      || {}).value || '';
  var btn   = document.querySelector('.profil-kaydet-btn');

  if (btn) { btn.disabled = true; btn.textContent = '⏳'; }

  var tamam = false;
  if (window.sb) {
    try {
      var res = await window.sb.auth.getUser();
      if (res.data && res.data.user) {
        var { error } = await window.sb.from('profiles').update({
          first_name: ad.trim(),
          last_name:  soyad.trim(),
          department: bolum || null,
          class_year: sinif ? parseInt(sinif) : null
        }).eq('id', res.data.user.id);

        if (!error) {
          tamam = true;
          var tamAd = (ad + ' ' + soyad).trim();
          localStorage.setItem('userName', tamAd);
          // Profil başlığı ve avatar güncelle
          var padEl = document.getElementById('profil-ad');
          if (padEl) padEl.textContent = tamAd;
          var avEl = document.getElementById('profil-avatar');
          if (avEl) avEl.textContent = ((ad.charAt(0) || '') + (soyad.charAt(0) || '')).toUpperCase() || '?';
          // Sidebar güncelle
          var sidebarName = document.getElementById('sidebar-name');
          if (sidebarName) sidebarName.textContent = tamAd;
          var sidebarAv = document.getElementById('sidebar-avatar');
          if (sidebarAv) sidebarAv.textContent = ((ad.charAt(0) || '') + (soyad.charAt(0) || '')).toUpperCase() || '?';
        }
      }
    } catch(e) {}
  }

  var l = localStorage.getItem('lang') || 'tr';
  if (btn) {
    btn.disabled = false;
    btn.textContent = tamam
      ? (l === 'en' ? '✅ Saved!' : '✅ Kaydedildi!')
      : (l === 'en' ? '❌ Error'  : '❌ Hata');
    setTimeout(function() {
      btn.innerHTML = '<span class="tr">Kaydet</span><span class="en">Save</span>';
      if (typeof setLang === 'function') setLang(l);
    }, 2000);
  }
}

// ─── Admin Mesaj Modalı ────────────────────────────────────────
async function adminMesajModalAc() {
  var modal = document.getElementById('admin-mesaj-modal');
  if (!modal) return;
  modal.style.display = 'flex';

  // Her iki badge'i sıfırla
  var bannerBadge = document.getElementById('admin-banner-badge');
  if (bannerBadge) bannerBadge.style.display = 'none';
  var sidebarBadge = document.getElementById('admin-msg-badge');
  if (sidebarBadge) sidebarBadge.style.display = 'none';

  var liste = document.getElementById('admin-mesaj-modal-liste');
  var isEn = document.body.classList.contains('lang-en');
  liste.innerHTML = '<div style="text-align:center;padding:20px;color:var(--muted);font-size:13px">' +
    (isEn ? 'Loading…' : 'Yükleniyor…') + '</div>';

  try {
    if (!window.sb) throw new Error('supabase yok');
    var res = await window.sb.auth.getUser();
    if (!res.data.user) throw new Error('kullanici yok');

    var { data: adminProfil } = await window.sb.from('profiles')
      .select('id').eq('role', 'admin').limit(1);
    if (!adminProfil || !adminProfil.length) throw new Error('admin yok');
    var adminId = adminProfil[0].id;

    var yirmiGunOnce = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString();
    var { data: mesajlar } = await window.sb.from('messages')
      .select('content, created_at')
      .eq('sender_id', adminId)
      .eq('receiver_id', res.data.user.id)
      .gte('created_at', yirmiGunOnce)
      .order('created_at', { ascending: false })
      .limit(10);

    if (!mesajlar || !mesajlar.length) {
      liste.innerHTML = '<div style="text-align:center;padding:24px;color:var(--muted);font-size:13px">' +
        (isEn ? 'No messages from admin.' : 'Admin\'den mesaj yok.') + '</div>';
      return;
    }

    liste.innerHTML = mesajlar.map(function(m) {
      var tarih = new Date(m.created_at).toLocaleDateString('tr-TR', {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
      return '<div style="background:var(--gray);border-radius:10px;padding:13px 15px;border-left:3px solid var(--blue)">' +
        '<div style="font-size:11px;color:var(--muted);margin-bottom:5px">🛡️ Admin · ' + tarih + '</div>' +
        '<div style="font-size:13px;line-height:1.55;color:var(--text)">' + escHtml(m.content) + '</div>' +
        '</div>';
    }).join('');

  } catch(e) {
    liste.innerHTML = '<div style="text-align:center;padding:20px;color:var(--muted);font-size:13px">' +
      (isEn ? 'Could not load messages.' : 'Mesajlar yüklenemedi.') + '</div>';
  }
}

function adminMesajModalKapat() {
  var modal = document.getElementById('admin-mesaj-modal');
  if (modal) modal.style.display = 'none';
  // Her iki badge'i kapat ve okundu olarak işaretle
  var bannerBadge = document.getElementById('admin-banner-badge');
  if (bannerBadge) bannerBadge.style.display = 'none';
  var sidebarBadge = document.getElementById('admin-msg-badge');
  if (sidebarBadge) sidebarBadge.style.display = 'none';
  localStorage.setItem('adminMsgRead', Date.now());
}

function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}


// ─── KULLANICI REHBERİ (ONBOARDING) ─────────────────────────────────────────

function baslatProfilTuru() {
  const turTamamlandi = localStorage.getItem('profilTuruTamamlandi');
  if (turTamamlandi === 'evet' || !window.driver) return;

  // Elementin sayfada var olup olmadığını kontrol et
  function elementVarMi(sel) {
    try { return !!document.querySelector(sel); } catch(e) { return false; }
  }

  const driverObj = window.driver.js.driver({
    showProgress: true,
    animate: true,
    allowClose: true,
    doneBtnText: t('Bitir', 'Done'),
    closeBtnText: t('Kapat', 'Close'),
    nextBtnText: t('İleri', 'Next') + ' ➔',
    prevBtnText: '⬅ ' + t('Geri', 'Back'),
    onDestroyStarted: () => {
      localStorage.setItem('profilTuruTamamlandi', 'evet');
      driverObj.destroy();
    },
    steps: [
      {
        element: '#admin-mesaj-bildirim',
        popover: { title: 'Admin Bildirimleri 📬', description: 'Admin sana mesaj gönderdiğinde burada bildirim belirir. Tıklayarak mesajları okuyabilirsin.', side: 'bottom', align: 'start' }
      },
      {
        element: '.two-col',
        popover: { title: 'Profil Kartı 👤', description: 'Sol tarafta abonelik planın ve hesap aksiyonların, sağda ise kişisel bilgilerini düzenleyebileceğin form var.', side: 'bottom', align: 'center' }
      },
      {
        element: '#abonelik-durumu, .two-col > .card:first-child',
        popover: { title: 'Abonelik 💳', description: 'Mevcut planını buradan görebilir, "Planı Yükselt" ile premium özelliklere erişebilirsin.', side: 'right', align: 'start' }
      },
      {
        element: '.two-col > .card:last-child',
        popover: { title: 'Bilgileri Düzenle ✏️', description: 'Ad, soyad, bölüm ve sınıf bilgilerini güncelleyip "Kaydet" butonuna basabilirsin.', side: 'left', align: 'start' }
      },
    ]
  });

  driverObj.drive();
}

window.addEventListener('load', () => {
  setTimeout(baslatProfilTuru, 800);
});