// ═══════════════════════════════════════════════════════════════
// live.js — Öğrenci Canlı Sınıf
//
// AKIŞ:
//   1. Sayfa açılınca ön ekran gösterilir (live-pre-start)
//   2. Supabase'den matched study_requests çekilir → liste gösterilir
//   3. Kullanıcı birini seçip "Oturum Başlat" basar
//   4. ogrenciLiveBaslat() → kamera açılır → aktif oturum görünür
//   5. Socket.io varsa WebRTC başlar, yoksa demo modda çalışır
//
// BAĞIMLILIKLAR: supabase-client.js (window.sb), shared.js, sidebar.js
// ═══════════════════════════════════════════════════════════════



// ─── KULLANICI REHBERİ (ONBOARDING) ─────────────────────────────────────────

function baslatLiveTuru() {
  const turTamamlandi = localStorage.getItem('liveTuruTamamlandi');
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
      localStorage.setItem('liveTuruTamamlandi', 'evet');
      driverObj.destroy();
    },
    steps: [
      {
        element: '#live-pre-start',
        popover: { title: 'Canlı Ders Başlatma 📹', description: 'Canlı dersinize başlamak için eğitmeninizi seçin veya paylaşılan bir oturuma katılın.', side: 'top', align: 'center' }
      },
      {
        element: '.live-controls',
        popover: { title: 'Kontrol Paneli ⚙️', description: 'Mikrofon, kamera ve ekran paylaşımını buradan yönetebilirsiniz.', side: 'top', align: 'center' }
      },
      {
        element: '.live-side',
        popover: { title: 'Sohbet ve Katılımcılar 💬', description: 'Dersteki diğer öğrencilerle sohbet edebilir veya katılımcı listesini görüntüleyebilirsiniz.', side: 'left', align: 'start' }
      },
    ]
  });

  driverObj.drive();
}

window.addEventListener('load', () => {
  setTimeout(baslatLiveTuru, 1000);
});