// messages.js — AtılımNest Mesajlar
// Supabase: profiles(id, first_name, last_name, role, last_seen), messages(id, sender_id, receiver_id, content, is_read, created_at)

(function () {

  // ─── YARDIMCI ────────────────────────────────────────────────
  function getLang() { return localStorage.getItem('lang') || 'tr'; }
  function simdi() {
    var d = new Date();
    return d.getHours().toString().padStart(2,'0') + ':' + d.getMinutes().toString().padStart(2,'0');
  }
  function mobil() { return window.innerWidth <= 600; }

  // Avatar rengi: isimden deterministik renk seç
  var RENKLER = ['mavi','kirmizi','yesil','mor','turuncu','camgobegi'];
  function avatarRenk(str) {
    var hash = 0;
    for (var i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
    return RENKLER[Math.abs(hash) % RENKLER.length];
  }

  // İsimden kısaltma (2 harf)
  function initials(isim) {
    var parts = (isim || '').trim().split(' ').filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length-1][0]).toUpperCase();
    return (isim || '??').substring(0,2).toUpperCase();
  }

  // Durum hesapla (last_seen'e göre)
  function durumHesapla(sonGorulen) {
    if (!sonGorulen) return { tr:'Çevrimdışı', en:'Offline', cls:'gri-nokta' };
    var dk = (Date.now() - new Date(sonGorulen).getTime()) / 60000;
    if (dk < 3)  return { tr:'Çevrimiçi', en:'Online', cls:'cevrimici-nokta' };
    if (dk < 30) return { tr:'Meşgul',    en:'Busy',   cls:'kirmizi-nokta'  };
    return              { tr:'Çevrimdışı',en:'Offline', cls:'gri-nokta'      };
  }

  // Zaman etiketi (liste için)
  function zamanEtiketi(isoStr) {
    if (!isoStr) return '';
    var d = new Date(isoStr);
    var bugun = new Date(); var dun = new Date(bugun); dun.setDate(bugun.getDate()-1);
    if (d.toDateString() === bugun.toDateString())
      return d.getHours().toString().padStart(2,'0') + ':' + d.getMinutes().toString().padStart(2,'0');
    if (d.toDateString() === dun.toDateString())
      return getLang()==='en' ? 'Yesterday' : 'Dün';
    return d.getDate() + '/' + (d.getMonth()+1);
  }

  // ─── STATE ───────────────────────────────────────────────────
  var benimId       = null;   // Supabase auth UUID
  var aktifID       = null;
  var kullanicilar  = [];     // [{id, isim, avatar, renk, durum, sonMesaj, sonZaman, okunmamis}]
  var mesajCache    = {};     // {userId: [{tip,metin,saat,okundu}]}
  var aramaMetni    = '';
  var dosyaBekliyor = null;
  var realtimeKanal = null;
  var supaMevcut    = false;  // Supabase bağlantısı var mı

  var elSol, elSag, elBos, elSohbet, elListe, elYukleniyor;

  function initEl() {
    elSol        = document.getElementById('msgSol');
    elSag        = document.getElementById('msgSag');
    elBos        = document.getElementById('msgBos');
    elSohbet     = document.getElementById('msgSohbet');
    elListe      = document.getElementById('kisiListe');
    elYukleniyor = document.getElementById('msgYukleniyor');
  }

  // ─── BAŞLANGIÇ ───────────────────────────────────────────────
  async function baslat() {
    initEl();

    // Hangi tarafta olduğumuzu belirleyelim
    var rol = localStorage.getItem('userRole'); // 'instructor' veya 'student'

    // Eğer Eğitmensek, öğrenci listesini çek
    // Eğer Öğrenciysek, hoca listesini çek
    if (rol === 'instructor') {
      kullanicilariYukle('student'); 
    } else {
      kullanicilariYukle('instructor');
    }

    // Başlangıç panel durumu
    if (!mobil()) {
      elBos.style.display = 'flex';
      elSohbet.classList.remove('acik');
    } else {
      elSag.style.display = 'none';
    }

    // Geri butonu
    var geri = document.getElementById('geriBtn');
    if (geri) geri.addEventListener('click', geriDon);

    // Enter ile gönder
    var inp = document.getElementById('mesajInput');
    if (inp) inp.addEventListener('keydown', function(e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); mesajGonder(); }
    });

    // Supabase auth kontrolü
    if (window.sb) {
      try {
        var { data } = await window.sb.auth.getUser();
        if (data && data.user) {
          benimId = data.user.id;
          supaMevcut = true;
        }
      } catch(e) {}
    }

    if (supaMevcut && benimId) {
      sonGorulmeyiGuncelle(); // Sayfa açılır açılmaz durumu güncelle
      setInterval(sonGorulmeyiGuncelle, 60000); // Her 1 dakikada bir güncellemeye devam et
    }

    kullanicilariYukle();
  }

  // ─── KULLANICILARI YÜKLE ─────────────────────────────────────
  async function kullanicilariYukle() {
    if (!supaMevcut) return;

    // Supabase bekleniyor — liste boş, loading göster
    if (elYukleniyor) elYukleniyor.style.display = '';
    if (elListe)      elListe.innerHTML = '';

    try {
      var { data, error } = await window.sb
        .from('profiles')
        .select('id, first_name, last_name, role, last_seen')
        // DÜZELTME: Hem öğrencileri hem de eğitmenleri listeye dahil et
        .in('role', ['student', 'instructor']);

      if (error) throw error;

      // Kendini listeden çıkar
      var liste = (data || []).filter(function(u) { return u.id !== benimId; });

      kullanicilar = liste.map(function(u) {
        var isim = ((u.first_name||'') + ' ' + (u.last_name||'')).trim() || 'İsimsiz';
        return {
          id: u.id, 
          isim: isim,
          avatar: initials(isim), 
          renk: avatarRenk(u.id),
          durum: durumHesapla(u.last_seen),
          sonMesaj: null, 
          sonZaman: null, 
          okunmamis: 0,
        };
      });

      await sonMesajlariCek();
      sirala();
      listeYenile();
      realtimeBaslat();

      // URL'de userId varsa direkt o kişiyi aç (buddies sayfasından geliniyorsa)
      var urlParams = new URLSearchParams(window.location.search);
      var hedefId   = urlParams.get('userId');
      if (hedefId) {
        // Listede varsa direkt aç, yoksa kısa bekle (liste yüklenmiyor olabilir)
        setTimeout(function() { kisiAc(hedefId); }, 300);
      }

    } catch(e) {
      if (elYukleniyor) elYukleniyor.style.display = 'none';
    }
  }

  // Son mesajları çek
  async function sonMesajlariCek() {
    if (!benimId) return;
    try {
      var { data } = await window.sb
        .from('messages')
        .select('sender_id, receiver_id, content, created_at, is_read')
        .or('sender_id.eq.'+benimId+',receiver_id.eq.'+benimId)
        .order('created_at', { ascending: false });

      if (!data) return;

      var goruldu = {};
      data.forEach(function(m) {
        var diger = m.sender_id === benimId ? m.receiver_id : m.sender_id;
        var k = kullanicilar.find(function(u){ return u.id === diger; });
        if (!k) return;

        if (!goruldu[diger]) {
          goruldu[diger] = true;
          var oniz = m.content || '';
          if (m.sender_id === benimId) oniz = (getLang()==='en'?'You: ':'Sen: ') + oniz;
          k.sonMesaj = oniz.length > 42 ? oniz.substring(0,42)+'…' : oniz;
          k.sonZaman = m.created_at;
        }
        if (m.receiver_id === benimId && !m.is_read) k.okunmamis++;
      });
    } catch(e) {}
  }

  // Sırala: son mesaja göre desc
  function sirala() {
    kullanicilar.sort(function(a,b) {
      var ta = a.sonZaman ? new Date(a.sonZaman).getTime() : 0;
      var tb = b.sonZaman ? new Date(b.sonZaman).getTime() : 0;
      return tb - ta;
    });
  }

  // ─── DEMO VERİSİ ─────────────────────────────────────────────
  function demoYukle() {
    var now = Date.now();
    kullanicilar = [
      { id:'d-bora',    isim:'Bora Sönmez',  avatar:'BS', renk:'mavi',
        durum:{ tr:'Çevrimiçi', en:'Online', cls:'cevrimici-nokta'},
        sonMesaj:'Bitirme projesinde ne durumdasın?',
        sonZaman: new Date(now - 4*60000).toISOString(), okunmamis:2 },
      { id:'d-emirhan', isim:'Emirhan K.',    avatar:'EK', renk:'yesil',
        durum:{ tr:'Meşgul',    en:'Busy',   cls:'kirmizi-nokta'},
        sonMesaj:'Toplantı saat kaçtaydı?',
        sonZaman: new Date(now - 55*60000).toISOString(), okunmamis:0 },
      { id:'d-zeynep',  isim:'Zeynep M.',     avatar:'ZM', renk:'mor',
        durum:{ tr:'Çevrimdışı',en:'Offline',cls:'gri-nokta'},
        sonMesaj:'SE346 notlarını paylaşır mısın?',
        sonZaman: new Date(now - 2*3600000).toISOString(), okunmamis:0 },
      { id:'d-sibel',   isim:'Sibel T.',      avatar:'ST', renk:'turuncu',
        durum:{ tr:'Çevrimdışı',en:'Offline',cls:'gri-nokta'},
        sonMesaj: null, sonZaman: null, okunmamis:0 },
    ];

    mesajCache['d-bora'] = [
      { tip:'gelen', metin:'Veri yapıları notlarına baktın mı?',    saat:'10:30' },
      { tip:'giden', metin:'Evet, çok işime yaradı.',               saat:'10:32', okundu:true },
      { tip:'gelen', metin:'Link atar mısın?',                      saat:'10:33' },
      { tip:'giden', metin:'Şimdi atıyorum, AI özet de ürettim 🤖', saat:'10:34', okundu:true },
      { tip:'gelen', metin:'Bitirme projesinde ne durumdasın?',     saat:'10:40' },
    ];
    mesajCache['d-emirhan'] = [
      { tip:'giden', metin:'Sprint toplantısı 14:00te kütüphanede.', saat:'Dün 09:15', okundu:true },
      { tip:'gelen', metin:'Toplantı saat kaçtaydı?',               saat:'Dün 09:20' },
    ];
    mesajCache['d-zeynep'] = [
      { tip:'gelen', metin:'SE346 notlarını paylaşır mısın?',       saat:'21:40' },
    ];

    listeYenile();
  }

  // ─── LİSTE YENİLE ────────────────────────────────────────────
  function listeYenile() {
    if (elYukleniyor) elYukleniyor.style.display = 'none';
    elListe.innerHTML = '';

    var filtreli = kullanicilar.filter(function(k) {
      if (!aramaMetni) return true;
      return k.isim.toLowerCase().includes(aramaMetni.toLowerCase());
    });

    if (filtreli.length === 0) {
      elListe.innerHTML =
        '<div style="padding:20px;text-align:center;color:rgba(255,255,255,0.35);font-size:13px">' +
        '<span class="tr">Kişi bulunamadı</span><span class="en">No results</span></div>';
      return;
    }

    filtreli.forEach(function(k) {
      var kart = document.createElement('div');
      kart.className = 'msg-kisi-karti' + (k.id === aktifID ? ' aktif' : '');
      kart.setAttribute('data-kisi', k.id);

      var badge = k.okunmamis > 0
        ? '<div class="msg-badge" style="min-width:18px;height:18px;border-radius:9px;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;padding:0 4px">' + k.okunmamis + '</div>'
        : '';

      kart.innerHTML =
        '<div class="msg-avatar ' + k.renk + '">' + k.avatar + '</div>' +
        '<div class="msg-kisi-detay">' +
          '<div class="msg-kisi-ust">' +
            '<span class="msg-kisi-isim">' + k.isim + '</span>' +
            '<span class="msg-kisi-saat">' + zamanEtiketi(k.sonZaman) + '</span>' +
          '</div>' +
          '<div class="msg-son-mesaj">' +
            (k.sonMesaj
              ? k.sonMesaj
              : '<span style="opacity:0.45"><span class="tr">Mesaj yok</span><span class="en">No messages</span></span>') +
          '</div>' +
        '</div>' + badge;

      kart.addEventListener('click', function() { kisiAc(k.id); });
      elListe.appendChild(kart);
    });
  }

  // ─── KİŞİ AÇ ─────────────────────────────────────────────────
  async function kisiAc(id) {
    aktifID = id;
    var k = kullanicilar.find(function(u){ return u.id === id; });
    if (!k) return;

    // Kartı aktif yap
    document.querySelectorAll('.msg-kisi-karti').forEach(function(el){ el.classList.remove('aktif'); });
    var kartEl = elListe.querySelector('[data-kisi="'+id+'"]');
    if (kartEl) kartEl.classList.add('aktif');

    // Header güncelle
    var elAv    = document.getElementById('aktifAvatar');
    var elIsim  = document.getElementById('aktifIsim');
    var elNokta = document.getElementById('aktifNokta');
    var elDurum = document.getElementById('aktifDurum');
    if (elAv)   { elAv.textContent = k.avatar; elAv.className = 'msg-avatar ' + k.renk; }
    if (elIsim)  elIsim.textContent = k.isim;
    if (elNokta) elNokta.className = k.durum.cls;
    if (elDurum) elDurum.textContent = getLang()==='en' ? k.durum.en : k.durum.tr;

    // Okunmamış sıfırla
    k.okunmamis = 0;
    listeYenile();

    // Mesajları yükle
    await mesajlariYukle(id);

    // Realtime — supa varsa
    if (supaMevcut) realtimeSohbetBaslat(id);

    // Panel aç
    elBos.style.display = 'none';
    elSohbet.classList.add('acik');
    if (mobil()) { elSol.style.display = 'none'; elSag.style.display = 'flex'; }
  }

  // ─── MESAJLARI YÜKLE ─────────────────────────────────────────
  async function mesajlariYukle(karsiId) {
    var kutu = document.getElementById('mesajKutusu');
    if (!kutu) return;

    // Önbellek varsa hemen göster
    kutu.innerHTML = '';
    if (mesajCache[karsiId] && mesajCache[karsiId].length) {
      mesajCache[karsiId].forEach(function(m){ kutu.insertAdjacentHTML('beforeend', balonYap(m)); });
      kutu.scrollTop = kutu.scrollHeight;
    }

    if (!supaMevcut || !benimId) return;

    try {
      var { data } = await window.sb
        .from('messages')
        .select('id, sender_id, content, created_at, is_read')
        .or(
          'and(sender_id.eq.'+benimId+',receiver_id.eq.'+karsiId+'),' +
          'and(sender_id.eq.'+karsiId+',receiver_id.eq.'+benimId+')'
        )
        .order('created_at', { ascending: true });

      mesajCache[karsiId] = (data||[]).map(function(m) {
        var d = new Date(m.created_at);
        return {
          tip:    m.sender_id === benimId ? 'giden' : 'gelen',
          metin:  m.content,
          saat:   d.getHours().toString().padStart(2,'0')+':'+d.getMinutes().toString().padStart(2,'0'),
          okundu: m.is_read,
        };
      });

      kutu.innerHTML = '';
      mesajCache[karsiId].forEach(function(m){ kutu.insertAdjacentHTML('beforeend', balonYap(m)); });
      kutu.scrollTop = kutu.scrollHeight;

      // Gelen mesajları okundu işaretle
      window.sb.from('messages').update({ is_read: true })
        .eq('sender_id', karsiId).eq('receiver_id', benimId).eq('is_read', false);

    } catch(e) {}
  }

  // ─── REALTIME: genel (liste güncellemesi için) ────────────────
  function realtimeBaslat() {
    if (!supaMevcut || !benimId) return;
    window.sb.channel('inbox-'+benimId)
      .on('postgres_changes', { event:'INSERT', schema:'public', table:'messages', filter:'receiver_id=eq.'+benimId },
        function(payload) {
          var m = payload.new; if (!m) return;
          var gonderen = kullanicilar.find(function(k){ return k.id === m.sender_id; });
          if (!gonderen) return;

          // Son mesajı güncelle
          var oniz = (m.content||'');
          gonderen.sonMesaj = oniz.length > 42 ? oniz.substring(0,42)+'…' : oniz;
          gonderen.sonZaman = m.created_at || new Date().toISOString();

          if (m.sender_id !== aktifID) {
            gonderen.okunmamis++;
          } else {
            // Aktif sohbette göster
            var yeni = { tip:'gelen', metin:m.content, saat:simdi() };
            var kutu = document.getElementById('mesajKutusu');
            if (kutu) { kutu.insertAdjacentHTML('beforeend', balonYap(yeni)); kutu.scrollTop = kutu.scrollHeight; }
            window.sb.from('messages').update({ is_read:true }).eq('id', m.id);
          }

          sirala();
          listeYenile();
        })
      .subscribe();
  }

  // Aktif sohbet için ayrı kanal (INSERT olayını yakala)
  function realtimeSohbetBaslat(karsiId) {
    // realtimeBaslat zaten tüm mesajları yakalıyor, burada ekstra gerek yok
  }

  // ─── BALON ───────────────────────────────────────────────────
  function balonYap(m) {
    var tick = m.tip === 'giden'
      ? '<span class="msg-tick'+(m.okundu?' okundu':'')+'">✓✓</span>' : '';
    return '<div class="msg-satir '+m.tip+'">'+
      '<div class="msg-balon">'+m.metin+'</div>'+
      '<div class="msg-zaman">'+m.saat+tick+'</div>'+
      '</div>';
  }

  // ─── MESAJ GÖNDER ────────────────────────────────────────────
  window.mesajGonder = async function() {
    if (!window._statusKontrol('mesaj')) return;

    // Admin'e mesaj gönderme kontrolü
    if (window.sb && aktifID) {
      try {
        var profRes = await window.sb.from('profiles').select('role, allow_messages').eq('id', aktifID).single();
        if (profRes.data && profRes.data.role === 'admin' && !profRes.data.allow_messages) {
          alert('Bu kullanıcı şu an mesaj kabulünü kapatmış. Şikayet bildirmek için Profil > Şikayet Bildir kısmını kullanabilirsiniz.');
          return;
        }
      } catch(e) {}
    }
    var inp = document.getElementById('mesajInput');
    if (!inp || !aktifID) return;
    var txt = inp.value.trim();
    if (!txt && !dosyaBekliyor) return;
    var metin = dosyaBekliyor ? '📎 '+dosyaBekliyor.isim : txt;
    if (dosyaBekliyor) dosyaIptal();
    inp.value = '';

    // Ekrana anında yansıt
    var yeni = { tip:'giden', metin:metin, saat:simdi(), okundu:false };
    var kutu = document.getElementById('mesajKutusu');
    if (kutu) { kutu.insertAdjacentHTML('beforeend', balonYap(yeni)); kutu.scrollTop = kutu.scrollHeight; }

    // Önbelleğe ekle
    if (!mesajCache[aktifID]) mesajCache[aktifID] = [];
    mesajCache[aktifID].push(yeni);

    // Sol listeyi güncelle
    var karsi = kullanicilar.find(function(k){ return k.id === aktifID; });
    if (karsi) {
      var oniz = (getLang()==='en'?'You: ':'Sen: ')+metin;
      karsi.sonMesaj = oniz.length>42 ? oniz.substring(0,42)+'…' : oniz;
      karsi.sonZaman = new Date().toISOString();
      sirala(); listeYenile();
    }

    if (!supaMevcut || !benimId) {
      // Demo: 1.5sn sonra cevap simüle et (sadece Bora)
      if (aktifID === 'd-bora') {
        setTimeout(function() {
          var cevaplar = ['👍','Tamam anladım!','Evet haklısın.','Şimdi bakıyorum.','Teşekkürler! 🙏'];
          var c = cevaplar[Math.floor(Math.random()*cevaplar.length)];
          var cevap = { tip:'gelen', metin:c, saat:simdi() };
          if (kutu) { kutu.insertAdjacentHTML('beforeend', balonYap(cevap)); kutu.scrollTop = kutu.scrollHeight; }
          mesajCache['d-bora'].push(cevap);
          var bora = kullanicilar.find(function(k){ return k.id==='d-bora'; });
          if (bora) { bora.sonMesaj = c; bora.sonZaman = new Date().toISOString(); sirala(); listeYenile(); }
        }, 1500);
      }
      return;
    }

    // Supabase'e gönder
    try {
      await window.sb.from('messages')
        .insert({ sender_id:benimId, receiver_id:aktifID, content:metin, is_read:false });
      // Okundu tiki
      setTimeout(function() {
        yeni.okundu = true;
        if (kutu) {
          var ticks = kutu.querySelectorAll('.giden .msg-tick');
          if (ticks.length) ticks[ticks.length-1].classList.add('okundu');
        }
      }, 1500);
    } catch(e) {}
  };

  // ─── GERİ ────────────────────────────────────────────────────
  function geriDon() {
    aktifID = null;
    elSohbet.classList.remove('acik');
    if (mobil()) { elSol.style.display='flex'; elSag.style.display='none'; }
    else { elBos.style.display='flex'; }
    document.querySelectorAll('.msg-kisi-karti').forEach(function(k){ k.classList.remove('aktif'); });
  }

  // ─── ARAMA ───────────────────────────────────────────────────
  window.aramaFiltrele = function(val) { aramaMetni = val; listeYenile(); };

  // ─── EMOJİ / DOSYA ───────────────────────────────────────────
  window.toggleEmoji = function() {
    var ep = document.getElementById('emojiPicker'); if (ep) ep.classList.toggle('acik');
  };
  window.insertEmoji = function(e) {
    var inp = document.getElementById('mesajInput'); if (!inp) return;
    var p = inp.selectionStart || inp.value.length;
    inp.value = inp.value.slice(0,p)+e+inp.value.slice(p);
    inp.focus(); inp.setSelectionRange(p+e.length,p+e.length);
  };
  window.dosyaSec = function(el) {
    var f = el.files[0]; if (!f) return;
    var b = f.size<1048576 ? (f.size/1024).toFixed(1)+' KB' : (f.size/1048576).toFixed(1)+' MB';
    dosyaBekliyor = { isim:f.name, boyut:b };
    document.getElementById('dosyaOnizlemeIsim').textContent = f.name;
    document.getElementById('dosyaOnizlemeBoyut').textContent = b;
    document.getElementById('dosyaOnizleme').style.display = 'block';
    el.value = '';
  };
  function dosyaIptal() {
    dosyaBekliyor = null;
    var el = document.getElementById('dosyaOnizleme'); if (el) el.style.display='none';
  }
  window.dosyaIptal = dosyaIptal;

  // ─── DİL DEĞİŞİNCE ───────────────────────────────────────────
  document.addEventListener('langChanged', function(e) {
    var lang = e.detail.lang;
    var aramaInp = document.getElementById('msgArama');
    if (aramaInp) aramaInp.placeholder = lang==='en'?'Search people...':'Kişi ara...';
    var msgInp = document.getElementById('mesajInput');
    if (msgInp) msgInp.placeholder = lang==='en'?'Type a message...':'Mesaj yaz...';
    if (aktifID) {
      var k = kullanicilar.find(function(u){ return u.id===aktifID; });
      var elD = document.getElementById('aktifDurum');
      if (k && elD) elD.textContent = lang==='en' ? k.durum.en : k.durum.tr;
    }
  });

  // ─── SON GÖRÜLMEYİ GÜNCELLE ──────────────────────────────────
  async function sonGorulmeyiGuncelle() {
    if (!supaMevcut || !benimId) return;
    try {
      await window.sb.from('profiles')
        .update({ last_seen: new Date().toISOString() })
        .eq('id', benimId);
    } catch(e) {}
  }

  // ─── INIT ────────────────────────────────────────────────────
  window.addEventListener('load', baslat);

})();

// ─── KULLANICI REHBERİ (ONBOARDING) ─────────────────────────────────────────

function baslatMessagesTuru() {
  const turTamamlandi = localStorage.getItem('messagesTuruTamamlandi');
  if (turTamamlandi === 'evet' || !window.driver) return;

  const driverObj = window.driver.js.driver({
    showProgress: true,
    animate: true,
    allowClose: true,
    doneBtnText: t('Bitir', 'Done'),
    closeBtnText: t('Kapat', 'Close'),
    nextBtnText: t('İleri', 'Next') + ' ➔',
    prevBtnText: '⬅ ' + t('Geri', 'Back'),
    onDestroyStarted: () => {
      localStorage.setItem('messagesTuruTamamlandi', 'evet');
      driverObj.destroy();
    },
    steps: [
      {
        element: '#msgSol',
        popover: { title: 'Kişi Listesi 👥', description: 'Sol panelde görüştüğün hoca ve öğrenciler listelenir. Birine tıklayarak sohbeti açabilirsin.', side: 'right', align: 'start' }
      },
      {
        element: '#msgSag',
        popover: { title: 'Mesajlaşma Alanı 💬', description: 'Sağ panelde seçtiğin kişiyle gerçek zamanlı mesajlaşabilirsin. Mesajların anında iletilir.', side: 'left', align: 'center' }
      },
    ]
  });

  driverObj.drive();
}

window.addEventListener('load', () => {
  setTimeout(baslatMessagesTuru, 1000);
});