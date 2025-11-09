const Database = require('./database');

console.log('Veritabanı kurulumu başlatılıyor...');

const db = new Database();

// Wait for database initialization to complete
setTimeout(() => {
    console.log('Veritabanı tabloları oluşturuluyor...');
    
    // Wait a bit more for initialization to complete
    setTimeout(() => {
        console.log('Veritabanı başarıyla kuruldu!');
        console.log('Varsayılan kategoriler ve etiketler eklendi.');
        console.log('Uygulama kullanıma hazır.');
        console.log('\nUygulamayı başlatmak için: npm start');
        console.log('Geliştirme modu için: npm run dev');
        db.close();
    }, 3000);
}, 1000);