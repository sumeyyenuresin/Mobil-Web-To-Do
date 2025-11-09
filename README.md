# Görev Yönetimi (To-Do) Uygulaması

Gelişmiş özellikler içeren modern bir görev yönetimi uygulaması.

## Özellikler

-  Görev ekleme, düzenleme ve silme
-  Önceliklendirme sistemi (Yüksek, Orta, Düşük)
-  Etiketleme sistemi
-  Kategori bazlı organize etme
-  Gelişmiş filtreleme ve arama
-  Hatırlatıcı sistemi
-  Responsive tasarım
-  SQLite veritabanı
-  Koyu/Açık tema desteği

## Teknolojiler

- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Backend**: Node.js, Express.js
- **Veritabanı**: SQLite3
- **Diğer**: CORS, Body-parser, Node-cron

## Kurulum

1. Projeyi klonlayın veya indirin
2. Terminal'de proje dizinine gidin
3. Bağımlılıkları yükleyin:
   ```bash
   npm install
   ```
4. Veritabanını kurun:
   ```bash
   npm run setup
   ```
5. Uygulamayı başlatın:
   ```bash
   npm start
   ```
   Geliştirme modu için:
   ```bash
   npm run dev
   ```

## Kullanım

1. Tarayıcınızda `http://localhost:3000` adresine gidin
2. Yeni görevler ekleyin
3. Görevleri öncelik, kategori ve etiketlere göre organize edin
4. Filtreleme ve arama özelliklerini kullanın
5. Hatırlatıcılar ayarlayın

## Proje Yapısı

```
Görev Yönetimi To Do/
├── assets/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   └── app.js
│   └── images/
├── backend/
│   ├── server.js
│   ├── database.js
│   └── setup.js
├── src/
│   └── index.html
├── package.json
└── README.md
```

## API Endpoints

- `GET /api/tasks` - Tüm görevleri getir
- `POST /api/tasks` - Yeni görev ekle
- `PUT /api/tasks/:id` - Görevi güncelle
- `DELETE /api/tasks/:id` - Görevi sil
- `GET /api/categories` - Kategorileri getir
- `GET /api/tags` - Etiketleri getir

## Lisans

MIT License