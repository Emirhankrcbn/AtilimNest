// egitmen-gecmis.js - Randevu Geçmişi ve Filtreleme İşlemleri

let currentUser = null;
let allHistoryData = []; // Filtreleme işlemi için veriyi JavaScript'te tutacağız

async function initHistory() {
  if (!window.sb) { setTimeout(initHistory, 100); return; }
  const { data: { user } } = await window.sb.auth.getUser();
  if (!user) {
    window.location.href = '../html/index.html';
    return;
  }
  currentUser = user;
  
  loadHistoryFromDB();
}

// Supabase'den sadece Onaylanan veya Reddedilen randevuları çek
async function loadHistoryFromDB() {
  const tbody = document.getElementById('history-tbody');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 20px; color: var(--muted);">' + t('Yükleniyor...','Loading...') + '</td></tr>';

  try {
    const { data: randevular, error } = await window.sb
      .from('appointments')
      .select('*')
      .eq('instructor_id', currentUser.id)
      .in('status', ['approved', 'onaylandi', 'rejected', 'reddedildi'])
      .order('created_at', { ascending: false });

    if (error) throw error;

    allHistoryData = randevular || [];
    
    // Sayaçları (Badge) güncelle
    const approvedCount = allHistoryData.filter(r => r.status === 'approved' || r.status === 'onaylandi').length;
    const rejectedCount = allHistoryData.filter(r => r.status === 'rejected' || r.status === 'reddedildi').length;
    
    document.getElementById('count-all').innerText = allHistoryData.length;
    document.getElementById('count-approved').innerText = approvedCount;
    document.getElementById('count-rejected').innerText = rejectedCount;

    // Sayfa açılışında "Tümü" filtresini aktif et
    filterHistory('all');

  } catch (err) {
    console.error("Geçmiş yüklenirken hata:", err);
    tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 20px; color: var(--red);">Veriler yüklenemedi.</td></tr>';
  }
}

// Filtreleme (Tümü, Onaylananlar, Reddedilenler)
function filterHistory(tip) {
  // 1. Butonların görsel aktifliğini değiştir
  document.querySelectorAll('.history-filter-btn').forEach(btn => btn.classList.remove('active'));
  document.getElementById(`btn-filter-${tip}`).classList.add('active');

  // 2. JavaScript'teki veriyi filtrele
  const tbody = document.getElementById('history-tbody');
  let filteredData = allHistoryData;

  if (tip === 'approved') {
    filteredData = allHistoryData.filter(r => r.status === 'approved' || r.status === 'onaylandi');
  } else if (tip === 'rejected') {
    filteredData = allHistoryData.filter(r => r.status === 'rejected' || r.status === 'reddedildi');
  }

  // 3. Ekrana Bas
  if (filteredData.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 40px; color: var(--muted);">📭 Bu kategoride listelenecek randevu bulunmuyor.</td></tr>`;
    return;
  }

  tbody.innerHTML = filteredData.map(r => {
    const isApproved = r.status === 'approved' || r.status === 'onaylandi';
    const durumRenk = isApproved ? 'var(--green)' : 'var(--red)';
    const durumMetin = isApproved ? '✅ ' + t('Onaylandı','Approved') : '❌ ' + t('Reddedildi','Rejected');
    const durumBg   = isApproved ? '#dcfce7' : '#fee2e2';

    // scheduled_at → tarih ve saat
    var tarihStr = '-'; var saatStr = '-';
    if (r.scheduled_at) {
      var d = new Date(r.scheduled_at);
      var _loc = (localStorage.getItem('lang')||'tr') === 'en' ? 'en-US' : 'tr-TR';
      tarihStr = d.toLocaleDateString(_loc, { day:'numeric', month:'long', year:'numeric' });
      saatStr  = d.toLocaleTimeString('tr-TR', { hour:'2-digit', minute:'2-digit' });
    }
    var sure = (r.duration_minutes || 30) + ' ' + t('dk','min');
    var ogrenci = r.student_name || r.instructor_name || t('Öğrenci','Student');

    return `
      <tr style="border-bottom: 1px solid var(--border);">
        <td style="padding: 14px 10px; font-weight: 600; color: var(--text);">${ogrenci}</td>
        <td style="padding: 14px 10px;">
          <div style="color: var(--blue); font-weight: 600; font-size: 12px; margin-bottom: 4px;">${r.course || '-'}</div>
          <div style="font-size: 13px; color: var(--muted);">${(r.topic || '-').substring(0, 35)}...</div>
        </td>
        <td style="padding: 14px 10px; font-size: 13px;">
          <div style="font-weight: 600; color: var(--text);">📅 ${tarihStr}</div>
          <div style="color: var(--muted); margin-top: 3px;">🕒 ${saatStr} (${t('Süre','Duration')}: ${sure})</div>
        </td>
        <td style="padding: 14px 10px;">
          <span style="background: ${durumBg}; color: ${durumRenk}; padding: 6px 10px; border-radius: 8px; font-size: 11px; font-weight: 700;">
            ${durumMetin}
          </span>
        </td>
        <td style="padding: 14px 10px; text-align: center;">
          <button onclick="geriAl('${r.id}')" style="padding: 6px 12px; background: transparent; color: var(--muted); border: 1px solid var(--border); border-radius: 6px; cursor: pointer; font-size: 11px; font-weight:600;">
            ↩️ ${t('Geri Al','Undo')}
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

// İşlemi Geri Alıp Tekrar "Bekleyenlere" (Pending) Düşürme
async function geriAl(randevuId) {
  if (!confirm(t('Bu randevuyu iptal edip Bekliyor durumuna geri almak istiyor musunuz?','Move this appointment back to pending?'))) return;

  try {
    const { error } = await window.sb
      .from('appointments')
      .update({ status: 'pending' }) // Supabase'de durumu tekrar pending'e çek
      .eq('id', randevuId);

    if (error) throw error;
    
    alert("Randevu başarıyla 'Bekliyor' durumuna alındı ve Bekleyen Talepler sekmesine geri taşındı.");
    loadHistoryFromDB(); // Sayfadaki listeyi yenile
    
  } catch (err) {
    console.error("Geri alma hatası:", err);
    alert("İşlem sırasında bir hata oluştu.");
  }
}

window.addEventListener('load', initHistory);