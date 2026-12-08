# 🎓 Online Exam System

![Python](https://img.shields.io/badge/Python-3.8%2B-3776AB?logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.0-000000?logo=flask&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-12%2B-4169E1?logo=postgresql&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![JWT](https://img.shields.io/badge/Auth-JWT-black?logo=jsonwebtokens)

**[English](#english) · [Türkçe](#türkçe)**

---

## English

A university online exam and grading platform. Instructors build question pools and schedule timed midterm/final exams, students take them in a time window with randomised question order, and scores and weighted averages are calculated automatically. Each of the four roles has its own dashboard.

### Features

- **Admin**: full CRUD for users, courses and student enrolments, with search and pagination.
- **Department head**: read-only analytics: totals, system average, top 5 courses and top 10 students, course comparisons and details.
- **Instructor**:
  - Create midterm/final tests with a start/end time window and a weight (e.g. midterm 40%, final 60%).
  - Manage a question pool (at least 5 multiple-choice questions, options A–D).
  - See student scores, test statistics (average, highest, lowest) and each student's start/finish times.
- **Student**:
  - See enrolled courses and test status (active, upcoming, completed, expired).
  - Take a test once, with a 10-minute countdown, a progress bar, a red warning in the last 2 minutes and auto-submit when time is up.
  - Questions are shuffled for every student.
  - Instant results with correct/incorrect counts and comparison with the class average.
- **Automatic grading**: test score, weighted course average, overall student average and class/system averages.

### Tech Stack

| Layer | Technology |
|-------|------------|
| Backend | Python, Flask 3, Flask-SQLAlchemy |
| Database | PostgreSQL (`psycopg2`) |
| Auth | Flask-JWT-Extended (JWT in httpOnly cookies), Passlib/bcrypt, role-based decorators |
| Frontend | React 18 (CDN), custom dark-theme CSS, Font Awesome |

### Getting Started

```bash
cd online-exam-system
python -m venv .venv
# Windows: .venv\Scripts\activate   ·   macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
```

1. Create a PostgreSQL database and load the schema and sample data:

   ```bash
   createdb ders_sistemi
   psql -d ders_sistemi -f database/schema.sql
   psql -d ders_sistemi -f database/example-data.sql
   ```

2. Create a `.env` file:

   ```env
   DATABASE_URL=postgresql+psycopg2://postgres:<password>@localhost:5432/ders_sistemi
   JWT_SECRET_KEY=<a-long-random-secret>
   PORT=5000
   ```

3. Run the app:

   ```bash
   python app.py   # http://localhost:5000
   ```

Full documentation (panels, API endpoints, database schema, demo users): [online-exam-system/README.md](online-exam-system/README.md) (Turkish).

---

## Türkçe

Üniversiteler için bir online sınav ve notlandırma platformu. Öğretim üyeleri soru havuzu oluşturup süreli vize/final sınavları planlar, öğrenciler sınava belirlenen zaman aralığında ve karışık soru sırasıyla girer, puanlar ve ağırlıklı ortalamalar otomatik hesaplanır. Dört rolün her birinin kendine ait bir paneli vardır.

### Özellikler

- **Admin**: Kullanıcı, ders ve öğrenci kayıtları için tam CRUD; arama ve sayfalama.
- **Bölüm başkanı**: Salt okunur analiz paneli: toplamlar, sistem ortalaması, en iyi 5 ders ve en başarılı 10 öğrenci, ders karşılaştırmaları ve detayları.
- **Öğretim üyesi**:
  - Başlangıç/bitiş zamanı ve ağırlığı (ör. vize %40, final %60) belirlenen vize/final testleri oluşturma.
  - Soru havuzu yönetimi (en az 5 adet, A–D şıklı çoktan seçmeli soru).
  - Öğrenci puanları, test istatistikleri (ortalama, en yüksek, en düşük) ve her öğrencinin başlangıç/bitiş zamanları.
- **Öğrenci**:
  - Kayıtlı dersler ve test durumları (aktif, yaklaşan, tamamlandı, süresi doldu).
  - Tek giriş hakkı, 10 dakikalık geri sayım, ilerleme çubuğu, son 2 dakikada kırmızı uyarı ve süre bitince otomatik gönderim.
  - Sorular her öğrenciye farklı sırayla gelir.
  - Doğru/yanlış sayısı ve sınıf ortalamasıyla karşılaştırmalı anında sonuç.
- **Otomatik notlandırma**: Test puanı, ders bazlı ağırlıklı ortalama, genel öğrenci ortalaması, sınıf ve sistem ortalamaları.

### Kullanılan Teknolojiler

| Katman | Teknoloji |
|--------|-----------|
| Backend | Python, Flask 3, Flask-SQLAlchemy |
| Veritabanı | PostgreSQL (`psycopg2`) |
| Kimlik doğrulama | Flask-JWT-Extended (httpOnly çerezde JWT), Passlib/bcrypt, rol bazlı dekoratörler |
| Frontend | React 18 (CDN), özel karanlık tema CSS, Font Awesome |

### Kurulum ve Çalıştırma

```bash
cd online-exam-system
python -m venv .venv
# Windows: .venv\Scripts\activate   ·   macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
```

1. PostgreSQL'de veritabanını oluştur, şemayı ve örnek verileri yükle:

   ```bash
   createdb ders_sistemi
   psql -d ders_sistemi -f database/schema.sql
   psql -d ders_sistemi -f database/example-data.sql
   ```

2. Bir `.env` dosyası oluştur:

   ```env
   DATABASE_URL=postgresql+psycopg2://postgres:<şifre>@localhost:5432/ders_sistemi
   JWT_SECRET_KEY=<uzun-rastgele-bir-anahtar>
   PORT=5000
   ```

3. Uygulamayı başlat:

   ```bash
   python app.py   # http://localhost:5000
   ```

Paneller, API uç noktaları, veritabanı şeması ve demo kullanıcılar dahil ayrıntılı doküman: [online-exam-system/README.md](online-exam-system/README.md)
