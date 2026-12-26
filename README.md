# AtılımNest

Üniversite öğrencileri ve eğitmenler için akademik platform: ders notu paylaşımı, yapay zekâ destekli not özetleme, randevu alma, çalışma arkadaşı eşleştirme ve canlı sınıf. Arayüz Türkçe ve İngilizce dillerini destekler.

[Tanıtım videosunu izle (50 sn)](https://cdn.jsdelivr.net/gh/Emirhankrcbn/AtilimNest@b78fb95978974ff3e30503ef628951dfe6a75276/docs/atilimnest-tanitim.mp4)

## Özellikler

**Öğrenci**
- Ders notu yükleme, onaylı notlara göz atma ve notları puanlama
- Yapay zekâ ile not özeti (Claude API)
- Eğitmenlerden randevu alma ve iptal etme
- Çalışma arkadaşı bulma ve eşleşme istekleri
- Mesajlaşma ve canlı sınıf
- Abonelik ve ücretli not satın alma ekranları

**Eğitmen**
- Randevu isteklerini yönetme ve randevu geçmişi
- Ofis saatleri, takvim ve haftalık ders programı
- Canlı sınıf başlatma ve mesajlaşma

**Yönetici**
- Yüklenen notları inceleme ve onaylama
- Gelir ekranı

## Teknolojiler

| Katman | Kullanılanlar |
| --- | --- |
| Arayüz | HTML, CSS, JavaScript |
| Veritabanı ve kimlik doğrulama | Supabase |
| API | Next.js, TypeScript |
| Sunucu fonksiyonları | Supabase Edge Functions (Deno) |
| Canlı sınıf | Node.js, Express, Socket.IO |
| Ödeme / e-posta | Stripe / Resend |

## Klasör yapısı

```
├── html/                       Sayfalar
├── css/                        Stiller (sayfa eşlemesi: css/README.md)
├── js/                         Sayfa mantığı ve Supabase istemcisi
├── vercel.json                 Vercel yönlendirmeleri
└── atilim_backend_final/
    ├── app/                    Next.js API rotaları ve fiyatlandırma sayfası
    ├── db/                     Abonelik ve satın alma tabloları, RLS kuralları
    ├── emails/                 E-posta şablonları
    ├── lib/                    Stripe, Supabase ve e-posta servisleri
    ├── live_complete/          Canlı sınıf sunucusu ve örnek arayüzü
    └── supabase/functions/     Edge Functions
```

## Kurulum

Gerekenler: Node.js ve bir Supabase projesi. İlgili özellikler için Stripe, Resend ve Anthropic hesapları da gerekir.

### Arayüz

Derleme adımı yoktur. Kendi Supabase projenizi kullanmak için `js/supabase-client.js` içindeki adresi ve `anon` anahtarını değiştirin. Ardından depo kök dizininde bir statik sunucu başlatın:

```bash
npx serve .
```

Tarayıcıda `/html/index.html` sayfasını açın.

### API

`atilim_backend_final/.env.local` dosyasını oluşturun:

```env
NEXT_PUBLIC_APP_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
NEXT_PUBLIC_STRIPE_PREMIUM_PRICE_ID=
NEXT_PUBLIC_STRIPE_YILLIK_PRICE_ID=
RESEND_API_KEY=
```

```bash
cd atilim_backend_final
npm install
npm run dev
```

### Canlı sınıf sunucusu

```bash
cd atilim_backend_final/live_complete/backend
npm install
npm run dev
```

Arayüz bu sunucuyu `http://localhost:3001` adresinde arar. Farklı bir adres için `html/live.html` içindeki `SOCKET_URL` değerini değiştirin.

### Supabase

`atilim_backend_final/db/` yalnızca `subscriptions` ve `purchases` tablolarını içerir. `profiles`, `notes`, `appointments` ve `messages` gibi diğer tabloların şeması depoda bulunmaz.

Edge Functions şu gizli değerleri kullanır: `ANTHROPIC_API_KEY`, `RESEND_API_KEY`, `LIVEKIT_API_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `NEXT_PUBLIC_APP_URL`.

## Güvenlik ve bilinen eksikler

- Gizli anahtarları depoya veya tarayıcıda çalışan `js/` dosyalarına eklemeyin.
- AI özet sayfasındaki API anahtarı bilerek boş bırakılmıştır, bu yüzden sayfa şu an özet üretmez. İsteklerin anahtarı gizli tutan bir sunucu fonksiyonu üzerinden yapılması gerekir.
- Arayüzdeki ödeme ekranları, `atilim_backend_final/app/api/` altındaki Stripe rotalarına henüz bağlı değildir. Bu ekranlara gerçek kart bilgisi girmeyin.
