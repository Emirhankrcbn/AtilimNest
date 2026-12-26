// egitmen-randevular.js - Dinamik Randevu Yönetimi

let currentUser = null;

async function initRandevular() {
  if (!window.sb) return;
  const { data: { user } } = await window.sb.auth.getUser();
  if (!user) {
    alert("Lütfen giriş yapın!");
    window.location.href = '../html/index.html';
    return;
  }
  currentUser = user;
  
  // Eğitmene ait randevuları yükle
  randevulariYukle();
}

async function randevulariYukle() {
  const tbody = document.getElementById('req-tbody-appt');
  if (!tbody) return;

  var _lang=localStorage.getItem('lang')||'tr'; tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 20px; color: var(--muted);">'+(_lang==='en'?'Loading...':'Yükleniyor...')+'</td></tr>';

  try {
    // Sadece bu eğitmene ait olan ve "bekleyen" (pending) randevuları çekiyoruz
    const { data: randevular, error } = await window.sb
      .from('appointments')
      .select('*')
      .eq('instructor_id', currentUser.id)
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (error) throw error;

    if (!randevular || randevular.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 40px; color: var(--muted); font-size: 14px;">📬 Bekleyen randevu talebiniz bulunmuyor.</td></tr>';
      return;
    }

    // Gelen verileri HTML tablosuna dinamik olarak basıyoruz
    tbody.innerHTML = randevular.map(r => `
      <tr style="border-bottom: 1px solid var(--border);">
        <td style="padding: 14px 10px; font-weight: 600; color: var(--text);">${r.student_name || (localStorage.getItem('lang')==='en'?'Student':'Öğrenci')}</td>
        <td style="padding: 14px 10px; color: var(--blue); font-weight: 500;">
          <span style="background: var(--blue-light); padding: 4px 8px; border-radius: 6px; font-size: 12px;">${r.course || '-'}</span>
        </td>
        <td style="padding: 14px 10px; font-size: 13px; color: var(--muted); max-width: 200px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${r.topic || '-'}">
          ${r.topic || '-'}
        </td>
        <td style="padding: 14px 10px; font-size: 13px;">
            <div style="font-weight: 600; color: var(--text);">📅 ${r.scheduled_at ? new Date(r.scheduled_at).toLocaleDateString((localStorage.getItem('lang')||'tr')==='en'?'en-US':'tr-TR',{day:'numeric',month:'long',year:'numeric'}) : '-'}</div>
            <div style="color: var(--muted); margin-top: 3px;">🕒 ${r.scheduled_at ? new Date(r.scheduled_at).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'}) : '-'} (${(localStorage.getItem('lang')||'tr')==='en'?'Duration':'Süre'}: ${r.duration_minutes||30} ${(localStorage.getItem('lang')||'tr')==='en'?'min':'dk'})</div>
        </td>
        <td style="padding: 14px 10px; text-align: center; white-space: nowrap;">
          <button onclick="durumGuncelle('${r.id}', 'approved')" style="padding: 8px 14px; background: var(--green); color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: bold; font-size: 12px; margin-right: 5px; transition: opacity 0.2s;">✓ Onayla</button>
          <button onclick="durumGuncelle('${r.id}', 'rejected')" style="padding: 8px 14px; background: var(--red); color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: bold; font-size: 12px; transition: opacity 0.2s;">✕ Reddet</button>
        </td>
      </tr>
    `).join('');

  } catch (err) {
    console.error("Randevular yüklenirken hata:", err);
    tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 20px; color: var(--red);">Randevular yüklenemedi.</td></tr>';
  }
}

// Onayla / Reddet İşlemi
async function durumGuncelle(randevuId, yeniDurum) {
  const islemText = yeniDurum === 'approved' ? 'onaylamak' : 'reddetmek';
  if (!confirm(`Bu randevu talebini ${islemText} istediğinize emin misiniz?`)) return;

  try {
    const { error } = await window.sb
      .from('appointments')
      .update({ status: yeniDurum })
      .eq('id', randevuId);

    if (error) throw error;
    
    // İşlem başarılı olursa alert göster ve listeyi ekrandan silmesi için yeniden yükle
    alert(`Randevu başarıyla ${yeniDurum === 'approved' ? 'onaylandı' : 'reddedildi'}!`);
    randevulariYukle();
    
  } catch (err) {
    console.error("Durum güncellenirken hata:", err);
    alert("İşlem sırasında bir hata oluştu.");
  }
}

window.addEventListener('load', initRandevular);