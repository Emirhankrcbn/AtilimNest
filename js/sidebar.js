// sidebar.js — Sidebar HTML'ini sayfaya enjekte eder
(function () {
  var currentPage = document.body.getAttribute('data-page') || '';

  var html = `
      <!-- MOBILE BAR -->
      <div class="mobile-bar">
        <div class="mobile-brand">Atılım<span>Nest</span></div>
        <button class="hamburger" id="hbg" onclick="toggleSidebar()">
          <span></span><span></span><span></span>
        </button>
      </div>
      <div class="overlay" id="overlay" onclick="closeSidebar()"></div>

      <!-- SIDEBAR -->
      <div class="sidebar" id="sidebar">
        <div class="sidebar-logo">
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
            <rect width="28" height="28" rx="8" fill="white" fill-opacity="0.15" />
            <rect x="5" y="5" width="8" height="10" rx="2" fill="white" />
            <rect x="15" y="5" width="8" height="6" rx="2" fill="#C8102E" />
            <rect x="15" y="13" width="8" height="10" rx="2" fill="white" fill-opacity="0.6" />
            <rect x="5" y="17" width="8" height="6" rx="2" fill="white" fill-opacity="0.4" />
          </svg>
          <div class="logo-name">
            <span class="w">Atılım</span><span class="r">Nest</span>
          </div>
        </div>

        <nav class="sidebar-nav">
          <div class="nav-item" data-page="home"><span class="nav-icon">🏠</span><span class="tr">Ana Sayfa</span><span class="en">Home</span></div>
          <div class="nav-item" data-page="notes"><span class="nav-icon">📄</span><span class="tr">Notlar</span><span class="en">Notes</span></div>
          <div class="nav-item" data-page="messages"><span class="nav-icon">💬</span><span class="tr">Mesajlar</span><span class="en">Messages</span><span class="nav-badge" id="msg-unread-badge" style="display:none">0</span></div>
          <div class="nav-item" data-page="appointments"><span class="nav-icon">📅</span><span class="tr">Randevu</span><span class="en">Appointments</span><span class="nav-badge" id="ogrenci-appt-badge" style="display:none">0</span></div>
          <div class="nav-item" data-page="buddies"><span class="nav-icon">🤝</span><span class="tr">Çalışma Arkadaşı</span><span class="en">Study Buddies</span><span class="nav-badge" id="buddy-badge" style="display:none">0</span></div>
          <div class="nav-item" data-page="live"><span class="nav-icon">📹</span><span class="tr">Canlı Sınıf</span><span class="en">Live Class</span></div>
          <div class="nav-item" data-page="ai"><span class="nav-icon">🤖</span><span class="tr">AI Özet</span><span class="en">AI Summary</span></div>
          <div class="nav-item" data-page="upload"><span class="nav-icon">📤</span><span class="tr">Not Yükle</span><span class="en">Upload Note</span></div>
          <div class="nav-item" data-page="profile"><span class="nav-icon">👤</span><span class="tr">Profil</span><span class="en">Profile</span><span class="nav-badge" id="admin-msg-badge" style="display:none">!</span></div>
        </nav>

        <div class="sidebar-bottom">
          <div class="dark-toggle-row">
            <div class="dark-toggle-label">
              <span id="dark-icon">🌙</span>
              <span class="tr">Ekran Modu</span><span class="en">Screen Mode</span>
            </div>
            <div class="toggle-switch" id="dark-toggle" onclick="toggleDark()">
              <div class="toggle-knob"></div>
            </div>
          </div>
          <div class="lang-row">
            <button class="lang-btn active" id="btn-tr" onclick="setLang('tr')">TR</button>
            <button class="lang-btn" id="btn-en" onclick="setLang('en')">EN</button>
          </div>
          <div class="sidebar-user">
            <div class="avatar" id="sidebar-avatar">?</div>
            <div>
              <div class="user-name" id="sidebar-name">...</div>
              <div class="user-role" id="sidebar-role">
                <span class="tr">Öğrenci</span><span class="en">Student</span>
              </div>
            </div>
          </div>
        </div>
      </div>
  `;

  var container = document.getElementById('sidebar-root');
  if (container) container.innerHTML = html;

  // Aktif nav item'ı işaretle
  document.querySelectorAll('.nav-item[data-page]').forEach(function(item) {
    item.classList.toggle('active', item.getAttribute('data-page') === currentPage);
  });

  // onclick'leri window.location ile yönlendir
  document.querySelectorAll('.nav-item[data-page]').forEach(function(item) {
    item.onclick = function() {
      window.location.href = item.getAttribute('data-page') + '.html';
    };
  });

  // Sidebar render sonrası dili uygula
  var savedLang = localStorage.getItem('lang') || 'tr';
  if (typeof setLang === 'function') setLang(savedLang);

})();






// Öğrenci randevu badge'i — yeni onaylanan randevu gelince yanar
(function() {
  async function _apptBadgeYukle() {
    if (!window.sb) return;
    try {
      var res = await window.sb.auth.getUser();
      if (!res.data || !res.data.user) return;
      var userId = res.data.user.id;

      // Son görülme zamanı
      var sonGorulen = localStorage.getItem('apptBadgeRead') || '2000-01-01T00:00:00.000Z';

      var { count } = await window.sb
        .from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('student_id', userId)
        .in('status', ['onaylandi', 'approved'])
        .gte('updated_at', sonGorulen);

      var badge = document.getElementById('ogrenci-appt-badge');
      if (badge) {
        if (count && count > 0) {
          badge.textContent = count > 9 ? '9+' : count;
          badge.style.display = 'inline-flex';
        } else {
          badge.style.display = 'none';
        }
      }

      // Realtime: randevu onaylanınca badge yak
      window.sb.channel('appt-badge-ch')
        .on('postgres_changes', {
          event: 'UPDATE',
          schema: 'public',
          table: 'appointments',
          filter: 'student_id=eq.' + userId
        }, function(payload) {
          var yeniStatus = payload.new && payload.new.status;
          if (yeniStatus === 'onaylandi' || yeniStatus === 'approved') {
            var b = document.getElementById('ogrenci-appt-badge');
            if (b) {
              var mevcut = parseInt(b.textContent) || 0;
              b.textContent = mevcut + 1 > 9 ? '9+' : mevcut + 1;
              b.style.display = 'inline-flex';
            }
          }
        })
        .subscribe();

    } catch(e) {}
  }
  var _apptRetry = 0;
  function _apptBadgeBaslat() {
    if (window.sb) { _apptBadgeYukle(); }
    else if (_apptRetry++ < 20) { setTimeout(_apptBadgeBaslat, 100); }
  }
  _apptBadgeBaslat();
})();

// ─── MESAJ BADGE — Supabase Realtime (tüm sayfalarda) ────────
// Sayfa hangisi olursa olsun yeni mesaj gelince sidebar'daki
// Mesajlar nav item'ındaki badge güncellenir.
(function() {
  var _msgBadgeSayac = 0;

  // Badge güncelle
  function _msgBadgeGuncelle(n) {
    _msgBadgeSayac = n;
    setTimeout(function() {
      var badge = document.getElementById('msg-unread-badge');
      if (!badge) return;
      badge.textContent = n > 9 ? '9+' : n;
      badge.style.display = n > 0 ? 'inline-flex' : 'none';
    }, 150);
  }

  // Mevcut okunmamış sayısını Supabase'den çek
  async function _msgBadgeYukle() {
    if (!window.sb) return;
    try {
      var res = await window.sb.auth.getUser();
      if (!res.data || !res.data.user) return;
      var benimId = res.data.user.id;

      var { count } = await window.sb
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('receiver_id', benimId)
        .eq('is_read', false);

      _msgBadgeGuncelle(count || 0);

      // Realtime — yeni mesaj gelince badge arttır
      window.sb.channel('sidebar-msg-' + benimId)
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: 'receiver_id=eq.' + benimId
        }, function(payload) {
          // Mesajlar sayfasındaysak badge gösterme (okunuyor sayılır)
          var aktifSayfa = document.querySelector('.page.active');
          var mesajSayfasinda = aktifSayfa && aktifSayfa.id === 'page-messages';
          if (!mesajSayfasinda) {
            _msgBadgeGuncelle(_msgBadgeSayac + 1);
          }
        })
        .on('postgres_changes', {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: 'receiver_id=eq.' + benimId
        }, function() {
          // Okundu işaretlenince badge'i yenile
          _msgBadgeYukle();
        })
        .subscribe();

    } catch(e) {}
  }

  // Mesajlar sayfasına geçince badge sıfırla
  document.addEventListener('click', function(e) {
    var navItem = e.target.closest('.nav-item[data-page="messages"]');
    if (navItem) {
      _msgBadgeGuncelle(0);
      if (window.sb) {
        window.sb.auth.getUser().then(function(res) {
          if (res.data && res.data.user) {
            window.sb.from('messages')
              .update({ is_read: true })
              .eq('receiver_id', res.data.user.id)
              .eq('is_read', false);
          }
        });
      }
    }
  });

  // messages.html sayfasındaysak tüm mesajları okundu işaretle ve badge'i sıfırla
  if (document.body.getAttribute('data-page') === 'messages') {
    _msgBadgeGuncelle(0);
    // Supabase hazır olunca tüm okunmamış mesajları işaretle,
    // sonra badge'i tekrar 0'a set et (yükleme sırasında tekrar count çekmesin)
    setTimeout(function() {
      if (!window.sb) return;
      window.sb.auth.getUser().then(function(res) {
        if (res.data && res.data.user) {
          window.sb.from('messages')
            .update({ is_read: true })
            .eq('receiver_id', res.data.user.id)
            .eq('is_read', false)
            .then(function() { _msgBadgeGuncelle(0); });
        }
      });
    }, 600);
  }

  // Sidebar inject edildikten sonra başlat
  // messages sayfasındaysak _msgBadgeYukle çalıştırmıyoruz (zaten sıfırlandı)
  if (document.body.getAttribute('data-page') !== 'messages') {
    // Supabase hazır olunca hemen çalıştır, beklemeden
    var _msgRetry = 0;
    function _msgBadgeBaslat() {
      if (window.sb) { _msgBadgeYukle(); }
      else if (_msgRetry++ < 20) { setTimeout(_msgBadgeBaslat, 100); }
    }
    _msgBadgeBaslat();
  }
})();

// ─── BUDDY (Çalışma Arkadaşı) BADGE ─────────────────────────
// study_requests'te bekleyen (open) istek varsa badge göster
(function() {
  function _buddyBadgeGuncelle(n) {
    setTimeout(function() {
      var badge = document.getElementById('buddy-badge');
      if (!badge) return;
      if (n > 0) {
        badge.textContent = n > 9 ? '9+' : n;
        badge.style.display = 'inline-flex';
      } else {
        badge.style.display = 'none';
      }
    }, 200);
  }

  async function _buddyBadgeYukle() {
    if (!window.sb) return;
    try {
      var res = await window.sb.auth.getUser();
      if (!res.data || !res.data.user) return;
      var benimId = res.data.user.id;

      var { count } = await window.sb
        .from('study_requests')
        .select('id', { count: 'exact', head: true })
        .eq('matcher_id', benimId)
        .eq('status', 'open');

      _buddyBadgeGuncelle(count || 0);

      // Realtime — yeni eşleşme isteği gelince
      window.sb.channel('sidebar-buddy-' + benimId)
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'study_requests',
          filter: 'matcher_id=eq.' + benimId
        }, function() { _buddyBadgeYukle(); })
        .on('postgres_changes', {
          event: 'UPDATE',
          schema: 'public',
          table: 'study_requests',
          filter: 'matcher_id=eq.' + benimId
        }, function() { _buddyBadgeYukle(); })
        .subscribe();

    } catch(e) {}
  }

  // Buddies sayfasına geçince badge sıfırla
  document.addEventListener('click', function(e) {
    if (e.target.closest('.nav-item[data-page="buddies"]')) {
      _buddyBadgeGuncelle(0);
    }
    // Randevu sayfasına geçince appt badge sıfırla
    if (e.target.closest('.nav-item[data-page="appointments"]')) {
      var b = document.getElementById('ogrenci-appt-badge');
      if (b) b.style.display = 'none';
      localStorage.setItem('apptBadgeRead', new Date().toISOString());
    }
    // Mesajlar sayfasına geçince msg badge sıfırla
    if (e.target.closest('.nav-item[data-page="messages"]')) {
      var mb = document.getElementById('msg-unread-badge');
      if (mb) mb.style.display = 'none';
    }
  });

  // Buddies sayfasındaysak _buddyBadgeYukle çalıştırmıyoruz
  // (buddies.js kendi badge yönetimini yapıyor, realtime listener orada)
  if (document.body.getAttribute('data-page') !== 'buddies') {
    var _buddyRetry = 0;
    function _buddyBadgeBaslat() {
      if (window.sb) { _buddyBadgeYukle(); }
      else if (_buddyRetry++ < 20) { setTimeout(_buddyBadgeBaslat, 100); }
    }
    _buddyBadgeBaslat();
  }

  // ─── Admin Mesaj Badge (Profil nav-item) ──────────────────────
  async function _adminMesajBadgeYukle() {
    try {
      if (!window.sb) return;
      var res = await window.sb.auth.getUser();
      if (!res.data.user) return;

      var { data: adminProfil } = await window.sb.from('profiles')
        .select('id').eq('role', 'admin').limit(1);
      if (!adminProfil || !adminProfil.length) return;
      var adminId = adminProfil[0].id;

      var badge = document.getElementById('admin-msg-badge');
      if (!badge) return;

      // Son okunma zamanını kontrol et
      var sonOkunma = parseInt(localStorage.getItem('adminMsgRead') || '0');
      var yediGunOnceMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
      var yediGunOnce = new Date(yediGunOnceMs).toISOString();

      var { count } = await window.sb.from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('sender_id', adminId)
        .eq('receiver_id', res.data.user.id)
        .gte('created_at', yediGunOnce);

      // Okunmadan sonra yeni mesaj geldiyse göster
      var sonMesajVar = count && count > 0;
      if (sonMesajVar && sonOkunma > 0) {
        // Son okunmadan sonra yeni mesaj var mı?
        var { count: yeniCount } = await window.sb.from('messages')
          .select('id', { count: 'exact', head: true })
          .eq('sender_id', adminId)
          .eq('receiver_id', res.data.user.id)
          .gte('created_at', new Date(sonOkunma).toISOString());
        sonMesajVar = yeniCount && yeniCount > 0;
      }

      badge.style.display = sonMesajVar ? 'inline-flex' : 'none';

      // Realtime: yeni admin mesajı gelince badge göster
      window.sb.channel('admin-msg-badge-ch')
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: 'sender_id=eq.' + adminId
        }, function(payload) {
          if (payload.new.receiver_id === res.data.user.id) {
            var b = document.getElementById('admin-msg-badge');
            if (b) b.style.display = 'inline-flex';
            var banner = document.getElementById('admin-mesaj-bildirim');
            if (banner) banner.style.display = 'block';
            var bb = document.getElementById('admin-banner-badge');
            if (bb) bb.style.display = 'inline-flex';
          }
        })
        .subscribe();
    } catch(e) {}
  }

  // Profil sayfasına geçince badge sıfırla
  document.addEventListener('click', function(e) {
    if (e.target.closest('.nav-item[data-page="profile"]')) {
      var b = document.getElementById('admin-msg-badge');
      if (b) b.style.display = 'none';
    }
  });

  var _adminBadgeRetry = 0;
  function _adminBadgeBaslat() {
    if (window.sb) { _adminMesajBadgeYukle(); }
    else if (_adminBadgeRetry++ < 30) { setTimeout(_adminBadgeBaslat, 100); }
  }
  _adminBadgeBaslat();

})();