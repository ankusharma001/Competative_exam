import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext.jsx";
import { ThemeProvider } from "./contexts/ThemeContext.jsx";
import { ToastProvider } from "./contexts/ToastContext.jsx";
import { AdminPage } from "./pages/AdminPage.jsx";
import { ExamPage } from "./pages/ExamPage.jsx";
import { ExamsPage } from "./pages/ExamsPage.jsx";
import { LandingPage } from "./pages/LandingPage.jsx";
import { ProfilePage } from "./pages/ProfilePage.jsx";
import { SubjectPage } from "./pages/SubjectPage.jsx";

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/exams" element={<ExamsPage />} />
              <Route path="/exam/:examId" element={<ExamPage />} />
              <Route path="/subject/:subjectId" element={<SubjectPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
