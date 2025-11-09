function InstructorDashboard() {
  const [currentUser, setCurrentUser] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [activeTab, setActiveTab] = React.useState("courses");
  const [selectedCourse, setSelectedCourse] = React.useState(null);
  const [selectedTest, setSelectedTest] = React.useState(null);
  
  // State for data
  const [courses, setCourses] = React.useState([]);
  const [students, setStudents] = React.useState([]);
  const [tests, setTests] = React.useState([]);
  const [questions, setQuestions] = React.useState([]);
  const [testResults, setTestResults] = React.useState([]);
  const [allTestsResults, setAllTestsResults] = React.useState([]); // Tüm sınavların sonuçları
  const [courseAverages, setCourseAverages] = React.useState([]);

  // Form states
  const [showTestForm, setShowTestForm] = React.useState(false);
  const [showQuestionForm, setShowQuestionForm] = React.useState(false);
  const [showQuestionsModal, setShowQuestionsModal] = React.useState(false);
  const [modalTest, setModalTest] = React.useState(null);
  const [editingTest, setEditingTest] = React.useState(null);

  const [message, setMessage] = React.useState(null);

  // Check authentication
  React.useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then(res => {
        if (!res.ok) throw new Error("Not authenticated");
        return res.json();
      })
      .then(data => {
        if (data.role !== "Öğretim Üyesi") {
          alert("Bu sayfaya erişim yetkiniz yok!");
          window.location.href = "/";
          return;
        }
        setCurrentUser(data);
        setLoading(false);
        loadCourses();
      })
      .catch((err) => {
        console.error("Auth error:", err);
        window.location.href = "/";
      });
  }, []);

  const loadCourses = async () => {
    try {
      const res = await fetch("/api/instructor/courses", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setCourses(data);
        if (data.length > 0) {
          setSelectedCourse(data[0]);
          loadCourseData(data[0].id);
        }
      }
    } catch (err) {
      showMessage("error", "Dersler yüklenirken hata oluştu");
    }
  };

  const loadCourseData = async (courseId, preserveSelectedTest = false) => {
    try {
      const [studentsRes, testsRes] = await Promise.all([
        fetch(`/api/instructor/courses/${courseId}/students`, { credentials: "include" }),
        fetch(`/api/instructor/courses/${courseId}/tests`, { credentials: "include" })
      ]);

      if (studentsRes.ok) setStudents(await studentsRes.json());
      if (testsRes.ok) {
        const testsData = await testsRes.json();
        setTests(testsData);
        
        // Tüm sınavların sonuçlarını yükle
        loadAllTestsResults(testsData);
        
        // Eğer mevcut seçimi korumak istenmiyorsa veya seçili test yoksa
        if (!preserveSelectedTest && testsData.length > 0 && !selectedTest) {
          setSelectedTest(testsData[0]);
          loadTestData(testsData[0].id);
        } else if (preserveSelectedTest && selectedTest) {
          // Mevcut seçili testi koru ve sadece soru sayısını güncellemek için yeniden yükle
          const updatedTest = testsData.find(t => t.id === selectedTest.id);
          if (updatedTest) {
            setSelectedTest(updatedTest);
          }
        }
      }

      const avgRes = await fetch(`/api/instructor/courses/${courseId}/averages`, { credentials: "include" });
      if (avgRes.ok) setCourseAverages(await avgRes.json());
    } catch (err) {
      showMessage("error", "Ders verileri yüklenirken hata oluştu");
    }
  };

  const loadTestData = async (testId) => {
    try {
      const [questionsRes, resultsRes] = await Promise.all([
        fetch(`/api/instructor/tests/${testId}/questions`, { credentials: "include" }),
        fetch(`/api/instructor/tests/${testId}/results`, { credentials: "include" })
      ]);

      if (questionsRes.ok) setQuestions(await questionsRes.json());
      if (resultsRes.ok) setTestResults(await resultsRes.json());
    } catch (err) {
      showMessage("error", "Test verileri yüklenirken hata oluştu");
    }
  };

  const loadAllTestsResults = async (testsData) => {
    try {
      const resultsPromises = testsData.map(test =>
        fetch(`/api/instructor/tests/${test.id}/results`, { credentials: "include" })
          .then(res => res.ok ? res.json() : [])
          .then(results => ({ test, results }))
      );
      
      const allResults = await Promise.all(resultsPromises);
      setAllTestsResults(allResults);
    } catch (err) {
      showMessage("error", "Sınav sonuçları yüklenirken hata oluştu");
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

  const handleCourseChange = (e) => {
    const courseId = parseInt(e.target.value);
    const course = courses.find(c => c.id === courseId);
    setSelectedCourse(course);
    setSelectedTest(null);
    setTests([]);
    setQuestions([]);
    setTestResults([]);
    loadCourseData(courseId);
  };

  const handleTestChange = (e) => {
    const testId = parseInt(e.target.value);
    const test = tests.find(t => t.id === testId);
    setSelectedTest(test);
    loadTestData(testId);
  };

  const handleSaveTest = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    
    const data = {
      name: formData.get("name"),
      start_time: formData.get("start_time"),
      end_time: formData.get("end_time"),
      duration_minutes: parseInt(formData.get("duration_minutes")),
      weight: parseFloat(formData.get("weight"))
    };

    try {
      const url = editingTest 
        ? `/api/instructor/tests/${editingTest.id}`
        : `/api/instructor/courses/${selectedCourse.id}/tests`;
      const method = editingTest ? "PUT" : "POST";
      
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data)
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.message);

      showMessage("success", editingTest ? "Test güncellendi" : "Test oluşturuldu");
      setShowTestForm(false);
      setEditingTest(null);
      loadCourseData(selectedCourse.id);
    } catch (err) {
      showMessage("error", err.message);
    }
  };

  const handleDeleteTest = async (testId) => {
    if (!confirm("Bu testi silmek istediğinizden emin misiniz? Tüm sorular ve sonuçlar silinecektir!")) return;

    try {
      const res = await fetch(`/api/instructor/tests/${testId}`, {
        method: "DELETE",
        credentials: "include"
      });

      if (!res.ok) throw new Error("Silme başarısız");
      showMessage("success", "Test silindi");
      setSelectedTest(null);
      loadCourseData(selectedCourse.id);
    } catch (err) {
      showMessage("error", err.message);
    }
  };

  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    
    const data = {
      question_text: formData.get("question_text"),
      option_a: formData.get("option_a"),
      option_b: formData.get("option_b"),
      option_c: formData.get("option_c"),
      option_d: formData.get("option_d"),
      correct_answer: formData.get("correct_answer")
    };

    const testId = modalTest ? modalTest.id : selectedTest.id;

    try {
      const res = await fetch(`/api/instructor/tests/${testId}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data)
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.message);

      showMessage("success", "Soru eklendi");
      setShowQuestionForm(false);
      
      // Soruları yeniden yükle (modal veya sekmeden hangisi açıksa)
      if (modalTest) {
        // Modal açıksa modal test'in sorularını yükle
        loadTestData(modalTest.id);
      } else if (selectedTest && selectedTest.id === testId) {
        // Normal sekmede ve aynı test seçiliyse yükle
        loadTestData(testId);
      }
      
      // Test listesini güncelle (soru sayısını göstermek için) - mevcut seçimi koru
      loadCourseData(selectedCourse.id, true);
    } catch (err) {
      showMessage("error", err.message);
    }
  };

  const handleDeleteQuestion = async (questionId) => {
    if (!confirm("Bu soruyu silmek istediğinizden emin misiniz?")) return;

    try {
      const res = await fetch(`/api/instructor/questions/${questionId}`, {
        method: "DELETE",
        credentials: "include"
      });

      if (!res.ok) throw new Error("Silme başarısız");
      showMessage("success", "Soru silindi");
      
      // Soruları yeniden yükle (modal veya sekmeden hangisi açıksa)
      if (modalTest) {
        loadTestData(modalTest.id);
      } else if (selectedTest) {
        loadTestData(selectedTest.id);
      }
      
      // Test listesini güncelle (soru sayısını göstermek için) - mevcut seçimi koru
      loadCourseData(selectedCourse.id, true);
    } catch (err) {
      showMessage("error", err.message);
    }
  };

  if (loading) {
    return React.createElement("div", { className: "loading" }, "Yükleniyor...");
  }

  const renderHeader = () => {
    return React.createElement("header", { className: "dashboard-header" },
      React.createElement("h1", null, "Öğretim Üyesi Panel"),
      React.createElement("div", { className: "user-info" },
        React.createElement("span", null, `Hoş geldiniz, ${currentUser.full_name}`),
        React.createElement("button", { onClick: handleLogout, className: "btn btn-secondary" }, "Çıkış")
      )
    );
  };

  const renderMessage = () => {
    return message && React.createElement("div", { className: `message ${message.type}` }, message.text);
  };

  const renderCourseSelection = () => {
    return React.createElement("div", { className: "section" },
      React.createElement("h2", null, "Derslerim"),
      courses.length === 0
        ? React.createElement("p", null, "Henüz size atanmış bir ders bulunmamaktadır.")
        : React.createElement("select", { value: selectedCourse?.id || "", onChange: handleCourseChange, className: "form-control" },
            courses.map(course => React.createElement("option", { key: course.id, value: course.id }, course.name))
          )
    );
  };

  const renderTabs = () => {
    return React.createElement("div", { className: "tabs" },
      React.createElement("button", { className: activeTab === "courses" ? "active" : "", onClick: () => setActiveTab("courses") }, `Öğrenciler (${students.length})`),
      React.createElement("button", { className: activeTab === "tests" ? "active" : "", onClick: () => setActiveTab("tests") }, `Sınavlar (${tests.length})`),
      React.createElement("button", { className: activeTab === "results" ? "active" : "", onClick: () => setActiveTab("results") }, "Sınav Sonuçları"),
      React.createElement("button", { className: activeTab === "averages" ? "active" : "", onClick: () => setActiveTab("averages") }, "Ders Ortalamaları")
    );
  };

  const renderStudentsTab = () => {
    return React.createElement("div", { className: "section" },
      React.createElement("h3", null, `${selectedCourse.name} - Öğrenciler`),
      students.length === 0
        ? React.createElement("p", { className: "text-muted", style: { textAlign: "center", padding: "40px" } }, "Bu derse kayıtlı öğrenci bulunmamaktadır.")
        : React.createElement("table", { className: "data-table instructor-students-table" },
            React.createElement("thead", null,
              React.createElement("tr", null,
                React.createElement("th", { className: "inst-student-id-col" }, "ID"),
                React.createElement("th", { className: "inst-student-name-col" }, "Ad Soyad"),
                React.createElement("th", { className: "inst-student-username-col" }, "Kullanıcı Adı")
              )
            ),
            React.createElement("tbody", null,
              students.map(student => React.createElement("tr", { key: student.id },
                React.createElement("td", { className: "inst-student-id-col" }, student.id),
                React.createElement("td", { className: "inst-student-name-col" }, student.full_name),
                React.createElement("td", { className: "inst-student-username-col" }, student.username)
              ))
            )
          )
    );
  };

  const renderTestModal = () => {
    return showTestForm && React.createElement("div", { className: "modal", onClick: (e) => { if (e.target.className === 'modal') { setShowTestForm(false); setEditingTest(null); } } },
      React.createElement("div", { className: "modal-content" },
        React.createElement("h3", null, editingTest ? "Test Düzenle" : "Yeni Test Oluştur"),
        React.createElement("form", { onSubmit: handleSaveTest },
          React.createElement("div", { className: "form-group" },
            React.createElement("label", null, "Test Adı:"),
            React.createElement("input", { type: "text", name: "name", defaultValue: editingTest?.name || "", placeholder: "Örn: Vize, Final", required: true, className: "form-control" })
          ),
          React.createElement("div", { className: "form-group" },
            React.createElement("label", null, "Başlangıç Zamanı:"),
            React.createElement("input", { type: "datetime-local", name: "start_time", defaultValue: editingTest?.start_time?.substring(0, 16) || "", required: true, className: "form-control" })
          ),
          React.createElement("div", { className: "form-group" },
            React.createElement("label", null, "Bitiş Zamanı:"),
            React.createElement("input", { type: "datetime-local", name: "end_time", defaultValue: editingTest?.end_time?.substring(0, 16) || "", required: true, className: "form-control" })
          ),
          React.createElement("div", { className: "form-group" },
            React.createElement("label", null, "Süre (Dakika):"),
            React.createElement("input", { type: "number", name: "duration_minutes", defaultValue: editingTest?.duration_minutes || "10", min: "1", max: "180", required: true, className: "form-control", placeholder: "Örn: 10" })
          ),
          React.createElement("div", { className: "form-group" },
            React.createElement("label", null, "Ağırlık (%):"),
            React.createElement("input", { type: "number", name: "weight", defaultValue: editingTest?.weight || "", min: "0", max: "100", step: "0.01", required: true, className: "form-control", placeholder: "Örn: 40" })
          ),
          React.createElement("div", { className: "form-group" },
            React.createElement("p", { className: "info-text" }, "ℹ️ Öğrenciler belirtilen saat aralığında sadece 1 kez girebilir ve verilen süre kadar test yapabilirler.")
          ),
          React.createElement("div", { className: "form-actions" },
            React.createElement("button", { type: "submit", className: "btn btn-primary" }, editingTest ? "Güncelle" : "Oluştur"),
            React.createElement("button", { type: "button", onClick: () => { setShowTestForm(false); setEditingTest(null); }, className: "btn btn-secondary" }, "İptal")
          )
        )
      )
    );
  };

  const renderTestsTab = () => {
    return React.createElement("div", { className: "section" },
      React.createElement("div", { className: "section-header" },
        React.createElement("h3", null, `${selectedCourse.name} - Sınavlar`),
        React.createElement("button", { onClick: () => { setEditingTest(null); setShowTestForm(true); }, className: "btn btn-primary" }, "+ Yeni Test Oluştur")
      ),
      tests.length === 0
        ? React.createElement("p", { className: "text-muted", style: { textAlign: "center", padding: "40px" } }, "Henüz test oluşturulmamıştır.")
        : React.createElement(React.Fragment, null,
            React.createElement("table", { className: "data-table instructor-tests-table" },
              React.createElement("thead", null,
                React.createElement("tr", null,
                  React.createElement("th", { className: "test-name-col" }, "Test Adı"),
                  React.createElement("th", { className: "test-start-col" }, "Başlangıç"),
                  React.createElement("th", { className: "test-end-col" }, "Bitiş"),
                  React.createElement("th", { className: "test-duration-col" }, "Süre (dk)"),
                  React.createElement("th", { className: "test-weight-col" }, "Ağırlık (%)"),
                  React.createElement("th", { className: "test-questions-col" }, "Soru Sayısı"),
                  React.createElement("th", { className: "test-actions-col" }, "İşlemler")
                )
              ),
              React.createElement("tbody", null,
                tests.map(test => React.createElement("tr", { key: test.id },
                  React.createElement("td", { className: "test-name-col" }, test.name),
                  React.createElement("td", { className: "test-start-col" }, new Date(test.start_time).toLocaleString('tr-TR')),
                  React.createElement("td", { className: "test-end-col" }, new Date(test.end_time).toLocaleString('tr-TR')),
                  React.createElement("td", { className: "test-duration-col" }, 
                    React.createElement("span", { 
                      className: "badge",
                      style: { 
                        background: "rgba(96, 165, 250, 0.2)",
                        color: "#60a5fa",
                        border: "1px solid rgba(96, 165, 250, 0.3)",
                        padding: "4px 10px",
                        borderRadius: "12px",
                        fontSize: "13px",
                        fontWeight: "600"
                      }
                    }, test.duration_minutes)
                  ),
                  React.createElement("td", { className: "test-weight-col" }, 
                    React.createElement("span", { 
                      className: "badge",
                      style: { 
                        background: "rgba(251, 191, 36, 0.2)",
                        color: "#fbbf24",
                        border: "1px solid rgba(251, 191, 36, 0.3)",
                        padding: "4px 10px",
                        borderRadius: "12px",
                        fontSize: "13px",
                        fontWeight: "600"
                      }
                    }, `${test.weight}%`)
                  ),
                  React.createElement("td", { className: "test-questions-col" }, 
                    React.createElement("span", { 
                      className: "badge",
                      style: { 
                        background: test.question_count < 5 ? "rgba(239, 68, 68, 0.2)" : "rgba(16, 185, 129, 0.2)",
                        color: test.question_count < 5 ? "#ef4444" : "#10b981",
                        border: test.question_count < 5 ? "1px solid rgba(239, 68, 68, 0.3)" : "1px solid rgba(16, 185, 129, 0.3)",
                        padding: "4px 10px",
                        borderRadius: "12px",
                        fontSize: "13px",
                        fontWeight: "600"
                      }
                    }, test.question_count, test.question_count < 5 && " (Min: 5)")
                  ),
                  React.createElement("td", { className: "test-actions-col" },
                    React.createElement("button", { 
                      onClick: () => { 
                        setModalTest(test); 
                        loadTestData(test.id);
                        setShowQuestionsModal(true); 
                      }, 
                      className: "btn btn-primary", 
                      style: { marginRight: "8px" }
                    }, "SORULAR"),
                    React.createElement("button", { onClick: () => { setEditingTest(test); setShowTestForm(true); }, className: "btn btn-edit", title: "Düzenle" }, "DÜZENLE"),
                    React.createElement("button", { onClick: () => handleDeleteTest(test.id), className: "btn btn-delete", title: "Sil" }, "SİL")
                  )
                ))
              )
            )
          )
    );
  };

  const renderQuestionModal = () => {
    return showQuestionForm && React.createElement("div", { 
      className: showQuestionsModal ? "modal modal-nested" : "modal", 
      onClick: (e) => { if (e.target.className.includes('modal')) setShowQuestionForm(false); } 
    },
      React.createElement("div", { className: "modal-content" },
        React.createElement("h3", null, "Yeni Soru Ekle"),
        React.createElement("form", { onSubmit: handleSaveQuestion },
          React.createElement("div", { className: "form-group" },
            React.createElement("label", null, "Soru Metni:"),
            React.createElement("textarea", { name: "question_text", required: true, className: "form-control", rows: "3", placeholder: "Soruyu buraya yazın..." })
          ),
          React.createElement("div", { className: "form-group" },
            React.createElement("label", null, "Şık A:"),
            React.createElement("input", { type: "text", name: "option_a", required: true, className: "form-control", placeholder: "A şıkkı..." })
          ),
          React.createElement("div", { className: "form-group" },
            React.createElement("label", null, "Şık B:"),
            React.createElement("input", { type: "text", name: "option_b", required: true, className: "form-control", placeholder: "B şıkkı..." })
          ),
          React.createElement("div", { className: "form-group" },
            React.createElement("label", null, "Şık C:"),
            React.createElement("input", { type: "text", name: "option_c", required: true, className: "form-control", placeholder: "C şıkkı..." })
          ),
          React.createElement("div", { className: "form-group" },
            React.createElement("label", null, "Şık D:"),
            React.createElement("input", { type: "text", name: "option_d", required: true, className: "form-control", placeholder: "D şıkkı..." })
          ),
          React.createElement("div", { className: "form-group" },
            React.createElement("label", null, "Doğru Cevap:"),
            React.createElement("select", { name: "correct_answer", required: true, className: "form-control" },
              React.createElement("option", { value: "" }, "Seçin..."),
              React.createElement("option", { value: "A" }, "A"),
              React.createElement("option", { value: "B" }, "B"),
              React.createElement("option", { value: "C" }, "C"),
              React.createElement("option", { value: "D" }, "D")
            )
          ),
          React.createElement("div", { className: "form-actions" },
            React.createElement("button", { type: "submit", className: "btn btn-primary" }, "Ekle"),
            React.createElement("button", { type: "button", onClick: () => setShowQuestionForm(false), className: "btn btn-secondary" }, "İptal")
          )
        )
      )
    );
  };

  const renderQuestionsTab = () => {
    return React.createElement("div", { className: "section" },
      React.createElement("div", { className: "section-header" },
        React.createElement("h3", null, `${selectedTest.name} - Sorular`),
        React.createElement("button", { onClick: () => setShowQuestionForm(true), className: "btn btn-primary" }, "+ Soru Ekle")
      ),
      questions.length < 5 && React.createElement("div", { className: "warning-box" }, `⚠️ Bu test için en az 5 soru eklemelisiniz. Şu an ${questions.length} soru var.`),
      questions.length === 0
        ? React.createElement("p", { className: "text-muted", style: { textAlign: "center", padding: "40px" } }, "Henüz soru eklenmemiştir.")
        : React.createElement("div", { className: "questions-list" },
          questions.map((q, index) => React.createElement("div", { key: q.id, className: "question-card" },
            React.createElement("div", { className: "question-header" },
              React.createElement("h4", null, `Soru ${index + 1}`),
              React.createElement("button", { onClick: () => handleDeleteQuestion(q.id), className: "btn btn-delete", style: { padding: "6px 12px" } }, "SİL")
            ),
              React.createElement("p", { className: "question-text" }, q.question_text),
              React.createElement("div", { className: "options" },
                React.createElement("div", { className: `option ${q.correct_answer === 'A' ? 'correct' : ''}` }, React.createElement("strong", null, "A)"), ` ${q.option_a}`),
                React.createElement("div", { className: `option ${q.correct_answer === 'B' ? 'correct' : ''}` }, React.createElement("strong", null, "B)"), ` ${q.option_b}`),
                React.createElement("div", { className: `option ${q.correct_answer === 'C' ? 'correct' : ''}` }, React.createElement("strong", null, "C)"), ` ${q.option_c}`),
                React.createElement("div", { className: `option ${q.correct_answer === 'D' ? 'correct' : ''}` }, React.createElement("strong", null, "D)"), ` ${q.option_d}`)
              ),
              React.createElement("p", { className: "correct-answer" }, `✓ Doğru Cevap: ${q.correct_answer}`)
            ))
          )
    );
  };

  const renderQuestionsModal = () => {
    if (!showQuestionsModal || !modalTest) return null;
    
    return React.createElement("div", { 
      className: "modal modal-large", 
      onClick: (e) => { if (e.target.className.includes('modal')) { setShowQuestionsModal(false); setModalTest(null); } }
    },
      React.createElement("div", { className: "modal-content modal-content-large" },
        React.createElement("div", { className: "modal-header" },
          React.createElement("h3", null, `${modalTest.name} - Sorular`),
          React.createElement("button", { 
            className: "btn btn-secondary", 
            onClick: () => { setShowQuestionsModal(false); setModalTest(null); }
          }, "✕ Kapat")
        ),
        React.createElement("div", { className: "modal-body" },
          React.createElement("div", { className: "section-header", style: { marginBottom: "20px" } },
            React.createElement("button", { onClick: () => setShowQuestionForm(true), className: "btn btn-primary" }, "+ Soru Ekle")
          ),
          questions.length < 5 && React.createElement("div", { className: "warning-box" }, `⚠️ Bu test için en az 5 soru eklemelisiniz. Şu an ${questions.length} soru var.`),
          questions.length === 0
            ? React.createElement("p", { className: "text-muted", style: { textAlign: "center", padding: "40px" } }, "Henüz soru eklenmemiştir.")
            : React.createElement("div", { className: "questions-list" },
                questions.map((q, index) => React.createElement("div", { key: q.id, className: "question-card" },
                  React.createElement("div", { className: "question-header" },
                    React.createElement("h4", null, `Soru ${index + 1}`),
                    React.createElement("button", { onClick: () => handleDeleteQuestion(q.id), className: "btn btn-delete", style: { padding: "6px 12px" } }, "SİL")
                  ),
                  React.createElement("p", { className: "question-text" }, q.question_text),
                  React.createElement("div", { className: "options" },
                    React.createElement("div", { className: `option ${q.correct_answer === 'A' ? 'correct' : ''}` }, React.createElement("strong", null, "A)"), ` ${q.option_a}`),
                    React.createElement("div", { className: `option ${q.correct_answer === 'B' ? 'correct' : ''}` }, React.createElement("strong", null, "B)"), ` ${q.option_b}`),
                    React.createElement("div", { className: `option ${q.correct_answer === 'C' ? 'correct' : ''}` }, React.createElement("strong", null, "C)"), ` ${q.option_c}`),
                    React.createElement("div", { className: `option ${q.correct_answer === 'D' ? 'correct' : ''}` }, React.createElement("strong", null, "D)"), ` ${q.option_d}`)
                  ),
                  React.createElement("p", { className: "correct-answer" }, `✓ Doğru Cevap: ${q.correct_answer}`)
                ))
              )
        )
      )
    );
  };

  const renderResultsTab = () => {
    // Eğer hiç test yoksa
    if (tests.length === 0) {
      return React.createElement("div", { className: "section" },
        React.createElement("h3", null, "Sınav Sonuçları"),
        React.createElement("p", { className: "text-muted", style: { textAlign: "center", padding: "40px" } }, 
          "Henüz oluşturulmuş bir sınav bulunmamaktadır. Lütfen önce 'Sınavlar' sekmesinden bir sınav oluşturun."
        )
      );
    }

    return React.createElement("div", { className: "section" },
      React.createElement("h3", null, "Sınav Sonuçları"),
      React.createElement("div", { className: "test-results-scroll-container" },
        allTestsResults.map(({ test, results }) => 
          React.createElement("div", { 
            key: test.id, 
            className: "test-results-card",
            style: {
              background: "rgba(30, 41, 59, 0.5)",
              border: "1px solid rgba(148, 163, 184, 0.1)",
              borderRadius: "10px",
              padding: "16px",
              transition: "all 0.3s ease"
            }
          },
            // Sınav Başlığı
            React.createElement("div", { 
              style: { 
                display: "flex", 
                justifyContent: "space-between", 
                alignItems: "center",
                marginBottom: "12px",
                paddingBottom: "12px",
                borderBottom: "1px solid rgba(148, 163, 184, 0.1)"
              } 
            },
              React.createElement("div", null,
                React.createElement("h4", { 
                  style: { 
                    margin: "0 0 6px 0", 
                    color: "#60a5fa",
                    fontSize: "18px",
                    fontWeight: "600"
                  } 
                }, test.name),
                React.createElement("div", { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
                  React.createElement("span", { 
                    className: "badge",
                    style: { 
                      background: "rgba(96, 165, 250, 0.2)",
                      color: "#60a5fa",
                      border: "1px solid rgba(96, 165, 250, 0.3)",
                      padding: "4px 10px",
                      borderRadius: "8px",
                      fontSize: "12px"
                    }
                  }, `Süre: ${test.duration_minutes} dk`),
                  React.createElement("span", { 
                    className: "badge",
                    style: { 
                      background: "rgba(251, 191, 36, 0.2)",
                      color: "#fbbf24",
                      border: "1px solid rgba(251, 191, 36, 0.3)",
                      padding: "4px 10px",
                      borderRadius: "8px",
                      fontSize: "12px"
                    }
                  }, `Ağırlık: %${test.weight}`),
                  React.createElement("span", { 
                    className: "badge",
                    style: { 
                      background: "rgba(139, 92, 246, 0.2)",
                      color: "#a78bfa",
                      border: "1px solid rgba(139, 92, 246, 0.3)",
                      padding: "4px 10px",
                      borderRadius: "8px",
                      fontSize: "12px"
                    }
                  }, `${test.question_count} Soru`)
                )
              ),
              React.createElement("div", { style: { textAlign: "right" } },
                React.createElement("div", { style: { fontSize: "11px", color: "#94a3b8", marginBottom: "2px" } }, "Başlangıç"),
                React.createElement("div", { style: { fontSize: "12px", color: "#cbd5e1" } }, new Date(test.start_time).toLocaleString('tr-TR', { dateStyle: "short", timeStyle: "short" })),
                React.createElement("div", { style: { fontSize: "11px", color: "#94a3b8", marginTop: "6px", marginBottom: "2px" } }, "Bitiş"),
                React.createElement("div", { style: { fontSize: "12px", color: "#cbd5e1" } }, new Date(test.end_time).toLocaleString('tr-TR', { dateStyle: "short", timeStyle: "short" }))
              )
            ),
            
            // Sonuç İstatistikleri veya Mesaj
            results.length === 0
              ? React.createElement("p", { 
                  className: "text-muted", 
                  style: { 
                    textAlign: "center", 
                    padding: "20px",
                    margin: "0",
                    background: "rgba(15, 23, 42, 0.5)",
                    borderRadius: "8px",
                    fontSize: "13px"
                  } 
                }, "Bu sınav için henüz sonuç bulunmamaktadır.")
              : React.createElement(React.Fragment, null,
                  // İstatistik Kartları
                  React.createElement("div", { 
                    style: { 
                      display: "grid", 
                      gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
                      gap: "10px",
                      marginBottom: "12px"
                    } 
                  },
                    React.createElement("div", { 
                      style: {
                        background: "rgba(15, 23, 42, 0.6)",
                        padding: "12px",
                        borderRadius: "8px",
                        border: "1px solid rgba(148, 163, 184, 0.1)"
                      }
                    },
                      React.createElement("div", { style: { fontSize: "11px", color: "#94a3b8", marginBottom: "6px" } }, "Toplam Katılımcı"),
                      React.createElement("div", { style: { fontSize: "20px", fontWeight: "600", color: "#60a5fa" } }, results.length)
                    ),
                    React.createElement("div", { 
                      style: {
                        background: "rgba(15, 23, 42, 0.6)",
                        padding: "12px",
                        borderRadius: "8px",
                        border: "1px solid rgba(148, 163, 184, 0.1)"
                      }
                    },
                      React.createElement("div", { style: { fontSize: "11px", color: "#94a3b8", marginBottom: "6px" } }, "Ortalama Puan"),
                      React.createElement("div", { style: { fontSize: "20px", fontWeight: "600", color: "#fbbf24" } }, 
                        (results.reduce((sum, r) => sum + r.score, 0) / results.length).toFixed(2)
                      )
                    ),
                    React.createElement("div", { 
                      style: {
                        background: "rgba(15, 23, 42, 0.6)",
                        padding: "12px",
                        borderRadius: "8px",
                        border: "1px solid rgba(148, 163, 184, 0.1)"
                      }
                    },
                      React.createElement("div", { style: { fontSize: "11px", color: "#94a3b8", marginBottom: "6px" } }, "En Yüksek"),
                      React.createElement("div", { style: { fontSize: "20px", fontWeight: "600", color: "#10b981" } }, 
                        Math.max(...results.map(r => r.score)).toFixed(2)
                      )
                    ),
                    React.createElement("div", { 
                      style: {
                        background: "rgba(15, 23, 42, 0.6)",
                        padding: "12px",
                        borderRadius: "8px",
                        border: "1px solid rgba(148, 163, 184, 0.1)"
                      }
                    },
                      React.createElement("div", { style: { fontSize: "11px", color: "#94a3b8", marginBottom: "6px" } }, "En Düşük"),
                      React.createElement("div", { style: { fontSize: "20px", fontWeight: "600", color: "#ef4444" } }, 
                        Math.min(...results.map(r => r.score)).toFixed(2)
                      )
                    )
                  ),
                  
                  // Sonuçlar Tablosu
                  React.createElement("table", { 
                    className: "data-table instructor-results-table",
                    style: { marginTop: "10px" }
                  },
                    React.createElement("thead", null,
                      React.createElement("tr", null,
                        React.createElement("th", { className: "result-student-col" }, "Öğrenci"),
                        React.createElement("th", { className: "result-score-col" }, "Puan"),
                        React.createElement("th", { className: "result-start-col" }, "Başlangıç"),
                        React.createElement("th", { className: "result-end-col" }, "Bitiş")
                      )
                    ),
                    React.createElement("tbody", null,
                      results.map(result => React.createElement("tr", { key: result.id },
                        React.createElement("td", { className: "result-student-col" }, result.student_name),
                        React.createElement("td", { className: "result-score-col" }, 
                          React.createElement("span", { 
                            className: "badge",
                            style: { 
                              background: result.score >= 70 ? "rgba(16, 185, 129, 0.2)" : result.score >= 50 ? "rgba(245, 158, 11, 0.2)" : "rgba(239, 68, 68, 0.2)",
                              color: result.score >= 70 ? "#10b981" : result.score >= 50 ? "#f59e0b" : "#ef4444",
                              border: result.score >= 70 ? "1px solid rgba(16, 185, 129, 0.3)" : result.score >= 50 ? "1px solid rgba(245, 158, 11, 0.3)" : "1px solid rgba(239, 68, 68, 0.3)",
                              padding: "4px 12px",
                              borderRadius: "12px",
                              fontSize: "13px",
                              fontWeight: "600"
                            }
                          }, result.score.toFixed(2))
                        ),
                        React.createElement("td", { className: "result-start-col" }, result.start_time ? new Date(result.start_time).toLocaleString('tr-TR') : React.createElement("span", { className: "text-muted" }, "-")),
                        React.createElement("td", { className: "result-end-col" }, result.end_time ? new Date(result.end_time).toLocaleString('tr-TR') : React.createElement("span", { className: "text-muted" }, "-"))
                      ))
                    )
                  )
                )
          )
        )
      )
    );
  };

  const renderAveragesTab = () => {
    return React.createElement("div", { className: "section" },
      React.createElement("h3", null, `${selectedCourse.name} - Ders Ortalamaları`),
      courseAverages.length === 0
        ? React.createElement("p", null, "Henüz sınav sonucu bulunmamaktadır.")
        : React.createElement(React.Fragment, null,
            React.createElement("div", { className: "stats" },
              React.createElement("div", { className: "stat-card" },
                React.createElement("h4", null, "Toplam Öğrenci"),
                React.createElement("p", { className: "stat-value" }, courseAverages.length)
              ),
              React.createElement("div", { className: "stat-card" },
                React.createElement("h4", null, "Sınıf Ortalaması"),
                React.createElement("p", { className: "stat-value" }, 
                  (() => {
                    const studentsWithScores = courseAverages.filter(s => s.scores.length > 0);
                    if (studentsWithScores.length === 0) return "0.00";
                    return (studentsWithScores.reduce((sum, s) => sum + s.average, 0) / studentsWithScores.length).toFixed(2);
                  })()
                )
              ),
              React.createElement("div", { className: "stat-card" },
                React.createElement("h4", null, "Sınava Katılan"),
                React.createElement("p", { className: "stat-value" }, courseAverages.filter(s => s.scores.length > 0).length)
              )
            ),
            React.createElement("table", { className: "data-table instructor-averages-table" },
              React.createElement("thead", null,
                React.createElement("tr", null,
                  React.createElement("th", { className: "avg-student-col" }, "Öğrenci"),
                  React.createElement("th", { className: "avg-score-col" }, "Ortalama"),
                  React.createElement("th", { className: "avg-details-col" }, "Sınav Detayları")
                )
              ),
              React.createElement("tbody", null,
                courseAverages.map(student => React.createElement("tr", { key: student.student_id },
                  React.createElement("td", { className: "avg-student-col" }, student.student_name),
                  React.createElement("td", { className: "avg-score-col" }, 
                    student.scores.length === 0
                      ? React.createElement("span", { 
                          className: "badge",
                          style: { 
                            background: "rgba(148, 163, 184, 0.2)",
                            color: "#94a3b8",
                            border: "1px solid rgba(148, 163, 184, 0.3)",
                            padding: "4px 12px",
                            borderRadius: "12px",
                            fontSize: "13px",
                            fontWeight: "600"
                          }
                        }, "Sınava Katılmadı")
                      : React.createElement("span", { 
                          className: "badge",
                          style: { 
                            background: student.average >= 70 ? "rgba(16, 185, 129, 0.2)" : student.average >= 50 ? "rgba(245, 158, 11, 0.2)" : "rgba(239, 68, 68, 0.2)",
                            color: student.average >= 70 ? "#10b981" : student.average >= 50 ? "#f59e0b" : "#ef4444",
                            border: student.average >= 70 ? "1px solid rgba(16, 185, 129, 0.3)" : student.average >= 50 ? "1px solid rgba(245, 158, 11, 0.3)" : "1px solid rgba(239, 68, 68, 0.3)",
                            padding: "4px 12px",
                            borderRadius: "12px",
                            fontSize: "13px",
                            fontWeight: "600"
                          }
                        }, student.average.toFixed(2))
                  ),
                  React.createElement("td", { className: "avg-details-col" },
                    student.scores.length === 0
                      ? React.createElement("span", { className: "text-muted" }, "Henüz sınava girmemiş")
                      : React.createElement("div", { className: "score-details" },
                          student.scores.map((score, idx) => React.createElement("div", { key: idx, className: "score-item" }, `${score.test_name}: ${score.score.toFixed(2)} (Ağırlık: %${score.weight})`))
                        )
                  )
                ))
              )
            )
          )
    );
  };

  const dashboardContent = [];
  if (selectedCourse) {
    dashboardContent.push(renderTabs());
    if (activeTab === "courses") dashboardContent.push(renderStudentsTab());
    if (activeTab === "tests") dashboardContent.push(renderTestsTab());
    if (activeTab === "results") dashboardContent.push(renderResultsTab());
    if (activeTab === "averages") dashboardContent.push(renderAveragesTab());
  }

  return React.createElement("div", { className: "dashboard" },
    renderHeader(),
    renderMessage(),
    React.createElement("div", { className: "dashboard-content" },
      renderCourseSelection(),
      ...dashboardContent
    ),
    renderTestModal(),
    renderQuestionModal(),
    renderQuestionsModal()
  );
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(React.createElement(InstructorDashboard));
