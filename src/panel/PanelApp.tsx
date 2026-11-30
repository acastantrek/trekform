import { Navigate, Route, Routes } from 'react-router-dom'
import '../styles/panel.css'
import { AuthProvider } from './contexts/AuthContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AppLayout } from './layouts/AppLayout'
import { LoginPage } from './pages/LoginPage'
import { SetPasswordPage } from './pages/SetPasswordPage'
import { CoursesPage } from './pages/courses/CoursesPage'
import { CourseFormPage } from './pages/courses/CourseFormPage'
import { CategoriesPage } from './pages/courses/CategoriesPage'
import { SessionsPage } from './pages/sessions/SessionsPage'
import { BlogPostsPage } from './pages/blog/BlogPostsPage'
import { BlogPostFormPage } from './pages/blog/BlogPostFormPage'
import { BlogCategoriesPage } from './pages/blog/BlogCategoriesPage'
import { EnrollmentsPage } from './pages/enrollments/EnrollmentsPage'
import { SessionAlertsPage } from './pages/alerts/SessionAlertsPage'
import { UsersPage } from './pages/users/UsersPage'
import { DashboardPage } from './pages/dashboard/DashboardPage'
import { SiteStatsPage } from './pages/settings/SiteStatsPage'
import { CourseArticlesPage } from './pages/courseArticles/CourseArticlesPage'
import { CourseArticleFormPage } from './pages/courseArticles/CourseArticleFormPage'

export function PanelApp() {
  return (
    <div className="panel-app">
      <AuthProvider>
        <Routes>
          <Route path="login" element={<LoginPage />} />
          <Route path="set-password" element={<SetPasswordPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="cursos" element={<CoursesPage />} />
              <Route path="cursos/nuevo" element={<CourseFormPage />} />
              <Route path="cursos/:id" element={<CourseFormPage />} />
              <Route path="categorias" element={<CategoriesPage />} />
              <Route path="convocatorias" element={<SessionsPage />} />
              <Route path="blog" element={<BlogPostsPage />} />
              <Route path="blog/nuevo" element={<BlogPostFormPage />} />
              <Route path="blog/:id" element={<BlogPostFormPage />} />
              <Route path="blog-categorias" element={<BlogCategoriesPage />} />
              <Route path="inscripciones" element={<EnrollmentsPage />} />
              <Route path="avisos" element={<SessionAlertsPage />} />
              <Route path="articulos-cursos" element={<CourseArticlesPage />} />
              <Route path="articulos-cursos/nuevo" element={<CourseArticleFormPage />} />
              <Route path="articulos-cursos/:id" element={<CourseArticleFormPage />} />
              <Route path="cifras" element={<SiteStatsPage />} />
              <Route path="usuarios" element={<UsersPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/panel" replace />} />
        </Routes>
      </AuthProvider>
    </div>
  )
}
