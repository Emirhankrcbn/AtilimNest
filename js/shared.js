// shared.js — Ortak fonksiyonlar

// ─── DİL HELPER ───
function t(tr, en) {
  return (localStorage.getItem('lang') || 'tr') === 'en' ? en : tr;
}
window.t = t;

// ─── SAYFA YÜKLENME ───
document.addEventListener('DOMContentLoaded', function () {
  var dark = localStorage.getItem('darkMode') === 'true';
  var lang = localStorage.getItem('lang') || 'tr';
  if (dark) document.body.classList.add('dark');
  setLang(lang);
  var sw   = document.getElementById('dark-toggle');
  var icon = document.getElementById('dark-icon');
  if (sw)   sw.classList.toggle('on', dark);
  if (icon) icon.textContent = dark ? '☀️' : '🌙';
  setTimeout(guncelleKullaniciBilgisi, 50);
});

// ─── SIDEBAR ───
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('overlay').classList.toggle('show');
  document.getElementById('hbg').classList.toggle('open');
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('overlay').classList.remove('show');
  document.getElementById('hbg').classList.remove('open');
}

// ─── KARANLIK MOD ───
function toggleDark() {
  var dark = document.body.classList.toggle('dark');
  localStorage.setItem('darkMode', dark);
  var sw   = document.getElementById('dark-toggle');
  var icon = document.getElementById('dark-icon');
  if (sw)   sw.classList.toggle('on', dark);
  if (icon) icon.textContent = dark ? '☀️' : '🌙';
}

// ─── DİL DEĞİŞTİRME ───
function setLang(l) {
  localStorage.setItem('lang', l);
  var dark = document.body.classList.contains('dark');
  document.body.className = (dark ? 'dark ' : '') + 'lang-' + l;

  document.querySelectorAll('.tr').forEach(function (e) {
    e.style.display = l === 'tr' ? 'inline' : 'none';
  });
  document.querySelectorAll('.en').forEach(function (e) {
    e.style.display = l === 'en' ? 'inline' : 'none';
  });

  var btnTR = document.getElementById('btn-tr');
  var btnEN = document.getElementById('btn-en');
  if (btnTR) btnTR.classList.toggle('active', l === 'tr');
  if (btnEN) btnEN.classList.toggle('active', l === 'en');

  // Index sayfası butonları
  var idxTR = document.getElementById('idx-btn-tr');
  var idxEN = document.getElementById('idx-btn-en');
  if (idxTR) idxTR.classList.toggle('active', l === 'tr');
  if (idxEN) idxEN.classList.toggle('active', l === 'en');

  // Placeholder'ları güncelle (input/textarea data-tr data-en)
  document.querySelectorAll('input[data-tr], textarea[data-tr]').forEach(function(el) {
    el.placeholder = el.getAttribute('data-' + l) || el.getAttribute('data-tr');
  });

  document.querySelectorAll('input[data-tr], textarea[data-tr]').forEach(function (el) {
    el.placeholder = el.getAttribute('data-' + l) || el.getAttribute('data-tr');
  });

  // Class select (profile sayfası)

  // Online durumu (messages sayfası)
  var aktifDurum = document.getElementById('aktifDurum');
  if (aktifDurum && aktifDurum.getAttribute('data-tr')) {
    aktifDurum.textContent = l === 'en'
      ? aktifDurum.getAttribute('data-en')
      : aktifDurum.getAttribute('data-tr');
  }

  // data-tr/data-en attribute'lu tüm elementler
  document.querySelectorAll('[data-tr][data-en]').forEach(function (el) {
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return;
    if (el.tagName === 'OPTGROUP') {
      el.label = l === 'en' ? el.getAttribute('data-en') : el.getAttribute('data-tr');
      return;
    }
    if (el.tagName === 'OPTION') {
      // textContent'i direkt data attribute'tan set et — çocuk elementlere dokunma
      el.textContent = l === 'en' ? el.getAttribute('data-en') : el.getAttribute('data-tr');
      return;
    }
    el.textContent = l === 'en'
      ? el.getAttribute('data-en')
      : el.getAttribute('data-tr');
  });

  // langChanged event'i yayınla (JS dosyalarının dinlemesi için)
  document.dispatchEvent(new CustomEvent('langChanged', { detail: { lang: l } }));
}

// ─── FILTER PILLS ───
function filterPill(el) {
  el.closest('.filter-pills')
    .querySelectorAll('.pill')
    .forEach(function (p) { p.classList.remove('active'); });
  el.classList.add('active');
}
// ─── GOTO — sayfa yönlendirme ───
// Tüm sayfalarda onclick="goTo('sayfaadi')" ile kullanılır
function goTo(page) {
  var path = page + '.html';
  window.location.href = path;
}

// ─── GLOBAL ENTER TUŞU ──────────────────────────────────────
// Enter → butonu tetikle (input + textarea)
// Shift+Enter → alt satır (sadece textarea)
document.addEventListener('keydown', function(e) {
  if (e.key !== 'Enter') return;
  var el = e.target;

  // Shift+Enter → textarea'da alt satır (normal davranış)
  if (el.tagName === 'TEXTAREA' && e.shiftKey) return;

  // Textarea'da Enter (shift yok) → butonu tetikle
  if (el.tagName === 'TEXTAREA' && !e.shiftKey) {
    e.preventDefault();
  }

  // Input/select/textarea'da Enter → en yakın butonu bul
  if (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA') {
    e.preventDefault();

    // 1. Açık modal varsa onun butonunu bul
    var modal = el.closest('.modal-overlay.show, .modal-overlay[style*="flex"]');
    if (modal) {
      var btn = modal.querySelector('#confirm-yes-btn, .modal-btn-confirm');
      if (!btn) {
        var allBtns = modal.querySelectorAll('button');
        for (var i = allBtns.length - 1; i >= 0; i--) {
          var txt = allBtns[i].textContent.trim().toLowerCase();
          if (txt.includes('onayla') || txt.includes('reddet') || txt.includes('approve') || txt.includes('reject') || txt.includes('gonder') || txt.includes('submit') || txt.includes('iste') || txt.includes('request')) {
            btn = allBtns[i]; break;
          }
        }
      }
      if (btn) { btn.click(); return; }
    }

    // 2. Auth formu (giriş/kayıt sayfası)
    if (el.id === 'login-email' || el.id === 'login-pass') {
      if (typeof doLogin === 'function') { doLogin(); return; }
    }
    if (el.id === 'reg-email' || el.id === 'reg-pass' || el.id === 'reg-pass2') {
      if (typeof doRegister === 'function') { doRegister(); return; }
    }

    // 3. Genel: en yakın container'daki birincil butonu tıkla
    var parent = el.closest('.panel, .card, .modal-box, .search-bar, .msg-yazma, form, div[class]');
    if (parent) {
      // Mesaj gönder, arama vb. — submit/gönder butonunu bul
      var btn = parent.querySelector('.msg-gonder-btn, button[type="submit"]');
      if (!btn) {
        var btns = parent.querySelectorAll('button:not([style*="display:none"])');
        if (btns.length) btn = btns[btns.length - 1];
      }
      if (btn) { btn.click(); return; }
    }
  }
});


// ─── SİDEBAR KULLANICI BİLGİSİ (tüm sayfalar) ──────────────
function guncelleKullaniciBilgisi() {
  var ad    = localStorage.getItem('userName') || '';
  var rol   = localStorage.getItem('userRole') || 'student';

  if (!ad && window.sb) {
    try {
      window.sb.auth.getUser().then(function(res) {
        if (res.data && res.data.user) {
          window.sb.from('profiles').select('first_name, last_name, role')
            .eq('id', res.data.user.id).single().then(function(pr) {
              if (pr.data) {
                var fullName = ((pr.data.first_name || '') + ' ' + (pr.data.last_name || '')).trim();
                if (fullName) localStorage.setItem('userName', fullName);
                if (pr.data.role) localStorage.setItem('userRole', pr.data.role);
                _sidebarRender(fullName || res.data.user.email, pr.data.role || rol);
              }
            });
        }
      });
    } catch(e) {}
    return;
  }
  if (ad) _sidebarRender(ad, rol);
}

function _sidebarRender(ad, rol) {
  var nameEl   = document.getElementById('sidebar-name');
  var avatarEl = document.getElementById('sidebar-avatar');
  var roleEl   = document.getElementById('sidebar-role');
  if (!ad) return;

  var parcalar = ad.split(' ').filter(function(s) { return s.length > 0; });
  var kisaAd   = parcalar.length > 1
    ? parcalar[0] + ' ' + parcalar[parcalar.length - 1].charAt(0) + '.'
    : parcalar[0] || '?';
  // Avatar: ilk kelimenin ilk harfi + son kelimenin ilk harfi (SS değil SK gibi)
  var initials = parcalar.length > 1
    ? (parcalar[0].charAt(0) + parcalar[parcalar.length - 1].charAt(0)).toUpperCase()
    : parcalar[0].charAt(0).toUpperCase();

  var renkler = ['#1d3a8a','#c8102e','#059669','#7c3aed','#0e7490','#d97706','#e7961e','#be185d'];
  var hash = 0;
  for (var i = 0; i < ad.length; i++) hash += ad.charCodeAt(i);
  var renk = renkler[hash % renkler.length];

  if (nameEl) nameEl.textContent = kisaAd;
  if (avatarEl) { avatarEl.textContent = initials; avatarEl.style.background = renk; }
  if (roleEl) {
    var rolTR = rol === 'instructor' ? '\u00d6\u011fretmen' : rol === 'admin' ? 'Y\u00f6netici' : '\u00d6\u011frenci';
    var rolEN = rol === 'instructor' ? 'Instructor' : rol === 'admin' ? 'Admin' : 'Student';
    roleEl.innerHTML = '<span class="tr">' + rolTR + '</span><span class="en">' + rolEN + '</span>';
    var lang = localStorage.getItem('lang') || 'tr';
    roleEl.querySelectorAll('.tr').forEach(function(e) { e.style.display = lang === 'tr' ? 'inline' : 'none'; });
    roleEl.querySelectorAll('.en').forEach(function(e) { e.style.display = lang === 'en' ? 'inline' : 'none'; });
  }

  // Eğitmen hoş geldiniz
  var wn  = document.getElementById('egitmen-welcome-name');
  var wne = document.getElementById('egitmen-welcome-name-en');
  if (wn) wn.textContent = kisaAd;
  if (wne) wne.textContent = kisaAd;

  // Home selamlama
  var firstName = parcalar[0] || '';
  var hn  = document.getElementById('home-user-name');
  var hne = document.getElementById('home-user-name-en');
  if (hn) hn.textContent = firstName;
  if (hne) hne.textContent = firstName;
}

// Sayfa yüklenince çalıştır

// ═══════════════════════════════════════════════════════════════
// LIVE DAVET SİSTEMİ — Her sayfada çalışır
// live_invites tablosunu dinler, davet gelince modal gösterir
// ═══════════════════════════════════════════════════════════════
(function() {
  var _davetKanal = null;
  var _davetBenimId = null;

  // Sidebar render olunca başlat (sb ve auth hazır olduğunda)
  window.addEventListener('load', function() {
    setTimeout(_davetDinleyiciBaslat, 1500); // sb ve auth yüklenmesini bekle
  });

  async function _davetDinleyiciBaslat() {
    if (!window.sb) return;
    try {
      var { data } = await window.sb.auth.getUser();
      if (!data || !data.user) return;
      _davetBenimId = data.user.id;

      // Canlı sayfasındaysa dinleme — zaten orada
      if (document.body.getAttribute('data-page') === 'live') return;

      _davetKanal = window.sb
        .channel('live-invites-' + _davetBenimId)
        .on('postgres_changes', {
          event:  'INSERT',
          schema: 'public',
          table:  'live_invites',
          filter: 'receiver_id=eq.' + _davetBenimId
        }, function(payload) {
          var inv = payload.new;
          if (!inv) return;
          // 30 dk geçmişse gösterme
          if (new Date() - new Date(inv.created_at) > 30 * 60 * 1000) return;
          _davetModalGoster(inv);
        })
        .subscribe();

      // Sayfa yüklenirken bekleyen davet var mı kontrol et
      _bekleyenDavetKontrol();
    } catch(e) {}
  }

  async function _bekleyenDavetKontrol() {
    if (!window.sb || !_davetBenimId) return;
    try {
      var { data } = await window.sb
        .from('live_invites')
        .select('*')
        .eq('receiver_id', _davetBenimId)
        .eq('status', 'pending')
        .gte('created_at', new Date(Date.now() - 30*60*1000).toISOString())
        .order('created_at', { ascending: false })
        .limit(1);
      if (data && data.length) _davetModalGoster(data[0]);
    } catch(e) {}
  }

  async function _davetModalGoster(inv) {
    // Gönderenin profilini al
    var gonderenIsim = 'Biri';
    var gonderenAvatar = '?';
    var gonderenRenk = '#003087';
    try {
      var { data: p } = await window.sb
        .from('profiles')
        .select('first_name, last_name')
        .eq('id', inv.sender_id)
        .single();
      if (p) {
        gonderenIsim = ((p.first_name||'') + ' ' + (p.last_name||'')).trim();
        var parts = gonderenIsim.split(' ').filter(Boolean);
        gonderenAvatar = parts.length >= 2
          ? (parts[0][0] + parts[parts.length-1][0]).toUpperCase()
          : gonderenIsim.substring(0,2).toUpperCase();
        var renkler = ['#003087','#1a5e38','#4b0082','#b45309','#0e7490','#be185d'];
        var hash = 0; for (var i=0;i<inv.sender_id.length;i++) hash+=inv.sender_id.charCodeAt(i);
        gonderenRenk = renkler[hash%renkler.length];
      }
    } catch(e) {}

    // Mevcut modal varsa kaldır
    var eskiModal = document.getElementById('live-davet-modal');
    if (eskiModal) eskiModal.remove();

    var lang = localStorage.getItem('lang') || 'tr';
    var modal = document.createElement('div');
    modal.id = 'live-davet-modal';
    modal.style.cssText =
      'position:fixed;bottom:20px;right:20px;z-index:9999;' +
      'background:var(--card);border:1px solid var(--border);border-radius:16px;' +
      'padding:20px;box-shadow:0 8px 32px rgba(0,0,0,0.18);' +
      'min-width:280px;max-width:320px;' +
      'animation:davetSlideIn 0.3s ease;';

    modal.innerHTML =
      '<style>@keyframes davetSlideIn{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}</style>' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">' +
        '<div style="width:40px;height:40px;border-radius:50%;background:' + gonderenRenk + ';' +
          'color:#fff;font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center;flex-shrink:0">' +
          gonderenAvatar +
        '</div>' +
        '<div>' +
          '<div style="font-weight:700;font-size:14px">' + gonderenIsim + '</div>' +
          '<div style="font-size:12px;color:var(--muted)">' +
            (lang === 'en' ? 'is inviting you to a live session 📹' : 'seni canlı oturuma davet ediyor 📹') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:8px">' +
        '<button id="davet-kabul-btn" style="flex:1;padding:9px;border-radius:8px;border:none;' +
          'background:#003087;color:#fff;font-weight:700;font-size:13px;cursor:pointer;font-family:inherit">' +
          (lang === 'en' ? '✓ Join' : '✓ Katıl') +
        '</button>' +
        '<button id="davet-red-btn" style="padding:9px 14px;border-radius:8px;border:1px solid var(--border);' +
          'background:none;color:var(--muted);font-size:13px;cursor:pointer;font-family:inherit">' +
          (lang === 'en' ? 'Decline' : 'Reddet') +
        '</button>' +
      '</div>' +
      '<div style="font-size:10px;color:var(--muted);margin-top:8px;text-align:center" id="davet-sure"></div>';

    document.body.appendChild(modal);

    // Geri sayım (30 sn otomatik kapanır)
    var kalan = 30;
    var sureEl = document.getElementById('davet-sure');
    var sureTimer = setInterval(function() {
      kalan--;
      if (sureEl) sureEl.textContent = (lang==='en' ? 'Expires in ' : 'Süresi doluyor: ') + kalan + 's';
      if (kalan <= 0) {
        clearInterval(sureTimer);
        modal.remove();
        _davetGuncelle(inv.id, 'expired');
      }
    }, 1000);

    // Kabul et
    document.getElementById('davet-kabul-btn').onclick = function() {
      clearInterval(sureTimer);
      modal.remove();
      _davetGuncelle(inv.id, 'accepted');
      // Canlı sayfasına yönlendir — room_id ile
      localStorage.setItem('liveRoomId', inv.room_id);
      localStorage.setItem('liveInvitedBy', inv.sender_id);
      if (typeof goTo === 'function') goTo('live');
      else window.location.href = 'live.html';
    };

    // Reddet
    document.getElementById('davet-red-btn').onclick = function() {
      clearInterval(sureTimer);
      modal.remove();
      _davetGuncelle(inv.id, 'declined');
    };
  }

  async function _davetGuncelle(id, status) {
    if (!window.sb) return;
    try {
      await window.sb.from('live_invites').update({ status: status }).eq('id', id);
    } catch(e) {}
  }

  // Global: live.js'den davet göndermek için
  window.livesDavetGonder = async function(receiverId, roomId) {
    if (!window.sb || !_davetBenimId) return;
    try {
      await window.sb.from('live_invites').insert({
        sender_id:   _davetBenimId,
        receiver_id: receiverId,
        room_id:     roomId,
        status:      'pending'
      });
    } catch(e) {}
  };

})();


// ═══════════════════════════════════════════════════════════════
// KULLANICI DURUM KONTROLÜ
// ═══════════════════════════════════════════════════════════════
window._userStatus = 'active'; // global

// Pasif/banlı kullanıcıların yapamayacağı aksiyonlar
window._statusKontrol = function(aksiyon) {
  if (window._userStatus === 'banned') {
    alert('Hesabınız askıya alınmıştır. Destek için atilimnest@atilim.edu.tr adresine yazın.');
    return false;
  }
  if (window._userStatus === 'passive') {
    var kisitlilar = ['mesaj', 'randevu', 'buddy', 'live', 'yorum', 'puan', 'upload'];
    if (kisitlilar.some(function(k) { return aksiyon && aksiyon.includes(k); })) {
      alert('Hesabınız pasif durumda. Bu işlemi gerçekleştiremezsiniz.');
      return false;
    }
  }
  return true;
};

(function() {
  var sayfa = document.body ? document.body.getAttribute('data-page') : '';
  // index/login sayfasında kontrol etme
  if (sayfa === 'index' || sayfa === 'login' || !sayfa) return;

  function _statusYukle() {
    if (!window.sb) { setTimeout(_statusYukle, 200); return; }
    window.sb.auth.getUser().then(function(res) {
      if (!res.data || !res.data.user) return;
      window.sb.from('profiles').select('status').eq('id', res.data.user.id).single().then(function(r) {
        if (!r.data) return;
        window._userStatus = r.data.status || 'active';

        if (window._userStatus === 'banned') {
          // Banlı kullanıcıyı çıkart
          window.sb.auth.signOut().then(function() {
            localStorage.clear();
            window.location.href = '../html/index.html?banned=1';
          });
        }
      });
    });
  }
  _statusYukle();
})();

