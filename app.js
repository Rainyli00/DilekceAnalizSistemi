const express = require("express");
const multer = require("multer");
const Tesseract = require("tesseract.js");
const path = require("path");
const fs = require("fs");
const {fromPath} = require("pdf2pic");
const pdf = require("pdf-parse");
const db = require("./data/db");


// ai ile analiz fonksiyonudur promptu modele gönderir.
async function lmStudioAnaliz(metin) {
  try {
    console.log("Yapay zekaya metin gönderiliyor!");
    
    const response = await fetch('http://127.0.0.1:1234/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      timeout: 600000, // 10 dakika timeout 
      body: JSON.stringify({
        model: "local-model",
        messages: [{
          role: "user",  
          //promptumuz
          content: `Bu bir Türkçe dilekçe metnidir. Lütfen şu bilgileri çıkar ve JSON formatında ver:

DİLEKÇE METNİ:
"${metin}"

Çıkarılacak bilgiler:
- Dilekçe sahibinin ad ve soyadı (birden fazla kişi olabilir, array olarak ver)
- TC Kimlik Numarası (11 haneli, birden fazla olabilir, array)
- Telefon numarası (birden fazla olabilir, array)
- Dilekçenin konusu/başlığı
- Dilekçenin türü (şikayet, başvuru, talep) Sadece bu üçünden biri olacak
- Dilekçe tarihi
- Hangi kuruma/makama yazılmış
- Evrak Sayısı (dilekçede herhangi bir şekilde geçiyorsa: "Evrak Sayısı: ...", "Sayı: ...", düz sayı, yıl/sıra formatı, E.130930 veya başka format; metin olarak al)
- Dilekçenin ana metninin özeti

JSON formatı şu şekilde olacak:
{
  "adSoyad": ["isim1", "isim2", "..."],
  "tcKimlik": ["11 haneli numara1", "11 haneli numara2", "..."],
  "telefon": ["telefon1", "telefon2", "..."],
  "konu": "dilekçe konusu",
  "tur": "dilekçe türü",
  "tarih": "dilekçe tarihi",
  "kurum": "hedef kurum/makam",
  "evrakSayisi": "metin olarak evrak sayısı",
  "dilekceOzet": "dilekçenin ana metni özeti"
}

ÖNEMLİ: Bulunamayan bilgiler için null kullan. Array'lerde veri yoksa [null] YAPMA, direkt null yap. Örnek: "tcKimlik": null (DOĞRU), "tcKimlik": [null] (YANLIŞ). Sadece JSON yanıt ver, başka açıklama yapma.`
        }],
        temperature: 0.2,
        max_tokens: 800
      })
    });

    const data = await response.json();
    const aiMetin = data.choices[0].message.content;
    console.log("AI Yanıt:", aiMetin);
    
    // JSON parse etmeye çalışır
    try {
      const jsonMatch = aiMetin.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
    } catch (e) {
      console.log("JSON parse edilemedi, manuel parsinge geçiliyor");
    }
    
    // manuel ayrıştırma yapılır
    const diziAyristir = (metin, alanAdi) => {
      const diziEslesmesi = metin.match(new RegExp(`"${alanAdi}":\\s*\\[([^\\]]+)\\]`));
      if (diziEslesmesi) {
        const ogeler = diziEslesmesi[1].match(/"([^"]+)"/g);
        return ogeler ? ogeler.map(oge => oge.replace(/"/g, '')) : null;
      }
      return null;
    };
    
    return {
      adSoyad: diziAyristir(aiMetin, 'adSoyad') || null,
      tcKimlik: diziAyristir(aiMetin, 'tcKimlik') || null,
      telefon: diziAyristir(aiMetin, 'telefon') || null,
      konu: aiMetin.match(/\"konu\":\s*\"([^\"]+)\"/)?.[1] || null,
      tur: aiMetin.match(/\"tur\":\s*\"([^\"]+)\"/)?.[1] || null,
      tarih: aiMetin.match(/\"tarih\":\s*\"([^\"]+)\"/)?.[1] || null,
      kurum: aiMetin.match(/\"kurum\":\s*\"([^\"]+)\"/)?.[1] || null,
      evrakSayisi: aiMetin.match(/\"evrakSayisi\":\s*\"([^\"]+)\"/)?.[1] || null,
      dilekceOzet: aiMetin.match(/\"dilekceOzet\":\s*\"([^\"]+)\"/)?.[1] || null
    };
    
  } catch (error) {
    console.error("Yapay Zeka API hatası:", error);
    return { error: "Dilekçe analizi başarısız" };
  }
}


const port = process.env.PORT || 3000;

const app = express();
const upload = multer({ dest: "uploads/" });




// EJS ayarı
app.set("view engine", "ejs");

// Ana sayfa 
app.get("/", (req, res) => {
  res.render("index", { aiSonuc: null, hata: null });
});

// OCR endpointi

app.post("/ocr", upload.single("dosya"), async (req, res) => {
  try {
    const dosyaYolu = path.join(__dirname, req.file.path);
    const dosyaTipi = req.file.mimetype;
    console.log(`📄 Dosya tipi: ${dosyaTipi}`);
    
    let sonucMetin = "";
    let silinecekDosyalar = [dosyaYolu]; 

    // Dosya tipine göre işlem seçilir
    if (dosyaTipi === "application/pdf") {
      
      // PDF işlenir ve sayfa sayısı alınır
      const pdfbuffer = fs.readFileSync(dosyaYolu);
      const pdfveri = await pdf(pdfbuffer);
      const pdfsayfa = pdfveri.numpages;
      
      
      const ayarlar = {
        density: 1200,
        saveFileName: "sayfa",
        format: "png",
        savePath: "./uploads",
        width: 3000,            
        height: 4200,           
        quality: 100,           
        outputOptions: [
          "-colorspace", "RGB",    
          "-depth", "8",           
          "-type", "TrueColor",    
          "-compress", "None",     
          "-antialias",            
          "-enhance",              
          "-sharpen", "0x1"       
        ]
      };
      
      // GraphicsMagick binary yolunu ayarlar
      process.env.GMAGICK_PATH = "C:\\Program Files\\GraphicsMagick-1.3.45-Q8\\gm.exe";
      process.env.PATH = process.env.PATH + ";C:\\Program Files\\GraphicsMagick-1.3.45-Q8";
      
      let gorseller = [];
      const pngçevir = fromPath(dosyaYolu, ayarlar);

      for (let i = 1; i <= pdfsayfa; i++) {
        const gorsel = await pngçevir(i);
        gorseller.push(gorsel.path);
        silinecekDosyalar.push(gorsel.path);
      }

      // Her sayfanın ocr ile metnini alır
      for (let gorsel of gorseller) {
        try {
          const ocrVeri = await Tesseract.recognize(gorsel, "tur");
          sonucMetin += ocrVeri.data.text + "\n\n--- Sayfa Sonu ---\n\n";
        } catch (error) {
          console.error("OCR hatası:", error);
          sonucMetin += "[Bu sayfada OCR hatası oluştu]\n\n";
        }
      }
      
    } else if (dosyaTipi.startsWith("image/")) {
      // Resim dosyasını ocr ile okur ve metni çıkarır
      try {
        const ocrVeri = await Tesseract.recognize(dosyaYolu, "tur");
        sonucMetin = ocrVeri.data.text;
      } catch (error) {
        console.error("OCR hatası:", error);
        sonucMetin = "[Resim dosyasında OCR hatası oluştu]";
      }
    } else {
      throw new Error(`Desteklenmeyen dosya tipi: ${dosyaTipi}. Sadece PDF ve resim dosyaları desteklenir.`);
    }

    // listedeki dosyaları siler
    silinecekDosyalar.forEach(dosya => {
      try {
        fs.unlinkSync(dosya);
      } catch (error) {
        console.error("Dosya silme hatası:", error);
      }
    });

    // ai ile metin analizi kısmıdır. Fonksiyon çalıştırılır
    console.log("Yapay Zeka analizi başlıyor!");
    console.log("OCR Metni:", sonucMetin);
    const aiSonuc = await lmStudioAnaliz(sonucMetin);
    
    // Veritabanına kaydetme kısmı
    if (aiSonuc && !aiSonuc.error) {
      try {
        const [sonuc] = await db.execute("insert into dilekceler(veri) values (?)",[aiSonuc]);
        console.log("✅ Veritabanına kaydedildi! ID:", sonuc.insertId);
      } catch (dbHata) {
        console.error("❌ Veritabanı kayıt hatası:", dbHata);
      }
    }
    
    res.render("index", { 
      aiSonuc: aiSonuc,
      hata: null 
    });
  } catch (err) {
    res.render("index", { aiSonuc: null, hata: "OCR yapılırken hata: " + err.message });
  }
});



// Sunucuyu başlatır
app.listen(port, () => {
  console.log(`🚀 Sunucu ${port} portunda çalışıyor`);
});
