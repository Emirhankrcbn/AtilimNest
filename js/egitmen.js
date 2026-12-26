// ─── TAKVİM ──────────────────────────────────────────────────
var gecerliTarih = new Date();

var _gunIndexTR = {
  'Pazartesi': 1, 'Salı': 2, 'Çarşamba': 3,
  'Perşembe': 4, 'Cuma': 5, 'Cumartesi': 6, 'Pazar': 0
};

function _ofisGunleri() {
  return ofisData
    .filter(function(o) { return o.aktif; })
    .map(function(o) { return _gunIndexTR[o.gun]; })
    .filter(function(v) { return v !== undefined; });
}

function drawCalendar(boxId, labelTrId, labelEnId) {
  var box     = document.getElementById(boxId);
  var labelTR = document.getElementById(labelTrId);
  var labelEN = document.getElementById(labelEnId);
  if (!box) return;
  var bugun = new Date();
  var yil   = gecerliTarih.getFullYear();
  var ay    = gecerliTarih.getMonth();
  var ayTR  = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
  var ayEN  = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  if (labelTR) labelTR.textContent = ayTR[ay] + ' ' + yil;
  if (labelEN) labelEN.textContent = ayEN[ay] + ' ' + yil;
  var bosluk   = (new Date(yil, ay, 1).getDay() + 6) % 7;
  var topGun   = new Date(yil, ay + 1, 0).getDate();
  var ofisGunler = _ofisGunleri();
  var html = '';
  for (var i = 0; i < bosluk; i++) html += '<div class="cal-day empty"></div>';
  for (var g = 1; g <= topGun; g++) {
    var cls = 'cal-day';
    var gunIndex = new Date(yil, ay, g).getDay();
    if (g === bugun.getDate() && ay === bugun.getMonth() && yil === bugun.getFullYear()) cls += ' today';
    if (ofisGunler.indexOf(gunIndex) !== -1) cls += ' has-slot';
    html += '<div class="' + cls + '">' + g + '</div>';
  }
  box.innerHTML = html;
}

function takvimiOlustur() { drawCalendar('dinamik-takvim-gunleri', 'cal-month-tr', 'cal-month-en'); }
function ayGeri()  { gecerliTarih.setMonth(gecerliTarih.getMonth() - 1); takvimiOlustur(); }
function ayIleri() { gecerliTarih.setMonth(gecerliTarih.getMonth() + 1); takvimiOlustur(); }

// ─── OFİS SAATLERİ VERİSİ ────────────────────────────────────
var ofisData = (function() {
  try {
    var s = localStorage.getItem('aunest_ofis_data');
    if (s) {
      var p = JSON.parse(s);
      if (Array.isArray(p) && p.length) return p;
    }
  } catch(e) {}
  var varsayilan = [
    { id: 1, gun: 'Çarşamba', baslangic: '11:30', bitis: '13:20', aktif: true },
    { id: 2, gun: 'Perşembe',  baslangic: '11:30', bitis: '13:20', aktif: true }
  ];
  try { localStorage.setItem('aunest_ofis_data', JSON.stringify(varsayilan)); } catch(e) {}
  return varsayilan;
}());

// egitmen.js - Sadece Ana Sayfa (Dashboard) Fonksiyonları

let currentUser = null;

async function initEgitmen() {
  if (!window.sb) return;
  const { data: { user } } = await window.sb.auth.getUser();
  if (!user) {
    window.location.href = '../html/index.html';
    return;
  }
  currentUser = user;
  
  // Sadece Ana Sayfa Fonksiyonları Çalıştırılır
  dashboardRandevulariYukle();
  dashboardMesajSayisiniYukle();
  ofisSupabaseYukle();
  ofisAnaSayfaRender();
  takvimiOlustur();
}

// ══════════════════════════════════════════════════════════════
//  DASHBOARD (ANA SAYFA) FONKSİYONLARI
// ══════════════════════════════════════════════════════════════
async function dashboardRandevulariYukle() {
  const tbody = document.getElementById('req-tbody-dash');
  try {
    const { data: randevular, error } = await window.sb
      .from('appointments')
      .select('*')
      .eq('instructor_id', currentUser.id)
      .eq('status', 'pending')
      .order('created_at', { ascending: false });
      
    if (error) throw error;

    const count = randevular ? randevular.length : 0;
    
    // Sayaçları Güncelle
    if (document.getElementById('pendingCount')) document.getElementById('pendingCount').innerText = count;
    if (document.getElementById('pendingText')) document.getElementById('pendingText').innerText = count;
    if (document.getElementById('pendingTextEN')) document.getElementById('pendingTextEN').innerText = count;

    if (!tbody) return;
    
    if (count === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 30px; color: var(--muted);">📬 ' + t('Yeni randevu talebi yok.','No pending appointment requests.') + '</td></tr>';
      return;
    }
    
    // Son 4 randevuyu tabloya bas
    const gosterilecek = randevular.slice(0, 4);
    tbody.innerHTML = gosterilecek.map(r => `
      <tr style="border-bottom: 1px solid var(--border);">
        <td style="padding: 12px 10px; font-weight: 600; color: var(--text);">${r.student_name || t('Öğrenci','Student')}</td>
        <td style="padding: 12px 10px; font-size: 13px; color: var(--muted);">${(r.topic || '-').substring(0,25)}...</td>
        <td style="padding: 12px 10px; font-size: 13px;">${r.scheduled_at ? new Date(r.scheduled_at).toLocaleDateString((localStorage.getItem('lang')||'tr')==='en'?'en-US':'tr-TR',{day:'numeric',month:'short'}) : '-'} <br> <span style="color:var(--muted)">${r.scheduled_at ? new Date(r.scheduled_at).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'}) : '-'}</span></td>
        <td style="padding: 12px 10px; text-align: center;">
          <button onclick="window.location.href='egitmen-randevular.html'" style="padding: 6px 12px; background: var(--blue); color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 11px;">İncele</button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    if(tbody) tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: var(--red);">Veriler yüklenemedi.</td></tr>';
  }
}

async function dashboardMesajSayisiniYukle() {
  try {
    const { data: messages, error } = await window.sb
      .from('messages')
      .select('id')
      .eq('receiver_id', currentUser.id)
      .eq('is_read', false);
      
    if (!error && document.getElementById('yeni-mesajlar-sayisi')) {
      document.getElementById('yeni-mesajlar-sayisi').innerText = messages.length;
    }
  } catch (err) {}
}

// ══════════════════════════════════════════════════════════════
//  ÇIKIŞ YAP İŞLEMİ
// ══════════════════════════════════════════════════════════════
async function cikisYap() {
  try { if (window.sb) await window.sb.auth.signOut(); } catch(e) {}
  localStorage.removeItem('loggedIn');
  localStorage.removeItem('userRole');
  localStorage.removeItem('userName');
  localStorage.removeItem('userEmail');
  window.location.href = '../html/index.html';
}

window.addEventListener('load', initEgitmen);

function ofisModalAc() {
  document.getElementById('ofis-modal').classList.add('show');
  ofisSekmeDegistir(1);
  ofisListesiRender();
}

function ofisModalKapat() {
  document.getElementById('ofis-modal').classList.remove('show');
}

function ofisSekmeDegistir(n) {
  document.getElementById('ofis-sekme-1').style.display = n === 1 ? '' : 'none';
  document.getElementById('ofis-sekme-2').style.display = n === 2 ? '' : 'none';
  document.getElementById('ofis-tab-1').classList.toggle('aktif', n === 1);
  document.getElementById('ofis-tab-2').classList.toggle('aktif', n === 2);
}

function ofisListesiRender() {
  var liste = document.getElementById('ofis-liste');
  var bos   = document.getElementById('ofis-bos');
  if (!liste) return;
  if (!ofisData.length) {
    liste.innerHTML = '';
    if (bos) bos.style.display = 'block';
    return;
  }
  if (bos) bos.style.display = 'none';
  var _gunEN = {'Pazartesi':'Monday','Salı':'Tuesday','Çarşamba':'Wednesday','Perşembe':'Thursday','Cuma':'Friday','Cumartesi':'Saturday','Pazar':'Sunday'};
  liste.innerHTML = ofisData.map(function(o) {
    var _gl = localStorage.getItem('lang')||'tr';
    var _gun = _gl==='en' ? (_gunEN[o.gun]||o.gun) : o.gun;
    return '<div style="display:flex;align-items:center;justify-content:space-between;' +
      'padding:12px 14px;border:1.5px solid var(--border);border-radius:10px;background:var(--card);gap:12px">' +
      '<div>' +
        '<div style="font-weight:700;font-size:13px">' + _gun + ' · ' + o.baslangic + ' – ' + o.bitis + '</div>' +
        '<div style="font-size:11px;color:var(--muted);margin-top:2px">' +
          (o.aktif ? '<span style="color:var(--green)">● ' + t('Aktif','Active') + '</span>' : '<span style="color:var(--muted)">● ' + t('Pasif','Inactive') + '</span>') +
        '</div>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:8px">' +
        '<div onclick="ofisToggle(' + o.id + ')" style="width:40px;height:22px;border-radius:11px;' +
          'background:' + (o.aktif ? 'var(--green)' : 'rgba(0,0,0,0.15)') + ';cursor:pointer;position:relative;transition:background 0.2s;flex-shrink:0">' +
          '<div style="position:absolute;top:3px;' + (o.aktif ? 'right:3px' : 'left:3px') + ';width:16px;height:16px;border-radius:50%;background:#fff;transition:all 0.2s"></div>' +
        '</div>' +
        '<button onclick="ofisKaldir(' + o.id + ')" style="background:none;border:none;color:var(--muted);font-size:16px;cursor:pointer;padding:2px 4px">✕</button>' +
      '</div>' +
    '</div>';
  }).join('');
}

function ofisToggle(id) {
  var o = ofisData.find(function(x) { return x.id === id; });
  if (o) { o.aktif = !o.aktif; ofisListesiRender(); ofisGuncelle(); }
}

function ofisKaldir(id) {
  ofisData = ofisData.filter(function(x) { return x.id !== id; });
  ofisListesiRender();
  ofisGuncelle();
}

function ofisEkle() {
  var gun = document.getElementById('ofis-gun').value;
  var bas = document.getElementById('ofis-baslangic').value;
  var bit = document.getElementById('ofis-bitis').value;
  var msg = document.getElementById('ofis-ekle-msg');
  if (!bas || !bit || bas >= bit) {
    if (msg) { msg.textContent = '⚠️ ' + t('Geçerli bir saat aralığı girin.', 'Enter a valid time range.'); msg.style.display='block'; msg.style.background='#FEE2E2'; msg.style.color='#991B1B'; }
    return;
  }
  // Aynı gün + çakışan saat kontrolü
  var cakisan = ofisData.find(function(o) {
    return o.gun === gun && o.baslangic === bas && o.bitis === bit;
  });
  if (cakisan) {
    if (msg) { msg.textContent = '⚠️ ' + t('Bu saat zaten ekli.', 'This time slot already exists.'); msg.style.display='block'; msg.style.background='#FEE2E2'; msg.style.color='#991B1B'; }
    return;
  }
  ofisData.push({ id: Date.now(), gun: gun, baslangic: bas, bitis: bit, aktif: true });
  if (msg) { msg.textContent = '✅ ' + t('Eklendi!', 'Added!'); msg.style.display='block'; msg.style.background='#D1FAE5'; msg.style.color='#065F46'; }
  setTimeout(function() { if (msg) msg.style.display='none'; ofisSekmeDegistir(1); ofisListesiRender(); ofisGuncelle(); }, 1200);
  ofisLocalKaydet();
  ofisSupabaseKaydet();
}


function ofisAnaSayfaRender() {
  var div = document.getElementById('ofis-display');
  if (!div) return;

  var l = localStorage.getItem('lang') || 'tr';
  var gunEN = { 'Pazartesi':'Monday','Salı':'Tuesday','Çarşamba':'Wednesday','Perşembe':'Thursday','Cuma':'Friday' };

  if (!ofisData.length) {
    div.innerHTML = '<div style="color:var(--muted);font-size:13px;padding:8px 0">' +
      (l === 'en' ? 'No office hours.' : 'Ofis saati yok.') + '</div>';
    return;
  }

  div.innerHTML = ofisData.map(function(o) {
    var gunAd = l === 'en' ? (gunEN[o.gun] || o.gun) : o.gun;
    return '<div class="office-row" style="' + (!o.aktif ? 'opacity:0.45;' : '') + '">' +
      '<div class="off-day">' +
        gunAd + ' ' + o.baslangic + '–' + o.bitis +
        (!o.aktif ? ' <span style="font-size:10px;color:var(--muted);margin-left:4px">(' + t('Pasif','Inactive') + ')</span>' : '') +
      '</div>' +
      '<div class="off-stat" style="color:' + (o.aktif ? 'var(--green)' : 'var(--muted)') + '">' +
        '● ' + (o.aktif ? t('Aktif','Active') : t('Pasif','Inactive')) +
      '</div>' +
    '</div>';
  }).join('');

  // Browser repaint zorla — render blocking durumunda içeriği görünür yap
  void div.offsetHeight;
}

// ofisData değişince hem ana sayfa hem takvimi güncelle
function ofisGuncelle() {
  ofisAnaSayfaRender();
  takvimiOlustur();
  ofisLocalKaydet();
  ofisSupabaseKaydet();
}

function ofisLocalKaydet() {
  // Öğrenci tarafının okuyabilmesi için localStorage'a da kaydet
  try { localStorage.setItem('aunest_ofis_data', JSON.stringify(ofisData)); } catch(e) {}
}

async function ofisSupabaseKaydet() {
  if (!window.sb) return;
  var res = await window.sb.auth.getUser();
  if (!res.data.user) return;
  try { await window.sb.from('profiles').update({ office_hours: JSON.stringify(ofisData) }).eq('id', res.data.user.id); } catch(e) {}
}

async function ofisSupabaseYukle() {
  // ofisData zaten başlatılırken localStorage'dan yüklendi (veya hardcode).
  // Supabase'den daha güncel veri varsa güncelle.
  if (!window.sb) return;
  try {
    var res = await window.sb.auth.getUser();
    if (!res.data || !res.data.user) return;
    var { data } = await window.sb
      .from('profiles')
      .select('office_hours')
      .eq('id', res.data.user.id)
      .single();
    if (data && data.office_hours) {
      var p = JSON.parse(data.office_hours);
      if (Array.isArray(p) && p.length) {
        ofisData = p;
        try { localStorage.setItem('aunest_ofis_data', JSON.stringify(ofisData)); } catch(e) {}
        ofisAnaSayfaRender();
            }
    }
  } catch(e) {}
}



// ─── KARAR KAYIT (kalıcı — sayfa yenilense de korunur) ──────
function egitmenKarariKaydet(id, durum) {
  try {
    var kararlar = JSON.parse(localStorage.getItem('aunest_egitmen_kararlar') || '{}');
    kararlar[id] = durum;
    localStorage.setItem('aunest_egitmen_kararlar', JSON.stringify(kararlar));
  } catch(e) {}
}

function egitmenKarariSil(id) {
  try {
    var kararlar = JSON.parse(localStorage.getItem('aunest_egitmen_kararlar') || '{}');
    delete kararlar[id];
    localStorage.setItem('aunest_egitmen_kararlar', JSON.stringify(kararlar));
  } catch(e) {}
}

// ─── ÖĞRENCIYE BİLDİR (localStorage) ────────────────────────
function ogrenciRandevuBildir(id, durum, redSebebi) {
  try {
    var key    = 'aunest_randevu_' + id;
    var mevcut = JSON.parse(localStorage.getItem('aunest_randevular') || '{}');
    mevcut[id] = { durum: durum, redSebebi: redSebebi || '' };
    localStorage.setItem('aunest_randevular', JSON.stringify(mevcut));
  } catch(e) {}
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


// ─── ÖĞRENCIDEN GELEN RANDEVULARI YÜKLE ─────────────────────
function ogrenciRandevulariniYukle() {
  // Daha önce karar verilmiş randevuları filtrele (demo dahil)
  try {
    var kararlar = JSON.parse(localStorage.getItem('aunest_egitmen_kararlar') || '{}');
    randevuData = randevuData.filter(function(r) {
      return !kararlar[r.id];
    });
  } catch(e) {}

  // localStorage'dan öğrenci randevularını al (anlık fallback)
  try {
    var kararlar2 = JSON.parse(localStorage.getItem('aunest_egitmen_kararlar') || '{}');
    var list = JSON.parse(localStorage.getItem('aunest_egitmen_randevular') || '[]');
    list.forEach(function(r) {
      if (kararlar2[r.id]) return;
      var mevcut = randevuData.find(function(x) { return x.id === r.id; });
      if (mevcut) return;
      randevuData.push({
        id:       r.id,
        ogrenci:  r.ogrenci,
        initials: r.initials,
        renk:     r.renk,
        ders:     r.ders,
        konu:     r.konu,
        konuEN:   r.konuEN || r.konu,
        saat:     r.saat,
        saatEN:   r.saatEN || r.saat,
        sure:     r.sure,
        sureEN:   r.sureEN || r.sure,
        durum:    r.durum || 'bekliyor'
      });
    });
  } catch(e) {}

  // Supabase'den de çek (instructor_id ile filtreli — RLS düzeltildiyse çalışır)
  ogrenciRandevulariniSupabasedenYukle();
}

async function ogrenciRandevulariniSupabasedenYukle() {
  if (!window.sb) return;
  try {
    var res = await window.sb.auth.getUser();
    if (!res.data.user) return;

    var { data: appts } = await window.sb
      .from('appointments')
      .select('id, student_name, topic, course, scheduled_at, duration_minutes, location, status, rejection_reason')
      .eq('instructor_id', res.data.user.id)
      .eq('status', 'pending')
      .order('scheduled_at', { ascending: true });

    if (!appts || !appts.length) return;

    var renkler = ['#1d3a8a','#059669','#7c3aed','#c8102e','#0e7490'];

    appts.forEach(function(a, i) {
      var mevcut = randevuData.find(function(x) { return x.id === a.id; });
      if (mevcut) return;

      var ad = a.student_name || 'Ogrenci';
      var initials = ad.split(' ').map(function(w) { return w.charAt(0); }).join('').toUpperCase();
      var tarih = a.scheduled_at ? new Date(a.scheduled_at).toLocaleDateString('tr-TR') : '';
      var saat  = a.scheduled_at ? new Date(a.scheduled_at).toLocaleTimeString('tr-TR', { hour:'2-digit', minute:'2-digit' }) : '';

      randevuData.push({
        id:       a.id,
        ogrenci:  ad,
        initials: initials,
        renk:     renkler[i % renkler.length],
        ders:     a.course || a.topic || '',
        konu:     a.topic || '',
        konuEN:   a.topic || '',
        saat:     tarih + ' ' + saat,
        saatEN:   tarih + ' ' + saat,
        sure:     (a.duration_minutes || 30) + ' ' + t('dk','min'),
        
        durum:    'bekliyor'
      });
    });

    renderTablolar();
  } catch(e) {}
}



// ─── INIT ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', function() {
  if (localStorage.getItem('egitmenDark') === 'true') {
    dark = true;
    document.body.classList.add('dark');
    var dt = document.getElementById('dark-toggle'); if (dt) dt.classList.add('on');
    var di = document.getElementById('dark-icon'); if (di) di.textContent = '☀️';
  }
  setLang(lang);
  takvimiOlusturCourses();
  programYukle();
  ogrenciRandevulariniYukle();
  gecmisYukle();
  renderTablolar();
  renderGecmis();
  // Tüm sync işlemler bittikten sonra ofis render
  setTimeout(function() {
    ofisAnaSayfaRender();
      ofisSupabaseYukle();
  }, 300);
});

// ─── DİL DEĞİŞİNCE YENİLE ────────────────────────────────────
document.addEventListener('langChanged', function() {
  // Dashboard içeriğini yenile
  if (typeof dashboardRandevulariYukle === 'function') dashboardRandevulariYukle();
  if (typeof dashboardMesajSayisiniYukle === 'function') dashboardMesajSayisiniYukle();
  if (typeof ofisAnaSayfaRender === 'function') ofisAnaSayfaRender();
});