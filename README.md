# Dilekçe Analiz Sistemi

Bu proje, yüklenen PDF veya resim dosyalarındaki Türkçe dilekçe metinlerini OCR ile okur ve yapay zeka ile analiz ederek yapılandırılmış bilgiye dönüştürür.

## Özellikler
- PDF ve resim dosyalarından metin çıkarma (OCR)
- Yapay zeka ile dilekçe metninden; ad-soyad, TC kimlik, telefon, konu, tür, tarih, kurum, evrak sayısı ve özet bilgilerini JSON olarak çıkarma
- Sonuçları MySQL veritabanına kaydetme
- Web arayüzü (EJS)

## Kurulum
1. Gerekli bağımlılıkları yükleyin:
   ```bash
   npm install
   ```
2. `config.js` dosyasındaki veritabanı ayarlarını kendi ortamınıza göre düzenleyin.
3. MySQL'de `dilekcedb` isimli veritabanı ve `dilekceler` tablosunu oluşturun:
   ```sql
   CREATE DATABASE dilekcedb;
   USE dilekcedb;
   CREATE TABLE dilekceler (
     id INT AUTO_INCREMENT PRIMARY KEY,
     veri JSON
   );
   ```
4. GraphicsMagick kurulu olmalı ve `C:\Program Files\GraphicsMagick-1.3.45-Q8\gm.exe` yolunda olmalı.
5. `tur.traineddata` dosyası Tesseract için gereklidir.

## Çalıştırma
```bash
node app.js
```

Uygulama varsayılan olarak 3000 portunda çalışır. Tarayıcıdan `http://localhost:3000` adresine giderek kullanabilirsiniz.

## Kullanım
- Ana sayfadan PDF veya resim dosyası yükleyin.
- Sistem dosyadan metni çıkarır, analiz eder ve sonuçları ekranda gösterir.
- Sonuçlar otomatik olarak veritabanına kaydedilir.

## Klasörler ve Dosyalar
- `app.js` : Ana uygulama dosyası
- `config.js` : Veritabanı ayarları
- `data/db.js` : MySQL bağlantısı
- `views/index.ejs` : Web arayüzü
- `uploads/` : Geçici dosyalar
- `eng.traineddata`, `tur.traineddata` : Tesseract dil dosyaları

## Bağımlılıklar
- express
- multer
- tesseract.js
- pdf-parse
- pdf2pic
- ejs
- mysql2

## Notlar
- Sadece PDF ve resim dosyaları desteklenir.
- AI analiz için yerel bir LLM sunucusu (`http://127.0.0.1:1234`) gereklidir.
- Büyük dosyalar için işlem süresi uzun olabilir.

---

Herhangi bir hata veya öneri için katkıda bulunabilirsiniz.