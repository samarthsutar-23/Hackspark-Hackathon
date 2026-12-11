import { Outlet } from 'react-router-dom';
import { useSystemStatus } from '../../hooks/useSystemStatus';
import { Navbar } from './Navbar';

export function UserLayout() {
  const systemStatus = useSystemStatus();

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar socketConnected={systemStatus.socketConnected} />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet context={systemStatus} />
      </main>
    </div>
  );
}
