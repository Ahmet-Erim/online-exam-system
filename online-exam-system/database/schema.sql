-- Mevcut tabloları sil (varsa)
DROP TABLE IF EXISTS student_test_scores CASCADE;
DROP TABLE IF EXISTS questions CASCADE;
DROP TABLE IF EXISTS tests CASCADE;
DROP TABLE IF EXISTS enrollments CASCADE;
DROP TABLE IF EXISTS courses CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS roles CASCADE;

-- Roller tablosu
CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL
);

-- Kullanıcılar tablosu
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role_id INTEGER NOT NULL,
    full_name VARCHAR(100),
    FOREIGN KEY (role_id) REFERENCES roles(id)
);

-- Dersler tablosu
CREATE TABLE courses (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    instructor_id INTEGER, -- Bölüm başkanı ders vermeyebilir, bu yüzden NULL olabilir
    FOREIGN KEY (instructor_id) REFERENCES users(id)
);

-- Öğrenci ve ders kayıtları için birleşim tablosu (Many-to-Many)
CREATE TABLE enrollments (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL,
    course_id INTEGER NOT NULL,
    FOREIGN KEY (student_id) REFERENCES users(id),
    FOREIGN KEY (course_id) REFERENCES courses(id),
    UNIQUE(student_id, course_id)
);

-- Sınavlar tablosu
CREATE TABLE tests (
    id SERIAL PRIMARY KEY,
    course_id INTEGER NOT NULL,
    name VARCHAR(100) NOT NULL, -- Örn: Vize, Final
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,
    duration_minutes INTEGER DEFAULT 10,
    weight DECIMAL(5, 2) NOT NULL, -- Yüzdelik ağırlık, örn: 40.00
    FOREIGN KEY (course_id) REFERENCES courses(id)
);

-- Sorular tablosu
CREATE TABLE questions (
    id SERIAL PRIMARY KEY,
    test_id INTEGER NOT NULL,
    question_text TEXT NOT NULL,
    option_a TEXT,
    option_b TEXT,
    option_c TEXT,
    option_d TEXT,
    correct_answer VARCHAR(1), -- A, B, C, veya D
    FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE CASCADE
);

-- Öğrenci sınav sonuçları tablosu
CREATE TABLE student_test_scores (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL,
    test_id INTEGER NOT NULL,
    score DECIMAL(5, 2),
    start_time TIMESTAMP, -- Öğrencinin sınava başladığı zaman
    end_time TIMESTAMP, -- Öğrencinin sınavı bitirdiği zaman
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE CASCADE,
    UNIQUE(student_id, test_id)
);

-- Temel rolleri ekleyelim
INSERT INTO roles (name) VALUES ('Admin'), ('Bölüm Başkanı'), ('Öğretim Üyesi'), ('Öğrenci');
