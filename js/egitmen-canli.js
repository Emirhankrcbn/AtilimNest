// egitmen-canli.js - Eğitmen Canlı Sınıf Modülü

let currentUser = null;
var _egitmenStream    = null;
var _egitmenMic       = true;
var _egitmenCam       = true;
var _egitmenTimer     = null;
var _egitmenSaniye    = 0;

async function initLive() {
  if (!window.sb) return;
  const { data: { user } } = await window.sb.auth.getUser();
  if (!user) {
    window.location.href = '../html/index.html';
    return;
  }
  currentUser = user;
}

// ─── RANDEVU SEÇİM MODALI ────────────────────────────────────

window.randevuSecimModalAc = function() {
  document.getElementById('randevu-sec-modal').classList.add('show');
  _randevuListesiYukle();
};

window.randevuSecimModalKapat = function() {
  document.getElementById('randevu-sec-modal').classList.remove('show');
};

async function _randevuListesiYukle() {
  var liste = document.getElementById('randevu-sec-liste');
  if (!liste) return;

  var localList = JSON.parse(localStorage.getItem('aunest_egitmen_randevular') || '[]');
  var renkler   = ['#003087','#1a5e38','#7c3aed','#0e7490','#d97706'];
  var items     = [];

  if (window.sb && currentUser) {
    try {
      var { data: appts } = await window.sb
        .from('appointments')
        .select('id, student_name, topic, course, scheduled_at, duration_minutes')
        .eq('instructor_id', currentUser.id)
        .in('status', ['onaylandi', 'approved'])
        .order('scheduled_at', { ascending: true })
        .limit(10);
        
      if (appts && appts.length) {
        items = appts.map(function(a, i) {
          var ad  = a.student_name || 'Öğrenci';
          var ini = ad.split(' ').map(function(w){return w[0];}).join('').substring(0,2).toUpperCase();
          var tar = a.scheduled_at
            ? new Date(a.scheduled_at).toLocaleDateString('tr-TR') + ' ' +
              new Date(a.scheduled_at).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})
            : '';
          return { id: a.id, ad: ad, ini: ini, renk: renkler[i%renkler.length],
                   ders: a.course || a.topic || '', tarih: tar };
        });
      }
    } catch(e) {}
  }

  localList.forEach(function(r, i) {
    if (!items.find(function(x){return x.id===r.id;})) {
      items.push({ id: r.id, ad: r.ogrenci, ini: r.initials, renk: r.renk||renkler[i%renkler.length],
                   ders: r.ders||'', tarih: r.saat||'' });
    }
  });

  if (!items.length) {
    liste.innerHTML = '<div style="text-align:center;padding:24px;color:var(--muted);font-size:13px">' +
      '<div style="font-size:32px;margin-bottom:8px">📅</div>' +
      '<span class="tr">Onaylanmış randevu bulunamadı.</span>' +
      '<span class="en">No approved appointments found.</span></div>';
    return;
  }

  liste.innerHTML = '';
  items.forEach(function(r) {
    var kart = document.createElement('div');
    kart.style.cssText = 'display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:10px;' +
      'border:1.5px solid var(--border);background:var(--gray);cursor:pointer;transition:border-color 0.15s';
    kart.innerHTML =
      '<div style="width:36px;height:36px;border-radius:50%;background:' + r.renk + ';' +
        'color:#fff;font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center;flex-shrink:0">' +
        r.ini + '</div>' +
      '<div style="flex:1;min-width:0">' +
        '<div style="font-weight:600;font-size:13px;color:var(--text)">' + r.ad + '</div>' +
        '<div style="font-size:11px;color:var(--muted)">' + r.ders + (r.tarih?' · '+r.tarih:'') + '</div>' +
      '</div>' +
      '<div style="font-size:18px">📹</div>';

    kart.onmouseover = function(){ this.style.borderColor='var(--blue)'; this.style.background='var(--card)'; };
    kart.onmouseout  = function(){ if(!this.classList.contains('secili')){this.style.borderColor='var(--border)'; this.style.background='var(--gray)';} };

    kart.onclick = function() {
      liste.querySelectorAll('div[style*="cursor:pointer"]').forEach(function(el) {
        el.style.borderColor = 'var(--border)'; el.style.background = 'var(--gray)';
      });
      kart.style.borderColor = 'var(--blue)'; kart.style.background = '#eff4ff';
      window._egitmenSeciliRandevu = r;
      var lbl = document.getElementById('randevu-sec-label');
      var sub = document.getElementById('randevu-sec-sub');
      var btn = document.getElementById('randevu-sec-btn');
      if (lbl) lbl.textContent = r.ad;
      if (sub) sub.textContent = r.ders + (r.tarih ? ' · ' + r.tarih : '');
      if (btn) btn.style.borderColor = 'var(--blue)';
    };

    liste.appendChild(kart);
  });
}

// ─── OTURUM BAŞLAT / BİTİR ────────────────────────────────────

window.egitmenLiveBaslat = async function() {
  try {
    _egitmenStream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
      audio: true
    });
    var vid = document.getElementById('localVideo-egitmen');
    if (vid) vid.srcObject = _egitmenStream;
  } catch(e) {}

  document.getElementById('live-pre-start').style.display = 'none';
  document.getElementById('live-active').style.display    = '';

  _egitmenSaniye = 0;
  _egitmenTimer = setInterval(function() {
    _egitmenSaniye++;
    var el = document.getElementById('liveTimer-egitmen');
    if (!el) return;
    var s = _egitmenSaniye % 60,
        m = Math.floor(_egitmenSaniye / 60) % 60,
        h = Math.floor(_egitmenSaniye / 3600);
    el.textContent = (h ? _ep(h) + ':' : '') + _ep(m) + ':' + _ep(s);
  }, 1000);

  egitmenPeopleYukle();
};

window.egitmenLiveBitir = function() {
  if (!confirm('Oturumu bitirmek istediğinizden emin misiniz?')) return;
  if (_egitmenStream) _egitmenStream.getTracks().forEach(function(t) { t.stop(); });
  clearInterval(_egitmenTimer);
  _egitmenStream = null;
  _egitmenSaniye = 0;
  document.getElementById('live-active').style.display    = 'none';
  document.getElementById('live-pre-start').style.display = '';
};

// ─── KONTROLLER ──────────────────────────────────────────────

window.egitmenToggleMic = function(btn) {
  _egitmenMic = !_egitmenMic;
  btn.classList.toggle('off', !_egitmenMic);
  btn.textContent = _egitmenMic ? '🎤' : '🔇';
  if (_egitmenStream) _egitmenStream.getAudioTracks().forEach(function(t) { t.enabled = _egitmenMic; });
};

window.egitmenToggleCam = function(btn) {
  _egitmenCam = !_egitmenCam;
  btn.classList.toggle('off', !_egitmenCam);
  btn.textContent = _egitmenCam ? '📷' : '🚫';
  var vid = document.getElementById('localVideo-egitmen');
  if (vid) vid.style.opacity = _egitmenCam ? '1' : '0';
  if (_egitmenStream) _egitmenStream.getVideoTracks().forEach(function(t) { t.enabled = _egitmenCam; });
};

window.egitmenShareScreen = async function() {
  var btn = document.getElementById('ctrl-share-e');
  try {
    var ss    = await navigator.mediaDevices.getDisplayMedia({ video: true });
    var area  = document.getElementById('screenShareArea-egitmen');
    var ph    = area ? area.querySelector('.shared-screen-content') : null;

    var video = document.createElement('video');
    video.autoplay = true;
    video.playsInline = true;
    video.srcObject = ss;
    video.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000;z-index:5';
    video.id = 'egitmen-screen-video';
    if (area) area.appendChild(video);

    if (ph) ph.style.display = 'none';
    if (btn) btn.classList.add('active-share');

    ss.getVideoTracks()[0].onended = function() {
      var v = document.getElementById('egitmen-screen-video');
      if (v) v.remove();
      if (ph) ph.style.display = '';
      if (btn) btn.classList.remove('active-share');
    };
  } catch(e) {}
};

// ─── TAB & CHAT ──────────────────────────────────────────────

window.egitmenLiveTab = function(tab, btn) {
  document.querySelectorAll('#page-live .s-tab').forEach(function(b) { b.classList.remove('active'); });
  btn.classList.add('active');
  document.getElementById('egitmen-tab-chat').style.display   = tab === 'chat'   ? 'flex' : 'none';
  document.getElementById('egitmen-tab-people').style.display = tab === 'people' ? 'flex' : 'none';
};

window.egitmenSendMsg = function() {
  var inp = document.getElementById('egitmenLiveInput');
  var txt = inp ? inp.value.trim() : '';
  if (!txt) return;
  inp.value = '';
  var box = document.getElementById('egitmenChatBox');
  if (!box) return;
  var now = new Date();
  var saat = _ep(now.getHours()) + ':' + _ep(now.getMinutes());
  var div = document.createElement('div');
  div.className = 'l-msg';
  div.style.justifyContent = 'flex-end';
  div.innerHTML =
    '<div class="l-msg-body" style="text-align:right">' +
      '<div class="l-msg-head" style="justify-content:flex-end">' +
        '<span class="tr">Siz</span><span class="en">You</span>' +
        ' <span class="l-msg-time">' + saat + '</span>' +
      '</div>' +
      '<div class="l-msg-text" style="background:var(--blue);color:#fff;border-radius:10px 0 10px 10px">' +
        txt +
      '</div>' +
    '</div>';
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
};

async function egitmenPeopleYukle() {
  var list = document.getElementById('egitmenPeopleList');
  if (!list) return;

  var egitmenAd = localStorage.getItem('userName') || 'Eğitmen';
  var initials  = egitmenAd.split(' ').filter(function(w) { return w.length > 1; })
                           .map(function(w) { return w[0]; }).join('').substring(0,2).toUpperCase();
  list.innerHTML =
    '<div class="person-row">' +
      '<div class="avatar" style="background:var(--red);width:32px;height:32px;font-size:11px">' + initials + '</div>' +
      '<div class="person-info">' +
        '<div class="person-name">' + egitmenAd + '</div>' +
        '<div class="person-role"><span class="tr">Eğitmen (Sen)</span><span class="en">Host (You)</span></div>' +
      '</div>' +
      '<div class="person-mic">🎤</div>' +
    '</div>';

  if (!window.sb || !currentUser) return;
  try {
    var { data: appts } = await window.sb
      .from('appointments')
      .select('student_name, id')
      .eq('instructor_id', currentUser.id)
      .eq('status', 'onaylandi')
      .limit(10);

    if (!appts || !appts.length) return;
    var renkler = ['#1d3a8a','#059669','#7c3aed','#0e7490','#d97706'];
    appts.forEach(function(a, i) {
      var ad  = a.student_name || 'Öğrenci';
      var ini = ad.split(' ').map(function(w) { return w[0]; }).join('').substring(0,2).toUpperCase();
      var row = document.createElement('div');
      row.className = 'person-row';
      row.innerHTML =
        '<div class="avatar" style="background:' + renkler[i%renkler.length] + ';width:32px;height:32px;font-size:11px">' + ini + '</div>' +
        '<div class="person-info"><div class="person-name">' + ad + '</div>' +
          '<div class="person-role"><span class="tr">Öğrenci</span><span class="en">Student</span></div>' +
        '</div>' +
        '<div class="person-mic">🎤</div>';
      list.appendChild(row);
    });

    var cnt = document.getElementById('egitmen-participant-count');
    if (cnt) cnt.textContent = '(' + (appts.length + 1) + ')';
  } catch(e) {}
}

function _ep(n) { return String(n).padStart(2, '0'); }

window.addEventListener('load', initLive);