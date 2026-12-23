# 🏠 Ev Asistanı / Home Assistant

> **AII452 – AI Implementation dersi ödevi**

Fotoğrafını çektiğin şey için sana pratik öneri veren, yapay zekâ destekli bir mobil web uygulaması (PWA).
*An AI-powered mobile web app (PWA) that gives practical advice from a photo.*

| Mod | Ne yapar |
|---|---|
| 🧺 **Çamaşır** | Giysileri renk/kumaşa göre gruplar; sıcaklık, devir ve program önerir. Beyazla koyu karışıksa "ayır" diye uyarır. |
| 🍲 **Mikrodalga** | Güç, süre, karıştırma ve kap uygunluğu; metal, kabuklu yumurta gibi tehlikelerde uyarır. |
| 🧊 **Nereye koyayım?** | Dondurucu / buzdolabı rafı / dolap önerisi. |
| ✨ **Otomatik** | Fotoğrafa bakıp hangisi olduğuna kendisi karar verir. |

**Özellikler:** Türkçe / İngilizce arayüz · en fazla 4 fotoğraf · isteğe bağlı not (ör. "mikrodalgam 800W") · son 8 sonucun geçmişi · ana ekrana eklenebilir.

---

## 🧱 Teknolojiler

- Saf **HTML + CSS + JavaScript** (framework yok, build adımı yok)
- **Claude (Anthropic)** görsel anlama modeli
- Fotoğraflar tarayıcıda `canvas` ile 1280 px'e küçültülüp JPEG olarak gönderilir
- Yapay zekâdan **JSON** formatında cevap istenir ve arayüzde kartlara dönüştürülür
- Ayarlar ve geçmiş `localStorage`'da tutulur (sunucu yok)

## 📁 Proje yapısı

```
ev-asistani/
├── index.html             # Sayfa iskeleti
├── style.css              # Mobil öncelikli koyu tema
├── app.js                 # Uygulama mantığı, i18n, yapay zekâ çağrısı
├── manifest.webmanifest   # "Ana ekrana ekle" için PWA bilgileri
├── icons/                 # Uygulama ikonları
├── LICENSE
└── README.md
```

## 🤖 Yapay zekâ bağlantısı (iki yol)

`app.js` iki durumu otomatik algılar:

1. **claude.ai içinde açıldıysa** → Claude'un sayfa yeteneği (`claude.use("sample")`) kullanılır, anahtar gerekmez.
2. **Başka bir yerde açıldıysa (GitHub Pages, yerel sunucu)** → Sayfada bir **🔑 API anahtarı** alanı çıkar. [Anthropic Console](https://console.anthropic.com/)'dan aldığın anahtarı girersin; istek tarayıcıdan doğrudan Anthropic API'ye gider.

> ⚠️ **Güvenlik:** API anahtarını **asla** koda yazma veya GitHub'a yükleme. Uygulama anahtarı sadece senin cihazındaki `localStorage`'da tutar. Bu yöntem **kişisel kullanım** içindir; uygulamayı başkalarına açacaksan anahtarı gizleyen küçük bir backend (ör. Cloudflare Worker) gerekir.

## 🚀 Çalıştırma

### Bilgisayarda (yerel)
```bash
cd ev-asistani
python3 -m http.server 8000
# tarayıcıda: http://localhost:8000
```

### GitHub Pages ile yayınlama
1. GitHub'da yeni bir repo aç (ör. `ev-asistani`) ve bu klasördeki dosyaları yükle.
2. Repo → **Settings** → **Pages**
3. **Source:** `Deploy from a branch` · **Branch:** `main` · klasör `/ (root)` → **Save**
4. 1–2 dakika sonra adres hazır: `https://<kullanici-adin>.github.io/ev-asistani/`

### 📱 iPhone'a kurma
1. Yukarıdaki adresi **Safari**'de aç.
2. **Paylaş** (yukarı oklu kare) → **Ana Ekrana Ekle**.
3. Uygulamayı aç, **🔑 API anahtarı** alanına anahtarını girip **Kaydet**'e bas.
4. 📷 **Çek** ile kamerayı aç, fotoğrafı çek, **Analiz et**.

## ⚠️ Sınırlamalar

- Öneriler yapay zekâ tahminidir; **giysi etiketi ve ürün ambalajındaki talimat her zaman önceliklidir.**
- Kendi API anahtarınla her analiz küçük bir ücrete tabidir (Anthropic API fiyatlandırması).
- İnternet bağlantısı gerekir.
- Geçmiş sadece o cihazda/tarayıcıda tutulur.

## 🛣️ Geliştirme fikirleri

- [ ] API anahtarını gizleyen küçük bir backend (Cloudflare Worker / Vercel Function)
- [ ] Service worker ile çevrimdışı açılış
- [ ] Geçmiş sonuçları seçili dile çevirme
- [ ] React Native (Expo) ile yerel iOS uygulaması

## 📄 Lisans

[MIT](LICENSE) © 2026 Bilgesu
