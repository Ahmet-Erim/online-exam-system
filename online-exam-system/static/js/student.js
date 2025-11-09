function StudentDashboard() {
  const [currentUser, setCurrentUser] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [activeTab, setActiveTab] = React.useState("tests");
  
  // State for data
  const [courses, setCourses] = React.useState([]);
  const [tests, setTests] = React.useState([]);
  const [results, setResults] = React.useState([]);
  const [selectedCourseFilter, setSelectedCourseFilter] = React.useState("all"); // "all" veya course_id

  // Test taking states
  const [activeTest, setActiveTest] = React.useState(null);
  const [testQuestions, setTestQuestions] = React.useState([]);
  const [answers, setAnswers] = React.useState({});
  const [timeRemaining, setTimeRemaining] = React.useState(0);
  const [testStartTime, setTestStartTime] = React.useState(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = React.useState(0);
  
  // Result states
  const [testResult, setTestResult] = React.useState(null);
  const [showResult, setShowResult] = React.useState(false);

  const [message, setMessage] = React.useState(null);

  // Check authentication
  React.useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then(res => {
        if (!res.ok) throw new Error("Not authenticated");
        return res.json();
      })
      .then(data => {
        if (data.role !== "Öğrenci") {
          alert("Bu sayfaya erişim yetkiniz yok!");
          window.location.href = "/";
          return;
        }
        setCurrentUser(data);
        setLoading(false);
        loadCourses();
        loadAllTests();
        loadResults();
      })
      .catch((err) => {
        console.error("Auth error:", err);
        window.location.href = "/";
      });
  }, []);

  // Timer for test countdown
  React.useEffect(() => {
    if (activeTest && timeRemaining > 0) {
      const timer = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            handleSubmitTest();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      
      return () => clearInterval(timer);
    }
  }, [activeTest, timeRemaining]);

  const loadCourses = async () => {
    try {
      const res = await fetch("/api/student/courses", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setCourses(data);
      }
    } catch (err) {
      showMessage("error", "Dersler yüklenirken hata oluştu");
    }
  };

  const loadAllTests = async () => {
    try {
      const res = await fetch("/api/student/tests/all", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setTests(data);
      }
    } catch (err) {
      showMessage("error", "Testler yüklenirken hata oluştu");
    }
  };

  const loadResults = async () => {
    try {
      const res = await fetch("/api/student/results", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setResults(data);
      }
    } catch (err) {
      showMessage("error", "Sonuçlar yüklenirken hata oluştu");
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

  const handleStartTest = async (testId) => {
    if (!confirm("Teste başlamak istediğinizden emin misiniz? Test süreniz 10 dakikadır ve sadece 1 kez girebilirsiniz.")) {
      return;
    }

    try {
      const res = await fetch(`/api/student/tests/${testId}/start`, {
        method: "POST",
        credentials: "include"
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      setActiveTest(data.test);
      setTestQuestions(data.questions);
      setTimeRemaining(data.duration_minutes * 60);
      setTestStartTime(new Date(data.start_time));
      setAnswers({});
      setCurrentQuestionIndex(0); // İlk sorudan başla
      showMessage("success", "Test başladı! Başarılar!");
      setActiveTab("test-active");
    } catch (err) {
      showMessage("error", err.message);
    }
  };

  const handleAnswerChange = (questionId, answer) => {
    // Önce cevabı kaydet
    const newAnswers = {
      ...answers,
      [questionId]: answer
    };
    setAnswers(newAnswers);
    
    // Otomatik olarak sonraki soruya geç (sadece son soru değilse)
    if (currentQuestionIndex < testQuestions.length - 1) {
      setTimeout(() => {
        setCurrentQuestionIndex(currentQuestionIndex + 1);
      }, 400); // Kısa bir gecikme ile sonraki soruya geç
    }
  };

  const handleSubmitTest = async () => {
    if (!activeTest) return;

    const unanswered = testQuestions.filter(q => !answers[q.id]);
    if (unanswered.length > 0 && timeRemaining > 0) {
      if (!confirm(`${unanswered.length} soru cevaplanmadı. Yine de göndermek istiyor musunuz?`)) {
        return;
      }
    }

    try {
      const res = await fetch(`/api/student/tests/${activeTest.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ answers })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      setTestResult(data);
      setShowResult(true);
      setActiveTest(null);
      setTestQuestions([]);
      setAnswers({});
      setTimeRemaining(0);
      setCurrentQuestionIndex(0);
      setActiveTab("tests"); // Test bittikten sonra sınavlar sekmesine dön
      
      loadCourses(); // Kursları yeniden yükle (ders ortalamaları için)
      loadAllTests(); // Testleri yeniden yükle
      loadResults(); // Sonuçları yeniden yükle
      
      showMessage("success", "Test başarıyla tamamlandı!");
    } catch (err) {
      showMessage("error", err.message);
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getTestStatusBadge = (test) => {
    if (test.has_taken) {
      return React.createElement("span", { className: "badge badge-completed" }, "Tamamlandı");
    }
    if (test.is_active) {
      return React.createElement("span", { className: "badge badge-active" }, "Aktif");
    }
    if (test.is_upcoming) {
      return React.createElement("span", { className: "badge badge-upcoming" }, "Yaklaşan");
    }
    if (test.is_finished) {
      return React.createElement("span", { className: "badge badge-finished" }, "Süresi Doldu");
    }
    return null;
  };

  if (loading) {
    return React.createElement("div", { className: "loading" }, "Yükleniyor...");
  }

  if (activeTest && activeTab === "test-active") {
    const timeWarning = timeRemaining < 120;
    const progress = Object.keys(answers).length;
    const currentQuestion = testQuestions[currentQuestionIndex];
    
    if (!currentQuestion) {
      return React.createElement("div", { className: "loading" }, "Yükleniyor...");
    }

    return React.createElement("div", { className: "test-container" },
      React.createElement("div", { className: "test-header" },
        React.createElement("div", { className: "test-info" },
          React.createElement("h2", null, activeTest.name),
          React.createElement("p", null, `Soru ${currentQuestionIndex + 1} / ${testQuestions.length}`)
        ),
        React.createElement("div", { className: `test-timer ${timeWarning ? 'warning' : ''}` },
          React.createElement("div", { className: "timer-icon" }, "⏱️"),
          React.createElement("div", { className: "timer-value" }, formatTime(timeRemaining))
        )
      ),
      React.createElement("div", { className: "test-progress" },
        React.createElement("div", { className: "progress-bar" },
          React.createElement("div", {
            className: "progress-fill",
            style: { width: `${(progress / testQuestions.length) * 100}%` }
          })
        ),
        React.createElement("p", null, `${progress} / ${testQuestions.length} soru cevaplanmış`)
      ),
      React.createElement("div", { className: "test-questions" },
        React.createElement("div", { className: "test-question-card" },
          React.createElement("div", { className: "question-number" }, `Soru ${currentQuestionIndex + 1}`),
          React.createElement("p", { className: "question-text" }, currentQuestion.question_text),
          React.createElement("div", { className: "question-options" },
            ['A', 'B', 'C', 'D'].map(option => React.createElement("label", { 
              key: option, 
              className: `option-label ${answers[currentQuestion.id] === option ? 'selected' : ''}`,
              onClick: () => handleAnswerChange(currentQuestion.id, option)
            },
              React.createElement("input", {
                type: "radio",
                name: `question-${currentQuestion.id}`,
                value: option,
                checked: answers[currentQuestion.id] === option,
                onChange: () => {}, // onClick ile kontrol ediliyor
                style: { display: 'none' } // Radio butonunu gizle, sadece label ile kontrol et
              }),
              React.createElement("span", { className: "option-letter" }, option),
              React.createElement("span", { className: "option-text" }, currentQuestion[`option_${option.toLowerCase()}`])
            ))
          )
        )
      ),
      React.createElement("div", { className: "test-footer" },
        React.createElement("div", { style: { display: 'flex', gap: '10px', justifyContent: 'center', alignItems: 'center' } },
          currentQuestionIndex > 0 && React.createElement("button", { 
            onClick: () => setCurrentQuestionIndex(prev => prev - 1), 
            className: "btn btn-secondary" 
          }, "← Önceki Soru"),
          currentQuestionIndex < testQuestions.length - 1 && React.createElement("button", { 
            onClick: () => setCurrentQuestionIndex(prev => prev + 1), 
            className: "btn btn-secondary" 
          }, "Sonraki Soru →"),
          React.createElement("button", { 
            onClick: handleSubmitTest, 
            className: "btn btn-primary btn-large",
            style: { marginLeft: '20px' }
          }, "Testi Bitir ve Gönder")
        )
      )
    );
  }

  const ResultModal = () => {
    if (!showResult || !testResult) return null;

    return React.createElement("div", { className: "modal" },
      React.createElement("div", { className: "modal-content result-modal" },
        React.createElement("h2", null, "🎉 Test Tamamlandı!"),
        React.createElement("div", { className: "result-stats" },
          React.createElement("div", { className: "result-card your-score" },
            React.createElement("h3", null, "Sizin Puanınız"),
            React.createElement("div", { className: "score-value" }, testResult.score.toFixed(2)),
            React.createElement("p", null, `${testResult.correct_count} / ${testResult.total_questions} doğru`)
          ),
          React.createElement("div", { className: "result-card class-average" },
            React.createElement("h3", null, "Sınıf Ortalaması"),
            React.createElement("div", { className: "score-value" }, testResult.test_average.toFixed(2)),
            React.createElement("p", null,
              testResult.score >= testResult.test_average
                ? "Ortalamanın üstündesiniz! 👏"
                : "Bir sonraki sefere daha iyi olacak! 💪"
            )
          )
        ),
        React.createElement("button", {
          onClick: () => {
            setShowResult(false);
            setTestResult(null);
            setActiveTab("tests");
          },
          className: "btn btn-primary"
        }, "Tamam")
      )
    );
  };

  return React.createElement("div", { className: "dashboard" },
    React.createElement("header", { className: "dashboard-header" },
      React.createElement("h1", null, "Öğrenci Panel"),
      React.createElement("div", { className: "user-info" },
        React.createElement("span", null, `Hoş geldiniz, ${currentUser.full_name}`),
        React.createElement("button", { onClick: handleLogout, className: "btn btn-secondary" }, "Çıkış")
      )
    ),
    message && React.createElement("div", { className: `message ${message.type}` }, message.text),
    React.createElement(ResultModal),
    React.createElement("div", { className: "dashboard-content" },
      courses.length === 0
        ? React.createElement("div", { className: "section" },
            React.createElement("h2", null, "Derslerim"),
            React.createElement("p", null, "Henüz bir derse kayıtlı değilsiniz.")
          )
        : React.createElement(React.Fragment, null,
            React.createElement("div", { className: "tabs" },
              React.createElement("button", {
                className: activeTab === "tests" ? "active" : "",
                onClick: () => setActiveTab("tests")
              }, "Tüm Sınavlar"),
              React.createElement("button", {
                className: activeTab === "results" ? "active" : "",
                onClick: () => setActiveTab("results")
              }, "Sonuçlarım")
            ),
            activeTab === "tests" && React.createElement("div", { className: "section" },
              React.createElement("h3", null, "Tüm Sınavlarım"),
              React.createElement("div", { 
                className: "course-filter",
                style: { 
                  display: "flex", 
                  flexWrap: "wrap", 
                  gap: "10px", 
                  marginBottom: "20px",
                  padding: "15px",
                  background: "#1a1f2e",
                  borderRadius: "8px",
                  border: "1px solid #2d3748"
                }
              },
                React.createElement("button", {
                  onClick: () => setSelectedCourseFilter("all"),
                  className: `btn ${selectedCourseFilter === "all" ? "btn-primary" : "btn-secondary"}`,
                  style: { fontSize: "14px", padding: "8px 16px" }
                }, "Tüm Dersler"),
                courses.map(course => React.createElement("button", {
                  key: course.id,
                  onClick: () => setSelectedCourseFilter(course.id),
                  className: `btn ${selectedCourseFilter === course.id ? "btn-primary" : "btn-secondary"}`,
                  style: { fontSize: "14px", padding: "8px 16px" }
                }, course.name))
              ),
              tests.length === 0
                ? React.createElement("p", null, "Henüz sınav oluşturulmamış.")
                : (() => {
                    const filteredTests = selectedCourseFilter === "all" 
                      ? tests 
                      : tests.filter(test => test.course_id === selectedCourseFilter);
                    
                    return filteredTests.length === 0
                      ? React.createElement("p", { style: { textAlign: "center", color: "#94a3b8", marginTop: "20px" } }, 
                          "Bu derse ait sınav bulunmamaktadır.")
                      : React.createElement("div", { className: "tests-grid" },
                          filteredTests.map(test => React.createElement("div", { key: test.id, className: "test-card" },
                      React.createElement("div", { className: "test-card-header" },
                        React.createElement("h4", null, test.name),
                        getTestStatusBadge(test)
                      ),
                      React.createElement("div", { className: "test-card-body" },
                        React.createElement("p", { style: { color: "#60a5fa", fontWeight: "600", marginBottom: "10px" } }, 
                          React.createElement("strong", null, "Ders:"), ` ${test.course_name}`
                        ),
                        React.createElement("p", null, React.createElement("strong", null, "Öğretim Üyesi:"), ` ${test.instructor_name}`),
                        React.createElement("p", null, React.createElement("strong", null, "Başlangıç:"), ` ${new Date(test.start_time).toLocaleString('tr-TR')}`),
                        React.createElement("p", null, React.createElement("strong", null, "Bitiş:"), ` ${new Date(test.end_time).toLocaleString('tr-TR')}`),
                        React.createElement("p", null, React.createElement("strong", null, "Süre:"), ` ${test.duration_minutes} dakika`),
                        React.createElement("p", null, React.createElement("strong", null, "Ağırlık:"), ` %${test.weight}`),
                        React.createElement("p", null, React.createElement("strong", null, "Soru Sayısı:"), ` ${test.question_count}`),
                        test.has_taken && test.student_score !== null && React.createElement("div", { className: "test-score" },
                          React.createElement("strong", null, "Puanınız:"), ` ${test.student_score.toFixed(2)}`
                        )
                      ),
                      React.createElement("div", { className: "test-card-footer" },
                        test.has_taken
                          ? React.createElement("button", { className: "btn btn-secondary", disabled: true }, "Tamamlandı ✓")
                          : test.is_active && !test.has_taken
                            ? React.createElement("button", {
                                onClick: () => handleStartTest(test.id),
                                className: "btn btn-primary"
                              }, "Sınava Başla")
                            : test.is_upcoming
                              ? React.createElement("button", { className: "btn btn-secondary", disabled: true }, "Henüz Başlamadı")
                              : React.createElement("button", { className: "btn btn-secondary", disabled: true }, "Süresi Doldu")
                      )
                    ))
                  );
                  })()
            ),
            activeTab === "results" && React.createElement(React.Fragment, null,
              React.createElement("div", { className: "section" },
                React.createElement("h2", null, "Kayıtlı Derslerim"),
                React.createElement("div", { style: { display: "flex", flexWrap: "wrap", gap: "15px", marginTop: "15px" } },
                  courses.map(course => React.createElement("div", { 
                    key: course.id,
                    style: {
                      background: "#1a1f2e",
                      padding: "15px 20px",
                      borderRadius: "8px",
                      border: "1px solid #2d3748",
                      minWidth: "250px"
                    }
                  },
                    React.createElement("div", { style: { marginBottom: "8px" } },
                      React.createElement("strong", { style: { color: "#60a5fa", fontSize: "15px" } }, course.name)
                    ),
                    React.createElement("div", { style: { color: "#94a3b8", fontSize: "13px", marginBottom: "8px" } }, 
                      `Öğretim Üyesi: ${course.instructor_name || "Atanmamış"}`
                    ),
                    course.average !== null && course.average !== undefined
                      ? React.createElement("div", { 
                          style: { 
                            marginTop: "10px",
                            paddingTop: "10px",
                            borderTop: "1px solid #2d3748",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between"
                          } 
                        },
                          React.createElement("span", { style: { color: "#94a3b8", fontSize: "13px" } }, "Ders Ortalamanız:"),
                          React.createElement("strong", { 
                            style: { 
                              color: "#22c55e", 
                              fontSize: "18px",
                              fontWeight: "700"
                            } 
                          }, course.average)
                        )
                      : React.createElement("div", { 
                          style: { 
                            marginTop: "10px",
                            paddingTop: "10px",
                            borderTop: "1px solid #2d3748",
                            color: "#6b7280",
                            fontSize: "12px",
                            fontStyle: "italic"
                          } 
                        }, "Henüz sınav sonucu yok")
                  ))
                )
              ),
              React.createElement("div", { className: "section" },
                React.createElement("h3", null, "Tüm Sınav Sonuçlarım"),
              results.length === 0
                ? React.createElement("p", null, "Henüz tamamlanmış bir sınavınız bulunmamaktadır.")
                : React.createElement("table", null,
                    React.createElement("thead", null,
                      React.createElement("tr", null,
                        React.createElement("th", null, "Ders"),
                        React.createElement("th", null, "Sınav"),
                        React.createElement("th", null, "Puan"),
                        React.createElement("th", null, "Ağırlık"),
                        React.createElement("th", null, "Tarih")
                      )
                    ),
                    React.createElement("tbody", null,
                      results.map((result, index) => React.createElement("tr", { key: index },
                        React.createElement("td", null, result.course_name),
                        React.createElement("td", null, result.test_name),
                        React.createElement("td", null, React.createElement("strong", null, result.score.toFixed(2))),
                        React.createElement("td", null, `%${result.weight}`),
                        React.createElement("td", null, result.date ? new Date(result.date).toLocaleString('tr-TR') : '-')
                      ))
                    )
                  )
              )
            )
          )
    )
  );
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(React.createElement(StudentDashboard));
