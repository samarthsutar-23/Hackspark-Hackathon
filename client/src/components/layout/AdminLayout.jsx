import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useSystemStatus } from '../../hooks/useSystemStatus';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const systemStatus = useSystemStatus();

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        socketConnected={systemStatus.socketConnected}
        showMenuButton
        onOpenSidebar={() => setSidebarOpen(true)}
      />
      <div className="mx-auto flex max-w-7xl">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-8">
          <Outlet context={systemStatus} />
        </main>
      </div>
    </div>
  );
}
