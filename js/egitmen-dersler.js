// egitmen-dersler.js — Bağımsız Dersler ve Program Modülü

let currentUser = null;
let gecerliTarih = new Date();
var lang = localStorage.getItem('lang') || 'tr';

// Senin Orijinal Veri Formatın
var haftalikProgram = []; 
// Örnek: { id: 123, type: 'course', code: 'CMPE 201', room: '102', day: 0, start: 2, duration: 2, color: 'bg-blue' }

async function initDersler() {
  if (!window.sb) return;
  const { data: { user } } = await window.sb.auth.getUser();
  if (!user) {
    window.location.href = '../html/index.html';
    return;
  }
  currentUser = user;
  
  takvimiOlusturCourses();
  programYukle();
}

// ─── 1. TAKVİM İŞLEMLERİ (Orijinal Kod) ────────────────────────
function takvimiOlusturCourses() {
  var yil = gecerliTarih.getFullYear();
  var ay = gecerliTarih.getMonth();
  var ayTR = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
  var ayEN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  
  var labelTR = document.getElementById('cal-month-courses-tr');
  var labelEN = document.getElementById('cal-month-courses-en');
  if (labelTR) labelTR.textContent = ayTR[ay] + ' ' + yil;
  if (labelEN) labelEN.textContent = ayEN[ay] + ' ' + yil;
  
  var bosluk = (new Date(yil, ay, 1).getDay() + 6) % 7;
  var topGun = new Date(yil, ay + 1, 0).getDate();
  var calGrid = document.getElementById('dinamik-takvim-courses-gunleri');
  if(!calGrid) return;
  
  var html = '';
  for (var i = 0; i < bosluk; i++) html += '<div class="cal-day empty"></div>';
  
  var bugun = new Date();
  for (var g = 1; g <= topGun; g++) {
    var cls = 'cal-day';
    if (g === bugun.getDate() && ay === bugun.getMonth() && yil === bugun.getFullYear()) cls += ' today';
    html += '<div class="' + cls + '">' + g + '</div>';
  }
  calGrid.innerHTML = html;
}

function ayGeriCourses() { gecerliTarih.setMonth(gecerliTarih.getMonth() - 1); takvimiOlusturCourses(); }
function ayIleriCourses() { gecerliTarih.setMonth(gecerliTarih.getMonth() + 1); takvimiOlusturCourses(); }


// ─── 2. HAFTALIK DERS PROGRAMI GRID RENDER (Orijinal Kod) ───────
function programGridRender() {
  var container = document.getElementById('schedule-grid-container');
  if (!container) return;

  var dersBaslangic = ['09:30','10:30','11:30','12:30','13:30','14:30','15:30','16:30','17:30'];
  var dersBitis     = ['10:20','11:20','12:20','13:20','14:20','15:20','16:20','17:20','18:20'];
  var DERS_SAYI = 9;

  var html = '<div class="grid-header"></div>';
  for (var i = 0; i < DERS_SAYI; i++) {
    html += '<div class="grid-header">' + (i + 1) + '<br>' + dersBaslangic[i] + '<br><span style="font-weight:400;opacity:0.7">' + dersBitis[i] + '</span></div>';
  }

  var gunlerTR = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu'];
  var gunlerEN = ['Mo', 'Tu', 'We', 'Th', 'Fr'];

  for (var d = 0; d < 5; d++) {
    html += '<div class="grid-day-label"><span class="tr">' + gunlerTR[d] + '</span><span class="en">' + gunlerEN[d] + '</span></div>';

    var s = 1;
    while (s <= DERS_SAYI) {
      var item = haftalikProgram.find(function(p) { return p.day === d && parseInt(p.start) === s; });

      if (item) {
        var span = Math.min(parseInt(item.duration), DERS_SAYI - s + 1);
        html += '<div class="grid-cell" style="grid-column: span ' + span + ';">';
        if (item.type === 'office') {
          html += '<div class="course-block bg-office"><div class="cb-code"><span class="tr">Ofis</span><span class="en">Office</span></div></div>';
        } else {
          html += '<div class="course-block ' + item.color + '"><div class="cb-code">' + item.code + '</div><div class="cb-room">' + item.room + '</div></div>';
        }
        html += '</div>';
        s += span;
      } else {
        var cakisiyorMu = haftalikProgram.find(function(p) {
          return p.day === d && parseInt(p.start) < s && (parseInt(p.start) + parseInt(p.duration)) > s;
        });
        if (!cakisiyorMu) {
          html += '<div class="grid-cell"></div>';
        }
        s++;
      }
    }
  }

  container.innerHTML = html;
  
  // Eğer dil değiştirme fonksiyonu varsa çalıştır
  if (typeof window.setLang === 'function') {
      window.setLang(localStorage.getItem('lang') || 'tr');
  } else {
      // Yoksa sadece TR göster, EN gizle
      document.querySelectorAll('.en').forEach(el => el.style.display = 'none');
  }
}

// ─── 3. MODAL KONTROLLERİ VE PROGRAM EKLEME (Orijinal Kod) ───────
window.programModalAc = function() {
  document.getElementById('program-modal').classList.add('show');
  programSekmeDegistir(1);
  programListesiRender();
};

window.programModalKapat = function() {
  document.getElementById('program-modal').classList.remove('show');
};

window.programSekmeDegistir = function(n) {
  document.getElementById('prog-sekme-1').style.display = n === 1 ? 'block' : 'none';
  document.getElementById('prog-sekme-2').style.display = n === 2 ? 'block' : 'none';
  document.getElementById('prog-tab-1').style.color = n === 1 ? 'var(--blue)' : 'var(--text)';
  document.getElementById('prog-tab-2').style.color = n === 2 ? 'var(--blue)' : 'var(--text)';
};

window.progTurDegisti = function() {
  var tur = document.getElementById('prog-tur').value;
  var detay = document.getElementById('prog-ders-detay');
  var renk = document.getElementById('prog-renk');
  if(tur === 'office') {
    detay.style.display = 'none';
    renk.disabled = true;
    renk.value = 'bg-office';
  } else {
    detay.style.display = 'grid';
    renk.disabled = false;
    renk.value = 'bg-blue';
  }
};

function programListesiRender() {
  var liste = document.getElementById('prog-liste');
  var bos = document.getElementById('prog-bos');
  
  if (haftalikProgram.length === 0) {
    liste.innerHTML = '';
    bos.style.display = 'block';
    return;
  }
  bos.style.display = 'none';

  var gunAdlari = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];

  liste.innerHTML = haftalikProgram.map(function(p) {
    var baslik = p.type === 'office' ? 'Ofis Saati' : (p.code + ' (' + p.room + ')');
    var renkBant = p.type === 'office' ? '#94a3b8' : 
                   p.color === 'bg-blue' ? '#60a5fa' : 
                   p.color === 'bg-purple' ? '#818cf8' : 
                   p.color === 'bg-orange' ? '#fb923c' : '#34d399';

    return '<div style="display:flex; justify-content:space-between; align-items:center; padding:10px 14px; border:1px solid var(--border); border-radius:8px; border-left:4px solid '+renkBant+'; background:var(--card); margin-bottom: 8px;">' +
           '<div><div style="font-weight:700; font-size:13px;">' + baslik + '</div>' +
           '<div style="font-size:11px; color:var(--muted);">' + gunAdlari[p.day] + ', ' + p.start + '. Ders (' + p.duration + ' Saat)</div></div>' +
           '<button onclick="programSil(' + p.id + ')" style="background:none; border:none; color:var(--red); font-size:16px; cursor:pointer;">✕</button>' +
           '</div>';
  }).join('');
}

window.programEkle = function() {
  var tur = document.getElementById('prog-tur').value;
  var renk = document.getElementById('prog-renk').value;
  var kod = document.getElementById('prog-kod').value.trim();
  var sinif = document.getElementById('prog-sinif').value.trim();
  var gun = parseInt(document.getElementById('prog-gun').value);
  var bas = parseInt(document.getElementById('prog-bas').value);
  var sure = parseInt(document.getElementById('prog-sure').value);
  var msg = document.getElementById('prog-ekle-msg');

  if (tur === 'course' && (!kod || !sinif)) {
    msg.textContent = 'Lütfen ders kodu ve sınıfı girin.';
    msg.style.display = 'block'; msg.style.background = '#FEE2E2'; msg.style.color = '#991B1B';
    return;
  }

  // Çakışma kontrolü
  var cakisiyor = haftalikProgram.find(function(p) {
    return p.day === gun && (
      (bas >= p.start && bas < (p.start + p.duration)) || 
      ((bas + sure - 1) >= p.start && (bas + sure - 1) < (p.start + p.duration))
    );
  });

  if(cakisiyor) {
    msg.textContent = 'Bu saatte başka bir programınız (çakışma) var!';
    msg.style.display = 'block'; msg.style.background = '#FEE2E2'; msg.style.color = '#991B1B';
    return;
  }

  haftalikProgram.push({
    id: Date.now(), type: tur, color: (tur === 'office' ? 'bg-office' : renk),
    code: kod, room: sinif, day: gun, start: bas, duration: sure
  });

  msg.textContent = 'Listeye eklendi.';
  msg.style.display = 'block'; msg.style.background = '#D1FAE5'; msg.style.color = '#065F46';
  
  // Grid'i hemen güncelle
  programGridRender();

  setTimeout(function() { 
    msg.style.display = 'none'; 
    document.getElementById('prog-kod').value = '';
    document.getElementById('prog-sinif').value = '';
    programSekmeDegistir(1); 
    programListesiRender(); 
  }, 1000);
};

window.programSil = function(id) {
  haftalikProgram = haftalikProgram.filter(function(p) { return p.id !== id; });
  programListesiRender();
  programGridRender();
};

window.programYayinla = async function() {
  // 1. Öğrenci tarafının okuyabilmesi için localStorage'a kaydet
  localStorage.setItem('aunest_haftalik_program', JSON.stringify(haftalikProgram));
  
  // 2. Supabase'e kaydet (Eski kodundaki mantık)
  if(window.sb && currentUser) {
    try {
      await window.sb.from('profiles').update({ weekly_schedule: JSON.stringify(haftalikProgram) }).eq('id', currentUser.id);
    } catch(e) {}
  }

  programModalKapat();
  alert("Değişiklikler başarıyla yayınlandı!");
};

async function programYukle() {
  // Önce localStorage'dan çek
  try {
    var kayitli = localStorage.getItem('aunest_haftalik_program');
    if(kayitli) { haftalikProgram = JSON.parse(kayitli); } 
    else { haftalikProgram = []; }
  } catch(e) {}

  // Sonra Supabase'den güncel veriyi çek
  if (window.sb && currentUser) {
    try {
      const { data } = await window.sb.from('profiles').select('weekly_schedule').eq('id', currentUser.id).single();
      if (data && data.weekly_schedule) {
        haftalikProgram = JSON.parse(data.weekly_schedule);
        localStorage.setItem('aunest_haftalik_program', JSON.stringify(haftalikProgram));
      }
    } catch(e) {}
  }

  programGridRender();
}

// Sayfa Yüklendiğinde Başlat
window.addEventListener('load', initDersler);