// appointments.js — Randevu Sayfası (Öğrenci)
// Bağımlılıklar: supabase UMD, supabase-client.js

// ═══════════════════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════════════════
var hocaData = {
  terzio: {
    isim: 'Dr. Tuncay Terzioğlu', email: 'tuncay.terzio@atilim.edu.tr',
    dept: 'CMPE', oda: 'Müh. 1027',
    ofisler: [
      { gun: 'Çarşamba', gunEN: 'Wednesday', baslangic: '11:30', bitis: '13:20', doluSlotlar: [] },
      { gun: 'Perşembe', gunEN: 'Thursday',  baslangic: '11:30', bitis: '13:20', doluSlotlar: [] }
    ]
  },
  asezen: {
    isim: 'Dr. Arda Sezen', dept: 'CMPE', oda: 'Müh. 1026',
    ofisler: [
      { gun: 'Çarşamba', gunEN: 'Wednesday', baslangic: '11:30', bitis: '13:20', doluSlotlar: [] },
      { gun: 'Perşembe', gunEN: 'Thursday',  baslangic: '11:30', bitis: '13:20', doluSlotlar: [] }
    ]
  },
  sezen: {
    isim: 'Dr. Güzin Türkmen', dept: 'CMPE', oda: 'Müh. 1026',
    ofisler: [
      { gun: 'Çarşamba', gunEN: 'Wednesday', baslangic: '11:30', bitis: '13:20', doluSlotlar: [] },
      { gun: 'Perşembe', gunEN: 'Thursday',  baslangic: '11:30', bitis: '13:20', doluSlotlar: [] }
    ]
  },
  kilic: {
    isim: 'Dr. Hürevren Kılıç', dept: 'CMPE', oda: 'Müh. 2035',
    ofisler: [
      { gun: 'Çarşamba', gunEN: 'Wednesday', baslangic: '13:30', bitis: '15:20', doluSlotlar: [] },
      { gun: 'Cuma',     gunEN: 'Friday',    baslangic: '15:30', bitis: '17:20', doluSlotlar: [] }
    ]
  },
  kalem: {
    isim: 'Dr. Güler Kalem', dept: 'SE', oda: 'Müh. B1007',
    ofisler: [
      { gun: 'Salı',     gunEN: 'Tuesday',   baslangic: '15:30', bitis: '17:20', doluSlotlar: [] },
      { gun: 'Çarşamba', gunEN: 'Wednesday', baslangic: '15:30', bitis: '17:20', doluSlotlar: [] }
    ]
  },
  akcaokan: {
    isim: 'Dr. Aylin Akça Okan', dept: 'SE', oda: 'Müh. B1019',
    ofisler: [
      { gun: 'Salı',     gunEN: 'Tuesday',   baslangic: '15:30', bitis: '17:20', doluSlotlar: [] },
      { gun: 'Çarşamba', gunEN: 'Wednesday', baslangic: '15:30', bitis: '17:20', doluSlotlar: [] }
    ]
  }
};

var aktifHocaID      = null;
var globalRandevular = [];
var secilenTarih     = null;
var _aktifOfisSaati  = null;
var _aktifHocaModal  = null;
var _now     = new Date();
var calYear  = _now.getFullYear();
var calMonth = _now.getMonth();

function getLang() { return localStorage.getItem('lang') || 'tr'; }
function t(tr, en) { return getLang() === 'en' ? en : tr; }

var calMN    = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
var calMN_EN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
function calMonthName(m) { return getLang() === 'en' ? calMN_EN[m] : calMN[m]; }
function gunAdiGoster(o) { return getLang() === 'en' ? o.gunEN : o.gun; }

// Takvimden tarih seçilmemişse ofisin gününe göre gelecek tarihi hesapla
function hesaplaGelecekTarih(gunAdi) {
  var gunMap = { 'Pazartesi':0, 'Salı':1, 'Çarşamba':2, 'Perşembe':3, 'Cuma':4 };
  var hedef  = gunMap[gunAdi] !== undefined ? gunMap[gunAdi] : 2;
  var simdi  = new Date();
  var bugun  = (simdi.getDay() + 6) % 7;
  var fark   = hedef - bugun;
  if (fark <= 0) fark += 7;
  return new Date(simdi.getTime() + fark * 86400000);
}

function aktifTarihKey() {
  if (secilenTarih) return secilenTarih.yil + '-' + (secilenTarih.ay + 1) + '-' + secilenTarih.gun;
  return null;
}


// ═══════════════════════════════════════════════════════════════
// SUPABASE
// ═══════════════════════════════════════════════════════════════

async function saveAppointmentToSupabase(hoca, saat, sure, konu, tarihKey, ders) {
  if (!window.sb) return null;
  try {
    var res = await window.sb.auth.getUser();
    if (!res.data.user) return null;
    var user = res.data.user;

    var profRes = await window.sb.from('profiles').select('first_name, last_name').eq('id', user.id).single();
    var ogrenciAd = profRes.data
      ? ((profRes.data.first_name || '') + ' ' + (profRes.data.last_name || '')).trim()
      : user.email;

    var hocaId = null;
    // Önce email ile dene
    if (hoca.email) {
      var hr = await window.sb.from('profiles').select('id').eq('email', hoca.email).single();
      if (hr.data) hocaId = hr.data.id;
    }
    // Email yoksa veya bulunamadıysa — tam isimle dene
    if (!hocaId && hoca.isim) {
      var temizIsim = hoca.isim.replace(/^Dr\.\s*/i, '').trim();
      var parts = temizIsim.split(' ');
      var firstName = parts[0];
      var lastName = parts.length > 1 ? parts[parts.length - 1] : '';
      // Önce first_name + last_name kombinasyonu
      if (lastName) {
        var hr2 = await window.sb.from('profiles').select('id').ilike('first_name', firstName).ilike('last_name', lastName).single();
        if (hr2.data) hocaId = hr2.data.id;
      }
      // Sadece first_name
      if (!hocaId) {
        var hr3 = await window.sb.from('profiles').select('id').ilike('first_name', firstName).eq('role', 'instructor').limit(1);
        if (hr3.data && hr3.data.length) hocaId = hr3.data[0].id;
      }
      // role filtresi olmadan
      if (!hocaId) {
        var hr4 = await window.sb.from('profiles').select('id').ilike('first_name', firstName).limit(1);
        if (hr4.data && hr4.data.length) hocaId = hr4.data[0].id;
      }
    }

    var scheduledAt = null;
    if (tarihKey) {
      var tp = tarihKey.split('-').map(Number);
      if (tp.length === 3) {
        var d = new Date(tp[0], tp[1] - 1, tp[2]);
        var sp = saat.split(':').map(Number);
        d.setHours(sp[0] || 0, sp[1] || 0, 0, 0);
        scheduledAt = d.toISOString();
      }
    }

    var { data, error } = await window.sb.from('appointments').insert({
      student_id: user.id, student_name: ogrenciAd.trim(),
      instructor_id: hocaId, instructor_name: hoca.isim,
      scheduled_at: scheduledAt, duration_minutes: parseInt(sure),
      topic: konu, course: ders || '', location: hoca.oda || '', status: 'pending'
    }).select().single();

    if (error) return null;
    return data;
  } catch(e) { return null; }
}

async function cancelAppointmentInSupabase(id) {
  if (!window.sb || !id) return;
  try { await window.sb.from('appointments').update({ status: 'cancelled' }).eq('id', id); } catch(e) {}
}


// ═══════════════════════════════════════════════════════════════
// SLOT OLUŞTURMA
// ═══════════════════════════════════════════════════════════════

function buildSlotRow(o, h, key) {
  var b2 = o.baslangic.split(':').map(Number);
  var e2 = o.bitis.split(':').map(Number);
  var basMin = b2[0] * 60 + b2[1];
  var topDk  = e2[0] * 60 + e2[1] - basMin;
  var ds = (o.doluSlotlar || []).filter(function(d) { return !key || !d.tarihKey || d.tarihKey === key; });
  var doluDk = 0;
  ds.forEach(function(d) {
    var dbMin = d.bas.split(':').map(Number).reduce(function(a, v, i) { return i === 0 ? v * 60 : a + v; }, 0);
    doluDk += Math.min(d.bitDk, basMin + topDk) - dbMin;
  });
  var tamDolu = doluDk >= topDk;
  var doluPct = Math.min(100, Math.round((doluDk / topDk) * 100));

  var badge = tamDolu
    ? '<span style="font-size:11px;color:#c8102e;font-weight:600;margin-left:6px">\u25CF ' + t('Dolu', 'Full') + '</span>'
    : doluDk > 0
      ? '<span style="font-size:11px;color:#7b3f00;font-weight:600;margin-left:6px">\u25CF ' + t('K\u0131smi', 'Partial') + ' (' + doluPct + '%)</span>'
      : '<span style="font-size:11px;color:#1a5e38;font-weight:600;margin-left:6px">\u25CF ' + t('M\u00fcsait', 'Available') + '</span>';

  var tlHtml = '<div style="position:relative;height:5px;background:rgba(0,0,0,0.08);border-radius:3px;margin-top:8px;overflow:hidden">';
  ds.forEach(function(d) {
    var dbMin = d.bas.split(':').map(Number).reduce(function(a, v, i) { return i === 0 ? v * 60 : a + v; }, 0);
    var left = (((dbMin - basMin) / topDk) * 100).toFixed(1);
    var w    = (((Math.min(d.bitDk, basMin + topDk) - dbMin) / topDk) * 100).toFixed(1);
    tlHtml += '<div style="position:absolute;left:' + left + '%;width:' + w + '%;height:100%;background:#c8102e;border-radius:3px"></div>';
  });
  tlHtml += '</div>';

  var row = document.createElement('div');
  row.className = 'appt-slot-row' + (tamDolu ? ' slot-dolu' : '');
  row.style.cssText = 'padding:12px;border-radius:10px;margin-bottom:8px;transition:background 0.2s;' + (tamDolu ? 'opacity:0.6;' : 'cursor:pointer;');
  row.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">' +
      '<div><span style="font-weight:700;font-size:13.5px">' + gunAdiGoster(o) + '</span>' +
        '<span style="font-size:13px;color:#7a8baa;margin-left:8px">' + o.baslangic + ' \u2013 ' + o.bitis + '</span>' + badge + '</div>' +
      (tamDolu ? '<span style="font-size:12px;color:#7a8baa">' + t('Dolu', 'Full') + '</span>'
               : '<button class="slot-btn" style="padding:5px 14px;font-size:12px">' + t('Randevu Al', 'Book') + '</button>') +
    '</div>' +
    '<div class="slot-hoca-isim" style="font-size:12px;font-weight:600;margin-bottom:2px">' + h.isim + '</div>' +
    '<div style="font-size:11.5px;color:#7a8baa">\uD83D\uDCCD ' + h.oda + ' \u00b7 ' + h.dept + '</div>' +
    tlHtml;

  if (!tamDolu) {
    var btn = row.querySelector('button');
    (function(of, hoca) { btn.onclick = function(e) { e.stopPropagation(); randevuModalAc(of, hoca); }; })(o, h);
  }
  return row;
}

function guncelleSlotlar() {
  var sl = document.getElementById('slotList');
  var lbl = document.getElementById('slotDateLabel');
  if (!sl) return;
  sl.innerHTML = '';

  if (aktifHocaID) {
    var h = hocaData[aktifHocaID];
    if (lbl) lbl.textContent = h.isim;
    if (!h.ofisler || !h.ofisler.length) {
      sl.innerHTML = '<div style="color:#7a8baa;font-size:13px;padding:12px;text-align:center">' + t('Ofis saati yok.', 'No office hours.') + '</div>';
      return;
    }
    h.ofisler.forEach(function(o) { sl.appendChild(buildSlotRow(o, h, null)); });
  } else {
    if (lbl) lbl.textContent = t('T\u00fcm Hocalar', 'All Instructors');
    Object.keys(hocaData).forEach(function(id) {
      hocaData[id].ofisler.forEach(function(o) { sl.appendChild(buildSlotRow(o, hocaData[id], null)); });
    });
  }
}

function guncelleSlotlarForGun(gunTamTR) {
  var sl = document.getElementById('slotList');
  if (!sl) return;
  sl.innerHTML = '';
  var key = aktifTarihKey();
  var ids = aktifHocaID ? [aktifHocaID] : Object.keys(hocaData);
  var bulunan = false;
  ids.forEach(function(id) {
    hocaData[id].ofisler.filter(function(o) { return o.gun === gunTamTR; }).forEach(function(o) {
      bulunan = true;
      sl.appendChild(buildSlotRow(o, hocaData[id], key));
    });
  });
  if (!bulunan) { secilenTarih = null; guncelleSlotlar(); }
}


// ═══════════════════════════════════════════════════════════════
// TAKVİM
// ═══════════════════════════════════════════════════════════════

function renderCal() {
  var lbl = document.getElementById('calMonthLabel');
  if (lbl) lbl.textContent = calMonthName(calMonth) + ' ' + calYear;
  var fd  = (new Date(calYear, calMonth, 1).getDay() + 6) % 7;
  var dim = new Date(calYear, calMonth + 1, 0).getDate();
  var tn  = (_now.getFullYear() === calYear && _now.getMonth() === calMonth) ? _now.getDate() : -1;
  var g   = document.getElementById('calGrid');
  if (!g) return;
  var out = '';
  for (var i = 0; i < fd; i++) out += '<div class="cal-day empty"></div>';
  for (var d = 1; d <= dim; d++) {
    var dow = (new Date(calYear, calMonth, d).getDay() + 6) % 7;
    var isPast = (calYear < _now.getFullYear()) ||
      (calYear === _now.getFullYear() && calMonth < _now.getMonth()) ||
      (calYear === _now.getFullYear() && calMonth === _now.getMonth() && d < _now.getDate());
    var cls = 'cal-day' + (d === tn ? ' today' : isPast ? ' past' : (dow < 5 ? ' has-slot' : ''));
    if (isPast) {
      out += '<div class="' + cls + '" style="opacity:0.3;cursor:not-allowed">' + d + '</div>';
    } else {
      out += '<div class="' + cls + '" onclick="calClick(' + d + ',this)">' + d + '</div>';
    }
  }
  g.innerHTML = out;
}

function calClick(d, el) {
  // Geçmiş gün kontrolü
  var secilen = new Date(calYear, calMonth, d);
  var bugun   = new Date(_now.getFullYear(), _now.getMonth(), _now.getDate());
  if (secilen < bugun) return;

  document.querySelectorAll('#calGrid .cal-day').forEach(function(c) { c.classList.remove('today'); });
  el.classList.add('today');
  var gunTamTR = ['Pazartesi','Sal\u0131','\u00c7ar\u015famba','Per\u015fembe','Cuma','Cumartesi','Pazar'];
  var gunKisa  = getLang() === 'en' ? ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'] : ['Pzt','Sal','\u00c7ar','Per','Cum','Cmt','Paz'];
  var dow = (new Date(calYear, calMonth, d).getDay() + 6) % 7;
  secilenTarih = { gun: d, ay: calMonth, yil: calYear };
  var lbl = document.getElementById('slotDateLabel');
  var prefix = aktifHocaID ? hocaData[aktifHocaID].isim + ' \u00b7 ' : '';
  if (lbl) lbl.textContent = prefix + d + ' ' + calMonthName(calMonth) + ' ' + calYear + ' (' + gunKisa[dow] + ')';
  guncelleSlotlarForGun(gunTamTR[dow]);
}

function calPrev() {
  var yeniAy = calMonth - 1;
  var yeniYil = calYear;
  if (yeniAy < 0) { yeniAy = 11; yeniYil--; }
  // Geçmiş aya gitmeyi engelle
  if (yeniYil < _now.getFullYear() || (yeniYil === _now.getFullYear() && yeniAy < _now.getMonth())) return;
  calMonth = yeniAy; calYear = yeniYil;
  secilenTarih = null; renderCal();
}
function calNext() { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } secilenTarih = null; renderCal(); }


// ═══════════════════════════════════════════════════════════════
// RANDEVU MODAL
// ═══════════════════════════════════════════════════════════════

function randevuModalAc(ofis, hoca) {
  _aktifOfisSaati = ofis;
  _aktifHocaModal = hoca || (aktifHocaID ? hocaData[aktifHocaID] : null);
  if (!_aktifHocaModal) return;
  var h = _aktifHocaModal;

  document.getElementById('rm-hoca').textContent    = h.isim;
  document.getElementById('rm-gun-saat').textContent = gunAdiGoster(ofis) + ' \u00b7 ' + ofis.baslangic + ' \u2013 ' + ofis.bitis;
  document.getElementById('rm-oda').textContent     = h.oda + ' \u00b7 ' + h.dept;

  var bas = ofis.baslangic.split(':').map(Number);
  var bit = ofis.bitis.split(':').map(Number);
  var toplamDk = bit[0] * 60 + bit[1] - (bas[0] * 60 + bas[1]);

  document.getElementById('rm-sure').value = '15';
  document.querySelectorAll('.sure-btn').forEach(function(b) { b.classList.remove('aktif-sure'); });
  var sureBtn0 = document.querySelectorAll('.sure-btn')[0];
  if (sureBtn0) sureBtn0.classList.add('aktif-sure');
  [15, 30, 45, 60].forEach(function(d, i) {
    var btns = document.querySelectorAll('.sure-btn');
    if (btns[i]) btns[i].style.opacity = d <= toplamDk ? '1' : '0.3';
  });

  // Saat seçenekleri
  var key = aktifTarihKey();
  var doluAr = (ofis.doluSlotlar || []).filter(function(dd) { return !key || !dd.tarihKey || dd.tarihKey === key; });
  var saatSec = document.getElementById('rm-saat');
  saatSec.innerHTML = '';
  var cur = bas[0] * 60 + bas[1];
  var endDk = bit[0] * 60 + bit[1] - 15;
  while (cur <= endDk) {
    var isDolu = doluAr.some(function(dd) {
      var dbMin = dd.bas.split(':').map(Number).reduce(function(a, v, i) { return i === 0 ? v * 60 : a + v; }, 0);
      return cur >= dbMin && cur < dd.bitDk;
    });
    if (!isDolu) {
      var opt = document.createElement('option');
      opt.value = opt.textContent = Math.floor(cur / 60).toString().padStart(2, '0') + ':' + (cur % 60).toString().padStart(2, '0');
      saatSec.appendChild(opt);
    }
    cur += 15;
  }
  if (!saatSec.options.length) {
    var noOpt = document.createElement('option');
    noOpt.disabled = true; noOpt.textContent = t('M\u00fcsait saat yok', 'No available times');
    saatSec.appendChild(noOpt);
  }

  document.getElementById('rm-konu').value = '';
  var dersEl = document.getElementById('rm-ders');
  if (dersEl) dersEl.value = '';
  var digerWrap = document.getElementById('rm-ders-diger-wrap');
  if (digerWrap) digerWrap.style.display = 'none';
  document.getElementById('randevu-al-modal').classList.add('show');
}

function sureSec(el, dk) {
  document.querySelectorAll('.sure-btn').forEach(function(b) { b.classList.remove('aktif-sure'); });
  el.classList.add('aktif-sure');
  document.getElementById('rm-sure').value = dk;
}


// ═══════════════════════════════════════════════════════════════
// RANDEVU İSTE (kaydet + bildir)
// ═══════════════════════════════════════════════════════════════

async function randevuOnayla() {
  if (!window._statusKontrol('randevu')) return;

  var h    = _aktifHocaModal;
  var ofis = _aktifOfisSaati;
  if (!h || !ofis) return;

  var saat = document.getElementById('rm-saat').value;
  var sure = document.getElementById('rm-sure').value || '15';

  // Ders kontrolü
  var dersSelect = document.getElementById('rm-ders');
  var ders = dersSelect ? dersSelect.value : '';
  if (ders === 'diger') {
    var digerInput = document.getElementById('rm-ders-diger');
    ders = digerInput ? digerInput.value.trim() : '';
    if (!ders) { if (digerInput) { digerInput.style.borderColor = '#c8102e'; digerInput.focus(); } return; }
    if (digerInput) digerInput.style.borderColor = '';
  }
  if (!ders) { if (dersSelect) { dersSelect.style.borderColor = '#c8102e'; dersSelect.focus(); } return; }
  if (dersSelect) dersSelect.style.borderColor = '';

  // Konu kontrolü
  var konu = document.getElementById('rm-konu').value.trim();
  if (!konu) { document.getElementById('rm-konu').style.borderColor = '#c8102e'; document.getElementById('rm-konu').focus(); return; }
  document.getElementById('rm-konu').style.borderColor = '';

  // Tarih hesapla
  var s = saat.split(':').map(Number);
  var yeniBasDk = s[0] * 60 + s[1];
  var bitDk = yeniBasDk + parseInt(sure);
  var bitStr = Math.floor(bitDk / 60).toString().padStart(2, '0') + ':' + (bitDk % 60).toString().padStart(2, '0');

  var tarihKey;
  if (secilenTarih) {
    tarihKey = secilenTarih.yil + '-' + (secilenTarih.ay + 1) + '-' + secilenTarih.gun;
  } else {
    var ht = hesaplaGelecekTarih(ofis.gun);
    tarihKey = ht.getFullYear() + '-' + (ht.getMonth() + 1) + '-' + ht.getDate();
  }

  // Geçmiş tarih kontrolü
  var tp = tarihKey.split('-').map(Number);
  if (tp.length === 3) {
    var randevuTarih = new Date(tp[0], tp[1] - 1, tp[2]);
    var bugunTarih   = new Date(_now.getFullYear(), _now.getMonth(), _now.getDate());
    if (randevuTarih < bugunTarih) {
      alert('\u26a0\ufe0f ' + t('Ge\u00e7mi\u015f tarihli randevu al\u0131namaz!', 'Cannot book past dates!'));
      return;
    }
  }

  // Çakışma kontrolü
  var cakisan = globalRandevular.find(function(r) { return r.tarihKey === tarihKey && yeniBasDk < r.bitDk && bitDk > r.basDk; });
  if (cakisan) { alert('\u26a0\ufe0f ' + t('Bu saatte zaten randevunuz var!', 'You already have an appointment at this time!')); return; }

  // Supabase kaydet
  var savedAppt = await saveAppointmentToSupabase(h, saat, sure, konu, tarihKey, ders);

  // Local state
  window._randevuSay = (window._randevuSay || 0) + 1;
  var rID = window._randevuSay;
  // Ortak ID — iki taraf da aynı ID kullanır
  var ortakId = savedAppt && savedAppt.id ? savedAppt.id : ('local-' + Date.now());

  globalRandevular.push({ rID: rID, dbId: savedAppt ? savedAppt.id : null, ortakId: ortakId, tarihKey: tarihKey, basDk: yeniBasDk, bitDk: bitDk, saat: saat, hoca: h.isim, ofisSaatiRef: ofis, basDkSaved: yeniBasDk, bitDkSaved: bitDk });

  document.getElementById('randevu-al-modal').classList.remove('show');

  // localStorage köprüsü
  egitmeneRandevuBildir(ortakId, h, saat, sure, konu, tarihKey, ders);
  ogrenciRandevuKaydet(ortakId, h, saat, sure, konu, tarihKey, ders);

  // Slot güncelle
  if (!ofis.doluSlotlar) ofis.doluSlotlar = [];
  ofis.doluSlotlar.push({ bas: saat, bitDk: bitDk, tarihKey: tarihKey });
  if (secilenTarih) {
    var gunTamTR = ['Pazartesi','Sal\u0131','\u00c7ar\u015famba','Per\u015fembe','Cuma','Cumartesi','Pazar'];
    var dow = (new Date(secilenTarih.yil, secilenTarih.ay, secilenTarih.gun).getDay() + 6) % 7;
    guncelleSlotlarForGun(gunTamTR[dow]);
  } else { guncelleSlotlar(); }

  // Tarih etiketi
  var tarihLabel;
  if (secilenTarih) { tarihLabel = secilenTarih.gun + ' ' + calMonthName(secilenTarih.ay) + ' ' + secilenTarih.yil; }
  else { var ht2 = hesaplaGelecekTarih(ofis.gun); tarihLabel = ht2.getDate() + ' ' + calMN[ht2.getMonth()] + ' ' + ht2.getFullYear(); }

  // Kart ekle
  var list = document.getElementById('myApptList');
  var el = document.createElement('div');
  el.id = 'randevu-' + rID;
  el.className = 'durum-kart-bekliyor';
  el.style.animation = 'asagidanGel 0.3s ease-out';
  el.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:flex-start">' +
      '<div class="bekliyor-baslik" style="font-weight:700;font-size:13px">\u23f3 ' + tarihLabel + ', ' + saat + ' \u2013 ' + bitStr + ' (' + sure + ' dk)</div>' +
      '<span class="badge-bekliyor">' + t('Bekliyor', 'Pending') + '</span>' +
    '</div>' +
    '<div style="font-size:12px;color:#7a8baa;margin-top:2px">' + h.isim + ' \u00b7 ' + h.dept + ' \u00b7 ' + h.oda + '</div>' +
    '<div style="font-size:12px;margin-top:3px">\uD83D\uDCDA ' + ders + '</div>' +
    '<div style="font-size:12px;margin-top:3px">\uD83D\uDCDD ' + konu + '</div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">' +
      '<div style="font-size:11px;color:#7a8baa">\uD83D\uDD14 ' + t('24 saat \u00f6nce hat\u0131rlat\u0131lacak', 'Reminder 24h before') + '</div>' +
      '<button data-rid="' + rID + '" class="iptal-btn">' + t('\u0130ptal Et', 'Cancel') + '</button>' +
    '</div>';
  el.querySelector('button[data-rid]').addEventListener('click', function() { randevuIptal(parseInt(this.getAttribute('data-rid'))); });
  list.insertBefore(el, list.firstChild);
}


// ═══════════════════════════════════════════════════════════════
// İPTAL
// ═══════════════════════════════════════════════════════════════

async function randevuIptal(rID) {
  if (!confirm(t('Bu randevuyu iptal etmek istediginizden emin misiniz?', 'Cancel this appointment?'))) return;
  var kayit = globalRandevular.find(function(r) { return r.rID === rID; });
  var iptalId = kayit ? (kayit.ortakId || kayit.dbId) : null;
  if (kayit && kayit.dbId) await cancelAppointmentInSupabase(kayit.dbId);
  try {
    if (iptalId) {
      var egList = JSON.parse(localStorage.getItem('aunest_egitmen_randevular') || '[]');
      localStorage.setItem('aunest_egitmen_randevular', JSON.stringify(egList.filter(function(r) { return r.id !== iptalId; })));
      var kararlar = JSON.parse(localStorage.getItem('aunest_egitmen_kararlar') || '{}');
      kararlar[iptalId] = 'iptal';
      localStorage.setItem('aunest_egitmen_kararlar', JSON.stringify(kararlar));
    }
    var ogrList = JSON.parse(localStorage.getItem('aunest_ogrenci_randevular') || '[]');
    if (iptalId) ogrList = ogrList.filter(function(r) { return r.id !== iptalId; });
    localStorage.setItem('aunest_ogrenci_randevular', JSON.stringify(ogrList));
  } catch(e) {}

  var el = document.getElementById('randevu-' + rID);
  if (el) { el.className = 'durum-kart-iptal'; var btn = el.querySelector('.iptal-btn'); if (btn) btn.style.display = 'none'; }

  var idx = globalRandevular.findIndex(function(r) { return r.rID === rID; });
  if (idx >= 0) {
    var r = globalRandevular[idx];
    globalRandevular.splice(idx, 1);
    if (r.ofisSaatiRef && r.ofisSaatiRef.doluSlotlar) {
      r.ofisSaatiRef.doluSlotlar = r.ofisSaatiRef.doluSlotlar.filter(function(d) {
        var dbMin = d.bas.split(':').map(Number).reduce(function(a, v, i) { return i === 0 ? v * 60 : a + v; }, 0);
        return !(d.bitDk === r.bitDkSaved && dbMin === r.basDkSaved);
      });
    }
  }
  if (secilenTarih) {
    var gTR = ['Pazartesi','Sal\u0131','\u00c7ar\u015famba','Per\u015fembe','Cuma','Cumartesi','Pazar'];
    guncelleSlotlarForGun(gTR[(new Date(secilenTarih.yil, secilenTarih.ay, secilenTarih.gun).getDay() + 6) % 7]);
  } else { guncelleSlotlar(); }
}

function lsRandevuIptal(id) {
  if (!confirm(t('Bu randevuyu iptal etmek istediginizden emin misiniz?', 'Cancel this appointment?'))) return;
  try { var ol = JSON.parse(localStorage.getItem('aunest_ogrenci_randevular') || '[]'); localStorage.setItem('aunest_ogrenci_randevular', JSON.stringify(ol.filter(function(r) { return r.id !== id; }))); } catch(e) {}
  try { var el2 = JSON.parse(localStorage.getItem('aunest_egitmen_randevular') || '[]'); localStorage.setItem('aunest_egitmen_randevular', JSON.stringify(el2.filter(function(r) { return r.id !== id; }))); } catch(e) {}
  try { var k = JSON.parse(localStorage.getItem('aunest_egitmen_kararlar') || '{}'); k[id] = 'iptal'; localStorage.setItem('aunest_egitmen_kararlar', JSON.stringify(k)); } catch(e) {}
  cancelAppointmentInSupabase(id);
  var el = document.getElementById('randevu-ls-' + id);
  if (el) { el.style.transition = 'opacity 0.25s'; el.style.opacity = '0'; setTimeout(function() { if (el.parentNode) el.parentNode.removeChild(el); randevuPillSayiGuncelle(); }, 280); }
}


// ═══════════════════════════════════════════════════════════════
// FİLTRE / HOCA SEÇ / SEKME
// ═══════════════════════════════════════════════════════════════

function filterHoca(el, dept) {
  el.closest('.filter-pills').querySelectorAll('.pill').forEach(function(p) { p.classList.remove('active'); });
  el.classList.add('active');
  document.querySelectorAll('.kisi-karti').forEach(function(c) {
    c.style.display = (dept === 'all' || c.getAttribute('data-dept') === dept) ? '' : 'none';
  });
}

function araHoca(q) {
  q = q.toLowerCase();
  document.querySelectorAll('.kisi-karti').forEach(function(c) {
    var n = c.querySelector('div[style*="font-weight:600"]') || c.querySelector('div[style*="font-weight:700"]');
    c.style.display = (n && n.textContent.toLowerCase().includes(q)) ? '' : 'none';
  });
}

function hocaSec(id, el) {
  aktifHocaID = id;
  document.querySelectorAll('.kisi-karti').forEach(function(k) { k.style.borderColor = '#e2e8f4'; k.style.background = 'transparent'; });
  el.style.borderColor = '#003087';
  el.style.background = 'rgba(0,48,135,0.06)';
  var lbl = document.getElementById('slotDateLabel');
  if (secilenTarih) {
    var gTR = ['Pazartesi','Sal\u0131','\u00c7ar\u015famba','Per\u015fembe','Cuma','Cumartesi','Pazar'];
    var gK  = getLang() === 'en' ? ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'] : ['Pzt','Sal','\u00c7ar','Per','Cum','Cmt','Paz'];
    var dow = (new Date(secilenTarih.yil, secilenTarih.ay, secilenTarih.gun).getDay() + 6) % 7;
    if (lbl) lbl.textContent = hocaData[id].isim + ' \u00b7 ' + secilenTarih.gun + ' ' + calMonthName(secilenTarih.ay) + ' ' + secilenTarih.yil + ' (' + gK[dow] + ')';
    guncelleSlotlarForGun(gTR[dow]);
  } else { if (lbl) lbl.textContent = hocaData[id].isim; guncelleSlotlar(); }
}

function randevuSekme(btn, durum) {
  btn.closest('.filter-pills').querySelectorAll('.pill').forEach(function(b) { b.classList.remove('active'); });
  btn.classList.add('active');
  document.querySelectorAll('.randevu-item').forEach(function(item) {
    var d = item.getAttribute('data-durum');
    item.style.display = (durum === 'hepsi' || d === durum) ? '' : 'none';
  });
}

function apptSekme(btn, sekme) {
  document.querySelectorAll('.buddy-tab').forEach(function(b) { b.classList.remove('aktif'); });
  btn.classList.add('aktif');
  var s1 = document.getElementById('sekme-randevu-al');
  var s2 = document.getElementById('sekme-randevularim');
  if (s1) s1.style.display = sekme === 'randevu-al' ? '' : 'none';
  if (s2) s2.style.display = sekme === 'randevularim' ? '' : 'none';
}


// ═══════════════════════════════════════════════════════════════
// LOCALSTORAGE KÖPRÜ (öğrenci ↔ eğitmen)
// ═══════════════════════════════════════════════════════════════

async function egitmeneRandevuBildir(ortakId, hoca, saat, sure, konu, tarihKey, ders) {
  try {
    var ogrenciAd = '';
    if (window.sb) {
      try {
        var res = await window.sb.auth.getUser();
        if (res.data.user) {
          var pr = await window.sb.from('profiles').select('first_name, last_name').eq('id', res.data.user.id).single();
          if (pr.data) ogrenciAd = ((pr.data.first_name || '') + ' ' + (pr.data.last_name || '')).trim();
        }
      } catch(e2) {}
    }
    if (!ogrenciAd) ogrenciAd = localStorage.getItem('userName') || 'Ogrenci';

    var initials = ogrenciAd.split(' ').map(function(w) { return w.charAt(0); }).join('').toUpperCase();
    var renkler = ['#1d3a8a','#059669','#7c3aed','#c8102e','#0e7490'];
    var hash = 0; for (var i = 0; i < ogrenciAd.length; i++) hash += ogrenciAd.charCodeAt(i);

    var list = JSON.parse(localStorage.getItem('aunest_egitmen_randevular') || '[]');
    list.unshift({
      id: ortakId, hocaIsim: hoca.isim, ogrenci: ogrenciAd.trim(), initials: initials,
      renk: renkler[hash % renkler.length], ders: ders || '', konu: konu, konuEN: konu,
      saat: tarihKey.split('-').reverse().join('.') + ' ' + saat,
      saatEN: tarihKey.split('-').reverse().join('.') + ' ' + saat,
      sure: sure + ' dk', sureEN: sure + ' min', durum: 'bekliyor'
    });
    localStorage.setItem('aunest_egitmen_randevular', JSON.stringify(list));
  } catch(e) {}
}

function ogrenciRandevuKaydet(ortakId, hoca, saat, sure, konu, tarihKey, ders) {
  try {
    var list = JSON.parse(localStorage.getItem('aunest_ogrenci_randevular') || '[]');
    list.push({
      id: ortakId, hocaIsim: hoca.isim, hocaDept: hoca.dept, hocaOda: hoca.oda,
      ders: ders || '', konu: konu, saat: saat, sure: sure,
      tarihKey: tarihKey, durum: 'pending', tarih: new Date().toLocaleDateString('tr-TR')
    });
    localStorage.setItem('aunest_ogrenci_randevular', JSON.stringify(list));
  } catch(e) {}
}


// ═══════════════════════════════════════════════════════════════
// SAYFA YÜKLENİNCE DURUM GÜNCELLEME
// ═══════════════════════════════════════════════════════════════

function ogrenciRandevulariYukle() {
  var list = document.getElementById('myApptList');
  if (!list) return;

  // Supabase'den direkt çek ve render et
  if (window.sb) {
    window.sb.auth.getUser().then(function(res) {
      if (!res.data.user) return;
      window.sb.from('appointments')
        .select('id, status, scheduled_at, duration_minutes, instructor_name, location, topic, course')
        .eq('student_id', res.data.user.id)
        .order('scheduled_at', { ascending: false })
        .then(function(r) {
          if (!r.data) return;
          list.innerHTML = '';
          if (!r.data.length) {
            list.innerHTML = '<div style="text-align:center;padding:24px;color:var(--muted);font-size:13px">' + t('Henüz randevunuz yok.', 'No appointments yet.') + '</div>';
            return;
          }
          r.data.forEach(function(a) {
            if (a.status === 'cancelled' || a.status === 'iptal') return;
            var datumStr = (a.status === 'onaylandi' || a.status === 'approved') ? 'onaylandi'
                         : (a.status === 'reddedildi' || a.status === 'rejected') ? 'reddedildi' : 'bekliyor';
            var icons  = { onaylandi: '✅', reddedildi: '❌', bekliyor: '🕐' };
            var labels = { onaylandi: t('Onaylandı','Approved'), reddedildi: t('Reddedildi','Rejected'), bekliyor: t('Bekliyor','Pending') };
            var colors = { onaylandi: 'var(--green)', reddedildi: 'var(--red)', bekliyor: 'var(--orange,#c05c00)' };
            var bgColors = { onaylandi: '#dcfce7;color:#15803d', reddedildi: '#fee2e2;color:#991b1b', bekliyor: '#fef3c7;color:#92400e' };
            var kartClass = { onaylandi: 'durum-kart-yesil randevu-item', reddedildi: 'durum-kart-red randevu-item', bekliyor: 'durum-kart-bekliyor randevu-item' };

            var tarih = a.scheduled_at ? new Date(a.scheduled_at).toLocaleDateString(
              (localStorage.getItem('lang')||'tr') === 'en' ? 'en-US' : 'tr-TR',
              { day: 'numeric', month: 'long', year: 'numeric' }
            ) : '—';
            var saat = a.scheduled_at ? new Date(a.scheduled_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : '';
            var sure = a.duration_minutes ? a.duration_minutes + ' ' + t('dk','min') : '';

            var el = document.createElement('div');
            el.id = 'randevu-sb-' + a.id;
            el.className = kartClass[datumStr];
            el.setAttribute('data-durum', datumStr);
            el.innerHTML =
              '<div style="display:flex;justify-content:space-between;align-items:flex-start">' +
                '<div style="font-weight:700;font-size:13px;color:' + colors[datumStr] + '">' + icons[datumStr] + ' ' + tarih + (saat ? ', ' + saat : '') + (sure ? ' (' + sure + ')' : '') + '</div>' +
                '<span style="font-size:11px;font-weight:700;padding:3px 10px;border-radius:20px;background:' + bgColors[datumStr] + '">' + icons[datumStr] + ' ' + labels[datumStr] + '</span>' +
              '</div>' +
              '<div style="font-size:12px;color:var(--muted);margin-top:3px">' + (a.instructor_name || '') + (a.location ? ' · ' + a.location : '') + '</div>' +
              (a.course ? '<div style="font-size:12px;margin-top:3px">📚 ' + a.course + '</div>' : '') +
              (a.topic  ? '<div style="font-size:12px;margin-top:3px">📝 ' + a.topic  + '</div>' : '') +
              (datumStr === 'onaylandi' ? '<div style="margin-top:6px;padding:6px 10px;border-radius:6px;background:#dcfce7;color:#15803d;font-size:12px">✅ ' + t('Randevunuz onaylandı!','Your appointment is confirmed!') + '</div>' : '') +
              (datumStr === 'bekliyor'  ? '<div style="font-size:11px;color:var(--muted);margin-top:4px">⌛ ' + t('Hoca onayı bekleniyor','Awaiting instructor confirmation') + '</div>' +
                '<div style="text-align:right;margin-top:6px"><button onclick="lsRandevuIptal(\'' + a.id + '\')" style="padding:4px 14px;border-radius:6px;border:1.5px solid var(--red);background:transparent;color:var(--red);font-size:11px;font-weight:600;cursor:pointer">' + t('İptal Et','Cancel') + '</button></div>' : '');
            list.appendChild(el);
          });
          randevuPillSayiGuncelle();
        });
    });
    return; // localStorage fallback'e gitme
  }

  // Supabase yoksa localStorage fallback
  try {
    var randevular = JSON.parse(localStorage.getItem('aunest_ogrenci_randevular') || '[]');
    var kararlar   = JSON.parse(localStorage.getItem('aunest_randevular') || '{}');
    if (!randevular.length) return;

    randevular.reverse().forEach(function(r) {
      if (document.getElementById('randevu-ls-' + r.id)) return;
      var karar = kararlar[r.id];
      var durum = karar ? karar.durum : (r.durum || 'pending');
      var redSebebi = karar ? (karar.redSebebi || '') : '';
      if (durum === 'cancelled' || durum === 'iptal') return;

      var datumStr = (durum === 'onaylandi' || durum === 'approved') ? 'onaylandi'
                   : (durum === 'reddedildi' || durum === 'rejected') ? 'reddedildi' : 'bekliyor';

      var icons = { onaylandi: '\u2705', reddedildi: '\u274C', bekliyor: '\uD83D\uDD50' };
      var labels = { onaylandi: t('Onaylandı', 'Approved'), reddedildi: t('Reddedildi', 'Rejected'), bekliyor: t('Bekliyor', 'Pending') };
      var colors = { onaylandi: 'var(--green)', reddedildi: 'var(--red)', bekliyor: 'var(--orange,#c05c00)' };
      var bgColors = { onaylandi: '#dcfce7;color:#15803d', reddedildi: '#fee2e2;color:#991b1b', bekliyor: '#fef3c7;color:#92400e' };
      var kartClass = { onaylandi: 'durum-kart-yesil randevu-item', reddedildi: 'durum-kart-red randevu-item', bekliyor: 'durum-kart-bekliyor randevu-item' };

      var el = document.createElement('div');
      el.id = 'randevu-ls-' + r.id;
      el.className = kartClass[datumStr];
      el.setAttribute('data-durum', datumStr);
      var tarihGoster = r.tarihKey ? r.tarihKey.split('-').reverse().join('.') : r.tarih || '';

      el.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:flex-start">' +
          '<div style="font-weight:700;font-size:13px;color:' + colors[datumStr] + '">' + icons[datumStr] + ' ' + tarihGoster + ', ' + r.saat + ' (' + r.sure + ' dk)</div>' +
          '<span style="font-size:11px;font-weight:700;padding:3px 10px;border-radius:20px;background:' + bgColors[datumStr] + '">' + icons[datumStr] + ' ' + labels[datumStr] + '</span>' +
        '</div>' +
        '<div style="font-size:12px;color:var(--muted);margin-top:3px">' + r.hocaIsim + ' \u00b7 ' + (r.hocaDept || '') + ' \u00b7 ' + (r.hocaOda || '') + '</div>' +
        (r.ders ? '<div style="font-size:12px;margin-top:3px">\uD83D\uDCDA ' + r.ders + '</div>' : '') +
        (r.konu ? '<div style="font-size:12px;margin-top:3px">\uD83D\uDCDD ' + r.konu + '</div>' : '') +
        (redSebebi ? '<div style="margin-top:6px;padding:6px 10px;border-radius:6px;background:#fde8e8;color:var(--red);font-size:12px">\uD83D\uDCAC ' + redSebebi + '</div>' : '') +
        (datumStr === 'onaylandi' ? '<div style="margin-top:6px;padding:6px 10px;border-radius:6px;background:#dcfce7;color:#15803d;font-size:12px">\u2705 ' + t('Randevunuz onaylandı!', 'Confirmed!') + '</div>' : '') +
        (datumStr === 'bekliyor' ? '<div style="font-size:11px;color:var(--muted);margin-top:4px">\u231B ' + t('Hoca onayi bekleniyor', 'Awaiting confirmation') + '</div>' +
          '<div style="text-align:right;margin-top:6px"><button onclick="lsRandevuIptal(\'' + r.id + '\')" style="padding:4px 14px;border-radius:6px;border:1.5px solid var(--red);background:transparent;color:var(--red);font-size:11px;font-weight:600;cursor:pointer">' + t('\u0130ptal Et', 'Cancel') + '</button></div>' : '');
      list.appendChild(el);
    });
    randevuPillSayiGuncelle();
  } catch(e) {}
}

function randevuDurumlariniUygula() {
  try {
    var veriler = JSON.parse(localStorage.getItem('aunest_randevular') || '{}');
    Object.keys(veriler).forEach(function(id) {
      var v = veriler[id];
      var el = document.getElementById('randevu-' + id);
      if (!el) return;
      el.querySelectorAll('div').forEach(function(d) {
        var txt = d.textContent.trim();
        if (txt.includes('Hoca onay') || txt.includes('Awaiting') || txt.includes('hat\u0131rlat') || txt.includes('Reminder')) d.style.display = 'none';
      });
      var iptalBtn = el.querySelector('.iptal-btn, button[data-rid]');
      if (iptalBtn) iptalBtn.style.display = 'none';

      if (v.durum === 'onaylandi') {
        el.className = 'durum-kart-yesil randevu-item'; el.setAttribute('data-durum', 'onaylandi');
        var b = el.querySelector('.badge-bekliyor'); if (b) { b.textContent = '\u2705 ' + t('Onayland\u0131', 'Approved'); b.className = 'badge-onaylandi'; }
        var bs = el.querySelector('.bekliyor-baslik'); if (bs) bs.className = 'yesil-baslik';
        if (!el.querySelector('.onay-mesaj')) { var om = document.createElement('div'); om.className = 'onay-mesaj'; om.style.cssText = 'margin-top:6px;padding:6px 10px;border-radius:6px;background:#dcfce7;color:#15803d;font-size:12px'; om.textContent = '\u2705 ' + t('Randevunuz onayland\u0131!', 'Confirmed!'); el.appendChild(om); }
      } else if (v.durum === 'reddedildi') {
        el.className = 'durum-kart-red randevu-item'; el.setAttribute('data-durum', 'reddedildi');
        var b2 = el.querySelector('.badge-bekliyor'); if (b2) { b2.textContent = '\u274C ' + t('Reddedildi', 'Rejected'); b2.className = 'badge-durum-red'; }
        var bs2 = el.querySelector('.bekliyor-baslik'); if (bs2) bs2.className = 'red-baslik';
        if (!el.querySelector('.red-aciklama-dinamik')) {
          var div = document.createElement('div'); div.className = 'red-aciklama-dinamik';
          div.style.cssText = 'margin-top:6px;padding:6px 10px;border-radius:6px;background:#fde8e8;color:var(--red);font-size:12px';
          div.textContent = v.redSebebi ? '\uD83D\uDCAC ' + v.redSebebi : '\u274C ' + t('Randevunuz reddedildi.', 'Rejected.');
          el.appendChild(div);
        }
      }
    });
    randevuPillSayiGuncelle();
  } catch(e) {}
}

function randevuPillSayiGuncelle() {
  var h = document.querySelectorAll('.randevu-item').length;
  var o = document.querySelectorAll('.randevu-item[data-durum="onaylandi"]').length;
  var b = document.querySelectorAll('.randevu-item[data-durum="bekliyor"]').length;
  var r = document.querySelectorAll('.randevu-item[data-durum="reddedildi"]').length;
  var el;
  el = document.getElementById('rtab-hepsi');     if (el) el.textContent = h;
  el = document.getElementById('rtab-onaylandi'); if (el) el.textContent = o;
  el = document.getElementById('rtab-bekliyor');  if (el) el.textContent = b;
  el = document.getElementById('rtab-reddedildi');if (el) el.textContent = r;
  el = document.getElementById('rtab-toplam');    if (el) el.textContent = h;
  // Öğrenci sidebar badge — bekleyen randevu sayısı
  var sidebarBadge = document.getElementById('ogrenci-appt-badge');
  if (sidebarBadge) {
    sidebarBadge.textContent = b;
    sidebarBadge.style.display = b > 0 ? 'inline-flex' : 'none';
  }
}




// localStorage'dan mevcut randevuları doluSlotlar'a yükle
function doluSlotlariYukle() {
  try {
    var randevular = JSON.parse(localStorage.getItem('aunest_ogrenci_randevular') || '[]');
    var kararlar   = JSON.parse(localStorage.getItem('aunest_randevular') || '{}');

    // Hoca isimden key'e eşleme
    var isimKey = {};
    Object.keys(hocaData).forEach(function(key) {
      isimKey[hocaData[key].isim] = key;
    });

    randevular.forEach(function(r) {
      // İptal edilmişse atla
      var karar = kararlar[r.id];
      if (karar && (karar.durum === 'cancelled' || karar.durum === 'iptal')) return;

      var hocaKey = isimKey[r.hocaIsim];
      if (!hocaKey || !hocaData[hocaKey]) return;

      var saat    = r.saat;
      var sureDk  = parseInt(r.sure) || 15;
      var tarihKey = r.tarihKey || '';

      // Saatten başlangıç dakikası hesapla
      var sp = saat.split(':').map(Number);
      if (sp.length < 2) return;
      var basDk = sp[0] * 60 + sp[1];
      var bitDk = basDk + sureDk;

      // Tarih'ten hangi gün olduğunu bul
      var gunAdi = '';
      if (tarihKey) {
        var tp = tarihKey.split('-').map(Number);
        if (tp.length === 3) {
          var gunler = ['Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi','Pazar'];
          var dow = (new Date(tp[0], tp[1] - 1, tp[2]).getDay() + 6) % 7;
          gunAdi = gunler[dow];
        }
      }

      // İlgili ofisin doluSlotlar'ına ekle
      hocaData[hocaKey].ofisler.forEach(function(ofis) {
        if (gunAdi && ofis.gun !== gunAdi) return;
        // Saat bu ofis aralığında mı?
        var ofisBas = ofis.baslangic.split(':').map(Number);
        var ofisBit = ofis.bitis.split(':').map(Number);
        var ofisBasDk = ofisBas[0] * 60 + ofisBas[1];
        var ofisBitDk = ofisBit[0] * 60 + ofisBit[1];
        if (basDk >= ofisBasDk && basDk < ofisBitDk) {
          if (!ofis.doluSlotlar) ofis.doluSlotlar = [];
          // Zaten eklenmişse tekrar ekleme
          var mevcut = ofis.doluSlotlar.some(function(d) {
            return d.tarihKey === tarihKey && d.bas === saat;
          });
          if (!mevcut) {
            ofis.doluSlotlar.push({ bas: saat, bitDk: bitDk, tarihKey: tarihKey });
          }
        }
      });
    });
  } catch(e) {}
}
// ═══════════════════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════════════════

document.addEventListener('langChanged', function() {
  if (secilenTarih) {
    var gTR = ['Pazartesi','Sal\u0131','\u00c7ar\u015famba','Per\u015fembe','Cuma','Cumartesi','Pazar'];
    guncelleSlotlarForGun(gTR[(new Date(secilenTarih.yil, secilenTarih.ay, secilenTarih.gun).getDay() + 6) % 7]);
  } else { guncelleSlotlar(); }
  renderCal();
});

document.addEventListener('DOMContentLoaded', function() {
  // Eğitmen ofis saatlerini localStorage'dan oku
  try {
    var stored = localStorage.getItem('aunest_ofis_data');
    if (stored) {
      var ofisler = JSON.parse(stored);
      var aktifler = ofisler.filter(function(o) { return o.aktif; });
      var gunEN = { 'Pazartesi':'Monday', 'Sal\u0131':'Tuesday', '\u00c7ar\u015famba':'Wednesday', 'Per\u015fembe':'Thursday', 'Cuma':'Friday' };
      if (aktifler.length && hocaData.terzio) {
        hocaData.terzio.ofisler = aktifler.map(function(o) {
          return { gun: o.gun, gunEN: gunEN[o.gun] || o.gun, baslangic: o.baslangic, bitis: o.bitis, doluSlotlar: [] };
        });
      }
    }
  } catch(e) {}

  // Ders dropdown "Diğer" toggle
  var dd = document.getElementById('rm-ders');
  if (dd) dd.addEventListener('change', function() {
    var w = document.getElementById('rm-ders-diger-wrap');
    if (w) w.style.display = this.value === 'diger' ? 'block' : 'none';
  });

  setTimeout(renderCal, 0);

  // Bugünün slot'larını göster
  var gTR = ['Pazartesi','Sal\u0131','\u00c7ar\u015famba','Per\u015fembe','Cuma','Cumartesi','Pazar'];
  var gK  = getLang() === 'en' ? ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'] : ['Pzt','Sal','\u00c7ar','Per','Cum','Cmt','Paz'];
  var bugun = new Date();
  var dow   = (bugun.getDay() + 6) % 7;
  var d     = bugun.getDate();
  secilenTarih = { gun: d, ay: calMonth, yil: calYear };

  setTimeout(function() {
    document.querySelectorAll('#calGrid .cal-day').forEach(function(cell) {
      if (cell.textContent.trim() === String(d) && !cell.classList.contains('empty')) cell.classList.add('today');
    });
  }, 10);

  var lbl = document.getElementById('slotDateLabel');
  if (lbl) lbl.textContent = d + ' ' + calMonthName(calMonth) + ' ' + calYear + ' (' + gK[dow] + ')';

  // Mevcut randevuları doluSlotlar'a yükle (timeline doğru görünsün)
  doluSlotlariYukle();

  setTimeout(function() {
    if (dow < 5) { guncelleSlotlarForGun(gTR[dow]); }
    else { secilenTarih = null; guncelleSlotlar(); }
  }, 50);

  setTimeout(ogrenciRandevulariYukle, 80);
  setTimeout(randevuDurumlariniUygula, 200);
});



// ─── KULLANICI REHBERİ (ONBOARDING) ─────────────────────────────────────────

function baslatRandevuTuru() {
  const turTamamlandi = localStorage.getItem('randevuTuruTamamlandi');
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
      localStorage.setItem('randevuTuruTamamlandi', 'evet');
      driverObj.destroy();
    },
    steps: [
      {
        element: '.buddy-tabs',
        popover: { title: 'Randevu Sekmeleri 📑', description: 'Yeni randevu almak için "Randevu Al", geçmiş randevularını görmek için "Randevularım" sekmesine tıkla.', side: 'bottom', align: 'start' }
      },
      {
        element: '.filter-pills',
        popover: { title: 'Bölüm Filtresi 🎯', description: 'Hocaları bölümlerine göre filtreleyerek aradığın eğitmene çok daha hızlı ulaşabilirsin.', side: 'bottom', align: 'center' }
      },
      {
        element: '.appt-left-panel',
        popover: { title: 'Eğitmen Listesi 👨‍🏫', description: 'Randevu almak istediğin eğitmeni bu listeden bulup üzerine tıkla.', side: 'right', align: 'center' }
      },
      {
        element: '.appt-right-panel',
        popover: { title: 'Takvim 📅', description: 'Eğitmeni seçtikten sonra takvimden gün ve müsait saati seçip randevu talebini gönderebilirsin.', side: 'left', align: 'start' }
      },
    ]
  });

  driverObj.drive();
}

window.addEventListener('load', () => {
  setTimeout(baslatRandevuTuru, 1000);
});