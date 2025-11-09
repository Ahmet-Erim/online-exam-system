import os
import random
from datetime import timedelta, datetime

from flask import Flask, jsonify, request, render_template
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy.orm import joinedload
from flask_jwt_extended import (
	JWTManager,
	create_access_token,
	get_jwt_identity,
	jwt_required,
	set_access_cookies,
	unset_jwt_cookies,
)
from passlib.hash import bcrypt
from dotenv import load_dotenv
from functools import wraps


# Load environment variables
load_dotenv()

# Globals
db = SQLAlchemy()
jwt = JWTManager()


def create_app():
	app = Flask(__name__, template_folder="templates", static_folder="static")

	# Config
	db_url = os.getenv("DATABASE_URL")
	if not db_url:
		raise RuntimeError(
			"DATABASE_URL ayarlanmadı. Lütfen .env dosyanıza PostgreSQL bağlantısını ekleyin.\n"
			"Örn: postgresql+psycopg2://user:password@localhost:5432/ders_sistemi"
		)
	if not db_url.startswith("postgresql"):
		raise RuntimeError(
			"Sadece PostgreSQL desteklenir. DATABASE_URL 'postgresql' ile başlamalıdır."
		)
	app.config["SQLALCHEMY_DATABASE_URI"] = db_url
	app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
	app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY", "change-this-key")
	app.config["JWT_TOKEN_LOCATION"] = ["cookies"]
	app.config["JWT_COOKIE_SECURE"] = False  # dev için; prod'da True + HTTPS
	app.config["JWT_COOKIE_SAMESITE"] = "Lax"
	app.config["JWT_COOKIE_CSRF_PROTECT"] = False  # dev için CSRF korumasını kapat
	app.config["JWT_COOKIE_DOMAIN"] = None  # Tüm alt domainler için
	app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(hours=6)

	# Init extensions
	db.init_app(app)
	jwt.init_app(app)
	CORS(
		app,
		resources={r"/*": {"origins": ["http://localhost:5000", "http://127.0.0.1:5000"]}},
		supports_credentials=True,
	)

	# JWT Error Handlers
	@jwt.unauthorized_loader
	def unauthorized_callback(err):
		print(f"JWT Unauthorized Error: {err}")
		return jsonify({"message": "Token bulunamadı"}), 401

	@jwt.invalid_token_loader
	def invalid_token_callback(err):
		print(f"JWT Invalid Token Error: {err}")
		return jsonify({"message": "Geçersiz token"}), 401

	@jwt.expired_token_loader
	def expired_token_callback(jwt_header, jwt_payload):
		print(f"JWT Expired Token: {jwt_payload}")
		return jsonify({"message": "Token süresi dolmuş"}), 401

	# Models
	class User(db.Model):
		__tablename__ = "users"
		id = db.Column(db.Integer, primary_key=True)
		username = db.Column(db.String(50), unique=True, nullable=False)
		password = db.Column(db.String(255), nullable=False)
		role_id = db.Column(db.Integer, db.ForeignKey('roles.id'), nullable=False)
		full_name = db.Column(db.String(100))

		role = db.relationship('Role', backref=db.backref('users', lazy=True))

		def to_dict(self, include_password=False):
			data = {
				"id": self.id,
				"username": self.username,
				"role": self.role.name if self.role else None,
				"role_id": self.role_id,
				"full_name": self.full_name
			}
			if include_password:
				data["password"] = self.password
			return data

	class Role(db.Model):
		__tablename__ = 'roles'
		id = db.Column(db.Integer, primary_key=True)
		name = db.Column(db.String(50), unique=True, nullable=False)

	class Course(db.Model):
		__tablename__ = 'courses'
		id = db.Column(db.Integer, primary_key=True)
		name = db.Column(db.String(100), nullable=False)
		instructor_id = db.Column(db.Integer, db.ForeignKey('users.id'))

		instructor = db.relationship('User', foreign_keys=[instructor_id])

		def to_dict(self):
			return {
				"id": self.id,
				"name": self.name,
				"instructor_id": self.instructor_id,
				"instructor_name": self.instructor.full_name if self.instructor else None
			}

	class Enrollment(db.Model):
		__tablename__ = 'enrollments'
		id = db.Column(db.Integer, primary_key=True)
		student_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
		course_id = db.Column(db.Integer, db.ForeignKey('courses.id'), nullable=False)

		student = db.relationship('User', foreign_keys=[student_id])
		course = db.relationship('Course', foreign_keys=[course_id])

		def to_dict(self):
			return {
				"id": self.id,
				"student_id": self.student_id,
				"student_name": self.student.full_name if self.student else None,
				"course_id": self.course_id,
				"course_name": self.course.name if self.course else None
			}

	class Test(db.Model):
		__tablename__ = 'tests'
		id = db.Column(db.Integer, primary_key=True)
		course_id = db.Column(db.Integer, db.ForeignKey('courses.id'), nullable=False)
		name = db.Column(db.String(100), nullable=False)
		start_time = db.Column(db.DateTime, nullable=False)
		end_time = db.Column(db.DateTime, nullable=False)
		duration_minutes = db.Column(db.Integer, default=10)
		weight = db.Column(db.Numeric(5, 2), nullable=False)

		course = db.relationship('Course', foreign_keys=[course_id])
		questions = db.relationship('Question', backref='test', lazy=True, cascade='all, delete-orphan')

		def to_dict(self):
			return {
				"id": self.id,
				"course_id": self.course_id,
				"course_name": self.course.name if self.course else None,
				"name": self.name,
				"start_time": self.start_time.isoformat() if self.start_time else None,
				"end_time": self.end_time.isoformat() if self.end_time else None,
				"duration_minutes": self.duration_minutes,
				"weight": float(self.weight) if self.weight else 0,
				"question_count": len(self.questions) if self.questions else 0
			}

	class Question(db.Model):
		__tablename__ = 'questions'
		id = db.Column(db.Integer, primary_key=True)
		test_id = db.Column(db.Integer, db.ForeignKey('tests.id'), nullable=False)
		question_text = db.Column(db.Text, nullable=False)
		option_a = db.Column(db.Text)
		option_b = db.Column(db.Text)
		option_c = db.Column(db.Text)
		option_d = db.Column(db.Text)
		correct_answer = db.Column(db.String(1))  # A, B, C, veya D

		def to_dict(self):
			return {
				"id": self.id,
				"test_id": self.test_id,
				"question_text": self.question_text,
				"option_a": self.option_a,
				"option_b": self.option_b,
				"option_c": self.option_c,
				"option_d": self.option_d,
				"correct_answer": self.correct_answer
			}

	class StudentTestScore(db.Model):
		__tablename__ = 'student_test_scores'
		id = db.Column(db.Integer, primary_key=True)
		student_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
		test_id = db.Column(db.Integer, db.ForeignKey('tests.id'), nullable=False)
		score = db.Column(db.Numeric(5, 2))
		start_time = db.Column(db.DateTime)
		end_time = db.Column(db.DateTime)

		student = db.relationship('User', foreign_keys=[student_id])
		test = db.relationship('Test', foreign_keys=[test_id])

		def to_dict(self):
			return {
				"id": self.id,
				"student_id": self.student_id,
				"student_name": self.student.full_name if self.student else None,
				"test_id": self.test_id,
				"test_name": self.test.name if self.test else None,
				"score": float(self.score) if self.score else 0,
				"start_time": self.start_time.isoformat() if self.start_time else None,
				"end_time": self.end_time.isoformat() if self.end_time else None
			}


	# Initialize DB (Flask 3+: no before_first_request)
	# Mevcut veritabanı ve tablolar kullanıldığı için create_all() devre dışı bırakıldı.
	# with app.app_context():
	# 	db.create_all()

	# Routes: UI
	@app.get("/")
	def index():
		return render_template("index.html")

	@app.get("/admin")
	def admin_page():
		return render_template("admin.html")

	@app.get("/instructor")
	def instructor_page():
		return render_template("instructor.html")

	@app.get("/student")
	def student_page():
		return render_template("student.html")

	@app.get("/department-head")
	def department_head_page():
		return render_template("department_head.html")

	@app.post("/api/auth/login")
	def login():
		data = request.get_json(silent=True) or {}
		username = (data.get("username") or "").strip()
		password = (data.get("password") or "")

		if not username or not password:
			return jsonify({"message": "Kullanıcı adı ve şifre zorunludur"}), 400

		user = (
			User.query.options(joinedload(User.role))
			.filter_by(username=username)
			.first()
		)

		# Şifre doğrulama: önce BCrypt hash kontrolü, değilse düz metin karşılaştırma
		valid_password = False
		if user:
			stored = user.password or ""
			try:
				if stored.startswith("$2"):
					# BCrypt hash formatı
					valid_password = bcrypt.verify(password, stored)
				else:
					valid_password = (stored == password)
			except Exception:
				valid_password = False

		if not user or not valid_password:
			return jsonify({"message": "Geçersiz kullanıcı adı veya şifre"}), 401

		# Başarılı giriş
		access_token = create_access_token(identity=str(user.id))
		resp = jsonify({"message": "Giriş başarılı", "user": user.to_dict()})
		set_access_cookies(resp, access_token)
		print(f"Login successful for user: {user.username}, Role: {user.role.name if user.role else 'None'}")
		print(f"Access token created: {access_token[:20]}...")
		return resp, 200

	@app.post("/api/auth/logout")
	def logout():
		resp = jsonify({"message": "Çıkış yapıldı."})
		unset_jwt_cookies(resp)
		return resp, 200

	@app.get("/api/auth/me")
	@jwt_required(optional=False)
	def me():
		try:
			uid = get_jwt_identity()
			print(f"JWT Identity: {uid}")
			user = db.session.get(User, int(uid))
			if not user:
				print(f"User not found for ID: {uid}")
				return jsonify({"message": "Kullanıcı bulunamadı"}), 404
			print(f"User found: {user.username}, Role: {user.role.name if user.role else 'None'}")
			return jsonify(user.to_dict()), 200
		except Exception as e:
			print(f"Error in /api/auth/me: {e}")
			return jsonify({"message": str(e)}), 500

	# ============= ADMIN ROUTES =============
	
	# Admin kontrolü için decorator
	def admin_required(fn):
		@wraps(fn)
		@jwt_required(optional=False)
		def wrapper(*args, **kwargs):
			uid = get_jwt_identity()
			user = db.session.get(User, int(uid))
			if not user or user.role_id != 1:  # 1 = Admin
				return jsonify({"message": "Yetkisiz erişim"}), 403
			return fn(*args, **kwargs)
		return wrapper

	# Tüm kullanıcıları listele
	@app.get("/api/admin/users")
	@admin_required
	def get_all_users():
		users = User.query.options(joinedload(User.role)).all()
		return jsonify([u.to_dict() for u in users]), 200

	# Kullanıcı ekle
	@app.post("/api/admin/users")
	@admin_required
	def create_user():
		data = request.get_json(silent=True) or {}
		username = (data.get("username") or "").strip()
		password = data.get("password") or ""
		role_id = data.get("role_id")
		full_name = (data.get("full_name") or "").strip()

		if not username or not password or not role_id:
			return jsonify({"message": "Kullanıcı adı, şifre ve rol zorunludur"}), 400

		# Kullanıcı adı kontrolü
		if User.query.filter_by(username=username).first():
			return jsonify({"message": "Bu kullanıcı adı zaten kullanılıyor"}), 400

		# Şifreyi bcrypt ile hash'le
		hashed_password = bcrypt.hash(password)

		new_user = User(
			username=username,
			password=hashed_password,
			role_id=role_id,
			full_name=full_name
		)
		db.session.add(new_user)
		db.session.commit()
		return jsonify(new_user.to_dict()), 201

	# Kullanıcı güncelle
	@app.put("/api/admin/users/<int:user_id>")
	@admin_required
	def update_user(user_id):
		user = db.session.get(User, user_id)
		if not user:
			return jsonify({"message": "Kullanıcı bulunamadı"}), 404

		data = request.get_json(silent=True) or {}
		if "username" in data:
			user.username = data["username"].strip()
		if "password" in data and data["password"]:
			# Şifreyi bcrypt ile hash'le
			user.password = bcrypt.hash(data["password"])
		if "role_id" in data:
			user.role_id = data["role_id"]
		if "full_name" in data:
			user.full_name = data["full_name"].strip()

		db.session.commit()
		return jsonify(user.to_dict()), 200

	# Kullanıcı sil
	@app.delete("/api/admin/users/<int:user_id>")
	@admin_required
	def delete_user(user_id):
		user = db.session.get(User, user_id)
		if not user:
			return jsonify({"message": "Kullanıcı bulunamadı"}), 404
		
		# Kullanıcının rolüne göre ilgili kayıtları sil
		if user.role_id == 4:  # Öğrenci
			# Öğrencinin sınav sonuçlarını sil
			StudentTestScore.query.filter_by(student_id=user_id).delete()
			# Öğrencinin ders kayıtlarını sil
			Enrollment.query.filter_by(student_id=user_id).delete()
		elif user.role_id == 3:  # Öğretim Üyesi
			# Öğretim üyesinin derslerini bul
			courses = Course.query.filter_by(instructor_id=user_id).all()
			for course in courses:
				# Her ders için testleri bul
				tests = Test.query.filter_by(course_id=course.id).all()
				for test in tests:
					# Test sorularını ve sınav sonuçlarını sil
					Question.query.filter_by(test_id=test.id).delete()
					StudentTestScore.query.filter_by(test_id=test.id).delete()
				# Testleri sil
				Test.query.filter_by(course_id=course.id).delete()
				# Ders kayıtlarını sil
				Enrollment.query.filter_by(course_id=course.id).delete()
			# Dersleri sil (instructor_id'yi NULL yap veya sil)
			Course.query.filter_by(instructor_id=user_id).delete()
		
		# Kullanıcıyı sil
		db.session.delete(user)
		db.session.commit()
		return jsonify({"message": "Kullanıcı ve ilgili tüm kayıtlar silindi"}), 200

	# Tüm dersleri listele
	@app.get("/api/admin/courses")
	@admin_required
	def get_all_courses():
		courses = Course.query.options(joinedload(Course.instructor)).all()
		return jsonify([c.to_dict() for c in courses]), 200

	# Ders oluştur
	@app.post("/api/admin/courses")
	@admin_required
	def create_course():
		data = request.get_json(silent=True) or {}
		name = (data.get("name") or "").strip()
		instructor_id = data.get("instructor_id")

		if not name:
			return jsonify({"message": "Ders adı zorunludur"}), 400

		new_course = Course(name=name, instructor_id=instructor_id)
		db.session.add(new_course)
		db.session.commit()
		return jsonify(new_course.to_dict()), 201

	# Ders güncelle
	@app.put("/api/admin/courses/<int:course_id>")
	@admin_required
	def update_course(course_id):
		course = db.session.get(Course, course_id)
		if not course:
			return jsonify({"message": "Ders bulunamadı"}), 404

		data = request.get_json(silent=True) or {}
		if "name" in data:
			course.name = data["name"].strip()
		if "instructor_id" in data:
			course.instructor_id = data["instructor_id"]

		db.session.commit()
		return jsonify(course.to_dict()), 200

	# Ders sil
	@app.delete("/api/admin/courses/<int:course_id>")
	@admin_required
	def delete_course(course_id):
		course = db.session.get(Course, course_id)
		if not course:
			return jsonify({"message": "Ders bulunamadı"}), 404
		
		db.session.delete(course)
		db.session.commit()
		return jsonify({"message": "Ders silindi"}), 200

	# Tüm kayıtları listele
	@app.get("/api/admin/enrollments")
	@admin_required
	def get_all_enrollments():
		enrollments = Enrollment.query.options(
			joinedload(Enrollment.student),
			joinedload(Enrollment.course)
		).all()
		return jsonify([e.to_dict() for e in enrollments]), 200

	# Öğrenci derse kaydet
	@app.post("/api/admin/enrollments")
	@admin_required
	def create_enrollment():
		data = request.get_json(silent=True) or {}
		student_id = data.get("student_id")
		course_id = data.get("course_id")

		if not student_id or not course_id:
			return jsonify({"message": "Öğrenci ve ders ID'leri zorunludur"}), 400

		# Daha önce kayıt var mı kontrol et
		existing = Enrollment.query.filter_by(
			student_id=student_id,
			course_id=course_id
		).first()
		if existing:
			return jsonify({"message": "Öğrenci zaten bu derse kayıtlı"}), 400

		new_enrollment = Enrollment(student_id=student_id, course_id=course_id)
		db.session.add(new_enrollment)
		db.session.commit()
		return jsonify(new_enrollment.to_dict()), 201

	# Kayıt sil
	@app.delete("/api/admin/enrollments/<int:enrollment_id>")
	@admin_required
	def delete_enrollment(enrollment_id):
		enrollment = db.session.get(Enrollment, enrollment_id)
		if not enrollment:
			return jsonify({"message": "Kayıt bulunamadı"}), 404
		
		db.session.delete(enrollment)
		db.session.commit()
		return jsonify({"message": "Kayıt silindi"}), 200

	# Rolleri listele
	@app.get("/api/admin/roles")
	@admin_required
	def get_roles():
		roles = Role.query.all()
		return jsonify([{"id": r.id, "name": r.name} for r in roles]), 200

	# ============= INSTRUCTOR ROUTES =============
	
	# Öğretim üyesi kontrolü için decorator
	def instructor_required(fn):
		@wraps(fn)
		@jwt_required(optional=False)
		def wrapper(*args, **kwargs):
			uid = get_jwt_identity()
			user = db.session.get(User, int(uid))
			if not user or user.role_id != 3:  # 3 = Öğretim Üyesi
				return jsonify({"message": "Yetkisiz erişim"}), 403
			return fn(*args, **kwargs)
		return wrapper

	# Öğretim üyesinin derslerini listele
	@app.get("/api/instructor/courses")
	@instructor_required
	def get_instructor_courses():
		uid = int(get_jwt_identity())
		courses = Course.query.filter_by(instructor_id=uid).all()
		return jsonify([c.to_dict() for c in courses]), 200

	# Belirli bir dersteki öğrencileri listele
	@app.get("/api/instructor/courses/<int:course_id>/students")
	@instructor_required
	def get_course_students(course_id):
		uid = int(get_jwt_identity())
		course = db.session.get(Course, course_id)
		if not course or course.instructor_id != uid:
			return jsonify({"message": "Yetkisiz erişim veya ders bulunamadı"}), 403

		enrollments = Enrollment.query.filter_by(course_id=course_id).options(
			joinedload(Enrollment.student)
		).all()
		students = [{"id": e.student_id, "full_name": e.student.full_name, "username": e.student.username} for e in enrollments]
		return jsonify(students), 200

	# Dersin tüm testlerini listele
	@app.get("/api/instructor/courses/<int:course_id>/tests")
	@instructor_required
	def get_course_tests(course_id):
		uid = int(get_jwt_identity())
		course = db.session.get(Course, course_id)
		if not course or course.instructor_id != uid:
			return jsonify({"message": "Yetkisiz erişim veya ders bulunamadı"}), 403

		tests = Test.query.filter_by(course_id=course_id).all()
		return jsonify([t.to_dict() for t in tests]), 200

	# Test oluştur
	@app.post("/api/instructor/courses/<int:course_id>/tests")
	@instructor_required
	def create_test(course_id):
		uid = int(get_jwt_identity())
		course = db.session.get(Course, course_id)
		if not course or course.instructor_id != uid:
			return jsonify({"message": "Yetkisiz erişim veya ders bulunamadı"}), 403

		data = request.get_json(silent=True) or {}
		name = (data.get("name") or "").strip()
		start_time = data.get("start_time")
		end_time = data.get("end_time")
		duration_minutes = data.get("duration_minutes", 10)
		weight = data.get("weight")

		if not name or not start_time or not end_time or weight is None:
			return jsonify({"message": "Tüm alanlar zorunludur"}), 400

		try:
			start_dt = datetime.fromisoformat(start_time.replace('Z', '+00:00'))
			end_dt = datetime.fromisoformat(end_time.replace('Z', '+00:00'))
		except:
			return jsonify({"message": "Geçersiz tarih formatı"}), 400

		new_test = Test(
			course_id=course_id,
			name=name,
			start_time=start_dt,
			end_time=end_dt,
			duration_minutes=duration_minutes,
			weight=weight
		)
		db.session.add(new_test)
		db.session.commit()
		return jsonify(new_test.to_dict()), 201

	# Test güncelle
	@app.put("/api/instructor/tests/<int:test_id>")
	@instructor_required
	def update_test(test_id):
		uid = int(get_jwt_identity())
		test = db.session.get(Test, test_id)
		if not test or test.course.instructor_id != uid:
			return jsonify({"message": "Yetkisiz erişim veya test bulunamadı"}), 403

		data = request.get_json(silent=True) or {}
		if "name" in data:
			test.name = data["name"].strip()
		if "start_time" in data:
			try:
				test.start_time = datetime.fromisoformat(data["start_time"].replace('Z', '+00:00'))
			except:
				return jsonify({"message": "Geçersiz başlangıç tarihi"}), 400
		if "end_time" in data:
			try:
				test.end_time = datetime.fromisoformat(data["end_time"].replace('Z', '+00:00'))
			except:
				return jsonify({"message": "Geçersiz bitiş tarihi"}), 400
		if "duration_minutes" in data:
			test.duration_minutes = data["duration_minutes"]
		if "weight" in data:
			test.weight = data["weight"]

		db.session.commit()
		return jsonify(test.to_dict()), 200

	# Test sil
	@app.delete("/api/instructor/tests/<int:test_id>")
	@instructor_required
	def delete_test(test_id):
		uid = int(get_jwt_identity())
		test = db.session.get(Test, test_id)
		if not test or test.course.instructor_id != uid:
			return jsonify({"message": "Yetkisiz erişim veya test bulunamadı"}), 403

		# Önce ilişkili kayıtları sil
		# 1. Öğrenci test skorlarını sil
		StudentTestScore.query.filter_by(test_id=test_id).delete()
		
		# 2. Test sorularını sil
		Question.query.filter_by(test_id=test_id).delete()
		
		# 3. Testi sil
		db.session.delete(test)
		db.session.commit()
		return jsonify({"message": "Test ve ilgili tüm kayıtlar silindi"}), 200

	# Testin sorularını listele
	@app.get("/api/instructor/tests/<int:test_id>/questions")
	@instructor_required
	def get_test_questions(test_id):
		uid = int(get_jwt_identity())
		test = db.session.get(Test, test_id)
		if not test or test.course.instructor_id != uid:
			return jsonify({"message": "Yetkisiz erişim veya test bulunamadı"}), 403

		questions = Question.query.filter_by(test_id=test_id).all()
		return jsonify([q.to_dict() for q in questions]), 200

	# Soru ekle
	@app.post("/api/instructor/tests/<int:test_id>/questions")
	@instructor_required
	def create_question(test_id):
		uid = int(get_jwt_identity())
		test = db.session.get(Test, test_id)
		if not test or test.course.instructor_id != uid:
			return jsonify({"message": "Yetkisiz erişim veya test bulunamadı"}), 403

		data = request.get_json(silent=True) or {}
		question_text = (data.get("question_text") or "").strip()
		option_a = (data.get("option_a") or "").strip()
		option_b = (data.get("option_b") or "").strip()
		option_c = (data.get("option_c") or "").strip()
		option_d = (data.get("option_d") or "").strip()
		correct_answer = (data.get("correct_answer") or "").strip().upper()

		if not question_text or not option_a or not option_b or not option_c or not option_d or not correct_answer:
			return jsonify({"message": "Tüm alanlar zorunludur"}), 400

		if correct_answer not in ['A', 'B', 'C', 'D']:
			return jsonify({"message": "Doğru cevap A, B, C veya D olmalıdır"}), 400

		new_question = Question(
			test_id=test_id,
			question_text=question_text,
			option_a=option_a,
			option_b=option_b,
			option_c=option_c,
			option_d=option_d,
			correct_answer=correct_answer
		)
		db.session.add(new_question)
		db.session.commit()
		return jsonify(new_question.to_dict()), 201

	# Soru sil
	@app.delete("/api/instructor/questions/<int:question_id>")
	@instructor_required
	def delete_question(question_id):
		uid = int(get_jwt_identity())
		question = Question.query.options(
			joinedload(Question.test).joinedload(Test.course)
		).get(question_id)
		if not question or question.test.course.instructor_id != uid:
			return jsonify({"message": "Yetkisiz erişim veya soru bulunamadı"}), 403

		db.session.delete(question)
		db.session.commit()
		return jsonify({"message": "Soru silindi"}), 200

	# Test sonuçlarını görüntüle
	@app.get("/api/instructor/tests/<int:test_id>/results")
	@instructor_required
	def get_test_results(test_id):
		uid = int(get_jwt_identity())
		test = db.session.get(Test, test_id)
		if not test or test.course.instructor_id != uid:
			return jsonify({"message": "Yetkisiz erişim veya test bulunamadı"}), 403

		scores = StudentTestScore.query.filter_by(test_id=test_id).options(
			joinedload(StudentTestScore.student)
		).all()
		return jsonify([s.to_dict() for s in scores]), 200

	# Dersin tüm öğrenci ortalamalarını görüntüle
	@app.get("/api/instructor/courses/<int:course_id>/averages")
	@instructor_required
	def get_course_averages(course_id):
		uid = int(get_jwt_identity())
		course = db.session.get(Course, course_id)
		if not course or course.instructor_id != uid:
			return jsonify({"message": "Yetkisiz erişim veya ders bulunamadı"}), 403

		# Dersteki tüm testleri al
		tests = Test.query.filter_by(course_id=course_id).all()
		test_ids = [t.id for t in tests]

		# Dersteki tüm öğrencileri al
		enrollments = Enrollment.query.filter_by(course_id=course_id).options(
			joinedload(Enrollment.student)
		).all()

		results = []
		for enrollment in enrollments:
			student = enrollment.student
			# Öğrencinin bu dersteki tüm sınav sonuçlarını al
			scores = StudentTestScore.query.filter(
				StudentTestScore.student_id == student.id,
				StudentTestScore.test_id.in_(test_ids)
			).options(joinedload(StudentTestScore.test)).all()

			# Ağırlıklı ortalama hesapla
			total_weighted_score = 0
			total_weight = 0
			score_details = []

			for score in scores:
				test = score.test
				weighted_score = float(score.score or 0) * float(test.weight or 0) / 100
				total_weighted_score += weighted_score
				total_weight += float(test.weight or 0)
				score_details.append({
					"test_name": test.name,
					"score": float(score.score or 0),
					"weight": float(test.weight or 0)
				})

			average = total_weighted_score if total_weight > 0 else 0

			results.append({
				"student_id": student.id,
				"student_name": student.full_name,
				"average": int(round(average)),
				"total_weight": total_weight,
				"scores": score_details
			})

		return jsonify(results), 200

	# ============= STUDENT ROUTES =============
	
	# Öğrenci kontrolü için decorator
	def student_required(fn):
		@wraps(fn)
		@jwt_required(optional=False)
		def wrapper(*args, **kwargs):
			uid = get_jwt_identity()
			user = db.session.get(User, int(uid))
			if not user or user.role_id != 4:  # 4 = Öğrenci
				return jsonify({"message": "Yetkisiz erişim"}), 403
			return fn(*args, **kwargs)
		return wrapper

	# Öğrencinin kayıtlı olduğu dersleri listele
	@app.get("/api/student/courses")
	@student_required
	def get_student_courses():
		uid = int(get_jwt_identity())
		enrollments = Enrollment.query.filter_by(student_id=uid).options(
			joinedload(Enrollment.course).joinedload(Course.instructor)
		).all()
		
		courses = []
		for enrollment in enrollments:
			course_data = enrollment.course.to_dict()
			
			# Bu ders için öğrencinin ağırlıklı ortalamasını hesapla
			course_tests = Test.query.filter_by(course_id=enrollment.course_id).all()
			test_ids = [t.id for t in course_tests]
			
			if test_ids:
				# Bu öğrencinin bu dersteki tüm sınav sonuçları
				student_course_scores = StudentTestScore.query.filter(
					StudentTestScore.student_id == uid,
					StudentTestScore.test_id.in_(test_ids)
				).options(joinedload(StudentTestScore.test)).all()
				
				# Ağırlıklı ortalama hesapla
				total_weighted_score = 0
				total_weight = 0
				
				for s in student_course_scores:
					if s.test:
						weighted_score = float(s.score or 0) * float(s.test.weight or 0) / 100
						total_weighted_score += weighted_score
						total_weight += float(s.test.weight or 0)
				
				course_data['average'] = round(total_weighted_score, 2) if total_weight > 0 else None
			else:
				course_data['average'] = None
			
			courses.append(course_data)
		
		return jsonify(courses), 200

	# Öğrencinin TÜM derslerindeki TÜM testleri listele
	@app.get("/api/student/tests/all")
	@student_required
	def get_all_student_tests():
		uid = int(get_jwt_identity())
		
		# Öğrencinin kayıtlı olduğu tüm dersleri al
		enrollments = Enrollment.query.filter_by(student_id=uid).all()
		course_ids = [e.course_id for e in enrollments]
		
		if not course_ids:
			return jsonify([]), 200
		
		# Bu derslere ait tüm testleri al
		tests = Test.query.filter(Test.course_id.in_(course_ids)).options(
			joinedload(Test.course)
		).all()
		
		test_list = []
		now = datetime.now()
		
		for test in tests:
			test_data = test.to_dict()
			test_data["course_name"] = test.course.name
			test_data["instructor_name"] = test.course.instructor.full_name if test.course.instructor else "Bilinmiyor"
			
			# Öğrenci bu teste katıldı mı?
			score = StudentTestScore.query.filter_by(
				student_id=uid,
				test_id=test.id
			).first()
			
			test_data["has_taken"] = score is not None
			test_data["student_score"] = float(score.score) if score and score.score else None
			test_data["is_active"] = test.start_time <= now <= test.end_time
			test_data["is_upcoming"] = now < test.start_time
			test_data["is_finished"] = now > test.end_time
			
			test_list.append(test_data)
		
		# Testleri tarihe göre sırala (en yeni en başta)
		test_list.sort(key=lambda x: x["start_time"], reverse=True)
		
		return jsonify(test_list), 200

	# Dersin testlerini listele (öğrenci görünümü)
	@app.get("/api/student/courses/<int:course_id>/tests")
	@student_required
	def get_student_course_tests(course_id):
		uid = int(get_jwt_identity())
		
		# Öğrencinin bu derse kayıtlı olup olmadığını kontrol et
		enrollment = Enrollment.query.filter_by(student_id=uid, course_id=course_id).first()
		if not enrollment:
			return jsonify({"message": "Bu derse kayıtlı değilsiniz"}), 403

		tests = Test.query.filter_by(course_id=course_id).all()
		
		# Her test için öğrencinin durumunu ekle
		test_list = []
		now = datetime.now()
		
		for test in tests:
			test_data = test.to_dict()
			
			# Öğrenci bu teste katıldı mı?
			score = StudentTestScore.query.filter_by(
				student_id=uid,
				test_id=test.id
			).first()
			
			test_data["has_taken"] = score is not None
			test_data["student_score"] = float(score.score) if score and score.score else None
			test_data["is_active"] = test.start_time <= now <= test.end_time
			test_data["is_upcoming"] = now < test.start_time
			test_data["is_finished"] = now > test.end_time
			
			test_list.append(test_data)
		
		return jsonify(test_list), 200

	# Test başlat (öğrenci için)
	@app.post("/api/student/tests/<int:test_id>/start")
	@student_required
	def start_test(test_id):
		uid = int(get_jwt_identity())
		
		test = db.session.get(Test, test_id)
		if not test:
			return jsonify({"message": "Test bulunamadı"}), 404

		# Öğrencinin bu derse kayıtlı olup olmadığını kontrol et
		enrollment = Enrollment.query.filter_by(
			student_id=uid,
			course_id=test.course_id
		).first()
		if not enrollment:
			return jsonify({"message": "Bu derse kayıtlı değilsiniz"}), 403

		# Test aktif mi kontrol et
		now = datetime.now()
		if now < test.start_time:
			return jsonify({"message": "Test henüz başlamamış"}), 400
		if now > test.end_time:
			return jsonify({"message": "Test süresi dolmuş"}), 400

		# Öğrenci daha önce teste katıldı mı?
		existing_score = StudentTestScore.query.filter_by(
			student_id=uid,
			test_id=test_id
		).first()
		
		if existing_score:
			return jsonify({"message": "Bu teste zaten katıldınız"}), 400

		# Testin sorularını al ve rastgele sırala
		questions = Question.query.filter_by(test_id=test_id).all()
		
		if len(questions) < 5:
			return jsonify({"message": "Bu test henüz yeterli soru içermiyor"}), 400

		# Soruları karıştır
		random.shuffle(questions)
		
		# Soru verilerini hazırla (doğru cevabı gösterme!)
		question_data = []
		for q in questions:
			question_data.append({
				"id": q.id,
				"question_text": q.question_text,
				"option_a": q.option_a,
				"option_b": q.option_b,
				"option_c": q.option_c,
				"option_d": q.option_d
				# correct_answer gönderilmiyor!
			})

		# Test kaydını oluştur
		new_score = StudentTestScore(
			student_id=uid,
			test_id=test_id,
			start_time=now,
			score=0  # Başlangıçta 0
		)
		db.session.add(new_score)
		db.session.commit()

		return jsonify({
			"test": test.to_dict(),
			"questions": question_data,
			"duration_minutes": test.duration_minutes,
			"start_time": now.isoformat()
		}), 200

	# Test bitir ve cevapları kaydet
	@app.post("/api/student/tests/<int:test_id>/submit")
	@student_required
	def submit_test(test_id):
		uid = int(get_jwt_identity())
		
		data = request.get_json(silent=True) or {}
		answers = data.get("answers", {})  # {question_id: answer, ...}

		test = db.session.get(Test, test_id)
		if not test:
			return jsonify({"message": "Test bulunamadı"}), 404

		# Öğrencinin test kaydını bul
		score_record = StudentTestScore.query.filter_by(
			student_id=uid,
			test_id=test_id
		).first()

		if not score_record:
			return jsonify({"message": "Test başlatılmamış"}), 400

		if score_record.end_time:
			return jsonify({"message": "Test zaten tamamlanmış"}), 400

		# Cevapları kontrol et ve puan hesapla
		questions = Question.query.filter_by(test_id=test_id).all()
		total_questions = len(questions)
		correct_count = 0

		for question in questions:
			student_answer = answers.get(str(question.id), "").strip().upper()
			if student_answer == question.correct_answer:
				correct_count += 1

		# Puanı hesapla (100 üzerinden)
		score = (correct_count / total_questions * 100) if total_questions > 0 else 0

		# Kaydı güncelle
		score_record.score = score
		score_record.end_time = datetime.now()
		db.session.commit()

		# Test ortalamasını hesapla
		all_scores = StudentTestScore.query.filter_by(test_id=test_id).all()
		test_average = sum(float(s.score or 0) for s in all_scores) / len(all_scores) if all_scores else 0

		return jsonify({
			"score": round(score, 2),
			"correct_count": correct_count,
			"total_questions": total_questions,
			"test_average": round(test_average, 2),
			"message": "Test başarıyla tamamlandı"
		}), 200

	# Test sonuçlarını görüntüle (öğrenci için)
	@app.get("/api/student/tests/<int:test_id>/result")
	@student_required
	def get_student_test_result(test_id):
		uid = int(get_jwt_identity())
		
		score_record = StudentTestScore.query.filter_by(
			student_id=uid,
			test_id=test_id
		).options(joinedload(StudentTestScore.test)).first()

		if not score_record:
			return jsonify({"message": "Bu teste henüz katılmadınız"}), 404

		# Test ortalamasını hesapla
		all_scores = StudentTestScore.query.filter_by(test_id=test_id).all()
		test_average = sum(float(s.score or 0) for s in all_scores) / len(all_scores) if all_scores else 0

		return jsonify({
			"student_score": float(score_record.score or 0),
			"test_average": round(test_average, 2),
			"test_name": score_record.test.name if score_record.test else "",
			"start_time": score_record.start_time.isoformat() if score_record.start_time else None,
			"end_time": score_record.end_time.isoformat() if score_record.end_time else None
		}), 200

	# Öğrencinin tüm sınav sonuçlarını listele
	@app.get("/api/student/results")
	@student_required
	def get_all_student_results():
		uid = int(get_jwt_identity())
		
		scores = StudentTestScore.query.filter_by(student_id=uid).options(
			joinedload(StudentTestScore.test).joinedload(Test.course)
		).all()

		results = []
		for score in scores:
			if score.test and score.test.course:
				results.append({
					"test_id": score.test_id,
					"test_name": score.test.name,
					"course_id": score.test.course_id,
					"course_name": score.test.course.name,
					"score": float(score.score or 0),
					"weight": float(score.test.weight or 0),
					"date": score.end_time.isoformat() if score.end_time else None
				})

		return jsonify(results), 200

	# ============= DEPARTMENT HEAD ROUTES =============
	
	# Bölüm başkanı kontrolü için decorator
	def department_head_required(fn):
		@wraps(fn)
		@jwt_required(optional=False)
		def wrapper(*args, **kwargs):
			uid = get_jwt_identity()
			user = db.session.get(User, int(uid))
			if not user or user.role_id != 2:  # 2 = Bölüm Başkanı
				return jsonify({"message": "Yetkisiz erişim"}), 403
			return fn(*args, **kwargs)
		return wrapper

	# Bölüm başkanı dashboard verisi
	@app.get("/api/department-head/dashboard")
	@department_head_required
	def get_department_head_dashboard():
		try:
			# Dersleri al
			courses = Course.query.options(joinedload(Course.instructor)).all()
			courses_list = []
			for course in courses:
				student_count = Enrollment.query.filter_by(course_id=course.id).count()
				course_data = course.to_dict()
				course_data['student_count'] = student_count
				courses_list.append(course_data)
			
			# Öğrencileri al ve sınıf ortalamasını hesapla
			students = User.query.filter_by(role_id=4).all()
			students_list = []
			overall_class_average = 0
			student_count_with_scores = 0
			
			for student in students:
				# Öğrencinin tüm derslerinden ağırlıklı ortalama hesapla
				enrollments = Enrollment.query.filter_by(student_id=student.id).all()
				course_ids = [e.course_id for e in enrollments]
				
				total_weighted_average = 0
				course_count_with_scores = 0
				
				for course_id in course_ids:
					# Bu dersteki tüm testleri al
					tests = Test.query.filter_by(course_id=course_id).all()
					test_ids = [t.id for t in tests]
					
					if not test_ids:
						continue
					
					# Bu öğrencinin bu dersteki tüm sınav sonuçları
					scores = StudentTestScore.query.filter(
						StudentTestScore.student_id == student.id,
						StudentTestScore.test_id.in_(test_ids)
					).options(joinedload(StudentTestScore.test)).all()
					
					if not scores:
						continue
					
					# Ağırlıklı ortalama hesapla
					total_weighted_score = 0
					total_weight = 0
					
					for score in scores:
						test = score.test
						weighted_score = float(score.score or 0) * float(test.weight or 0) / 100
						total_weighted_score += weighted_score
						total_weight += float(test.weight or 0)
					
					if total_weight > 0:
						course_average = total_weighted_score
						total_weighted_average += course_average
						course_count_with_scores += 1
				
				student_data = student.to_dict()
				if course_count_with_scores > 0:
					avg = total_weighted_average / course_count_with_scores
					student_data['overall_average'] = float(avg)
					overall_class_average += avg
					student_count_with_scores += 1
				else:
					student_data['overall_average'] = None
				
				students_list.append(student_data)
			
			# Sınıf ortalamasını hesapla (tüm öğrencilerin genel ortalaması)
			if student_count_with_scores > 0:
				overall_class_average = overall_class_average / student_count_with_scores
			else:
				overall_class_average = 0
			
			# İstatistikler için basit veriler
			total_courses = len(courses_list)
			total_students = len(students_list)
			total_instructors = User.query.filter_by(role_id=3).count()
			total_tests = Test.query.count()
			
			# Ders ortalamalarını hesapla (ağırlıklı)
			course_averages_list = []
			for course in courses:
				tests = Test.query.filter_by(course_id=course.id).all()
				test_ids = [t.id for t in tests]
				
				if not test_ids:
					continue
				
				# Dersteki tüm sınav sonuçları
				all_scores = StudentTestScore.query.filter(
					StudentTestScore.test_id.in_(test_ids)
				).options(joinedload(StudentTestScore.test)).all()
				
				# Öğrenci bazında ağırlıklı ortalama hesapla
				student_averages = {}
				for score in all_scores:
					if score.student_id not in student_averages:
						student_averages[score.student_id] = {"total": 0, "weight": 0}
					
					if score.test:
						weighted = float(score.score or 0) * float(score.test.weight or 0) / 100
						student_averages[score.student_id]["total"] += weighted
						student_averages[score.student_id]["weight"] += float(score.test.weight or 0)
				
				# Sınıf ortalaması
				class_averages = [s["total"] for s in student_averages.values() if s["weight"] > 0]
				class_average = sum(class_averages) / len(class_averages) if class_averages else 0
				
				course_averages_list.append({
					'course_id': course.id,
					'course_name': course.name,
					'instructor_name': course.instructor.full_name if course.instructor else 'Atanmamış',
					'average': round(class_average, 2),
					'student_count': Enrollment.query.filter_by(course_id=course.id).count()
				})
		
			return jsonify({
				"stats": {
					"total_courses": total_courses,
					"total_students": total_students,
					"total_instructors": total_instructors,
					"total_tests": total_tests,
					"class_average": float(overall_class_average)
				},
				"courses": courses_list,
				"students": students_list,
				"course_averages": course_averages_list
			}), 200
		except Exception as e:
			print(f"Dashboard error: {str(e)}")
			return jsonify({"message": "Dashboard verileri alınamadı", "error": str(e)}), 500

	# Tüm dersleri listele
	@app.get("/api/department-head/courses")
	@department_head_required
	def get_all_courses_for_head():
		courses = Course.query.options(joinedload(Course.instructor)).all()
		course_list = []
		
		for course in courses:
			# Dersteki öğrenci sayısını hesapla
			student_count = Enrollment.query.filter_by(course_id=course.id).count()
			
			# Dersteki test sayısını hesapla
			test_count = Test.query.filter_by(course_id=course.id).count()
			
			course_data = course.to_dict()
			course_data["student_count"] = student_count
			course_data["test_count"] = test_count
			course_list.append(course_data)
		
		return jsonify(course_list), 200

	# Tüm öğrencileri listele (bölüm başkanı için)
	@app.get("/api/department-head/students")
	@department_head_required
	def get_all_students_for_head():
		students = User.query.filter_by(role_id=4).all()  # 4 = Öğrenci
		
		student_list = []
		for student in students:
			# Öğrencinin aldığı ders sayısı
			course_count = Enrollment.query.filter_by(student_id=student.id).count()
			
			# Öğrencinin tamamladığı test sayısı
			completed_tests = StudentTestScore.query.filter_by(student_id=student.id).count()
			
			# Öğrencinin genel ortalaması
			scores = StudentTestScore.query.filter_by(student_id=student.id).options(
				joinedload(StudentTestScore.test)
			).all()
			
			total_weighted_score = 0
			total_weight = 0
			for score in scores:
				if score.test:
					weighted = float(score.score or 0) * float(score.test.weight or 0) / 100
					total_weighted_score += weighted
					total_weight += float(score.test.weight or 0)
			
			overall_average = total_weighted_score if total_weight > 0 else 0
			
			student_list.append({
				"id": student.id,
				"username": student.username,
				"full_name": student.full_name,
				"course_count": course_count,
				"completed_tests": completed_tests,
				"overall_average": round(overall_average, 2)
			})
		
		return jsonify(student_list), 200

	# Belirli bir dersin detaylarını ve ortalamalarını görüntüle
	@app.get("/api/department-head/courses/<int:course_id>/details")
	@department_head_required
	def get_course_details_for_head(course_id):
		course = db.session.get(Course, course_id)
		if not course:
			return jsonify({"message": "Ders bulunamadı"}), 404

		# Dersteki öğrenciler
		enrollments = Enrollment.query.filter_by(course_id=course_id).options(
			joinedload(Enrollment.student)
		).all()
		
		students = []
		for enrollment in enrollments:
			students.append({
				"id": enrollment.student.id,
				"full_name": enrollment.student.full_name,
				"username": enrollment.student.username
			})

		# Dersteki testler
		tests = Test.query.filter_by(course_id=course_id).all()
		test_list = []
		
		for test in tests:
			# Test ortalamasını hesapla
			test_scores = StudentTestScore.query.filter_by(test_id=test.id).all()
			test_avg = sum(float(s.score or 0) for s in test_scores) / len(test_scores) if test_scores else 0
			
			test_data = test.to_dict()
			test_data["average"] = round(test_avg, 2)
			test_data["participant_count"] = len(test_scores)
			test_list.append(test_data)

		# Ders ortalamasını hesapla
		test_ids = [t.id for t in tests]
		all_scores = StudentTestScore.query.filter(
			StudentTestScore.test_id.in_(test_ids)
		).options(joinedload(StudentTestScore.test)).all() if test_ids else []

		# Öğrenci bazında ağırlıklı ortalama
		student_averages = {}
		for score in all_scores:
			if score.student_id not in student_averages:
				student_averages[score.student_id] = {"total": 0, "weight": 0}
			
			if score.test:
				weighted = float(score.score or 0) * float(score.test.weight or 0) / 100
				student_averages[score.student_id]["total"] += weighted
				student_averages[score.student_id]["weight"] += float(score.test.weight or 0)

		# Sınıf ortalaması
		class_averages = [s["total"] for s in student_averages.values() if s["weight"] > 0]
		class_average = sum(class_averages) / len(class_averages) if class_averages else 0

		return jsonify({
			"course": course.to_dict(),
			"students": students,
			"tests": test_list,
			"class_average": round(class_average, 2),
			"total_students": len(students),
			"total_tests": len(tests)
		}), 200

	# Tüm derslerin ortalamalarını görüntüle
	@app.get("/api/department-head/course-averages")
	@department_head_required
	def get_all_course_averages():
		courses = Course.query.options(joinedload(Course.instructor)).all()
		
		result = []
		for course in courses:
			# Dersteki tüm testleri al
			tests = Test.query.filter_by(course_id=course.id).all()
			test_ids = [t.id for t in tests]
			
			if not test_ids:
				result.append({
					"course_id": course.id,
					"course_name": course.name,
					"instructor_name": course.instructor.full_name if course.instructor else None,
					"average": 0,
					"student_count": Enrollment.query.filter_by(course_id=course.id).count(),
					"test_count": 0
				})
				continue

			# Dersteki tüm sınav sonuçları
			all_scores = StudentTestScore.query.filter(
				StudentTestScore.test_id.in_(test_ids)
			).options(joinedload(StudentTestScore.test)).all()

			# Öğrenci bazında ağırlıklı ortalama hesapla
			student_averages = {}
			for score in all_scores:
				if score.student_id not in student_averages:
					student_averages[score.student_id] = {"total": 0, "weight": 0}
				
				if score.test:
					weighted = float(score.score or 0) * float(score.test.weight or 0) / 100
					student_averages[score.student_id]["total"] += weighted
					student_averages[score.student_id]["weight"] += float(score.test.weight or 0)

			# Sınıf ortalaması
			class_averages = [s["total"] for s in student_averages.values() if s["weight"] > 0]
			class_average = sum(class_averages) / len(class_averages) if class_averages else 0

			result.append({
				"course_id": course.id,
				"course_name": course.name,
				"instructor_name": course.instructor.full_name if course.instructor else None,
				"average": round(class_average, 2),
				"student_count": Enrollment.query.filter_by(course_id=course.id).count(),
				"test_count": len(tests)
			})
		
		return jsonify(result), 200

	# Genel istatistikler
	@app.get("/api/department-head/statistics")
	@department_head_required
	def get_department_statistics():
		total_courses = Course.query.count()
		total_students = User.query.filter_by(role_id=4).count()
		total_instructors = User.query.filter_by(role_id=3).count()
		total_tests = Test.query.count()
		total_enrollments = Enrollment.query.count()
		
		# Tamamlanmış test sayısı
		completed_tests = StudentTestScore.query.filter(
			StudentTestScore.end_time.isnot(None)
		).count()

		# Genel sistem ortalaması
		all_scores = StudentTestScore.query.options(
			joinedload(StudentTestScore.test)
		).all()
		
		student_totals = {}
		for score in all_scores:
			if score.student_id not in student_totals:
				student_totals[score.student_id] = {"total": 0, "weight": 0}
			
			if score.test:
				weighted = float(score.score or 0) * float(score.test.weight or 0) / 100
				student_totals[score.student_id]["total"] += weighted
				student_totals[score.student_id]["weight"] += float(score.test.weight or 0)

		system_averages = [s["total"] for s in student_totals.values() if s["weight"] > 0]
		system_average = sum(system_averages) / len(system_averages) if system_averages else 0

		return jsonify({
			"total_courses": total_courses,
			"total_students": total_students,
			"total_instructors": total_instructors,
			"total_tests": total_tests,
			"total_enrollments": total_enrollments,
			"completed_tests": completed_tests,
			"system_average": round(system_average, 2)
		}), 200

	# Health check
	@app.get("/api/health")
	def health():
		return jsonify({"status": "ok"})

	return app


app = create_app()

if __name__ == "__main__":
	port = int(os.getenv("PORT", "5000"))
	app.run(host="0.0.0.0", port=port, debug=True)

