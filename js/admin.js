// admin.js — Admin Paneli
// Bağımlılıklar (HTML sırasıyla): supabase UMD, supabase-client.js, admin.js

// ─── STATE ───────────────────────────────────────────────────
var lang             = localStorage.getItem('lang') || 'tr';
var dark             = false;
var pendingActionType = '';
var pendingActionBtn  = null;
var pendingBulkAction = '';
var gecmisData        = [];   // onaylanan/reddedilen notlar (in-memory)



// ═══════════════════════════════════════════════════════════════
// SUPABASE
// ═══════════════════════════════════════════════════════════════


// localStorage'dan öğrenci notlarını yükle

function t(tr, en) { return (localStorage.getItem('lang')||'tr') === 'en' ? en : tr; }

// ─── DOSYA ÖNİZLEME HELPER ────────────────────────────────────
function _dosyaOnizle(fileName, fileUrl) {
  var isPdf    = /\.pdf$/i.test(fileName);
  var isImg    = /\.(jpg|jpeg|png|gif|webp)$/i.test(fileName);
  var isOffice = /\.(doc|docx|ppt|pptx|xls|xlsx)$/i.test(fileName);
  var icon     = isPdf ? '📄' : isImg ? '🖼' : isOffice ? '📎' : '📂';
  var label    = '<div style="font-size:11px;color:var(--muted);margin-bottom:6px">' + icon + ' ' + fileName + '</div>';

  if (isPdf) {
    return label + '<iframe src="' + fileUrl + '" style="width:100%;height:700px;border:1px solid var(--border);border-radius:8px"></iframe>';
  } else if (isImg) {
    return label + '<img src="' + fileUrl + '" style="max-width:100%;max-height:700px;border-radius:8px;object-fit:contain" />';
  } else if (isOffice) {
    var viewerUrl = 'https://docs.google.com/gview?url=' + encodeURIComponent(fileUrl) + '&embedded=true';
    return label +
      '<iframe src="' + viewerUrl + '" style="width:100%;height:700px;border:1px solid var(--border);border-radius:8px"></iframe>' +
      '<div style="margin-top:6px;font-size:11px;color:var(--muted)">⚠️ ' + t('Yüklenemezse aşağıdan indirebilirsiniz.','If preview fails, download below.') + '</div>' +
      '<a href="' + fileUrl + '" target="_blank" style="display:inline-block;margin-top:6px;padding:6px 14px;background:var(--blue);color:#fff;border-radius:6px;text-decoration:none;font-size:12px">⬇️ ' + t('İndir','Download') + '</a>';
  } else {
    return label + '<a href="' + fileUrl + '" target="_blank" style="display:inline-block;margin-top:8px;padding:8px 16px;background:var(--blue);color:#fff;border-radius:6px;text-decoration:none;font-size:13px">⬇️ ' + t('İndir / Aç','Download / Open') + '</a>';
  }
}

function localNotlariYukle(tbody, dashList, colors) {
  try {
    var list = JSON.parse(localStorage.getItem('aunest_admin_bekleyen_notlar') || '[]');
    var kararlar = JSON.parse(localStorage.getItem('aunest_notlar') || '{}');
    if (!list.length) return;

    list.forEach(function(note, i) {
      // Zaten karar verilmişse atla
      if (kararlar[note.id]) return;
      // Zaten DOM'da varsa atla
      if (document.querySelector('[data-note-key="' + note.id + '"]')) return;

      var color = colors[i % colors.length];
      var init  = (note.yukleyen || 'U').charAt(0).toUpperCase();
      var price = note.erisim === 'paid'
        ? '<span class="badge badge-pending">' + t('Ücretsiz', 'Paid') + '</span>'
        : '<span class="badge badge-active">' + t('Ücretsiz', 'Free') + '</span>';

      if (tbody) {
        var fiyatStr = note.erisim === 'paid' && note.fiyat
          ? note.fiyat + ' \u20BA'
          : t('\u00dccretsiz', 'Free');
        var tr = document.createElement('tr');
        tr.setAttribute('data-note-key', note.id);
        tr.innerHTML =
          '<td><strong>' + note.baslik + '</strong></td>' +
          '<td>' + (note.yukleyen || '\u2014') + '</td>' +
          '<td>' + (note.ders || '\u2014') + '</td>' +
          '<td>' + (note.konu || '\u2014') + '</td>' +
          '<td>' + fiyatStr + '</td>' +
          '<td>' + (note.tarih || '') + '</td>' +
          '<td style="text-align:center"><input type="checkbox" class="row-check" onclick="updateSelection()" style="cursor:pointer;width:15px;height:15px"></td>' +
          '<td><div style="display:flex;gap:6px">' +
            '<button class="btn-eye" onclick="previewNote(this)" title="' + t('\u00d6nizle', 'Preview') + '" style="background:none;border:1px solid var(--border);border-radius:6px;padding:4px 8px;cursor:pointer;font-size:14px">\uD83D\uDC41</button>' +
            '<button class="btn-approve" onclick="approveNote(this)">' +
              '\u2713 <span class="tr">Onayla</span><span class="en">Approve</span></button>' +
            '<button class="btn-reject" onclick="rejectNote(this)">' +
              '\u2715 <span class="tr">Reddet</span><span class="en">Reject</span></button>' +
          '</div></td>';
        tbody.appendChild(tr);
      }

      if (dashList) {
        var fiyatBadge = note.access_type === 'free'
          ? '<span class="badge badge-active" style="font-size:10px">Ücretsiz</span>'
          : '<span class="badge badge-pending" style="font-size:10px">' + (note.price ? note.price + ' ₺' : 'Ücretli') + '</span>';
        var div = document.createElement('div');
        div.className = 'note-row';
        div.setAttribute('data-note-key', note.id);
        div.innerHTML =
          '<div class="note-content" style="display:flex;align-items:center;gap:10px">' +
            '<div class="avatar" style="background:' + color + ';width:28px;height:28px;font-size:10px">' + init + '</div>' +
            '<div style="min-width:0">' +
              '<div class="note-title"><span>' + note.baslik + '</span> ' + fiyatBadge + '</div>' +
              '<div class="note-meta" style="font-size:11px;color:var(--muted)">' + (note.yukleyen || '') + ' \u00b7 ' + (note.ders || '') + ' \u00b7 ' + (note.tarih || '') + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="note-actions">' +
            '<button class="btn-eye btn-xs" onclick="previewNote(this)" style="background:none;border:1px solid var(--border);border-radius:5px;padding:2px 6px;cursor:pointer">\uD83D\uDC41</button>' +
            '<button class="btn-approve btn-xs" onclick="approveNote(this)">\u2713</button>' +
            '<button class="btn-reject btn-xs" onclick="rejectNote(this)">\u2715</button>' +
          '</div>';
        dashList.appendChild(div);
      }
    });

    updatePendingBadge(0);
  } catch(e) {}
}

async function loadPendingNotes() {
  if (!window.sb) { setTimeout(loadPendingNotes, 100); return; }
  var { data: notes, error } = await window.sb
    .from('notes')
    .select('id, title, course, uploader_name, created_at, access_type, price, status, storage_path')
    .eq('status', 'pending')
    .order('created_at', { ascending: false });

  var tbody    = document.getElementById('approvals-tbody');
  var dashList = document.getElementById('dash-note-list');

  var colors = ['#1a5e38','#003087','#6b21a8','#0e7490','#7c3aed'];

  if (error || !notes || !notes.length) {
    // Supabase verisi yok — sadece localStorage'dan yükle
    localNotlariYukle(tbody, dashList, colors);
    updatePendingBadge(0);
    return;
  }

  // Supabase verisi var — önce temizle
  if (tbody)    tbody.innerHTML    = '';
  if (dashList) dashList.innerHTML = '';

  notes.forEach(function(note, i) {
    var color  = colors[i % colors.length];
    var init   = (note.uploader_name || 'U').charAt(0).toUpperCase();
    var date   = new Date(note.created_at).toLocaleDateString('tr-TR');
    var price  = note.access_type === 'free'
      ? '<span class="badge badge-active">Ücretsiz</span>'
      : '<span class="badge badge-pending">' + (note.price ? note.price + ' ₺' : t('Ücretli','Paid')) + '</span>';
    // Approvals tablosu satırı
    if (tbody) {
      var tr = document.createElement('tr');
      tr.setAttribute('data-note-key', note.id);
      if (note.storage_path) tr.setAttribute('data-storage-path', note.storage_path);
      tr.innerHTML =
        '<td><strong>' + note.title + '</strong></td>' +
        '<td>' + (note.uploader_name || '—') + '</td>' +
        '<td>' + (note.course || '—') + '</td>' +
        '<td>—</td>' + // sayfa
        '<td>' + price + '</td>' +
        '<td>' + date + '</td>' +
        '<td style="text-align:center"><input type="checkbox" class="row-check" onclick="updateSelection()" style="cursor:pointer;width:15px;height:15px"></td>' +
        '<td><div style="display:flex;gap:6px">' +
          '<button class="btn-eye" onclick="previewNote(this)" title="' + t('Önizle','Preview') + '" style="background:none;border:1px solid var(--border);border-radius:6px;padding:4px 8px;cursor:pointer;font-size:14px">👁</button>' +
          '<button class="btn-approve" onclick="approveNote(this)">✓ <span class="tr">Onayla</span><span class="en">Approve</span></button>' +
          '<button class="btn-reject"  onclick="rejectNote(this)">✕ <span class="tr">Reddet</span><span class="en">Reject</span></button>' +
        '</div></td>';
      tbody.appendChild(tr);
    }

    // Dashboard mini kart
    if (dashList) {
      var div = document.createElement('div');
      div.className = 'note-row';
      div.setAttribute('data-note-key', note.id);
      if (note.storage_path) div.setAttribute('data-storage-path', note.storage_path);
      div.innerHTML =
        '<div style="display:flex;align-items:center;gap:10px;margin-bottom:4px">' +
          '<div class="avatar" style="background:' + color + ';width:28px;height:28px;font-size:10px">' + init + '</div>' +
          '<div>' +
            '<div class="note-title"><span>' + note.title + '</span></div>' +
            '<div class="note-meta" style="font-size:11px;color:var(--muted)">' + (note.course || '') + ' · ' + date + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="note-actions">' +
          '<button class="btn-eye btn-xs" onclick="previewNote(this)" style="background:none;border:1px solid var(--border);border-radius:5px;padding:2px 6px;cursor:pointer">\uD83D\uDC41</button>' +
          '<button class="btn-approve btn-xs" onclick="approveNote(this)">✓</button>' +
          '<button class="btn-reject  btn-xs" onclick="rejectNote(this)">✕</button>' +
        '</div>';
      dashList.appendChild(div);
    }
  });

  // Supabase'den sonra localStorage notlarını da ekle
  localNotlariYukle(tbody, dashList, colors);
  updatePendingBadge(0); // sayıyı gerçek DOM'dan al

  // Kurs filtresini dinamik doldur
  var kursSelect = document.getElementById('approvals-kurs-filtre');
  if (kursSelect && notes && notes.length) {
    var mevcutDegerler = Array.from(kursSelect.options).map(function(o) { return o.value; });
    var kursler = [...new Set(notes.map(function(n) { return n.course; }).filter(Boolean))].sort();
    kursler.forEach(function(k) {
      if (!mevcutDegerler.includes(k)) {
        var opt = document.createElement('option');
        opt.value = k; opt.textContent = k;
        kursSelect.appendChild(opt);
      }
    });
  }
}

async function updateNoteStatus(noteId, status) {
  if (!window.sb || !noteId) return;
  var uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(noteId)) return; // demo veri — Supabase'e yazma
  var { error } = await window.sb
    .from('notes')
    .update({ status: status })
    .eq('id', noteId);
  if (error) { /* hata sessizce geç */ }
}


// ═══════════════════════════════════════════════════════════════
// ONAY / RED
// ═══════════════════════════════════════════════════════════════

function approveNote(btn) {
  pendingActionType = 'approve';
  pendingActionBtn  = btn;
  var wrap = document.getElementById('reject-note-wrap');
  if (wrap) wrap.style.display = 'none';
  openConfirmModal(
    '✅',
    t('Notu Onayla', 'Approve Note'),
    t('Bu notu onaylamak istediğinizden emin misiniz?', 'Are you sure you want to approve this note?'),
    t('Evet, Onayla', 'Yes, Approve'),
    '#16a34a'
  );
}

function rejectNote(btn) {
  pendingActionType = 'reject';
  pendingActionBtn  = btn;
  var wrap = document.getElementById('reject-note-wrap');
  var inp  = document.getElementById('reject-note-input');
  if (wrap) wrap.style.display = 'block';
  if (inp)  inp.value = '';
  openConfirmModal(
    '❌',
    t('Notu Reddet', 'Reject Note'),
    t('Bu notu reddetmek istediğinizden emin misiniz?', 'Are you sure you want to reject this note?'),
    t('Evet, Reddet', 'Yes, Reject'),
    '#c8102e'
  );
}

function openConfirmModal(icon, title, desc, btnText, btnColor) {
  document.getElementById('confirm-icon').textContent  = icon;
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-desc').textContent  = desc;
  var yesBtn = document.getElementById('confirm-yes-btn');
  yesBtn.textContent      = btnText;
  yesBtn.style.background = btnColor;
  yesBtn.onclick = function(e) { if (e) e.preventDefault(); executeConfirm(); };
  document.getElementById('confirm-modal').classList.add('show');
}

function closeConfirmModal() {
  document.getElementById('confirm-modal').classList.remove('show');
  pendingActionType = '';
  pendingActionBtn  = null;
  pendingBulkAction = '';
  var wrap = document.getElementById('reject-note-wrap');
  var inp  = document.getElementById('reject-note-input');
  if (wrap) wrap.style.display = 'none';
  if (inp)  inp.value = '';
}

async function executeConfirm() {
  if (pendingBulkAction) {
    await executeBulk(pendingBulkAction);
    closeConfirmModal();
    return;
  }
  if (!pendingActionBtn) { closeConfirmModal(); return; }

  var row    = pendingActionBtn.closest('tr') || pendingActionBtn.closest('.note-row');
  var noteId = row ? row.getAttribute('data-note-key') : null;
  var status = pendingActionType === 'approve' ? 'approved' : 'rejected';
  var inp    = document.getElementById('reject-note-input');
  var redNot = (status === 'rejected' && inp) ? inp.value.trim() : '';

  await updateNoteStatus(noteId, status);
  ogrenciNotBildir(noteId, status, redNot);
  addToHistory(status, row);
  removeNoteSync(row);
  updatePendingBadge(-1);
  closeConfirmModal();
}


// ═══════════════════════════════════════════════════════════════
// TOPLU İŞLEM
// ═══════════════════════════════════════════════════════════════

function bulkAction(type) {
  var checks = Array.from(document.querySelectorAll('#approvals-tbody .row-check:checked'));
  if (!checks.length) return;

  if (type === 'reject') {
    _topluRedSira(checks, 0);
    return;
  }

  pendingBulkAction = type;
  openConfirmModal(
    '✅',
    checks.length + ' ' + t('Notu Onayla', 'Notes to Approve'),
    checks.length + t(' not onaylanacak.', ' notes will be approved.'),
    t('Evet, Hepsini Onayla', 'Yes, Approve All'),
    '#16a34a'
  );
}

async function executeBulk(type) {
  var checks = Array.from(document.querySelectorAll('#approvals-tbody .row-check:checked'));
  var count  = checks.length;

  for (var i = 0; i < checks.length; i++) {
    var row    = checks[i].closest('tr');
    var noteId = row ? row.getAttribute('data-note-key') : null;
    await updateNoteStatus(noteId, 'approved');
    ogrenciNotBildir(noteId, 'approved', '');
    addToHistory('approved', row);
    removeNoteSync(row);
  }
  setTimeout(function() { updatePendingBadge(-count); }, 350);
  clearSelection();
}

function _topluRedSira(checks, idx) {
  if (idx >= checks.length) {
    closeConfirmModal();
    clearSelection();
    return;
  }

  var row    = checks[idx].closest('tr');
  var noteId = row ? row.getAttribute('data-note-key') : null;
  var titleEl = row ? row.querySelector('td:nth-child(1)') : null;
  var isim   = titleEl ? titleEl.textContent.trim().substring(0, 30) : ('Not ' + (idx + 1));

  var wrap = document.getElementById('reject-note-wrap');
  var inp  = document.getElementById('reject-note-input');
  if (wrap) wrap.style.display = 'block';
  if (inp)  inp.value = '';

  document.getElementById('confirm-modal').classList.remove('show');
  document.getElementById('confirm-icon').textContent  = '❌';
  document.getElementById('confirm-title').textContent = (idx + 1) + '/' + checks.length + ' — ' + isim;
  document.getElementById('confirm-desc').textContent  =
    t('Bu not reddedilecek. İsterseniz açıklama ekleyin.',
      'This note will be rejected. Optionally add a reason.');

  var yesBtn = document.getElementById('confirm-yes-btn');
  yesBtn.textContent      = t('Reddet', 'Reject');
  yesBtn.style.background = '#c8102e';
  yesBtn.onclick = async function() {
    var not = inp ? inp.value.trim() : '';
    await updateNoteStatus(noteId, 'rejected');
    ogrenciNotBildir(noteId, 'rejected', not);
    addToHistory('rejected', row);
    removeNoteSync(row);
    updatePendingBadge(-1);
    document.getElementById('confirm-modal').classList.remove('show');
    if (inp) inp.value = '';
    setTimeout(function() { _topluRedSira(checks, idx + 1); }, 150);
  };

  document.getElementById('confirm-modal').classList.add('show');
}


// ═══════════════════════════════════════════════════════════════
// GEÇMİŞ
// ═══════════════════════════════════════════════════════════════

function addToHistory(type, row) {
  if (!row) return;

  var isDashRow = row.classList && row.classList.contains('note-row');
  var title, meta;

  if (isDashRow) {
    var titleEl = row.querySelector('.note-title span');
    title = titleEl ? titleEl.textContent.trim() : '—';
    var metaEl = row.querySelector('.note-meta');
    meta  = metaEl ? metaEl.textContent.trim() : '—';
  } else {
    var cells = row.querySelectorAll('td');
    title = cells[0] ? cells[0].textContent.trim() : '—';
    meta  = [
      cells[1] ? cells[1].textContent.trim() : '',
      cells[2] ? cells[2].textContent.trim() : '',
      cells[5] ? cells[5].textContent.trim() : ''
    ].filter(Boolean).join(' · ');
  }

  var isApp   = type === 'approved';
  var rowId   = 'hist-' + Date.now();
  var redNot  = '';
  if (!isApp) {
    var inp = document.getElementById('reject-note-input');
    if (inp) redNot = inp.value.trim();
  }
  var undoLbl = t(
    isApp ? 'Onayı Geri Al' : 'Reddi Geri Al',
    isApp ? 'Undo Approve'  : 'Undo Reject'
  );

  // yukleyen ve ders'i ayrı çıkar
  var yukleyen = '', ders = '';
  if (isDashRow) {
    var metaParts = (meta || '').split(' \u00b7 ');
    yukleyen = metaParts[0] || '';
    ders     = metaParts[1] || '';
  } else {
    var cells2 = row.querySelectorAll('td');
    yukleyen = cells2[1] ? cells2[1].textContent.trim() : '';
    ders     = cells2[2] ? cells2[2].textContent.trim() : '';
  }

  gecmisData.unshift({
    rowId: rowId, type: type, title: title, meta: meta,
    yukleyen: yukleyen, ders: ders,
    tarih: new Date().toLocaleDateString('tr-TR'),
    redNot: redNot, undoLbl: undoLbl,
    noteKey: row.getAttribute('data-note-key') || ''
  });

  adminGecmisKaydet();
  updateHistoryCount();
}

function renderGecmis() {
  var tbody = document.getElementById('history-tbody');
  var empty = document.getElementById('history-empty');
  if (!tbody) return;

  tbody.innerHTML = '';

  // Supabase'den yükle
  if (window.sb) {
    adminGecmisYukle();
    return;
  }

  if (!gecmisData.length) {
    if (empty) empty.style.display = 'block';
    updateHistoryCount();
    return;
  }
  if (empty) empty.style.display = 'none';

  gecmisData.forEach(function(g) {
    var isApp = g.type === 'approved';
    var tr    = document.createElement('tr');
    tr.className = 'history-row history-' + g.type;
    tr.id        = g.rowId;
    tr.setAttribute('data-note-key', g.noteKey);
    tr.innerHTML =
      '<td><strong>' + g.title + '</strong></td>' +
      '<td style="color:var(--muted);font-size:12px">' + g.meta + '</td>' +
      '<td>' + g.tarih + '</td>' +
      '<td><span class="badge badge-' + g.type + '">' +
        '<span class="tr">' + (isApp ? '✅ Onaylandı' : '❌ Reddedildi') + '</span>' +
        '<span class="en">' + (isApp ? '✅ Approved'  : '❌ Rejected')   + '</span>' +
      '</span></td>' +
      '<td style="font-size:12px">' +
        (g.redNot
          ? '<span style="color:var(--red);background:#fde8e8;padding:2px 8px;border-radius:6px;display:inline-block;max-width:160px;word-break:break-word">' + g.redNot + '</span>'
          : '<span style="color:var(--muted)">—</span>') +
      '</td>' +
      '<td style="color:var(--muted);font-size:12px">Admin</td>' +
      '<td><button class="undo-btn" onclick="undoAction(\'' + g.rowId + '\')">' +
        '↩ ' + g.undoLbl +
      '</button></td>';
    tbody.appendChild(tr);
  });

  updateHistoryCount();
  setLang(lang);
}

function filterHistory(type, btn) {
  document.querySelectorAll('#page-history .history-filter-btn').forEach(function(b) {
    b.classList.remove('active');
  });
  if (btn) btn.classList.add('active');
  // history-row class + data-status her ikisine de bak
  document.querySelectorAll('#history-tbody tr').forEach(function(r) {
    var status = r.getAttribute('data-status') || '';
    var show = type === 'all' ||
      (type === 'approved' && (r.classList.contains('history-approved') || status === 'approved')) ||
      (type === 'rejected' && (r.classList.contains('history-rejected') || status === 'rejected'));
    r.style.display = show ? '' : 'none';
  });
}

function updateHistoryCount() {
  var total    = gecmisData.length;
  var approved = gecmisData.filter(function(g) { return g.type === 'approved'; }).length;
  var rejected = gecmisData.filter(function(g) { return g.type === 'rejected'; }).length;
  var el;
  el = document.getElementById('history-count');  if (el) el.textContent = total;
  el = document.getElementById('approved-count'); if (el) el.textContent = approved;
  el = document.getElementById('rejected-count'); if (el) el.textContent = rejected;
}



// ─── ADMIN GEÇMİŞ KALICI KAYIT ──────────────────────────────
function adminGecmisKaydet() {
  try { localStorage.setItem('aunest_admin_gecmis', JSON.stringify(gecmisData)); } catch(e) {}
}

async function adminGecmisYukle() {
  try {
    var kayitli = JSON.parse(localStorage.getItem('aunest_admin_gecmis') || '[]');
    if (kayitli.length) gecmisData = kayitli;
  } catch(e) {}

  // Supabase'den onaylanan/reddedilen notları yükle
  if (window.sb) {
    try {
      var { data: onaylilar } = await window.sb.from('notes')
        .select('id, title, course, uploader_name, status, rejection_reason, created_at')
        .in('status', ['approved', 'rejected'])
        .order('created_at', { ascending: false })
        .limit(50);

      if (onaylilar && onaylilar.length) {
        // Tüm note_ratings'i tek sorguda çek
        var noteIds = onaylilar.map(function(n) { return n.id; });
        var ratingsMap = {};
        try {
          var { data: allRatings } = await window.sb.from('note_ratings')
            .select('note_id, rating').in('note_id', noteIds);
          (allRatings || []).forEach(function(r) {
            if (!ratingsMap[r.note_id]) ratingsMap[r.note_id] = [];
            ratingsMap[r.note_id].push(r.rating);
          });
        } catch(e) {}

        var tbody = document.getElementById('history-tbody');
        var sayac = document.querySelector('#page-history .history-count');
        if (sayac) sayac.textContent = onaylilar.length;

        // Toplam sayı güncelle
        var toplamEl = document.querySelector('.history-total');
        if (toplamEl) toplamEl.textContent = 'Toplam: ' + onaylilar.length;
        var countEl = document.getElementById('history-count');
        if (countEl) countEl.textContent = onaylilar.length;

        // Boş mesajı gizle
        var emptyEl = document.getElementById('history-empty');
        if (emptyEl) emptyEl.style.display = 'none';

        if (tbody) {
          tbody.innerHTML = '';
          onaylilar.forEach(function(note) {
            var durum = note.status === 'approved'
              ? '<span class="badge badge-active">✅ <span class="tr">Onaylandı</span><span class="en">Approved</span></span>'
              : '<span class="badge badge-rejected">❌ <span class="tr">Reddedildi</span><span class="en">Rejected</span></span>';
            var tarih = new Date(note.created_at).toLocaleDateString('tr-TR');
            var tr = document.createElement('tr');
            tr.setAttribute('data-note-id', note.id);
            tr.setAttribute('data-status', note.status);
            tr.innerHTML =
              '<td style="font-weight:600;font-size:13px">' + (note.title || '—') + '</td>' +
              '<td style="font-size:12px;color:var(--muted)">' + (note.uploader_name || '—') + ' · ' + (note.course || '—') + '</td>' +
              '<td style="font-size:12px">' + tarih + '</td>' +
              '<td>' + durum + '</td>' +
              '<td style="font-size:12px;color:var(--muted)">' + (note.rejection_reason || '—') + '</td>' +
              '<td style="font-size:12px;color:var(--muted)">Admin</td>' +
              '<td><button data-nid="' + note.id + '" data-ntitle="' + (note.title||'').replace(/"/g,'&quot;') + '" onclick="adminGeriAlBtn(this)" style="background:none;border:1px solid var(--border);border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer;color:var(--muted)">↩ ' + t('Geri Al','Undo') + '</button></td>' +
              (note.status === 'approved' ? '<td><button data-nid="' + note.id + '" data-ntitle="' + (note.title||'').replace(/"/g,'&quot;') + '" onclick="adminDegerlendirmeGoster(this.dataset.nid,this.dataset.ntitle,null)" style="background:none;border:1px solid var(--border);border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer;color:#f59e0b">' + (function(id){ var rs = ratingsMap[id]; if (!rs || !rs.length) return '⭐'; var avg = (rs.reduce(function(s,r){return s+r;},0)/rs.length).toFixed(1); return '⭐ ' + avg + ' (' + rs.length + ')'; })(note.id) + '</button></td>' : '<td></td>');
            tbody.appendChild(tr);
          });

          // Filtreleri güncelle
          var onayCount = onaylilar.filter(function(n) { return n.status === 'approved'; }).length;
          var redCount  = onaylilar.filter(function(n) { return n.status === 'rejected'; }).length;
          var onayEl = document.querySelector('.pill-onaylanan-sayi');
          var redEl  = document.querySelector('.pill-reddedilen-sayi');
          if (onayEl) onayEl.textContent = onayCount;
          if (redEl)  redEl.textContent  = redCount;
          var approvedEl = document.getElementById('approved-count');
          var rejectedEl = document.getElementById('rejected-count');
          if (approvedEl) approvedEl.textContent = onayCount;
          if (rejectedEl) rejectedEl.textContent = redCount;
        }
      }
      // Dil güncellemesi
      if (typeof setLang === 'function') setLang(lang);
    } catch(e) { console.error('gecmis yükleme hatası:', e); }
  }
}


function adminGeriAlBtn(btn) {
  var row = btn.closest('tr');
  adminGeriAl(btn.dataset.nid, btn.dataset.ntitle, row);
}

async function adminGeriAl(noteId, title, rowEl) {
  if (!confirm(t('"' + title + '" notunu tekrar onay bekleyene almak istediğinizden emin misiniz?',
               'Move "' + title + '" back to pending?'))) return;
  if (!window.sb || !noteId) return;
  try {
    var { error } = await window.sb.from('notes')
      .update({ status: 'pending', rejection_reason: null })
      .eq('id', noteId);
    if (error) { alert('Hata: ' + error.message); return; }

    // DOM satırını kaldır
    if (rowEl) rowEl.remove();

    // gecmisData'dan kaldır
    gecmisData = gecmisData.filter(function(g) { return g.noteKey !== noteId; });
    adminGecmisKaydet();
    updateHistoryCount();

    alert(t('"' + title + '" bekleyene alındı.', '"' + title + '" moved to pending.'));

    // Alert kapandıktan sonra sayfaya geç ve yenile
    var approvalsNav = document.querySelector('.nav-item[onclick*="approvals"]') || null;
    showPage('approvals', approvalsNav);
  } catch(e) { console.error('geri al hatası:', e); }
}

async function adminDegerlendirmeGoster(noteId, title, ratings) {
  // Eğer ratings yoksa Supabase'den çek
  if (!ratings && window.sb) {
    var { data: ratData } = await window.sb.from('note_ratings')
      .select('rating, comment, user_id').eq('note_id', noteId);
    ratings = ratData || [];
    if (ratings.length) {
      var userIds = ratings.map(function(r) { return r.user_id; }).filter(Boolean);
      var { data: profs } = await window.sb.from('profiles').select('id, first_name, last_name').in('id', userIds);
      var pm = {};
      (profs || []).forEach(function(p) { pm[p.id] = p; });
      ratings.forEach(function(r) { r._profil = pm[r.user_id] || null; });
    }
  }
  var html = '<div style="position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:9999;display:flex;align-items:center;justify-content:center" id="admin-deg-overlay" onclick="if(event.target.id===\'admin-deg-overlay\')this.remove()">' +
    '<div style="background:var(--card);border-radius:16px;padding:24px;max-width:480px;width:90%;max-height:80vh;overflow-y:auto">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">' +
        '<div style="font-weight:700;font-size:15px">💬 ' + title + '</div>' +
        '<button onclick="document.getElementById(\'admin-deg-overlay\').remove()" style="background:none;border:none;font-size:20px;cursor:pointer;color:var(--muted)">✕</button>' +
      '</div>';

  if (!ratings || !ratings.length) {
    html += '<div style="text-align:center;color:var(--muted);padding:16px">' + t('Henüz değerlendirme yok.', 'No reviews yet.') + '</div>';
  } else {
    var ort = (ratings.reduce(function(s, r) { return s + r.rating; }, 0) / ratings.length).toFixed(1);
    html += '<div style="font-size:13px;font-weight:700;margin-bottom:12px;color:#f59e0b">⭐ ' + ort + ' ' + t('ortalama', 'avg') + ' · ' + ratings.length + ' ' + t('değerlendirme', 'review') + '</div>';
    ratings.forEach(function(r) {
      var ad = r._profil ? ((r._profil.first_name || '') + ' ' + (r._profil.last_name || '')).trim() : t('Anonim', 'Anonymous');
      var yildiz = '';
      for (var i = 1; i <= 5; i++) yildiz += i <= r.rating ? '⭐' : '☆';
      html += '<div style="border-top:1px solid var(--border);padding:10px 0">' +
        '<div style="display:flex;justify-content:space-between;align-items:center">' +
          '<span style="font-weight:600;font-size:13px">' + ad + '</span>' +
          '<span>' + yildiz + '</span>' +
        '</div>' +
        (r.comment ? '<div style="font-size:12px;color:var(--muted);margin-top:4px">' + r.comment + '</div>' : '<div style="font-size:11px;color:var(--muted);margin-top:4px;font-style:italic">' + t('Yorum yok', 'No comment') + '</div>') +
      '</div>';
    });
  }

  html += '</div></div>';
  var overlay = document.createElement('div');
  overlay.innerHTML = html;
  document.body.appendChild(overlay.firstChild);
}

// ═══════════════════════════════════════════════════════════════
// GERİ ALMA
// ═══════════════════════════════════════════════════════════════

async function undoAction(rowId) {
  var g = gecmisData.find(function(x) { return x.rowId === rowId; });
  if (!g) return;
  if (!confirm(t(
    '"' + g.title + '" için yapılan işlem geri alınacak. Emin misiniz?',
    'Undo action for "' + g.title + '"? Are you sure?'
  ))) return;

  await updateNoteStatus(g.noteKey, 'pending');
  gecmisData = gecmisData.filter(function(x) { return x.rowId !== rowId; });
  adminGecmisKaydet();

  // Onaylı notlar listesinden kaldır
  try {
    var onayli = JSON.parse(localStorage.getItem('aunest_onayli_notlar') || '[]');
    onayli = onayli.filter(function(n) { return n.id !== g.noteKey; });
    localStorage.setItem('aunest_onayli_notlar', JSON.stringify(onayli));
  } catch(e) {}
  // Öğrenci kararından kaldır
  try {
    var mk = JSON.parse(localStorage.getItem('aunest_notlar') || '{}');
    delete mk[g.noteKey];
    localStorage.setItem('aunest_notlar', JSON.stringify(mk));
  } catch(e) {}
  // Admin bekleyen listesine geri ekle
  try {
    var bekleyen = JSON.parse(localStorage.getItem('aunest_admin_bekleyen_notlar') || '[]');
    if (!bekleyen.find(function(n) { return n.id === g.noteKey; })) {
      bekleyen.unshift({
        id: g.noteKey, baslik: g.title,
        ders: g.ders || '',
        yukleyen: g.yukleyen || '',
        tarih: g.tarih || '',
        erisim: 'free', fiyat: 0
      });
      localStorage.setItem('aunest_admin_bekleyen_notlar', JSON.stringify(bekleyen));
    }
  } catch(e) {}
  updatePendingBadge(1);
  renderGecmis();
  loadPendingNotes();
}


// ═══════════════════════════════════════════════════════════════
// CHECKBOX / SEÇİM
// ═══════════════════════════════════════════════════════════════


// ─── TÜMÜNÜ SEÇ ─────────────────────────────────────────────
function toggleSelectAll(el) {
  var checked = el.checked;
  document.querySelectorAll('#approvals-tbody .row-check').forEach(function(cb) {
    cb.checked = checked;
  });
  updateSelection();
}


// ─── DASHBOARD DİNAMİK GÜNCELLEME ───────────────────────────
function dashboardGuncelle() {
  // Tarih
  var now = new Date();
  var aylarTR = ['Ocak','\u015eubat','Mart','Nisan','May\u0131s','Haziran','Temmuz','A\u011fustos','Eyl\u00fcl','Ekim','Kas\u0131m','Aral\u0131k'];
  var aylarEN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var trEl = document.getElementById('dash-tarih-tr');
  var enEl = document.getElementById('dash-tarih-en');
  if (trEl) trEl.textContent = now.getDate() + ' ' + aylarTR[now.getMonth()] + ' ' + now.getFullYear();
  if (enEl) enEl.textContent = aylarEN[now.getMonth()] + ' ' + now.getDate() + ', ' + now.getFullYear();

  // Açık şikayet sayısı
  try {
    var sikayetler = JSON.parse(localStorage.getItem('aunest_sikayetler') || '[]');
    var durumlar   = JSON.parse(localStorage.getItem('aunest_sikayet_durumlar') || '{}');
    var acik = 0;
    sikayetler.forEach(function(s) {
      var d = durumlar[s.id || sikayetler.indexOf(s)];
      if (!d || d === 'bekliyor') acik++;
    });
    var scEl = document.getElementById('dash-complaint-count');
    if (scEl) scEl.textContent = acik;
  } catch(e) {}

  // Supabase'den kullanıcı sayısı
  kullanicilariYukle();
}

var _allUsers = [];

async function kullanicilariYukle() {
  var countEl   = document.getElementById('dash-user-count');
  var dashList  = document.getElementById('dash-recent-users');

  var users = null;

  if (window.sb) {
    try {
      var { data } = await window.sb
        .from('profiles')
        .select('id, email, first_name, last_name, role, created_at, status')
        .order('created_at', { ascending: false });
      if (data) users = data;
    } catch(e) {}
  }

  if (!users || !users.length) {
    if (countEl) countEl.textContent = '0';
    if (dashList) dashList.innerHTML = '<div style="text-align:center;padding:12px;color:var(--muted);font-size:13px">Kullanıcı bulunamadı</div>';
    return;
  }

  _allUsers = users;
  if (countEl) countEl.textContent = users.length;

  var renkler = ['#1d3a8a','#c8102e','#059669','#7c3aed','#0e7490','#d97706','#6366f1','#be185d'];

  if (dashList) {
    dashList.innerHTML = '';
    users.slice(0, 5).forEach(function(u, i) {
      var ad = ((u.first_name || '') + ' ' + (u.last_name || '')).trim() || u.email;
      var kisa = (u.first_name || '?').charAt(0) + (u.last_name || '?').charAt(0);
      var renk = renkler[i % renkler.length];
      var rolTag = u.role === 'instructor'
        ? '<span class="role-tag role-instructor">' + t('Eğitmen', 'Instructor') + '</span>'
        : u.role === 'admin'
          ? '<span class="role-tag role-admin">' + t('Yönetici', 'Admin') + '</span>'
          : '<span class="role-tag role-student">' + t('Öğrenci', 'Student') + '</span>';
      var row = document.createElement('div');
      row.className = 'user-row';
      row.innerHTML =
        '<div class="user-av" style="background:' + renk + '">' + kisa.toUpperCase() + '</div>' +
        '<div><div class="reg-name">' + ad + '</div><div class="user-email">' + (u.email || '') + '</div></div>' +
        rolTag;
      dashList.appendChild(row);
    });
  }

  renderKullaniciTablosu();

  var searchInput = document.querySelector('#page-users .search-input');
  var rolFiltre   = document.getElementById('kullanici-rol-filtre');
  var durumFiltre = document.getElementById('kullanici-durum-filtre');
  if (searchInput && !searchInput._bound) {
    searchInput._bound = true;
    searchInput.addEventListener('input', renderKullaniciTablosu);
  }
  if (rolFiltre && !rolFiltre._bound) {
    rolFiltre._bound = true;
    rolFiltre.addEventListener('change', renderKullaniciTablosu);
  }
  if (durumFiltre && !durumFiltre._bound) {
    durumFiltre._bound = true;
    durumFiltre.addEventListener('change', renderKullaniciTablosu);
  }
}

function renderKullaniciTablosu() {
  var tbody = document.getElementById('users-tbody');
  if (!tbody || !_allUsers.length) return;

  var searchVal = (document.querySelector('#page-users .search-input') || {}).value || '';
  var rolVal    = (document.getElementById('kullanici-rol-filtre') || {}).value || '';
  var durumVal  = (document.getElementById('kullanici-durum-filtre') || {}).value || '';
  var ara       = searchVal.toLowerCase().trim();

  var renkler  = ['#1d3a8a','#c8102e','#059669','#7c3aed','#0e7490','#d97706','#6366f1','#be185d'];

  var filtered = _allUsers.filter(function(u) {
    if (ara) {
      var ad = ((u.first_name || '') + ' ' + (u.last_name || '')).trim().toLowerCase();
      var em = (u.email || '').toLowerCase();
      if (!ad.includes(ara) && !em.includes(ara)) return false;
    }
    if (rolVal && u.role !== rolVal) return false;
    if (durumVal) {
      var sbStatus = u.status === 'banned' ? 'banli' : u.status === 'passive' ? 'pasif' : 'aktif';
      var gercekDurum = _kullaniciDurumlar[u.id] || sbStatus;
      if (gercekDurum !== durumVal) return false;
    }
    return true;
  });

  tbody.innerHTML = '';

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:20px;color:var(--muted);font-size:13px">' +
      t('Sonuç bulunamadı', 'No results found') + '</td></tr>';
    return;
  }

  filtered.forEach(function(u) {
    var ad   = ((u.first_name || '') + ' ' + (u.last_name || '')).trim() || u.email;
    var kisa = (u.first_name || '?').charAt(0) + (u.last_name || '?').charAt(0);
    var idx  = _allUsers.indexOf(u);
    var renk = renkler[idx % renkler.length];

    var rolBadge, rolClass;
    if (u.role === 'instructor') {
      rolBadge = t('Eğitmen', 'Instructor');
      rolClass = 'background:#fef3c7;color:#92400e';
    } else if (u.role === 'admin') {
      rolBadge = t('Yönetici', 'Admin');
      rolClass = 'background:#fde8e8;color:#991b1b';
    } else {
      rolBadge = t('Öğrenci', 'Student');
      rolClass = 'background:#e0e9ff;color:var(--blue)';
    }

    var dept = '';
    if (u.email) {
      if (u.email.includes('kirbas') || u.email.includes('karac') || u.email.includes('tuncay') || u.email.includes('mutlu')) dept = 'CMPE';
      else if (u.email.includes('sonmez')) dept = 'ISE';
      else if (u.email.includes('tokgoz')) dept = 'SE';
      else if (u.email.includes('tan.fevzi')) dept = 'CMPE';
      else if (u.email.includes('admin')) dept = '—';
    }

    var tarih = u.created_at ? new Date(u.created_at).toLocaleDateString('tr-TR') : '—';

    var sbStatus = u.status === 'banned' ? 'banli' : u.status === 'passive' ? 'pasif' : 'aktif';
    var durumKayitli = _kullaniciDurumlar[u.id] || sbStatus;
    var durumCfg = {
      aktif: { cls: 'badge-active',   text: t('Aktif', 'Active')    },
      pasif: { cls: 'badge-inactive', text: t('Pasif', 'Inactive')  },
      banli: { cls: 'badge-banned',   text: t('Banlı', 'Banned')    }
    };
    var dc = durumCfg[durumKayitli] || durumCfg.aktif;
    var durumBadge = '<span class="badge ' + dc.cls + '" id="durum-badge-' + u.id + '">' + dc.text + '</span>';

    var tr = document.createElement('tr');
    tr.innerHTML =
      '<td><div style="display:flex;align-items:center;gap:8px"><div class="user-av" style="background:' + renk + '">' + kisa.toUpperCase() + '</div><strong>' + ad + '</strong></div></td>' +
      '<td style="color:var(--muted)">' + (u.email || '') + '</td>' +
      '<td><span class="badge" style="' + rolClass + '">' + rolBadge + '</span></td>' +
      '<td>' + dept + '</td>' +
      '<td>' + tarih + '</td>' +
      '<td>' + durumBadge + '</td>' +
      '<td><button data-uid="' + u.id + '" data-uad="' + ad.replace(/"/g,'&quot;') + '" onclick="adminMesajGonderBtn(this)" style="background:none;border:1px solid var(--border);border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer;color:var(--blue);display:block">' + t('✉️ Mesaj Gönder', '✉️ Send Message') + '</button></td>' +
      '<td style="position:relative"><button class="btn-review" onclick="kullaniciMenuAc(this,\'' + u.id + '\',\'' + ad.replace(/'/g,"\\'") + '\')">⋯</button></td>';
    tbody.appendChild(tr);
  });
}



// ─── ADMIN MESAJ GÖNDER ───────────────────────────────────────
function adminMesajGonderBtn(btn) {
  adminMesajGonder(btn.dataset.uid, btn.dataset.uad);
}

async function adminMesajGonder(userId, adSoyad) {
  // Modal aç
  var overlay = document.getElementById('admin-mesaj-gonder-modal');
  if (!overlay) return;
  document.getElementById('admin-mesaj-gonder-baslik').textContent = adSoyad + ' ' + t('kullanıcısına mesaj gönderin:', 'send a message:');
  document.getElementById('admin-mesaj-gonder-textarea').value = '';
  document.getElementById('admin-mesaj-gonder-textarea').placeholder = t('Mesajınızı yazın...', 'Write your message...');
  document.getElementById('admin-mesaj-gonder-hata').style.display = 'none';
  overlay.dataset.hedefId = userId;
  overlay.style.display = 'flex';
  setTimeout(function() { document.getElementById('admin-mesaj-gonder-textarea').focus(); }, 50);
}

async function adminMesajGonderTamamla() {
  var overlay  = document.getElementById('admin-mesaj-gonder-modal');
  var textarea = document.getElementById('admin-mesaj-gonder-textarea');
  var hata     = document.getElementById('admin-mesaj-gonder-hata');
  var mesaj    = textarea.value.trim();
  var userId   = overlay.dataset.hedefId;

  if (!mesaj) {
    hata.textContent = 'Mesaj boş olamaz.';
    hata.style.display = 'block';
    return;
  }
  if (!window.sb) return;

  var btn = document.getElementById('admin-mesaj-gonder-btn');
  btn.disabled = true;
  btn.textContent = 'Gönderiliyor...';

  try {
    var res = await window.sb.auth.getUser();
    if (!res.data.user) return;
    var { error } = await window.sb.from('messages').insert({
      sender_id: res.data.user.id,
      receiver_id: userId,
      content: mesaj,
      is_read: false
    });
    if (error) {
      hata.textContent = 'Hata: ' + error.message;
      hata.style.display = 'block';
      btn.disabled = false;
      btn.textContent = 'Gönder';
      return;
    }
    overlay.style.display = 'none';
  } catch(e) {
    hata.textContent = 'Beklenmeyen hata.';
    hata.style.display = 'block';
    btn.disabled = false;
    btn.textContent = 'Gönder';
  }
}

function adminMesajGonderKapat() {
  var overlay = document.getElementById('admin-mesaj-gonder-modal');
  if (overlay) overlay.style.display = 'none';
}


// ─── KULLANICI DURUM YÖNETİMİ ───────────────────────────────
// Demo için localStorage tabanlı durum saklaması.
// Supabase'e yazılmaz — sayfa yenilenince localStorage'dan yüklenir.

var _kullaniciDurumlar = (function() {
  try { return JSON.parse(localStorage.getItem('aunest_kullanici_durumlar') || '{}'); } catch(e) { return {}; }
}());

function _durumKaydet() {
  try { localStorage.setItem('aunest_kullanici_durumlar', JSON.stringify(_kullaniciDurumlar)); } catch(e) {}
}

// Dropdown aç/kapat
function kullaniciMenuAc(btn, userId, adSoyad) {
  // Açık menü varsa kapat
  document.querySelectorAll('.kullanici-dropdown').forEach(function(d) { d.remove(); });

  var menu = document.createElement('div');
  menu.className = 'kullanici-dropdown';

  // Butona göre sabit konumlandır (body'e append — overflow sorununu önler)
  var rect = btn.getBoundingClientRect();
  menu.style.cssText =
    'position:fixed;top:' + (rect.bottom + 4) + 'px;left:' + (rect.right - 164) + 'px;' +
    'z-index:9999;background:var(--card);' +
    'border:1.5px solid var(--border);border-radius:10px;box-shadow:0 4px 20px rgba(0,0,0,0.12);' +
    'min-width:160px;padding:6px;';

  var mevcutDurum = _kullaniciDurumlar[userId] || 'aktif';

  var secenekler = [
    { durum: 'aktif', label: t('✅ Aktif', '✅ Active'),   renk: 'var(--green)' },
    { durum: 'pasif', label: t('⏸ Pasif', '⏸ Inactive'), renk: '#f97316'      },
    { durum: 'banli', label: t('🚫 Banlı', '🚫 Banned'),  renk: 'var(--red)'  }
  ];

  secenekler.forEach(function(s) {
    var item = document.createElement('button');
    item.style.cssText =
      'display:block;width:100%;text-align:left;padding:8px 12px;border:none;background:' +
      (s.durum === mevcutDurum ? 'var(--gray)' : 'transparent') +
      ';cursor:pointer;font-size:13px;font-weight:' + (s.durum === mevcutDurum ? '700' : '400') +
      ';color:' + s.renk + ';border-radius:7px;';
    item.textContent = s.label + (s.durum === mevcutDurum ? ' ✓' : '');
    item.addEventListener('click', function(e) {
      e.stopPropagation();
      menu.remove();
      kullaniciDurumDegistir(userId, adSoyad, s.durum);
    });
    menu.appendChild(item);
  });

  document.body.appendChild(menu);

  // Dışarı tıklayınca kapat (once:true — tek seferlik listener)
  setTimeout(function() {
    document.addEventListener('click', function() {
      menu.remove();
    }, { once: true });
  }, 0);
}

function kullaniciDurumDegistir(userId, adSoyad, yeniDurum) {
  var durumTR = { aktif: 'Aktif', pasif: 'Pasif', banli: 'Banlı' };
  var durumEN = { aktif: 'Active', pasif: 'Inactive', banli: 'Banned' };
  var onay = confirm(
    t('"' + adSoyad + '" kullanıcısının durumunu "' + durumTR[yeniDurum] + '" yapmak istediğinizden emin misiniz?',
      'Are you sure you want to set "' + adSoyad + '"\'s status to "' + durumEN[yeniDurum] + '"?')
  );
  if (!onay) return;

  _kullaniciDurumlar[userId] = yeniDurum;
  _durumKaydet();

  // Supabase'e yaz
  if (window.sb) {
    var sbStatus = yeniDurum === 'banli' ? 'banned' : yeniDurum === 'pasif' ? 'passive' : 'active';
    window.sb.from('profiles').update({ status: sbStatus }).eq('id', userId).then(function(r) {
      if (r.error) console.error('durum güncelleme hatası:', r.error);
    });
  }

  // Satırdaki durum badge'ini anında güncelle
  var badge = document.getElementById('durum-badge-' + userId);
  if (badge) {
    var cfg = {
      aktif: { cls: 'badge-active',  text: t('Aktif','Active')    },
      pasif: { cls: 'badge-inactive',   text: t('Pasif','Inactive')  },
      banli: { cls: 'badge-banned',  text: t('Banlı','Banned')    }
    };
    badge.className = 'badge ' + cfg[yeniDurum].cls;
    badge.textContent = cfg[yeniDurum].text;
  }
}



function previewNote(btn) {
  var row = btn.closest('tr') || btn.closest('.note-row');
  if (!row) return;
  _previewRow = row;
  var key = row.getAttribute('data-note-key');

  var detay = null;
  try {
    var list = JSON.parse(localStorage.getItem('aunest_admin_bekleyen_notlar') || '[]');
    detay = list.find(function(n) { return n.id === key; });
  } catch(e) {}

  var baslik = '', yukleyen = '', ders = '', konu = '', aciklama = '', fiyat = '', tarih = '';
  if (detay) {
    baslik = detay.baslik || ''; yukleyen = detay.yukleyen || '';
    ders = detay.ders || ''; konu = detay.konu || '';
    aciklama = detay.aciklama || '';
    fiyat = detay.erisim === 'paid' && detay.fiyat ? detay.fiyat + ' \u20BA' : t('\u00dccretsiz', 'Free');
    tarih = detay.tarih || '';
  } else if (row.tagName === 'TR') {
    var cells = row.querySelectorAll('td');
    baslik = cells[0] ? cells[0].textContent.trim() : '';
    yukleyen = cells[1] ? cells[1].textContent.trim() : '';
    ders = cells[2] ? cells[2].textContent.trim() : '';
    konu = cells[3] ? cells[3].textContent.trim() : '';
    fiyat = cells[4] ? cells[4].textContent.trim() : '';
    tarih = cells[5] ? cells[5].textContent.trim() : '';
  }

  // Modal doldur
  document.getElementById('pv-baslik').textContent   = baslik;
  document.getElementById('pv-yukleyen').textContent  = yukleyen;
  document.getElementById('pv-ders').textContent      = ders;
  document.getElementById('pv-konu').textContent      = konu || '\u2014';
  document.getElementById('pv-fiyat').textContent     = fiyat;
  document.getElementById('pv-tarih').textContent     = tarih;

  var acikWrap = document.getElementById('pv-aciklama-wrap');
  var acikEl   = document.getElementById('pv-aciklama');
  if (aciklama) {
    acikWrap.style.display = '';
    acikEl.textContent = aciklama;
  } else {
    acikWrap.style.display = 'none';
  }



  // Dosya içeriğini göster — bucket public, getPublicUrl kullan
  var dosyaWrap = document.getElementById('pv-dosya-wrap');
  var storagePath = row.getAttribute('data-storage-path') || null;

  if (dosyaWrap) {
    if (storagePath && window.sb) {
      var fileName = storagePath.split('/').pop() || 'dosya';
      var { data: pubData } = window.sb.storage.from('notes').getPublicUrl(storagePath);
      var fileUrl = pubData && pubData.publicUrl ? pubData.publicUrl : null;
      if (!fileUrl) {
        dosyaWrap.innerHTML =
          '<div style="font-size:36px;margin-bottom:6px">⚠️</div>' +
          '<div style="font-size:13px;color:var(--red)">' + t('Dosya URL alınamadı.', 'Could not get file URL.') + '</div>';
      } else {
        dosyaWrap.innerHTML = _dosyaOnizle(fileName, fileUrl, t);
      }
    } else if (detay && detay.dosyaBase64) {
      var fileName2 = detay.dosyaAd || 'dosya';
      if (detay.dosyaTip === 'application/pdf') {
        dosyaWrap.innerHTML =
          '<div style="font-size:11px;color:var(--muted);margin-bottom:6px">📄 ' + fileName2 + '</div>' +
          '<iframe src="' + detay.dosyaBase64 + '" style="width:100%;height:700px;border:1px solid var(--border);border-radius:8px"></iframe>';
      } else if (detay.dosyaTip && detay.dosyaTip.startsWith('image/')) {
        dosyaWrap.innerHTML =
          '<div style="font-size:11px;color:var(--muted);margin-bottom:6px">🖼 ' + fileName2 + '</div>' +
          '<img src="' + detay.dosyaBase64 + '" style="max-width:100%;max-height:700px;border-radius:8px;object-fit:contain" />';
      }
    } else {
      dosyaWrap.innerHTML =
        '<div style="font-size:36px;margin-bottom:6px">📄</div>' +
        '<div style="font-size:13px;color:var(--muted)">' +
          t('Dosya önizlemesi mevcut değil', 'File preview not available') +
        '</div>';
    }
  }


  // Onayla/Reddet butonları
  document.getElementById('pv-approve-btn').onclick = function() {
    closePreview();
    var appBtn = row.querySelector('.btn-approve');
    if (appBtn) appBtn.click();
  };
  document.getElementById('pv-reject-btn').onclick = function() {
    closePreview();
    var rejBtn = row.querySelector('.btn-reject');
    if (rejBtn) rejBtn.click();
  };

  document.getElementById('preview-modal').classList.add('show');
}

function closePreview() {
  var m = document.getElementById('preview-modal');
  if (m) m.classList.remove('show');
  _previewRow = null;
}

function updateSelection() {
  var checked = document.querySelectorAll('#approvals-tbody .row-check:checked');
  var all     = document.querySelectorAll('#approvals-tbody .row-check');
  var toolbar = document.getElementById('bulk-toolbar');
  var countEl = document.getElementById('selected-count');
  var allCb   = document.getElementById('select-all');

  if (countEl) countEl.textContent = checked.length;
  if (toolbar) toolbar.style.display = checked.length > 0 ? 'flex' : 'none';
  if (allCb) {
    allCb.indeterminate = checked.length > 0 && checked.length < all.length;
    allCb.checked       = all.length > 0 && checked.length === all.length;
  }
}

function clearSelection() {
  document.querySelectorAll('#approvals-tbody .row-check').forEach(function(c) { c.checked = false; });
  var allCb = document.getElementById('select-all');
  if (allCb) { allCb.checked = false; allCb.indeterminate = false; }
  updateSelection();
}


// ═══════════════════════════════════════════════════════════════
// SAYI GÜNCELLEMELERİ
// ═══════════════════════════════════════════════════════════════

// ─── NOT ONAYLARI FİLTRELE ───────────────────────────────────
function approvalsFiltrele() {
  var ara    = (document.getElementById('approvals-arama')       || {}).value || '';
  var kurs   = (document.getElementById('approvals-kurs-filtre') || {}).value || '';
  var tip    = (document.getElementById('approvals-tip-filtre')  || {}).value || '';
  var q      = ara.toLowerCase().trim();

  var tbody  = document.getElementById('approvals-tbody');
  if (!tbody) return;

  Array.from(tbody.querySelectorAll('tr')).forEach(function(tr) {
    var baslik    = (tr.querySelector('td:nth-child(1)')  || {}).textContent || '';
    var yukleyen  = (tr.querySelector('td:nth-child(2)')  || {}).textContent || '';
    var ders      = (tr.querySelector('td:nth-child(3)')  || {}).textContent || '';
    var fiyatCell = (tr.querySelector('td:nth-child(5)')  || {}).textContent || '';
    var isFree    = fiyatCell.includes('cretsiz') || fiyatCell.includes('Free');

    var aramaOk = !q || baslik.toLowerCase().includes(q) || yukleyen.toLowerCase().includes(q) || ders.toLowerCase().includes(q);
    var kursOk  = !kurs || ders.trim() === kurs;
    var tipOk   = !tip || (tip === 'free' ? isFree : !isFree);

    tr.style.display = (aramaOk && kursOk && tipOk) ? '' : 'none';
  });
}

function updatePendingBadge(delta) {
  // Not onayları badge
  var nb = document.getElementById('note-badge');
  if (nb) nb.textContent = Math.max(0, parseInt(nb.textContent || '0') + delta);
  // Panel count
  var pc = document.querySelector('.panel-count');
  if (pc) pc.textContent = Math.max(0, parseInt(pc.textContent || '0') + delta);
  // Tümünü gör
  ['tumunu-gor-sayi', 'tumunu-gor-sayi-en'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.textContent = Math.max(0, parseInt(el.textContent || '0') + delta);
  });
  // delta=0 ise gerçek DOM sayısını oku
  if (delta === 0) {
    var realCount = document.querySelectorAll('#approvals-tbody tr').length;
    if (nb) nb.textContent = realCount;
    if (pc) pc.textContent = realCount;
  }
  // Dashboard stat + tümünü gör
  var dpc = document.getElementById('dash-pending-count');
  if (dpc) dpc.textContent = nb ? nb.textContent : 0;
  var tg  = document.getElementById('tumunu-gor-sayi');
  var tge = document.getElementById('tumunu-gor-sayi-en');
  var val = nb ? nb.textContent : '0';
  if (tg) tg.textContent = val;
  if (tge) tge.textContent = val;
}


// ═══════════════════════════════════════════════════════════════
// YARDIMCI
// ═══════════════════════════════════════════════════════════════

function getSpanText(el) {
  if (!el) return '—';
  var lang = getLang();
  var span = el.querySelector('.' + lang);
  return span ? span.textContent.trim() : el.textContent.trim();
}

function removeNoteSync(el) {
  if (!el) return;
  var key     = el.getAttribute('data-note-key');
  var targets = key
    ? Array.from(document.querySelectorAll('[data-note-key="' + key + '"]'))
    : [el];
  targets.forEach(function(t) {
    t.style.transition = 'opacity 0.25s';
    t.style.opacity    = '0';
    setTimeout(function() { if (t.parentNode) t.parentNode.removeChild(t); }, 280);
  });
}


// ═══════════════════════════════════════════════════════════════
// ÖĞRENCIYE BİLDİR
// ═══════════════════════════════════════════════════════════════

function ogrenciNotBildir(noteId, durum, redNot) {
  try {
    var mevcut = JSON.parse(localStorage.getItem('aunest_notlar') || '{}');
    mevcut[noteId] = { durum: durum, redSebebi: redNot || '' };
    localStorage.setItem('aunest_notlar', JSON.stringify(mevcut));
  } catch(e) {}

  // ÖNCE dosya bilgilerini oku (silinmeden önce!)
  var dosyaBilgiOnce = {};
  try {
    var bekleyenOnce = JSON.parse(localStorage.getItem('aunest_admin_bekleyen_notlar') || '[]');
    var kaynakOnce = bekleyenOnce.find(function(n) { return n.id === noteId; });
    if (kaynakOnce) {
      dosyaBilgiOnce.dosyaBase64 = kaynakOnce.dosyaBase64 || null;
      dosyaBilgiOnce.dosyaTip    = kaynakOnce.dosyaTip || '';
      dosyaBilgiOnce.dosyaAd     = kaynakOnce.dosyaAd || '';
      dosyaBilgiOnce.aciklama    = kaynakOnce.aciklama || '';
      dosyaBilgiOnce.fiyat       = kaynakOnce.fiyat || 0;
    }
  } catch(e3) {}

  // Admin bekleyen listesinden kaldır
  try {
    var bekleyen = JSON.parse(localStorage.getItem('aunest_admin_bekleyen_notlar') || '[]');
    bekleyen = bekleyen.filter(function(n) { return n.id !== noteId; });
    localStorage.setItem('aunest_admin_bekleyen_notlar', JSON.stringify(bekleyen));
  } catch(e4) {}

  // Onaylanan notu herkese açık listeye ekle
  if (durum === 'approved') {
    try {
      var onayliNotlar = JSON.parse(localStorage.getItem('aunest_onayli_notlar') || '[]');
      // Zaten varsa ekleme
      if (onayliNotlar.find(function(n) { return n.id === noteId; })) return;
      // Not bilgilerini DOM'dan al
      var row = document.querySelector('[data-note-key="' + noteId + '"]');
      var baslik = '', yukleyen = '', ders = '', tarih = '';
      if (row) {
        if (row.classList.contains('note-row')) {
          var te = row.querySelector('.note-title span');
          baslik = te ? te.textContent.trim() : '';
          var me = row.querySelector('.note-meta');
          if (me) { var parts = me.textContent.split(' \u00b7 '); yukleyen = parts[0] || ''; ders = parts[1] || ''; }
        } else {
          var cells = row.querySelectorAll('td');
          baslik   = cells[0] ? cells[0].textContent.trim() : '';
          yukleyen = cells[1] ? cells[1].textContent.trim() : '';
          ders     = cells[2] ? cells[2].textContent.trim() : '';
          tarih    = cells[5] ? cells[5].textContent.trim() : '';
        }
      }
      onayliNotlar.unshift({
        id: noteId, baslik: baslik, yukleyen: yukleyen,
        ders: ders, tarih: tarih || new Date().toLocaleDateString('tr-TR'),
        onayTarihi: new Date().toLocaleDateString('tr-TR'),
        fiyat:       dosyaBilgiOnce.fiyat || 0,
        dosyaBase64: dosyaBilgiOnce.dosyaBase64 || null,
        dosyaTip:    dosyaBilgiOnce.dosyaTip || '',
        dosyaAd:     dosyaBilgiOnce.dosyaAd || '',
        aciklama:    dosyaBilgiOnce.aciklama || ''
      });
      localStorage.setItem('aunest_onayli_notlar', JSON.stringify(onayliNotlar));
    } catch(e2) {}
  }

  // Reddedilen notu onaylı listeden çıkar
  if (durum === 'rejected') {
    try {
      var onayliNotlar2 = JSON.parse(localStorage.getItem('aunest_onayli_notlar') || '[]');
      onayliNotlar2 = onayliNotlar2.filter(function(n) { return n.id !== noteId; });
      localStorage.setItem('aunest_onayli_notlar', JSON.stringify(onayliNotlar2));
    } catch(e3) {}
  }
}


// ═══════════════════════════════════════════════════════════════
// ŞİKAYET YÖNETİMİ
// ═══════════════════════════════════════════════════════════════

function sikayetTamamla(id) { sikayetDurumGuncelle(id, 'tamamlandi'); }
function sikayetAtla(id)    { sikayetDurumGuncelle(id, 'atlandi');    }

function sikayetSil(id) {
  // DOM'dan kaldır
  var row = document.querySelector('[data-complaint-id="' + id + '"]');
  if (row) {
    row.style.transition = 'opacity 0.2s';
    row.style.opacity    = '0';
    setTimeout(function() { if (row.parentNode) row.parentNode.removeChild(row); sikayetSayilariGuncelle(); }, 220);
  }
  // localStorage'dan kaldır (kullanıcı şikayetleri)
  try {
    var list = JSON.parse(localStorage.getItem('aunest_sikayetler') || '[]');
    list = list.filter(function(s) { return s.id !== id; });
    localStorage.setItem('aunest_sikayetler', JSON.stringify(list));
  } catch(e) {}
  // Durum kaydından da kaldır
  try {
    var durumlar = JSON.parse(localStorage.getItem('aunest_sikayet_durumlar') || '{}');
    delete durumlar[id];
    localStorage.setItem('aunest_sikayet_durumlar', JSON.stringify(durumlar));
  } catch(e) {}
}

function sikayetDurumGuncelle(id, durum) {
  var cell = document.getElementById('cs-' + id);
  if (!cell) return;

  var isTamamlandi = durum === 'tamamlandi';
  cell.innerHTML =
    '<span class="badge" style="background:' +
      (isTamamlandi ? '#dcfce7;color:#15803d' : '#f3f4f6;color:#6b7280') + '">' +
      (isTamamlandi ? '✅' : '⏭️') +
      ' <span class="tr">' + (isTamamlandi ? 'Tamamlandı' : 'Atlandı')  + '</span>' +
      '<span class="en">' + (isTamamlandi ? 'Done'        : 'Skipped')  + '</span>' +
    '</span>';

  var row = document.querySelector('[data-complaint-id="' + id + '"]');
  if (row) {
    row.classList.remove('complaint-done', 'complaint-skipped');
    row.classList.add(isTamamlandi ? 'complaint-done' : 'complaint-skipped');
  }

  try {
    var durumlar = JSON.parse(localStorage.getItem('aunest_sikayet_durumlar') || '{}');
    durumlar[id] = durum;
    localStorage.setItem('aunest_sikayet_durumlar', JSON.stringify(durumlar));
  } catch(e) {}

  sikayetSayilariGuncelle();
  dashSikayetleriGuncelle();
}

function sikayetSekme(filtre, btn) {
  document.querySelectorAll('#page-complaints .filter-pills .pill').forEach(function(p) {
    p.classList.remove('active');
  });
  if (btn) btn.classList.add('active');

  document.querySelectorAll('#complaints-tbody tr').forEach(function(row) {
    if (filtre === 'hepsi') { row.style.display = ''; return; }
    var id    = row.getAttribute('data-complaint-id');
    var cell  = id ? document.getElementById('cs-' + id) : null;
    var text  = cell ? cell.textContent.trim() : '';
    var match =
      (filtre === 'bekliyor'   && (text.includes('Bekliyor') || text.includes('Pending'))) ||
      (filtre === 'tamamlandi' && (text.includes('Tamamlandı') || text.includes('Done')))  ||
      (filtre === 'atlandi'    && (text.includes('Atlandı') || text.includes('Skipped')));
    row.style.display = match ? '' : 'none';
  });
}

function sikayetSayilariGuncelle() {
  var rows      = document.querySelectorAll('#complaints-tbody tr');
  var hepsi     = rows.length;
  var bekliyor  = 0, tamamlandi = 0, atlandi = 0;

  rows.forEach(function(row) {
    var id   = row.getAttribute('data-complaint-id');
    var cell = id ? document.getElementById('cs-' + id) : null;
    var text = cell ? cell.textContent.trim() : '';
    if (text.includes('Tamamlandı') || text.includes('Done'))    tamamlandi++;
    else if (text.includes('Atlandı') || text.includes('Skipped')) atlandi++;
    else bekliyor++;
  });

  var el;
  el = document.getElementById('sc-hepsi');      if (el) el.textContent = hepsi;
  el = document.getElementById('sc-bekliyor');   if (el) el.textContent = bekliyor;
  el = document.getElementById('sc-tamamlandi'); if (el) el.textContent = tamamlandi;
  el = document.getElementById('sc-atlandi');    if (el) el.textContent = atlandi;
  // Nav badge + dashboard stat
  el = document.getElementById('complaint-badge'); if (el) el.textContent = bekliyor;
  el = document.getElementById('dash-complaint-count'); if (el) el.textContent = bekliyor;
}

async function sikayetlerYukle() {
  // Kaydedilen durumları uygula
  try {
    var durumlar = JSON.parse(localStorage.getItem('aunest_sikayet_durumlar') || '{}');
    Object.keys(durumlar).forEach(function(id) {
      sikayetDurumGuncelle(id, durumlar[id]);
    });
  } catch(e) {}

  // Supabase'den şikayetleri yükle
  if (window.sb) {
    try {
      var sbRes = await window.sb.from('complaints').select('*').order('created_at', { ascending: false });
      if (sbRes.data && sbRes.data.length) {
        var tbody2 = document.getElementById('complaints-tbody');
        var katLabel2 = { icerik: 'Uygunsuz İçerik', fiyat: 'Fiyat', teknik: 'Teknik', ogrenci: 'Öğrenci', sistem: 'Sistem', diger: 'Diğer' };
        sbRes.data.forEach(function(s) {
          if (document.querySelector('[data-complaint-id="' + s.id + '"]')) return;
          var tr = document.createElement('tr');
          tr.setAttribute('data-complaint-id', s.id);
          var bildiren = s.bildiren || '—';
          var tarih = s.created_at ? new Date(s.created_at).toLocaleDateString('tr-TR') : '';
          var aciklama = s.aciklama || '';
          tr.innerHTML =
            '<td><span class="badge badge-pending">' + (katLabel2[s.kategori] || s.kategori || 'Diğer') + '</span></td>' +
            '<td style="font-size:12px">' + aciklama.substring(0, 60) + (aciklama.length > 60 ? '…' : '') + '</td>' +
            '<td style="font-size:12px">' + bildiren + '</td>' +
            '<td>' + tarih + '</td>' +
            '<td id="cs-' + s.id + '"><span class="badge badge-pending"><span class="tr">Bekliyor</span><span class="en">Pending</span></span></td>' +
            '<td><div style="display:flex;gap:4px;align-items:center">' +
              '<button class="btn-approve" data-sid="' + s.id + '" onclick="sikayetTamamla(this.dataset.sid)" title="Tamamland\u0131">&#10003;</button>' +
              '<button class="btn-reject" data-sid="' + s.id + '" onclick="sikayetAtla(this.dataset.sid)" title="Atland\u0131">&#10005;</button>' +
              '<button data-sid="' + s.id + '" onclick="sikayetSil(this.dataset.sid)" title="Sil" style="background:none;border:none;cursor:pointer;color:var(--muted);font-size:14px;padding:2px 4px">&#128465;</button>' +
            '</div></td>';
          if (tbody2) tbody2.insertBefore(tr, tbody2.firstChild);
        });
        sikayetSayilariGuncelle();
        dashSikayetleriGuncelle();
      }
    } catch(e) {}
  }

  // Kullanıcıdan gelen şikayetleri ekle (localStorage fallback)
  try {
    var list = JSON.parse(localStorage.getItem('aunest_sikayetler') || '[]');
    if (!list.length) { sikayetSayilariGuncelle(); return; }
    var tbody = document.getElementById('complaints-tbody');
    if (!tbody) { sikayetSayilariGuncelle(); return; }
    var katLabel = {
      icerik: 'Uygunsuz İçerik', fiyat: 'Fiyat', teknik: 'Teknik',
      ogrenci: 'Öğrenci', sistem: 'Sistem', diger: 'Diğer'
    };
    list.forEach(function(s) {
      if (document.querySelector('[data-complaint-id="' + s.id + '"]')) return;
      var tr = document.createElement('tr');
      tr.setAttribute('data-complaint-id', s.id);
      var bildiren = s.bildiren || '—';
      tr.innerHTML =
        '<td><span class="badge badge-pending">' + (katLabel[s.kategori] || s.kategori) + '</span></td>' +
        '<td style="font-size:12px">' + s.aciklama.substring(0, 60) + (s.aciklama.length > 60 ? '…' : '') + '</td>' +
        '<td style="font-size:12px">' + bildiren + '</td>' +
        '<td>' + s.tarih + '</td>' +
        '<td id="cs-' + s.id + '"><span class="badge badge-pending"><span class="tr">Bekliyor</span><span class="en">Pending</span></span></td>' +
        '<td><div style="display:flex;gap:4px;align-items:center">' +
              '<button class="btn-approve" data-sid="' + s.id + '" onclick="sikayetTamamla(this.dataset.sid)" title="Tamamland\u0131">&#10003;</button>' +
              '<button class="btn-reject" data-sid="' + s.id + '" onclick="sikayetAtla(this.dataset.sid)" title="Atland\u0131">&#10005;</button>' +
              '<button data-sid="' + s.id + '" onclick="sikayetSil(this.dataset.sid)" title="Sil" style="background:none;border:none;cursor:pointer;color:var(--muted);font-size:14px;padding:2px 4px">&#128465;</button>' +
        '</div></td>';
      tbody.insertBefore(tr, tbody.firstChild);
    });
  } catch(e) {}

  sikayetSayilariGuncelle();
  dashSikayetleriGuncelle();
}

async function dashSikayetleriGuncelle() {
  var div = document.getElementById('dash-complaints-list');
  if (!div) return;
  try {
    var list = [];
    if (window.sb) {
      var sbRes = await window.sb.from('complaints').select('*').order('created_at', { ascending: false }).limit(3);
      if (sbRes.data && sbRes.data.length) {
        list = sbRes.data.map(function(s) {
          return {
            kategori: s.kategori || 'diger',
            aciklama: s.aciklama || '',
            bildiren: s.bildiren || ''
          };
        });
      }
    }
    if (!list.length) {
      list = JSON.parse(localStorage.getItem('aunest_sikayetler') || '[]').slice(0, 3);
    }
    var son3 = list.slice(0, 3);
    if (!son3.length) {
      div.innerHTML = '<div style="text-align:center;padding:20px;color:var(--muted);font-size:13px"><span class="tr">Hen\u00fcz \u015fikayet yok.</span><span class="en">No complaints yet.</span></div>';
      return;
    }
    var katRenk = { icerik:'red-bg', fiyat:'red-bg', teknik:'orange-bg', ogrenci:'orange-bg', sistem:'orange-bg', diger:'orange-bg' };
    var katLabel = { icerik:'Uygunsuz \u0130\u00e7erik', fiyat:'Fiyat', teknik:'Teknik', ogrenci:'\u00d6\u011frenci', sistem:'Sistem', diger:'Di\u011fer' };
    div.innerHTML = son3.map(function(s) {
      var renk = katRenk[s.kategori] || 'orange-bg';
      var kat  = katLabel[s.kategori] || s.kategori;
      var acik = s.aciklama.length > 45 ? s.aciklama.substring(0, 45) + '\u2026' : s.aciklama;
      return '<div class="complaint-item ' + renk + '">' +
        '<div class="complaint-title">' + kat + (s.bildiren ? ' — ' + s.bildiren : '') + '</div>' +
        '<div class="complaint-sub">' + acik + '</div>' +
      '</div>';
    }).join('');
  } catch(e) {}
}


// ═══════════════════════════════════════════════════════════════
// SAYFA GEÇİŞİ
// ═══════════════════════════════════════════════════════════════

function showPage(name, el) {
  document.querySelectorAll('.admin-page').forEach(function(p) { p.classList.remove('active'); });
  var page = document.getElementById('page-' + name);
  if (page) page.classList.add('active');
  document.querySelectorAll('.nav-item').forEach(function(n) { n.classList.remove('active'); });
  if (el) el.classList.add('active');
  if (name === 'history') renderGecmis();
  if (name === 'approvals') loadPendingNotes();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}


// ═══════════════════════════════════════════════════════════════
// TEMA / DİL
// ═══════════════════════════════════════════════════════════════

// toggleDark shared.js'de tanımlı
// setLang shared.js'de tanımlı — admin'e özel ek işlemler langChanged event'i ile tetiklenir
document.addEventListener('langChanged', function(e) {
  var l = e.detail.lang;
  lang = l;
  // Select option metinlerini güncelle
  document.querySelectorAll('select option[data-tr]').forEach(function(opt) {
    opt.textContent = l === 'en'
      ? (opt.getAttribute('data-en') || opt.getAttribute('data-tr'))
      : opt.getAttribute('data-tr');
  });
  // Dinamik tablo içeriğini yeniden çiz
  if (_allUsers.length) renderKullaniciTablosu();
});


// ═══════════════════════════════════════════════════════════════
// ÇIKIŞ
// ═══════════════════════════════════════════════════════════════

async function cikisYap() {
  if (window.sb) await window.sb.auth.signOut();
  localStorage.removeItem('loggedIn');
  localStorage.removeItem('userRole');
  localStorage.removeItem('userName');
  window.location.href = '../html/index.html';
}


// ═══════════════════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', function() {
  if (localStorage.getItem('adminDark') === 'true') {
    dark = true;
    document.body.classList.add('dark');
    var dt = document.getElementById('dark-toggle'); if (dt) dt.classList.add('on');
    var di = document.getElementById('dark-icon');   if (di) di.textContent = '☀️';
  }
  setLang(lang);
  dashboardGuncelle();
  var _gecmisRetry = 0;
  function _gecmisBaslat() {
    if (window.sb) { adminGecmisYukle(); }
    else if (_gecmisRetry++ < 30) { setTimeout(_gecmisBaslat, 100); }
  }
  _gecmisBaslat();
  loadPendingNotes();
  sikayetlerYukle();
});