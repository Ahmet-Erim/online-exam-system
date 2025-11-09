function DepartmentHeadDashboard() {
  const [currentUser, setCurrentUser] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [activeTab, setActiveTab] = React.useState("overview");
  
  // State for data
  const [stats, setStats] = React.useState(null);
  const [courses, setCourses] = React.useState([]);
  const [students, setStudents] = React.useState([]);
  const [courseAverages, setCourseAverages] = React.useState([]);
  const [selectedCourse, setSelectedCourse] = React.useState(null);

  const [message, setMessage] = React.useState(null);

  // Check authentication
  React.useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then(res => {
        if (!res.ok) throw new Error("Not authenticated");
        return res.json();
      })
      .then(data => {
        if (data.role !== "Bölüm Başkanı") {
          alert("Bu sayfaya erişim yetkiniz yok!");
          window.location.href = "/";
          return;
        }
        setCurrentUser(data);
        setLoading(false);
        loadDashboardData();
      })
      .catch((err) => {
        console.error("Auth error:", err);
        window.location.href = "/";
      });
  }, []);

  const loadDashboardData = async () => {
    try {
      const res = await fetch("/api/department-head/dashboard", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
        setCourses(data.courses);
        setStudents(data.students);
        setCourseAverages(data.course_averages);
      }
    } catch (err) {
      showMessage("error", "Veriler yüklenirken hata oluştu");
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

  if (loading) {
    return React.createElement("div", { className: "loading" }, "Yükleniyor...");
  }

  const renderHeader = () => {
    return React.createElement("header", { className: "dashboard-header" },
      React.createElement("h1", null, "BÖLÜM BAŞKANI PANELİ"),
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
        className: activeTab === "overview" ? "active" : "", 
        onClick: () => setActiveTab("overview") 
      }, "Genel Bakış"),
      React.createElement("button", { 
        className: activeTab === "courses" ? "active" : "", 
        onClick: () => setActiveTab("courses") 
      }, `Dersler (${courses.length})`),
      React.createElement("button", { 
        className: activeTab === "students" ? "active" : "", 
        onClick: () => setActiveTab("students") 
      }, `Öğrenciler (${students.length})`),
      React.createElement("button", { 
        className: activeTab === "class-average" ? "active" : "", 
        onClick: () => setActiveTab("class-average") 
      }, "Sınıf Ortalaması"),
      React.createElement("button", { 
        className: activeTab === "course-averages" ? "active" : "", 
        onClick: () => setActiveTab("course-averages") 
      }, "Ders Ortalamaları")
    );
  };

  const renderOverviewTab = () => {
    return React.createElement("div", { className: "section" },
      React.createElement("h2", null, "Sisteme Genel Bakış"),
      stats && React.createElement("div", { className: "stats-grid" },
        React.createElement("div", { className: "stat-card" },
          React.createElement("h3", null, "TOPLAM ÖĞRETİM ÜYESİ"),
          React.createElement("p", { className: "stat-number" }, stats.total_instructors)
        ),
        React.createElement("div", { className: "stat-card" },
          React.createElement("h3", null, "TOPLAM ÖĞRENCİ"),
          React.createElement("p", { className: "stat-number" }, stats.total_students)
        ),
        React.createElement("div", { className: "stat-card" },
          React.createElement("h3", null, "TOPLAM DERS"),
          React.createElement("p", { className: "stat-number" }, stats.total_courses)
        ),
        React.createElement("div", { className: "stat-card" },
          React.createElement("h3", null, "TOPLAM TEST"),
          React.createElement("p", { className: "stat-number" }, stats.total_tests)
        ),
        React.createElement("div", { className: "stat-card", style: { gridColumn: "1 / -1" } },
          React.createElement("h3", null, "SINIF ORTALAMASI (TÜM DERSLER)"),
          React.createElement("p", { className: "stat-number" }, stats.class_average ? stats.class_average.toFixed(2) : "0.00")
        )
      )
    );
  };

  const renderCoursesTab = () => {
    return React.createElement("div", { className: "section" },
      React.createElement("h3", null, "Tüm Dersler"),
      courses.length === 0 
        ? React.createElement("p", { className: "text-muted", style: { textAlign: "center", padding: "40px" } }, "Sistemde hiç ders bulunmamaktadır.")
        : React.createElement("table", { className: "data-table dept-courses-table" },
            React.createElement("thead", null,
              React.createElement("tr", null,
                React.createElement("th", { className: "course-name-col" }, "Ders Adı"),
                React.createElement("th", { className: "instructor-col" }, "Öğretim Üyesi"),
                React.createElement("th", { className: "student-count-col" }, "Öğrenci Sayısı")
              )
            ),
            React.createElement("tbody", null,
              courses.map(course => React.createElement("tr", { key: course.id },
                React.createElement("td", { className: "course-name-col" }, course.name),
                React.createElement("td", { className: "instructor-col" }, course.instructor_name || React.createElement("span", { className: "text-muted" }, "Atanmadı")),
                React.createElement("td", { className: "student-count-col" },
                  React.createElement("span", { 
                    className: "badge",
                    style: { 
                      background: course.student_count > 0 ? "rgba(96, 165, 250, 0.2)" : "rgba(107, 114, 128, 0.2)",
                      color: course.student_count > 0 ? "#60a5fa" : "#9ca3af",
                      border: course.student_count > 0 ? "1px solid rgba(96, 165, 250, 0.3)" : "1px solid rgba(107, 114, 128, 0.3)",
                      padding: "4px 12px",
                      borderRadius: "12px",
                      fontSize: "13px",
                      fontWeight: "600"
                    }
                  }, course.student_count)
                )
              ))
            )
          )
    );
  };

  const renderStudentsTab = () => {
    return React.createElement("div", { className: "section" },
      React.createElement("h3", null, "Tüm Öğrenciler"),
      students.length === 0 
        ? React.createElement("p", { className: "text-muted", style: { textAlign: "center", padding: "40px" } }, "Sistemde hiç öğrenci bulunmamaktadır.")
        : React.createElement("table", { className: "data-table dept-students-table" },
            React.createElement("thead", null,
              React.createElement("tr", null,
                React.createElement("th", { className: "student-id-col" }, "ID"),
                React.createElement("th", { className: "student-name-col" }, "Ad Soyad"),
                React.createElement("th", { className: "student-username-col" }, "Kullanıcı Adı"),
                React.createElement("th", { className: "student-avg-col" }, "Genel Ortalama")
              )
            ),
            React.createElement("tbody", null,
              students.map(student => React.createElement("tr", { key: student.id },
                React.createElement("td", { className: "student-id-col" }, student.id),
                React.createElement("td", { className: "student-name-col" }, student.full_name),
                React.createElement("td", { className: "student-username-col" }, student.username),
                React.createElement("td", { className: "student-avg-col" }, 
                  student.overall_average 
                    ? React.createElement("span", { 
                        className: "badge",
                        style: { 
                          background: student.overall_average >= 70 ? "rgba(16, 185, 129, 0.2)" : student.overall_average >= 50 ? "rgba(245, 158, 11, 0.2)" : "rgba(239, 68, 68, 0.2)",
                          color: student.overall_average >= 70 ? "#10b981" : student.overall_average >= 50 ? "#f59e0b" : "#ef4444",
                          border: student.overall_average >= 70 ? "1px solid rgba(16, 185, 129, 0.3)" : student.overall_average >= 50 ? "1px solid rgba(245, 158, 11, 0.3)" : "1px solid rgba(239, 68, 68, 0.3)",
                          padding: "4px 12px",
                          borderRadius: "12px",
                          fontSize: "13px",
                          fontWeight: "600"
                        }
                      }, student.overall_average.toFixed(2))
                    : React.createElement("span", { className: "text-muted" }, "-")
                )
              ))
            )
          )
    );
  };

  const renderClassAverageTab = () => {
    const studentsWithScores = students.filter(s => s.overall_average !== null && s.overall_average !== undefined);
    const sortedStudents = [...studentsWithScores].sort((a, b) => b.overall_average - a.overall_average);
    
    return React.createElement("div", { className: "section" },
      React.createElement("h2", null, "Sınıf Ortalaması (Tüm Derslerden)"),
      React.createElement("div", { className: "stats-grid", style: { marginBottom: "30px" } },
        React.createElement("div", { className: "stat-card" },
          React.createElement("h3", null, "GENEL ORTALAMA"),
          React.createElement("p", { className: "stat-number" }, stats && stats.class_average ? stats.class_average.toFixed(2) : "0.00")
        ),
        React.createElement("div", { className: "stat-card" },
          React.createElement("h3", null, "PUANLI ÖĞRENCİ"),
          React.createElement("p", { className: "stat-number" }, studentsWithScores.length)
        ),
        sortedStudents.length > 0 && React.createElement("div", { className: "stat-card" },
          React.createElement("h3", null, "EN YÜKSEK"),
          React.createElement("p", { className: "stat-number" }, sortedStudents[0].overall_average.toFixed(2))
        ),
        sortedStudents.length > 0 && React.createElement("div", { className: "stat-card" },
          React.createElement("h3", null, "EN DÜŞÜK"),
          React.createElement("p", { className: "stat-number" }, sortedStudents[sortedStudents.length - 1].overall_average.toFixed(2))
        )
      ),
      React.createElement("h3", null, "Öğrenci Sıralaması"),
      sortedStudents.length === 0 
        ? React.createElement("p", { className: "text-muted", style: { textAlign: "center", padding: "40px" } }, "Henüz puanı olan öğrenci bulunmamaktadır.")
        : React.createElement("table", { className: "data-table dept-ranking-table" },
            React.createElement("thead", null,
              React.createElement("tr", null,
                React.createElement("th", { className: "rank-col" }, "Sıra"),
                React.createElement("th", { className: "rank-name-col" }, "Ad Soyad"),
                React.createElement("th", { className: "rank-username-col" }, "Kullanıcı Adı"),
                React.createElement("th", { className: "rank-avg-col" }, "Genel Ortalama")
              )
            ),
            React.createElement("tbody", null,
              sortedStudents.map((student, index) => React.createElement("tr", { key: student.id },
                React.createElement("td", { className: "rank-col" }, 
                  React.createElement("span", { 
                    className: "badge",
                    style: { 
                      background: index < 3 ? "rgba(251, 191, 36, 0.2)" : "rgba(107, 114, 128, 0.2)",
                      color: index < 3 ? "#fbbf24" : "#9ca3af",
                      border: index < 3 ? "1px solid rgba(251, 191, 36, 0.3)" : "1px solid rgba(107, 114, 128, 0.3)",
                      padding: "4px 10px",
                      borderRadius: "12px",
                      fontSize: "13px",
                      fontWeight: "700"
                    }
                  }, index + 1)
                ),
                React.createElement("td", { className: "rank-name-col" }, student.full_name),
                React.createElement("td", { className: "rank-username-col" }, student.username),
                React.createElement("td", { className: "rank-avg-col" }, 
                  React.createElement("span", { 
                    className: "badge",
                    style: { 
                      background: student.overall_average >= 70 ? "rgba(16, 185, 129, 0.2)" : student.overall_average >= 50 ? "rgba(245, 158, 11, 0.2)" : "rgba(239, 68, 68, 0.2)",
                      color: student.overall_average >= 70 ? "#10b981" : student.overall_average >= 50 ? "#f59e0b" : "#ef4444",
                      border: student.overall_average >= 70 ? "1px solid rgba(16, 185, 129, 0.3)" : student.overall_average >= 50 ? "1px solid rgba(245, 158, 11, 0.3)" : "1px solid rgba(239, 68, 68, 0.3)",
                      padding: "4px 12px",
                      borderRadius: "12px",
                      fontSize: "13px",
                      fontWeight: "600"
                    }
                  }, student.overall_average.toFixed(2))
                )
              ))
            )
          )
    );
  };

  const renderCourseAveragesTab = () => {
    return React.createElement("div", { className: "section" },
      React.createElement("h3", null, "Ders Ortalamaları"),
      courseAverages.length === 0 
        ? React.createElement("p", { className: "text-muted", style: { textAlign: "center", padding: "40px" } }, "Henüz ortalama hesaplanmış ders bulunmamaktadır.")
        : React.createElement("table", { className: "data-table dept-course-avg-table" },
            React.createElement("thead", null,
              React.createElement("tr", null,
                React.createElement("th", { className: "course-avg-name-col" }, "Ders Adı"),
                React.createElement("th", { className: "course-avg-instructor-col" }, "Öğretim Üyesi"),
                React.createElement("th", { className: "course-avg-score-col" }, "Ortalama")
              )
            ),
            React.createElement("tbody", null,
              courseAverages.map(avg => React.createElement("tr", { key: avg.course_id },
                React.createElement("td", { className: "course-avg-name-col" }, avg.course_name),
                React.createElement("td", { className: "course-avg-instructor-col" }, avg.instructor_name || React.createElement("span", { className: "text-muted" }, "Atanmadı")),
                React.createElement("td", { className: "course-avg-score-col" }, 
                  avg.average 
                    ? React.createElement("span", { 
                        className: "badge",
                        style: { 
                          background: avg.average >= 70 ? "rgba(16, 185, 129, 0.2)" : avg.average >= 50 ? "rgba(245, 158, 11, 0.2)" : "rgba(239, 68, 68, 0.2)",
                          color: avg.average >= 70 ? "#10b981" : avg.average >= 50 ? "#f59e0b" : "#ef4444",
                          border: avg.average >= 70 ? "1px solid rgba(16, 185, 129, 0.3)" : avg.average >= 50 ? "1px solid rgba(245, 158, 11, 0.3)" : "1px solid rgba(239, 68, 68, 0.3)",
                          padding: "4px 12px",
                          borderRadius: "12px",
                          fontSize: "13px",
                          fontWeight: "600"
                        }
                      }, avg.average.toFixed(2))
                    : React.createElement("span", { className: "text-muted" }, "-")
                )
              ))
            )
          )
    );
  };

  return React.createElement("div", { className: "dashboard" },
    renderHeader(),
    renderMessage(),
    React.createElement("div", { className: "dashboard-body" },
      renderTabs(),
      React.createElement("div", { className: "tab-content" },
        activeTab === "overview" && renderOverviewTab(),
        activeTab === "courses" && renderCoursesTab(),
        activeTab === "students" && renderStudentsTab(),
        activeTab === "class-average" && renderClassAverageTab(),
        activeTab === "course-averages" && renderCourseAveragesTab()
      )
    )
  );
}

const container = document.getElementById("root");
const root = ReactDOM.createRoot(container);
root.render(React.createElement(DepartmentHeadDashboard));
