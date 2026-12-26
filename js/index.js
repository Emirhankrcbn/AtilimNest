// index.js — Giriş & Kayıt Sayfası
// Supabase: window.sb (supabase-client.js'den gelir)

function getLang() { return localStorage.getItem('lang') || 'tr'; }
function t(tr, en)  { return getLang() === 'en' ? en : tr; }

// ─── MESAJ GÖSTERİCİ ─────────────────────────────────────────
function showAuthMsg(id, msg, type) {
  var el = document.getElementById(id);
  if (!el) return;
  el.textContent   = msg;
  el.className     = 'auth-msg auth-msg-' + type;
  el.style.display = 'block';
}

function hideAuthMsg(id) {
  var el = document.getElementById(id);
  if (el) el.style.display = 'none';
}

// ─── EKRAN GEÇİŞİ ────────────────────────────────────────────
function showScreen(id) {
  document.getElementById('loginScreen').style.display    = id === 'loginScreen'    ? 'flex' : 'none';
  document.getElementById('registerScreen').style.display = id === 'registerScreen' ? 'flex' : 'none';
  window.scrollTo(0, 0);
}

// ─── GİRİŞ ───────────────────────────────────────────────────
async function doLogin() {
  var email = document.getElementById('login-email').value.trim();
  var pass  = document.getElementById('login-pass').value;

  hideAuthMsg('login-msg');

  if (!email || !pass) {
    showAuthMsg('login-msg', t('E-posta ve şifre zorunludur.', 'Email and password are required.'), 'error');
    return;
  }

  var btn = document.getElementById('btn-login');
  if (btn) { btn.style.opacity = '0.7'; btn.style.pointerEvents = 'none'; }

  var { data, error } = await window.sb.auth.signInWithPassword({ email: email, password: pass });

  if (btn) { btn.style.opacity = ''; btn.style.pointerEvents = ''; }

  if (error) {
    showAuthMsg('login-msg',
      t('Giriş başarısız: ' + error.message, 'Login failed: ' + error.message),
      'error');
    return;
  }

  // Role göre yönlendir
  var { data: profil } = await window.sb
    .from('profiles')
    .select('role, first_name, last_name')
    .eq('id', data.user.id)
    .single();

  localStorage.setItem('loggedIn', 'true');
  localStorage.setItem('userRole', profil ? profil.role : 'student');
  var adSoyad = profil ? ((profil.first_name || '') + ' ' + (profil.last_name || '')).trim() : '';
  localStorage.setItem('userName', adSoyad || email);
  localStorage.setItem('userEmail', email);

  var role = profil ? profil.role : 'student';
  if (role === 'admin')      { window.location.href = '../html/admin.html'; }
  else if (role === 'instructor') { window.location.href = '../html/egitmen.html'; }
  else                            { window.location.href = '../html/home.html'; }
}

// ─── KAYIT ───────────────────────────────────────────────────
async function doRegister() {
  var firstName = document.getElementById('reg-firstname').value.trim();
  var lastName  = document.getElementById('reg-lastname').value.trim();
  var email     = document.getElementById('reg-email').value.trim().toLowerCase();
  var pass      = document.getElementById('reg-pass').value;
  var pass2     = document.getElementById('reg-pass2').value;
  var role      = document.getElementById('role-select').value;
  var bolum     = (document.getElementById('reg-bolum') || {}).value || '';
  var sinif     = (document.getElementById('reg-sinif') || {}).value || '';

  hideAuthMsg('register-msg');

  // Zorunlu alan kontrolü
  if (!firstName || !lastName || !email || !pass || !pass2 || !role) {
    showAuthMsg('register-msg', t('Tüm alanlar zorunludur.', 'All fields are required.'), 'error');
    return;
  }

  // Email domain kontrolü
  var isStudent    = email.endsWith('@student.atilim.edu.tr');
  var isInstructor = !isStudent && email.endsWith('@atilim.edu.tr');

  if (!isStudent && !isInstructor) {
    showAuthMsg('register-msg',
      t('Sadece @student.atilim.edu.tr veya @atilim.edu.tr e-postaları kabul edilir.',
        'Only @student.atilim.edu.tr or @atilim.edu.tr emails are accepted.'), 'error');
    return;
  }

  // Rol - email uyuşma kontrolü
  if (role === 'student' && !isStudent) {
    showAuthMsg('register-msg',
      t('Öğrenci kaydı için @student.atilim.edu.tr e-postası gereklidir.',
        'Student registration requires a @student.atilim.edu.tr email.'), 'error');
    return;
  }
  if (role === 'instructor' && !isInstructor) {
    showAuthMsg('register-msg',
      t('Öğretim görevlisi kaydı için @atilim.edu.tr e-postası gereklidir.',
        'Instructor registration requires an @atilim.edu.tr email.'), 'error');
    return;
  }

  // Şifre kontrolü
  if (pass.length < 8) {
    showAuthMsg('register-msg',
      t('Şifre en az 8 karakter olmalıdır.', 'Password must be at least 8 characters.'), 'error');
    return;
  }
  if (pass !== pass2) {
    showAuthMsg('register-msg',
      t('Şifreler eşleşmiyor.', 'Passwords do not match.'), 'error');
    return;
  }

  var btn = document.getElementById('btn-register');
  if (btn) { btn.style.opacity = '0.7'; btn.style.pointerEvents = 'none'; }

  // Zaten kayıtlı email kontrolü
  try {
    var { data: existing } = await window.sb
      .from('profiles')
      .select('id')
      .eq('email', email)
      .maybeSingle();
    if (existing) {
      showAuthMsg('register-msg',
        t('Bu e-posta adresi zaten kayıtlı.', 'This email is already registered.'), 'error');
      if (btn) { btn.style.opacity = ''; btn.style.pointerEvents = ''; }
      return;
    }
  } catch(e) {}

  // Supabase kayıt
  var { data, error } = await window.sb.auth.signUp({
    email:    email,
    password: pass,
    options: {
      data: {
        first_name:  firstName,
        last_name:   lastName,
        role:        role,
        department:  bolum || null,
        class_year:  sinif ? parseInt(sinif) : null
      }
    }
  });

  if (btn) { btn.style.opacity = ''; btn.style.pointerEvents = ''; }

  if (error) {
    showAuthMsg('register-msg',
      t('Kayıt başarısız: ' + error.message, 'Registration failed: ' + error.message), 'error');
    return;
  }

  // profiles tablosunu güncelle (trigger çalışmazsa diye)
  if (data && data.user) {
    await window.sb.from('profiles').upsert({
      id:          data.user.id,
      email:       email,
      first_name:  firstName,
      last_name:   lastName,
      role:        role,
      department:  bolum || null,
      class_year:  sinif ? parseInt(sinif) : null
    }, { onConflict: 'id' });
  }

  showAuthMsg('register-msg',
    t('Kayıt başarılı! Giriş yapabilirsiniz.', 'Registration successful! You can now sign in.'),
    'success');
  setTimeout(function() { showScreen('loginScreen'); }, 2000);
}

// ─── DİL ─────────────────────────────────────────────────────


// ─── INIT ─────────────────────────────────────────────────────
window.onload = function() {
  if (window.sb) {
    window.sb.auth.getSession().then(function(res) {
      if (res.data.session) {
        var role = localStorage.getItem('userRole') || 'student';
        if (role === 'admin')           window.location.href = '../html/admin.html';
        else if (role === 'instructor') window.location.href = '../html/egitmen.html';
        else                            window.location.href = '../html/home.html';
      }
    });
  }
  document.getElementById('loginScreen').style.display    = 'flex';
  document.getElementById('registerScreen').style.display = 'none';
  setLang(localStorage.getItem('lang') || 'tr');

  // Rol değişince bölüm/sınıf alanlarını göster/gizle
  var roleSelect = document.getElementById('role-select');
  if (roleSelect) {
    roleSelect.addEventListener('change', function() {
      var bolumWrap = document.getElementById('bolum-wrap');
      var sinifWrap = document.getElementById('sinif-wrap');
      var isStudent = this.value === 'student';
      if (bolumWrap) bolumWrap.style.display = isStudent ? '' : 'none';
      if (sinifWrap) sinifWrap.style.display = isStudent ? '' : 'none';
    });
    // Sayfa açılışında da uygula
    var bolumWrap = document.getElementById('bolum-wrap');
    var sinifWrap = document.getElementById('sinif-wrap');
    if (bolumWrap) bolumWrap.style.display = 'none';
    if (sinifWrap) sinifWrap.style.display = 'none';
  }
};