function AdminDashboard() {
  const [currentUser, setCurrentUser] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [activeTab, setActiveTab] = React.useState("users");

  // State for data
  const [users, setUsers] = React.useState([]);
  const [courses, setCourses] = React.useState([]);
  const [enrollments, setEnrollments] = React.useState([]);
  const [roles, setRoles] = React.useState([]);

  // Pagination states
  const [currentPageUsers, setCurrentPageUsers] = React.useState(1);
  const [currentPageCourses, setCurrentPageCourses] = React.useState(1);
  const [currentPageEnrollments, setCurrentPageEnrollments] = React.useState(1);
  
  // Pagination for each user role
  const [currentPageDepartmentHeads, setCurrentPageDepartmentHeads] = React.useState(1);
  const [currentPageInstructors, setCurrentPageInstructors] = React.useState(1);
  const [currentPageStudents, setCurrentPageStudents] = React.useState(1);
  const itemsPerPage = 5;

  // Search states per role
  const [searchDeptHeads, setSearchDeptHeads] = React.useState("");
  const [searchInstructors, setSearchInstructors] = React.useState("");
  const [searchStudents, setSearchStudents] = React.useState("");

  // Form states
  const [showUserForm, setShowUserForm] = React.useState(false);
  const [showCourseForm, setShowCourseForm] = React.useState(false);
  const [showEnrollmentForm, setShowEnrollmentForm] = React.useState(false);
  const [editingUser, setEditingUser] = React.useState(null);
  const [editingCourse, setEditingCourse] = React.useState(null);

  const [message, setMessage] = React.useState(null);

  // Check authentication
  React.useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then(res => {
        if (!res.ok) {
          throw new Error("Not authenticated");
        }
        return res.json();
      })
      .then(data => {
        if (data.role !== "Admin") {
          alert("Bu sayfaya erişim yetkiniz yok!");
          window.location.href = "/";
          return;
        }
        setCurrentUser(data);
        setLoading(false);
        loadAllData();
      })
      .catch((err) => {
        console.error("Auth error:", err);
        window.location.href = "/";
      });
  }, []);

  const loadAllData = async () => {
    try {
      const [usersRes, coursesRes, enrollmentsRes, rolesRes] = await Promise.all([
        fetch("/api/admin/users", { credentials: "include" }),
        fetch("/api/admin/courses", { credentials: "include" }),
        fetch("/api/admin/enrollments", { credentials: "include" }),
        fetch("/api/admin/roles", { credentials: "include" })
      ]);

      if (usersRes.ok) setUsers(await usersRes.json());
      if (coursesRes.ok) setCourses(await coursesRes.json());
      if (enrollmentsRes.ok) setEnrollments(await enrollmentsRes.json());
      if (rolesRes.ok) setRoles(await rolesRes.json());
    } catch (err) {
      showMessage("error", "Veri yüklenirken hata oluştu");
    }
  };

  const showMessage = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    window.location.href = "/";
  };

  // ============= USER OPERATIONS =============
  const handleSaveUser = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
      username: formData.get("username"),
      password: formData.get("password"),
      full_name: formData.get("full_name"),
      role_id: parseInt(formData.get("role_id"))
    };

    try {
      const url = editingUser 
        ? `/api/admin/users/${editingUser.id}`
        : "/api/admin/users";
      const method = editingUser ? "PUT" : "POST";
      
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data)
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.message);

      showMessage("success", editingUser ? "Kullanıcı güncellendi" : "Kullanıcı eklendi");
      setShowUserForm(false);
      setEditingUser(null);
      loadAllData();
    } catch (err) {
      showMessage("error", err.message);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!confirm("Bu kullanıcıyı silmek istediğinizden emin misiniz?")) return;

    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "DELETE",
        credentials: "include"
      });

      if (!res.ok) throw new Error("Silme başarısız");
      showMessage("success", "Kullanıcı silindi");
      loadAllData();
    } catch (err) {
      showMessage("error", err.message);
    }
  };

  // ============= COURSE OPERATIONS =============
  const handleSaveCourse = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
      name: formData.get("name"),
      instructor_id: formData.get("instructor_id") ? parseInt(formData.get("instructor_id")) : null
    };

    try {
      const url = editingCourse 
        ? `/api/admin/courses/${editingCourse.id}`
        : "/api/admin/courses";
      const method = editingCourse ? "PUT" : "POST";
      
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data)
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.message);

      showMessage("success", editingCourse ? "Ders güncellendi" : "Ders eklendi");
      setShowCourseForm(false);
      setEditingCourse(null);
      loadAllData();
    } catch (err) {
      showMessage("error", err.message);
    }
  };

  const handleDeleteCourse = async (courseId) => {
    if (!confirm("Bu dersi silmek istediğinizden emin misiniz?")) return;

    try {
      const res = await fetch(`/api/admin/courses/${courseId}`, {
        method: "DELETE",
        credentials: "include"
      });

      if (!res.ok) throw new Error("Silme başarısız");
      showMessage("success", "Ders silindi");
      loadAllData();
    } catch (err) {
      showMessage("error", err.message);
    }
  };

  // ============= ENROLLMENT OPERATIONS =============
  const handleSaveEnrollment = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
      student_id: parseInt(formData.get("student_id")),
      course_id: parseInt(formData.get("course_id"))
    };

    try {
      const res = await fetch("/api/admin/enrollments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data)
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.message);

      showMessage("success", "Öğrenci derse kaydedildi");
      setShowEnrollmentForm(false);
      loadAllData();
    } catch (err) {
      showMessage("error", err.message);
    }
  };

  const handleDeleteEnrollment = async (enrollmentId) => {
    if (!confirm("Bu kaydı silmek istediğinizden emin misiniz?")) return;

    try {
      const res = await fetch(`/api/admin/enrollments/${enrollmentId}`, {
        method: "DELETE",
        credentials: "include"
      });

      if (!res.ok) throw new Error("Silme başarısız");
      showMessage("success", "Kayıt silindi");
      loadAllData();
    } catch (err) {
      showMessage("error", err.message);
    }
  };

  if (loading) {
    return React.createElement("div", { className: "loading" }, "Yükleniyor...");
  }

  const renderHeader = () => {
    return React.createElement("header", { className: "dashboard-header" },
      React.createElement("h1", null, "ADMİN PANELİ"),
      React.createElement("div", { className: "user-info" },
        React.createElement("span", null, `Hoş geldiniz, ${currentUser.full_name}`),
        React.createElement("button", { onClick: handleLogout, className: "btn btn-secondary" }, "Çıkış Yap")
      )
    );
  };

  const renderMessage = () => {
    return message && React.createElement("div", { className: `message ${message.type}` }, message.text);
  };

  const renderTabs = () => {
    return React.createElement("div", { className: "tabs" },
      React.createElement("button", { 
        className: activeTab === "users" ? "active" : "", 
        onClick: () => setActiveTab("users") 
      }, `Kullanıcılar (${users.length})`),
      React.createElement("button", { 
        className: activeTab === "courses" ? "active" : "", 
        onClick: () => setActiveTab("courses") 
      }, `Dersler (${courses.length})`),
      React.createElement("button", { 
        className: activeTab === "enrollments" ? "active" : "", 
        onClick: () => setActiveTab("enrollments") 
      }, `Ders Kayıtları (${enrollments.length})`)
    );
  };

  const instructors = users.filter(u => u.role === "Öğretim Üyesi");
  const students = users.filter(u => u.role === "Öğrenci");

  // Pagination helper
  const paginate = (items, currentPage) => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return items.slice(startIndex, endIndex);
  };

  const renderPagination = (totalItems, currentPage, setCurrentPage) => {
    const totalPages = Math.ceil(totalItems / itemsPerPage);
    if (totalPages <= 1) return null;

    const pages = [];
    const maxVisible = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let endPage = Math.min(totalPages, startPage + maxVisible - 1);

    if (endPage - startPage < maxVisible - 1) {
      startPage = Math.max(1, endPage - maxVisible + 1);
    }

    return React.createElement("div", { className: "pagination" },
      React.createElement("button", {
        onClick: () => setCurrentPage(1),
        disabled: currentPage === 1
      }, "İlk"),
      React.createElement("button", {
        onClick: () => setCurrentPage(currentPage - 1),
        disabled: currentPage === 1
      }, "←"),
      React.createElement("span", { className: "pagination-info" },
        `${(currentPage - 1) * itemsPerPage + 1}-${Math.min(currentPage * itemsPerPage, totalItems)} / ${totalItems}`
      ),
      ...Array.from({ length: endPage - startPage + 1 }, (_, i) => startPage + i).map(page =>
        React.createElement("button", {
          key: page,
          onClick: () => setCurrentPage(page),
          className: currentPage === page ? "active" : ""
        }, page)
      ),
      React.createElement("button", {
        onClick: () => setCurrentPage(currentPage + 1),
        disabled: currentPage === totalPages
      }, "→"),
      React.createElement("button", {
        onClick: () => setCurrentPage(totalPages),
        disabled: currentPage === totalPages
      }, "Son")
    );
  };

  const renderUsersTab = () => {
    const userForm = showUserForm && React.createElement("div", { className: "modal", onClick: (e) => { if (e.target.className === 'modal') { setShowUserForm(false); setEditingUser(null); } } },
      React.createElement("div", { className: "modal-content" },
        React.createElement("h3", null, editingUser ? "Kullanıcı Düzenle" : "Yeni Kullanıcı Ekle"),
        React.createElement("form", { onSubmit: handleSaveUser },
          React.createElement("label", null, "Kullanıcı Adı"),
          React.createElement("input", { name: "username", defaultValue: editingUser?.username, required: true, className: "form-control" }),
          React.createElement("label", null, `Şifre ${editingUser ? "(Değiştirmek için doldurun)" : ""}`),
          React.createElement("input", { name: "password", type: "password", required: !editingUser, className: "form-control" }),
          React.createElement("label", null, "Ad Soyad"),
          React.createElement("input", { name: "full_name", defaultValue: editingUser?.full_name, required: true, className: "form-control" }),
          React.createElement("label", null, "Rol"),
          React.createElement("select", { name: "role_id", defaultValue: editingUser?.role_id, required: true, className: "form-control" },
            roles.map(r => React.createElement("option", { key: r.id, value: r.id }, r.name))
          ),
          React.createElement("div", { className: "form-actions" },
            React.createElement("button", { type: "submit", className: "btn btn-primary" }, "Kaydet"),
            React.createElement("button", { type: "button", className: "btn btn-secondary", onClick: () => { setShowUserForm(false); setEditingUser(null); } }, "İptal")
          )
        )
      )
    );

    // Group users by role (exclude Admin)
    const groupedUsers = {
      'Bölüm Başkanı': users.filter(u => u.role === 'Bölüm Başkanı'),
      'Öğretim Üyesi': users.filter(u => u.role === 'Öğretim Üyesi'),
      'Öğrenci': users.filter(u => u.role === 'Öğrenci')
    };

    const renderUserCard = (roleTitle, emoji, userList, currentPage, setCurrentPage, searchValue, setSearchValue) => {
      // Filter by first name or surname (case-insensitive). full_name expected "First Last" (can have multiple parts)
      const query = searchValue.trim().toLowerCase();
      const filteredUsers = query
        ? userList.filter(u => {
            const full = (u.full_name || "").toLowerCase();
            const parts = full.split(/\s+/);
            const first = parts[0] || "";
            const surname = parts.slice(1).join(" "); // handles multi-part surnames gracefully
            return (
              full.includes(query) ||
              first.includes(query) ||
              surname.includes(query)
            );
          })
        : userList;

      const paginatedUsers = paginate(filteredUsers, currentPage);
      
      return React.createElement("div", { 
        className: "user-role-card",
        style: {
          background: "#111827",
          borderRadius: "12px",
          border: "1px solid #1f2937",
          padding: "20px",
          minHeight: "500px",
          display: "flex",
          flexDirection: "column"
        }
      },
        React.createElement("div", { 
          style: { 
            display: "flex", 
            justifyContent: "space-between", 
            alignItems: "center",
            marginBottom: "20px",
            paddingBottom: "15px",
            borderBottom: "2px solid #1f2937"
          }
        },
          React.createElement("h4", { 
            style: { 
              color: "#60a5fa", 
              fontSize: "18px", 
              margin: "0",
              display: "flex",
              alignItems: "center",
              gap: "10px"
            }
          },
            React.createElement("span", null, emoji),
            React.createElement("span", null, roleTitle)
          ),
          React.createElement("span", { 
            style: { 
              background: "rgba(96, 165, 250, 0.2)", 
              color: "#60a5fa", 
              padding: "6px 14px", 
              borderRadius: "12px", 
              fontSize: "14px",
              fontWeight: "600"
            } 
          }, filteredUsers.length + (filteredUsers.length !== userList.length ? ` / ${userList.length}` : ""))
        ),
        React.createElement("div", { className: "role-search" },
          React.createElement("input", {
            type: "text",
            className: "role-search-input",
            placeholder: "Ara (Ad / Soyad)",
            value: searchValue,
            onChange: (e) => { setSearchValue(e.target.value); setCurrentPage(1); },
            style: {
              width: "100%",
              padding: "10px 12px",
              borderRadius: "8px",
              border: "1px solid #334155",
              background: "#0b1220",
              color: "#e2e8f0",
              outline: "none",
              fontSize: "14px",
              marginBottom: "15px"
            }
          })
        ),
        userList.length === 0 
          ? React.createElement("p", { style: { color: "#94a3b8", textAlign: "center", margin: "40px 0" } }, "Henüz kullanıcı yok")
          : filteredUsers.length === 0
          ? React.createElement("p", { style: { color: "#94a3b8", textAlign: "center", margin: "40px 0" } }, "Arama kriterine göre sonuç bulunamadı")
          : React.createElement("div", { style: { flex: 1, display: "flex", flexDirection: "column" } },
              React.createElement("table", { style: { marginBottom: "20px" } },
                React.createElement("thead", null,
                  React.createElement("tr", null,
                    React.createElement("th", null, "Kullanıcı Adı"),
                    React.createElement("th", null, "Ad Soyad"),
                    React.createElement("th", null, "İşlemler")
                  )
                ),
                React.createElement("tbody", null,
                  paginatedUsers.map(user => React.createElement("tr", { key: user.id },
                    React.createElement("td", null, user.username),
                    React.createElement("td", null, user.full_name),
                    React.createElement("td", null,
                      React.createElement("button", { className: "btn btn-edit", onClick: () => { setEditingUser(user); setShowUserForm(true); } }, "DÜZENLE"),
                      React.createElement("button", { className: "btn btn-delete", onClick: () => handleDeleteUser(user.id) }, "SİL")
                    )
                  ))
                )
              ),
              React.createElement("div", { style: { marginTop: "auto" } },
                renderPagination(filteredUsers.length, currentPage, setCurrentPage)
              )
            )
      );
    };

    return React.createElement("div", { className: "section" },
      React.createElement("div", { className: "section-header" },
        React.createElement("h3", null, "Kullanıcı Yönetimi"),
        React.createElement("button", { className: "btn btn-primary", onClick: () => { setEditingUser(null); setShowUserForm(true); } }, "+ Yeni Kullanıcı")
      ),
      userForm,
      React.createElement("div", { 
        style: { 
          display: "grid", 
          gridTemplateColumns: "repeat(auto-fit, minmax(350px, 1fr))", 
          gap: "20px",
          margin: "20px 0"
        } 
      },
        renderUserCard("Bölüm Başkanları", "🎓", groupedUsers['Bölüm Başkanı'], currentPageDepartmentHeads, setCurrentPageDepartmentHeads, searchDeptHeads, setSearchDeptHeads),
        renderUserCard("Öğretim Üyeleri", "👨‍🏫", groupedUsers['Öğretim Üyesi'], currentPageInstructors, setCurrentPageInstructors, searchInstructors, setSearchInstructors),
        renderUserCard("Öğrenciler", "👨‍🎓", groupedUsers['Öğrenci'], currentPageStudents, setCurrentPageStudents, searchStudents, setSearchStudents)
      )
    );
  };

  const renderCoursesTab = () => {
    const courseForm = showCourseForm && React.createElement("div", { className: "modal", onClick: (e) => { if (e.target.className === 'modal') { setShowCourseForm(false); setEditingCourse(null); } } },
      React.createElement("div", { className: "modal-content" },
        React.createElement("h3", null, editingCourse ? "Ders Düzenle" : "Yeni Ders Ekle"),
        React.createElement("form", { onSubmit: handleSaveCourse },
          React.createElement("label", null, "Ders Adı"),
          React.createElement("input", { name: "name", defaultValue: editingCourse?.name, required: true, className: "form-control" }),
          React.createElement("label", null, "Öğretim Üyesi"),
          React.createElement("select", { name: "instructor_id", defaultValue: editingCourse?.instructor_id || "", className: "form-control" },
            React.createElement("option", { value: "" }, "Atanmadı"),
            instructors.map(i => React.createElement("option", { key: i.id, value: i.id }, `${i.full_name} (${i.username})`))
          ),
          React.createElement("div", { className: "form-actions" },
            React.createElement("button", { type: "submit", className: "btn btn-primary" }, "Kaydet"),
            React.createElement("button", { type: "button", className: "btn btn-secondary", onClick: () => { setShowCourseForm(false); setEditingCourse(null); } }, "İptal")
          )
        )
      )
    );

    const courseRows = paginate(courses, currentPageCourses).map(course => React.createElement("tr", { key: course.id },
      React.createElement("td", null, course.id),
      React.createElement("td", null, course.name),
      React.createElement("td", null, course.instructor_name || "Atanmadı"),
      React.createElement("td", null,
        React.createElement("button", { className: "btn btn-edit", onClick: () => { setEditingCourse(course); setShowCourseForm(true); } }, "Düzenle"),
        React.createElement("button", { className: "btn btn-delete", onClick: () => handleDeleteCourse(course.id) }, "Sil")
      )
    ));

    return React.createElement("div", { className: "section" },
      React.createElement("div", { className: "section-header" },
        React.createElement("h3", null, "Ders Yönetimi"),
        React.createElement("button", { className: "btn btn-primary", onClick: () => { setEditingCourse(null); setShowCourseForm(true); } }, "+ Yeni Ders")
      ),
      courseForm,
      React.createElement("table", null,
        React.createElement("thead", null,
          React.createElement("tr", null,
            React.createElement("th", null, "ID"),
            React.createElement("th", null, "Ders Adı"),
            React.createElement("th", null, "Öğretim Üyesi"),
            React.createElement("th", null, "İşlemler")
          )
        ),
        React.createElement("tbody", null, courseRows)
      ),
      renderPagination(courses.length, currentPageCourses, setCurrentPageCourses)
    );
  };

  const renderEnrollmentsTab = () => {
    const enrollmentForm = showEnrollmentForm && React.createElement("div", { className: "modal", onClick: (e) => { if (e.target.className === 'modal') { setShowEnrollmentForm(false); } } },
      React.createElement("div", { className: "modal-content" },
        React.createElement("h3", null, "Öğrenci Derse Kaydet"),
        React.createElement("form", { onSubmit: handleSaveEnrollment },
          React.createElement("label", null, "Öğrenci"),
          React.createElement("select", { name: "student_id", required: true, className: "form-control" },
            React.createElement("option", { value: "" }, "Seçiniz"),
            students.map(s => React.createElement("option", { key: s.id, value: s.id }, `${s.full_name} (${s.username})`))
          ),
          React.createElement("label", null, "Ders"),
          React.createElement("select", { name: "course_id", required: true, className: "form-control" },
            React.createElement("option", { value: "" }, "Seçiniz"),
            courses.map(c => React.createElement("option", { key: c.id, value: c.id }, c.name))
          ),
          React.createElement("div", { className: "form-actions" },
            React.createElement("button", { type: "submit", className: "btn btn-primary" }, "Kaydet"),
            React.createElement("button", { type: "button", className: "btn btn-secondary", onClick: () => setShowEnrollmentForm(false) }, "İptal")
          )
        )
      )
    );

    // Derslere göre grupla
    const enrollmentsByCourse = {};
    enrollments.forEach(e => {
      if (!enrollmentsByCourse[e.course_name]) {
        enrollmentsByCourse[e.course_name] = [];
      }
      enrollmentsByCourse[e.course_name].push(e);
    });

    // Ders adlarını alfabetik olarak sırala (sabit sıra için)
    const sortedCourseNames = Object.keys(enrollmentsByCourse).sort((a, b) => a.localeCompare(b, 'tr'));

    // Her ders için kart oluştur
    const courseCards = sortedCourseNames.map(courseName => {
      const courseEnrollments = enrollmentsByCourse[courseName];
      const courseId = courses.find(c => c.name === courseName)?.id;
      
      return React.createElement("div", { key: courseName, className: "course-enrollment-card" },
        React.createElement("div", { className: "course-card-header" },
          React.createElement("h4", null, courseName),
          React.createElement("span", { className: "student-count-badge" }, `${courseEnrollments.length} Öğrenci`)
        ),
        React.createElement("div", { className: "students-scroll-container" },
          React.createElement("div", { className: "students-list" },
            courseEnrollments.map(e => React.createElement("div", { key: e.id, className: "student-enrollment-item" },
              React.createElement("div", { className: "student-info" },
                React.createElement("span", { className: "student-name" }, e.student_name),
                React.createElement("span", { className: "student-id" }, `ID: ${e.id}`)
              ),
              React.createElement("button", { 
                className: "btn-delete-small", 
                onClick: () => handleDeleteEnrollment(e.id),
                title: "Öğrenciyi dersten çıkar"
              }, "×")
            ))
          )
        )
      );
    });

    return React.createElement("div", { className: "section" },
      React.createElement("div", { className: "section-header" },
        React.createElement("h3", null, "Ders Kayıt Yönetimi"),
        React.createElement("button", { className: "btn btn-primary", onClick: () => setShowEnrollmentForm(true) }, "+ Öğrenci Derse Kaydet")
      ),
      enrollmentForm,
      courseCards.length > 0 
        ? React.createElement("div", { className: "enrollments-grid" }, courseCards)
        : React.createElement("p", { className: "text-muted", style: { textAlign: 'center', padding: '40px' } }, "Henüz ders kaydı bulunmamaktadır.")
    );
  };

  return React.createElement("div", { className: "dashboard" },
    renderHeader(),
    renderMessage(),
    React.createElement("div", { className: "dashboard-body" },
      renderTabs(),
      React.createElement("div", { className: "tab-content" },
        activeTab === "users" && renderUsersTab(),
        activeTab === "courses" && renderCoursesTab(),
        activeTab === "enrollments" && renderEnrollmentsTab()
      )
    )
  );
}

const container = document.getElementById("root");
const root = ReactDOM.createRoot(container);
root.render(React.createElement(AdminDashboard));
