import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MainLayout } from '../components/layout/MainLayout';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { CrowdForecastPage } from '../pages/CrowdForecastPage';
import { LandingPage } from '../pages/LandingPage';
import { MyTokensPage } from '../pages/MyTokensPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ProfilePage } from '../pages/ProfilePage';
import { TokenTrackerPage } from '../pages/TokenTrackerPage';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/tracker" element={<TokenTrackerPage />} />
          <Route path="/tracker/:tokenId" element={<TokenTrackerPage />} />
          <Route path="/my-tokens" element={<MyTokensPage />} />
          <Route path="/forecast" element={<CrowdForecastPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
