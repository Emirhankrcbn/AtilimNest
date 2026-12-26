# AtılımNest — CSS Dosya Rehberi

Her HTML sayfası `shared.css`'i mutlaka içermeli,
ardından kendi sayfasına özel CSS dosyasını eklemeli.

---

## index.html (Giriş / Kayıt)
```html
<link rel="stylesheet" href="../css/shared.css">
<link rel="stylesheet" href="../css/auth.css">
```

## home.html
```html
<link rel="stylesheet" href="../css/shared.css">
<!-- home'a özel ek stil yok -->
```

## notes.html
```html
<link rel="stylesheet" href="../css/shared.css">
<!-- notes'a özel ek stil yok -->
```

## ai.html
```html
<link rel="stylesheet" href="../css/shared.css">
<link rel="stylesheet" href="../css/ai.css">
```

## upload.html
```html
<link rel="stylesheet" href="../css/shared.css">
<link rel="stylesheet" href="../css/upload.css">
```

## appointments.html
```html
<link rel="stylesheet" href="../css/shared.css">
<link rel="stylesheet" href="../css/appointments.css">
```

## buddies.html
```html
<link rel="stylesheet" href="../css/shared.css">
<link rel="stylesheet" href="../css/buddies.css">
```

## messages.html
```html
<link rel="stylesheet" href="../css/shared.css">
<link rel="stylesheet" href="../css/messages.css">
```

## live.html
```html
<link rel="stylesheet" href="../css/shared.css">
<link rel="stylesheet" href="../css/live.css">
```

## profile.html
```html
<link rel="stylesheet" href="../css/shared.css">
<link rel="stylesheet" href="../css/profile.css">
```

---

## Dosya Sorumlulukları

| Dosya              | İçerik                                                                      |
|--------------------|-----------------------------------------------------------------------------|
| `shared.css`       | Token'lar, reset, layout, sidebar, topbar, card, buton, form, badge, grid, modal, responsive |
| `auth.css`         | Login/register ekranı, sol panel, form kartı, auth butonları                |
| `ai.css`           | API key banner, dosya chip, AI sekmeler, sonuç kutusu, MCQ, terim chip'leri |
| `upload.css`       | Erişim tipi kutuları, ücretli seçenekler, fiyat butonları, upload mesajları |
| `appointments.css` | Takvim, slot butonları, süre butonları, randevu sekmeleri, iki panelli layout |
| `buddies.css`      | Buddy sekmeleri, buddy kartı, gelen istek kartı, zaman seçimi, toast        |
| `messages.css`     | Mesaj sayfası layout, kişi listesi, sohbet alanı, balon, yazma alanı        |
| `live.css`         | Canlı sınıf layout, video alanı, kontrol butonları, sohbet paneli           |
| `profile.css`      | Plan ızgarası, abonelik modal responsive                                     |
