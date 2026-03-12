import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/layout/Layout';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { DashboardPage } from './pages/Dashboard/DashboardPage';
import { TicketsPage } from './pages/Tickets/TicketsPage';
import { CreateTicketPage } from './pages/Tickets/CreateTicketPage';
import { TicketDetailPage } from './pages/Tickets/TicketDetailPage';
import { JobsPage } from './pages/Jobs/JobsPage';
import { CreateJobPage } from './pages/Jobs/CreateJobPage';
import { JobDetailPage } from './pages/Jobs/JobDetailPage';
import { ProfilePage } from './pages/Profile/ProfilePage';
import { SettingsPage } from './pages/Settings/SettingsPage';
import { NotificationsPage } from './pages/Notifications/NotificationsPage';
import { WorkloadPage } from './pages/Workload/WorkloadPage';
import { ReportsPage } from './pages/Reports/ReportsPage';
import { RoutingRulesPage } from './pages/RoutingRules/RoutingRulesPage';
import { QuotationsPage } from './pages/Quotations/QuotationsPage';
import { CreateQuotationPage } from './pages/Quotations/CreateQuotationPage';
import { QuotationDetailPage } from './pages/Quotations/QuotationDetailPage';
import { EditQuotationPage } from './pages/Quotations/EditQuotationPage';
import { AdminUsersPage } from './pages/Admin/AdminUsersPage';
import { AnalyticsPage } from './pages/Analytics/AnalyticsPage';
import { WorkflowRulesPage } from './pages/automation/WorkflowRulesPage';
import { ContactsPage } from './pages/Contacts/ContactsPage';
import { AccountsPage } from './pages/Accounts/AccountsPage';
import { ContentPage } from './pages/Content/ContentPage';
import { NewsletterPage } from './pages/Newsletter/NewsletterPage';
import { PublicPortalPage } from './pages/Portal/PublicPortalPage';

const AppRoutes = () => {
  const { isAuthenticated } = useAuth();

  return (
    <Routes>
      {/* Public self-service portal — no auth required */}
      <Route path="/portal" element={<PublicPortalPage />} />

      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <LoginPage />}
      />
      <Route
        path="/register"
        element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <RegisterPage />}
      />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />

        <Route path="tickets" element={<TicketsPage />} />
        <Route path="tickets/new" element={<CreateTicketPage />} />
        <Route path="tickets/:id" element={<TicketDetailPage />} />

        <Route path="jobs" element={<JobsPage />} />
        <Route path="jobs/new" element={<CreateJobPage />} />
        <Route path="jobs/:id" element={<JobDetailPage />} />

        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="workload" element={<WorkloadPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="routing-rules" element={<RoutingRulesPage />} />

        <Route path="quotations" element={<QuotationsPage />} />
        <Route path="quotations/new" element={<CreateQuotationPage />} />
        <Route path="quotations/:id" element={<QuotationDetailPage />} />
        <Route path="quotations/:id/edit" element={<EditQuotationPage />} />

        <Route path="accounts" element={<AccountsPage />} />
        <Route path="contacts" element={<ContactsPage />} />
        <Route path="content" element={<ContentPage />} />
        <Route path="newsletter" element={<NewsletterPage />} />

        <Route path="admin/users" element={<AdminUsersPage />} />
        <Route path="automation" element={<WorkflowRulesPage />} />

        <Route path="profile" element={<ProfilePage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};

function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <Router>
          <AppRoutes />
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: '#1f2937',
                color: '#f9fafb',
                borderRadius: '0.75rem',
                fontSize: '0.875rem',
              },
              success: { iconTheme: { primary: '#16a34a', secondary: '#fff' } },
              error: { iconTheme: { primary: '#dc2626', secondary: '#fff' } },
            }}
          />
        </Router>
      </NotificationProvider>
    </AuthProvider>
  );
}

export default App;
