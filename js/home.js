// home.js — Ana Sayfa (Dinamik)

function getLang() { return localStorage.getItem('lang') || 'tr'; }
function t(tr, en) { return getLang() === 'en' ? en : tr; }

var renkPaleti = ['#003087','#1a5e38','#7c3aed','#0e7490','#d97706','#be185d'];
function avatarRenk(id) {
  var h = 0; for (var i = 0; i < (id||'').length; i++) h += id.charCodeAt(i);
  return renkPaleti[h % renkPaleti.length];
}
function avatarHarf(isim) {
  var p = (isim||'').split(' ').filter(Boolean);
  return p.length >= 2 ? (p[0][0]+p[p.length-1][0]).toUpperCase() : (isim||'?').substring(0,2).toUpperCase();
}

document.addEventListener('DOMContentLoaded', function() {
  var _homeRetry = 0;
  function _homeBaslat() {
    if (window.sb) { _homeYukle(); }
    else if (_homeRetry++ < 30) { setTimeout(_homeBaslat, 100); }
  }
  _homeBaslat();
});

async function _homeYukle() {
  if (!window.sb) return;

  var res = await window.sb.auth.getUser();
  if (!res.data || !res.data.user) return;
  var userId = res.data.user.id;

  // Kullanıcı adı
  var { data: profil } = await window.sb.from('profiles')
    .select('first_name, last_name').eq('id', userId).single();
  if (profil) {
    var isim = ((profil.first_name||'') + ' ' + (profil.last_name||'')).trim();
    var ad   = profil.first_name || isim;
    var el1  = document.getElementById('home-user-name');
    var el2  = document.getElementById('home-user-name-en');
    if (el1) el1.textContent = ad;
    if (el2) el2.textContent = ad;
  }

  // Paralel yükle
  await Promise.all([
    _yukleNotlar(userId),
    _yukleRandevu(userId),
    _yukleBuddies(userId),
    _yukleIstatistikler(userId)
  ]);
};

// ─── İSTATİSTİKLER ───────────────────────────────────────────
async function _yukleIstatistikler(userId) {
  // Notlar sayısı
  var { count: notSay } = await window.sb.from('notes')
    .select('id', { count: 'exact', head: true }).eq('uploader_id', userId);
  var el = document.getElementById('stat-notlar');
  if (el) el.textContent = notSay || 0;

  // AI özet sayısı
  var { count: aiSay } = await window.sb.from('note_ai_cache')
    .select('id', { count: 'exact', head: true }).eq('user_id', userId);
  var elAi = document.getElementById('stat-ai');
  if (elAi) elAi.textContent = aiSay || 0;

  // Aktif randevu
  var bugunBaslangic = new Date(); bugunBaslangic.setHours(0,0,0,0);
  var bugun = bugunBaslangic.toISOString();
  var { count: ranSay } = await window.sb.from('appointments')
    .select('id', { count: 'exact', head: true })
    .eq('student_id', userId)
    .in('status', ['pending', 'bekliyor', 'onaylandi', 'approved'])
    .gte('scheduled_at', bugun);
  var elRan = document.getElementById('stat-randevu');
  if (elRan) elRan.textContent = ranSay || 0;

  // Çalışma arkadaşı
  var { data: m1 } = await window.sb.from('study_matches').select('id').eq('student1_id', userId);
  var { data: m2 } = await window.sb.from('study_matches').select('id').eq('student2_id', userId);
  var elBud = document.getElementById('stat-buddies');
  if (elBud) elBud.textContent = ((m1||[]).length + (m2||[]).length);
}

// ─── SON NOTLAR ───────────────────────────────────────────────
async function _yukleNotlar(userId) {
  var grid = document.getElementById('home-notlar-grid');
  if (!grid) return;

  var { data: notlar } = await window.sb.from('notes')
    .select('id, title, course, uploader_name, access_type, price, is_free, note_ratings(rating)')
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(9);

  if (!notlar || !notlar.length) {
    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:24px;color:var(--muted);font-size:13px">' +
      t('Henüz onaylanmış not yok.','No approved notes yet.') + '</div>';
    return;
  }

  function _dersRenk(course) {
    var d = (course||'').split(' ')[0].toUpperCase();
    if (d.startsWith('CMPE')) return { col:'#1f91dc', bg:'#d0eeff' };
    if (d.startsWith('ISE'))  return { col:'#7c3aed', bg:'#ede0ff' };
    if (d.startsWith('SE'))   return { col:'#ffa500', bg:'#fff3cc' };
    if (d.length >= 8)        return { col:'#c84153', bg:'#fde8ed' };
    return { col:'#098765', bg:'#e0f5f2' };
  }

  grid.innerHTML = notlar.map(function(n) {
    var dr     = _dersRenk(n.course);
    var isFree = n.is_free || n.access_type === 'free';
    var fiyatRenk = isFree ? '#15803d' : '#c8102e';
    var fiyatText = isFree ? t('Ücretsiz','Free') : (n.price ? n.price + ' ₺' : t('Ücretli','Paid'));
    return '<div class="note-card" onclick="goTo(\'notes\')" style="cursor:pointer;border-left:3px solid ' + dr.col + ';transition:box-shadow 0.15s" onmouseover="this.style.boxShadow=\'0 4px 16px rgba(0,0,0,0.10)\'" onmouseout="this.style.boxShadow=\'\'">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
        '<span style="font-size:10px;font-weight:700;background:' + dr.bg + ';color:' + dr.col + ';padding:2px 8px;border-radius:6px">' + (n.course||'—') + '</span>' +
        '<span style="font-size:11px;font-weight:700;color:' + fiyatRenk + '">' + fiyatText + '</span>' +
      '</div>' +
      '<div style="font-weight:700;font-size:12.5px;margin-bottom:3px;line-height:1.3;color:var(--text)">' + (n.title||'—') + '</div>' +
      '<div style="font-size:11px;color:var(--muted)">' + (n.uploader_name||'') + '</div>' +
      (function(r){ return r.length ? '<div style="font-size:11px;color:#f59e0b;margin-top:4px">⭐ ' + (r.reduce(function(s,x){return s+x.rating;},0)/r.length).toFixed(1) + ' <span style="color:var(--muted)">(' + r.length + ')</span></div>' : ''; })(n.note_ratings||[]) +
    '</div>';
  }).join('');
}

// ─── YAKLAŞAN RANDEVU ─────────────────────────────────────────
async function _yukleRandevu(userId) {
  var wrap = document.getElementById('home-randevu-wrap');
  if (!wrap) return;

  var bugunBaslangic = new Date(); bugunBaslangic.setHours(0,0,0,0);
  var bugun = bugunBaslangic.toISOString();
  var { data: randevular } = await window.sb.from('appointments')
    .select('id, scheduled_at, instructor_name, location, status')
    .eq('student_id', userId)
    .in('status', ['pending', 'bekliyor', 'onaylandi', 'approved'])
    .gte('scheduled_at', bugun)
    .order('scheduled_at', { ascending: true })
    .limit(1);

  if (!randevular || !randevular.length) {
    wrap.innerHTML = '<div style="text-align:center;padding:12px;color:var(--muted);font-size:13px">' +
      t('Yaklaşan randevu yok.','No upcoming appointments.') + '</div>';
    return;
  }

  var r = randevular[0];
  var tarih = r.scheduled_at ? new Date(r.scheduled_at).toLocaleDateString(
    (localStorage.getItem('lang')||'tr') === 'en' ? 'en-US' : 'tr-TR',
    { day:'numeric', month:'long' }
  ) : '—';
  var saat = r.scheduled_at ? new Date(r.scheduled_at).toLocaleTimeString('tr-TR', { hour:'2-digit', minute:'2-digit' }) : '';
  var durumRenk = r.status === 'onaylandi' ? '#15803d' : '#92400e';
  var durumText = r.status === 'onaylandi' ? '✅ ' + t('Onaylandı','Approved') : '🕐 ' + t('Bekliyor','Pending');
  wrap.innerHTML =
    '<div style="background:var(--gray);border-radius:10px;padding:12px">' +
      '<div style="font-weight:700;font-size:14px">' + (r.instructor_name||'—') + '</div>' +
      '<div style="font-size:12px;color:var(--muted);margin-bottom:6px">' + (r.location||'') + '</div>' +
      '<div style="font-size:13px;color:var(--blue);font-weight:600">📅 ' + tarih + (saat ? ', ' + saat : '') + '</div>' +
      '<div style="font-size:11px;font-weight:700;color:' + durumRenk + ';margin-top:4px">' + durumText + '</div>' +
    '</div>';
}

// ─── ÇALIŞMA ARKADAŞLARI ─────────────────────────────────────
async function _yukleBuddies(userId) {
  var wrap = document.getElementById('home-buddies-wrap');
  if (!wrap) return;

  var { data: m1 } = await window.sb.from('study_matches')
    .select('student2_id, course').eq('student1_id', userId);
  var { data: m2 } = await window.sb.from('study_matches')
    .select('student1_id, course').eq('student2_id', userId);

  var matches = [];
  (m1||[]).forEach(function(m) { matches.push({ id: m.student2_id, course: m.course }); });
  (m2||[]).forEach(function(m) { matches.push({ id: m.student1_id, course: m.course }); });

  // Duplicate kaldır
  var seen = {}; matches = matches.filter(function(m) { if (seen[m.id]) return false; seen[m.id]=true; return true; });

  if (!matches.length) {
    wrap.innerHTML = '<div style="text-align:center;padding:12px;color:var(--muted);font-size:13px">' +
      t('Henüz çalışma arkadaşın yok.','No study buddies yet.') + '</div>';
    return;
  }

  var ids = matches.slice(0,3).map(function(m){ return m.id; });
  var { data: profiller } = await window.sb.from('profiles')
    .select('id, first_name, last_name').in('id', ids);
  var pm = {}; (profiller||[]).forEach(function(p){ pm[p.id]=p; });

  wrap.innerHTML = matches.slice(0,3).map(function(m) {
    var p     = pm[m.id] || {};
    var isim  = ((p.first_name||'') + ' ' + (p.last_name||'')).trim() || 'Öğrenci';
    var av    = avatarHarf(isim);
    var renk  = avatarRenk(m.id);
    return '<div style="display:flex;align-items:center;gap:10px">' +
      '<div class="avatar" style="background:' + renk + ';width:36px;height:36px;font-size:12px">' + av + '</div>' +
      '<div>' +
        '<div style="font-size:13px;font-weight:600">' + isim + '</div>' +
        '<div style="font-size:11.5px;color:var(--muted)">' + (m.course||'') + '</div>' +
      '</div>' +
    '</div>';
  }).join('');
}


// ─── ANA SAYFA NOT ARAMA ──────────────────────────────────────
function homeNotAra(val) {
  // Yazarken recently grid'i filtrele (anlık feedback)
  var q = (val || '').toLowerCase().trim();
  var kartlar = document.querySelectorAll('.note-card');
  kartlar.forEach(function(k) {
    k.style.display = (!q || k.textContent.toLowerCase().includes(q)) ? '' : 'none';
  });
}

function homeNotGit(val) {
  var q = (val || '').trim();
  if (!q) {
    window.location.href = '../html/notes.html';
  } else {
    window.location.href = '../html/notes.html?q=' + encodeURIComponent(q);
  }
}

// Dil değişince dinamik içerikleri yeniden çiz
document.addEventListener('langChanged', function() {
  var _sbReady = 0;
  function _retry() {
    if (window.sb) { _homeYukle(); }
    else if (_sbReady++ < 10) { setTimeout(_retry, 100); }
  }
  _retry();
});