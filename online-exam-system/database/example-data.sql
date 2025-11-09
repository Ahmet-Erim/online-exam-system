-- Admin, Bölüm Başkanı, Öğretim Üyeleri ve Öğrencileri ekleyelim
-- Şifreler 'password' olarak ayarlandı ve BCrypt ile hash'lenmiştir.
-- Hash'lenmiş şifre: $2b$12$6ehGagFAjwWnP5AusmBY5.TjH9wjOVxtRDqsf0S64fb.jG95Cfqq6

-- Roller: 1: Admin, 2: Bölüm Başkanı, 3: Öğretim Üyesi, 4: Öğrenci

-- Admin (1)
INSERT INTO users (username, password, role_id, full_name) VALUES ('admin', '$2b$12$6ehGagFAjwWnP5AusmBY5.TjH9wjOVxtRDqsf0S64fb.jG95Cfqq6', 1, 'Admin User');

-- Bölüm Başkanı (2)
INSERT INTO users (username, password, role_id, full_name) VALUES ('bolumbaskani', '$2b$12$6ehGagFAjwWnP5AusmBY5.TjH9wjOVxtRDqsf0S64fb.jG95Cfqq6', 2, 'Prof. Dr. Emre Yıldız');

-- Öğretim Üyeleri (3)
INSERT INTO users (username, password, role_id, full_name) VALUES ('hoca1', '$2b$12$6ehGagFAjwWnP5AusmBY5.TjH9wjOVxtRDqsf0S64fb.jG95Cfqq6', 3, 'Doç. Dr. Zeynep Kara');
INSERT INTO users (username, password, role_id, full_name) VALUES ('hoca2', '$2b$12$6ehGagFAjwWnP5AusmBY5.TjH9wjOVxtRDqsf0S64fb.jG95Cfqq6', 3, 'Dr. Öğr. Üyesi Mertcan Özdemir');

-- Öğrenciler (4)
INSERT INTO users (username, password, role_id, full_name) VALUES ('ogrenci1', '$2b$12$6ehGagFAjwWnP5AusmBY5.TjH9wjOVxtRDqsf0S64fb.jG95Cfqq6', 4, 'Selin Arslan');
INSERT INTO users (username, password, role_id, full_name) VALUES ('ogrenci2', '$2b$12$6ehGagFAjwWnP5AusmBY5.TjH9wjOVxtRDqsf0S64fb.jG95Cfqq6', 4, 'Ahmet Koç');
INSERT INTO users (username, password, role_id, full_name) VALUES ('ogrenci3', '$2b$12$6ehGagFAjwWnP5AusmBY5.TjH9wjOVxtRDqsf0S64fb.jG95Cfqq6', 4, 'Buse Çelik');
INSERT INTO users (username, password, role_id, full_name) VALUES ('ogrenci4', '$2b$12$6ehGagFAjwWnP5AusmBY5.TjH9wjOVxtRDqsf0S64fb.jG95Cfqq6', 4, 'Oğuzhan Demir');
INSERT INTO users (username, password, role_id, full_name) VALUES ('ogrenci5', '$2b$12$6ehGagFAjwWnP5AusmBY5.TjH9wjOVxtRDqsf0S64fb.jG95Cfqq6', 4, 'Ece Yalçın');
INSERT INTO users (username, password, role_id, full_name) VALUES ('ogrenci6', '$2b$12$6ehGagFAjwWnP5AusmBY5.TjH9wjOVxtRDqsf0S64fb.jG95Cfqq6', 4, 'Burak Şahin');
INSERT INTO users (username, password, role_id, full_name) VALUES ('ogrenci7', '$2b$12$6ehGagFAjwWnP5AusmBY5.TjH9wjOVxtRDqsf0S64fb.jG95Cfqq6', 4, 'İrem Güneş');
INSERT INTO users (username, password, role_id, full_name) VALUES ('ogrenci8', '$2b$12$6ehGagFAjwWnP5AusmBY5.TjH9wjOVxtRDqsf0S64fb.jG95Cfqq6', 4, 'Caner Polat');
INSERT INTO users (username, password, role_id, full_name) VALUES ('ogrenci9', '$2b$12$6ehGagFAjwWnP5AusmBY5.TjH9wjOVxtRDqsf0S64fb.jG95Cfqq6', 4, 'Melisa Aydın');
INSERT INTO users (username, password, role_id, full_name) VALUES ('ogrenci10', '$2b$12$6ehGagFAjwWnP5AusmBY5.TjH9wjOVxtRDqsf0S64fb.jG95Cfqq6', 4, 'Fatih Aksoy');

-- Dersleri oluşturalım ve öğretim üyelerine atayalım
-- hoca1'in id'si 3, hoca2'nin id'si 4 olacak (kullanıcılar tablosundaki sıraya göre)
INSERT INTO courses (name, instructor_id) VALUES ('Veritabanı Yönetim Sistemleri', 3);
INSERT INTO courses (name, instructor_id) VALUES ('Web Programlama', 3);
INSERT INTO courses (name, instructor_id) VALUES ('Algoritma Analizi', 4);
INSERT INTO courses (name, instructor_id) VALUES ('İşletim Sistemleri', 4);

-- Öğrencileri derslere atayalım
-- Her öğrenciye min. 2 ders, her akademisyenden en az 1 ders alacak şekilde
-- Öğrenci ID'leri 5-14 arası, Ders ID'leri 1-4 arası

-- Öğrenci 1 (id: 5)
INSERT INTO enrollments (student_id, course_id) VALUES (5, 1); -- Hoca 1'den ders
INSERT INTO enrollments (student_id, course_id) VALUES (5, 3); -- Hoca 2'den ders

-- Öğrenci 2 (id: 6)
INSERT INTO enrollments (student_id, course_id) VALUES (6, 2); -- Hoca 1'den ders
INSERT INTO enrollments (student_id, course_id) VALUES (6, 4); -- Hoca 2'den ders

-- Öğrenci 3 (id: 7)
INSERT INTO enrollments (student_id, course_id) VALUES (7, 1); -- Hoca 1'den ders
INSERT INTO enrollments (student_id, course_id) VALUES (7, 4); -- Hoca 2'den ders

-- Öğrenci 4 (id: 8)
INSERT INTO enrollments (student_id, course_id) VALUES (8, 2); -- Hoca 1'den ders
INSERT INTO enrollments (student_id, course_id) VALUES (8, 3); -- Hoca 2'den ders

-- Öğrenci 5 (id: 9)
INSERT INTO enrollments (student_id, course_id) VALUES (9, 1); -- Hoca 1'den ders
INSERT INTO enrollments (student_id, course_id) VALUES (9, 3); -- Hoca 2'den ders

-- Öğrenci 6 (id: 10)
INSERT INTO enrollments (student_id, course_id) VALUES (10, 2); -- Hoca 1'den ders
INSERT INTO enrollments (student_id, course_id) VALUES (10, 4); -- Hoca 2'den ders

-- Öğrenci 7 (id: 11)
INSERT INTO enrollments (student_id, course_id) VALUES (11, 1); -- Hoca 1'den ders
INSERT INTO enrollments (student_id, course_id) VALUES (11, 4); -- Hoca 2'den ders

-- Öğrenci 8 (id: 12)
INSERT INTO enrollments (student_id, course_id) VALUES (12, 2); -- Hoca 1'den ders
INSERT INTO enrollments (student_id, course_id) VALUES (12, 3); -- Hoca 2'den ders

-- Öğrenci 9 (id: 13)
INSERT INTO enrollments (student_id, course_id) VALUES (13, 1); -- Hoca 1'den ders
INSERT INTO enrollments (student_id, course_id) VALUES (13, 3); -- Hoca 2'den ders

-- Öğrenci 10 (id: 14)
INSERT INTO enrollments (student_id, course_id) VALUES (14, 2); -- Hoca 1'den ders
INSERT INTO enrollments (student_id, course_id) VALUES (14, 4); -- Hoca 2'den ders
