// egitmen-sidebar.js
(function () {
  var currentPage = document.body.getAttribute('data-page') || '';
  var html = `
    <div class="mobile-bar">
      <div class="mobile-brand">Atılım<span>Nest</span></div>
      <button class="hamburger" id="hbg" onclick="toggleSidebar()">
        <span></span><span></span><span></span>
      </button>
    </div>
    <div class="overlay" id="overlay" onclick="closeSidebar()"></div>

    <div class="sidebar" id="sidebar">
      <div class="sidebar-logo">
        <div class="logo-name">Atılım<span>Nest</span></div>
        <span class="role-badge">EĞİTMEN</span>
      </div>

      <nav class="sidebar-nav">
        <div class="nav-section-label">GENEL</div>
        <a href="egitmen.html" class="nav-item ${currentPage === 'dashboard' ? 'active' : ''}" style="text-decoration:none;">
          <span class="nav-icon">🏠</span>
          <span class="tr">Ana Sayfa</span><span class="en">Dashboard</span>
        </a>

        <div class="nav-section-label">EĞİTİM</div>
        <a href="egitmen-dersler.html" class="nav-item ${currentPage === 'courses' ? 'active' : ''}" style="text-decoration:none;">
          <span class="nav-icon">📁</span>
          <span class="tr">Derslerim</span><span class="en">My Courses</span>
        </a>
        <a href="egitmen-mesajlar.html" class="nav-item ${currentPage === 'messages' ? 'active' : ''}" style="text-decoration:none;">
          <span class="nav-icon">💬</span>
          <span class="tr">Mesajlar</span><span class="en">Messages</span>
        </a>

        <div class="nav-section-label">CANLI</div>
        <a href="egitmen-canli.html" class="nav-item ${currentPage === 'live' ? 'active' : ''}" style="text-decoration:none;">
          <span class="nav-icon">📹</span>
          <span class="tr">Canlı Sınıf</span><span class="en">Live Class</span>
        </a>

        <div class="nav-section-label">RANDEVU</div>
        <a href="egitmen-randevular.html" class="nav-item ${currentPage === 'appointments' ? 'active' : ''}" style="text-decoration:none;">
          <span class="nav-icon">📅</span>
          <span class="tr">Randevular</span><span class="en">Appointments</span>
        </a>
        <a href="egitmen-gecmis.html" class="nav-item ${currentPage === 'history' ? 'active' : ''}" style="text-decoration:none;">
          <span class="nav-icon">📋</span>
          <span class="tr">Randevu Geçmişi</span><span class="en">Appt. History</span>
        </a>
      </nav>

      <div class="sidebar-bottom">
        <div class="dark-toggle-row">
          <div class="dark-toggle-label">
            <span id="dark-icon">🌙</span>
            <span class="tr">Ekran Modu</span><span class="en">Dark Mode</span>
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
          <div class="avatar" id="eg-avatar" style="background:var(--blue)">E</div>
          <div>
            <div class="user-name" id="eg-user-name">Eğitmen Paneli</div>
            <div class="user-role"><span class="tr">Öğretmen</span><span class="en">Instructor</span></div>
          </div>
        </div>
        <button id="eg-cikis-btn" style="width:100%;margin-top:14px;padding:8px;border-radius:8px;border:none;background:rgba(200,16,46,0.15);color:#f87171;font-size:12px;font-weight:600;cursor:pointer;">
          🚪 <span class="tr">Çıkış Yap</span><span class="en">Sign Out</span>
        </button>
      </div>
    </div>
  `;
  var root = document.getElementById('sidebar-root');
  if (root) root.innerHTML = html;
  else document.write(html);

  // Çıkış butonu — global cikisYap fonksiyonu yüklendikten sonra bağla
  function _baglaBtn() {
    var btn = document.getElementById('eg-cikis-btn');
    if (btn) {
      btn.addEventListener('click', function() {
        if (typeof cikisYap === 'function') {
          cikisYap();
        } else {
          // fallback: direkt çıkış
          try { window.sb && window.sb.auth.signOut(); } catch(e) {}
          localStorage.clear();
          window.location.href = '../html/index.html';
        }
      });
    } else {
      setTimeout(_baglaBtn, 100);
    }
  }
  _baglaBtn();

  // Kullanıcı bilgisini Supabase'den çek
  var _egSbRetry = 0;
  function _egKullaniciyiYukle() {
    if (!window.sb) {
      if (_egSbRetry++ < 30) setTimeout(_egKullaniciyiYukle, 100);
      return;
    }
    window.sb.auth.getUser().then(function(res) {
      if (!res.data || !res.data.user) return;
      window.sb.from('profiles')
        .select('first_name, last_name')
        .eq('id', res.data.user.id)
        .single()
        .then(function(r) {
          if (!r.data) return;
          var ad = ((r.data.first_name || '') + ' ' + (r.data.last_name || '')).trim();
          var kisa = ((r.data.first_name||'E').charAt(0) + (r.data.last_name||'').charAt(0)).toUpperCase();
          var nameEl = document.getElementById('eg-user-name');
          var avatarEl = document.getElementById('eg-avatar');
          if (nameEl) nameEl.textContent = ad || 'Eğitmen';
          if (avatarEl) avatarEl.textContent = kisa || 'E';
        });
    });
  }
  _egKullaniciyiYukle();
})();