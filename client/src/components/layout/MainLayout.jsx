import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useSystemStatus } from '../../hooks/useSystemStatus';
import { AuthModal } from '../auth/AuthModal';
import { BookingModal } from '../booking/BookingModal';
import { Navbar } from './Navbar';

export function MainLayout() {
  const systemStatus = useSystemStatus();
  const [bookingState, setBookingState] = useState({
    open: false,
    venue: null,
  });
  const [authState, setAuthState] = useState({
    open: false,
    mode: 'login',
  });

  const openBooking = (venue = null) =>
    setBookingState({ open: true, venue });
  const closeBooking = () => setBookingState({ open: false, venue: null });

  const openAuth = (mode = 'login') => setAuthState({ open: true, mode });
  const closeAuth = () => setAuthState({ open: false, mode: 'login' });

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-gradient-to-br from-[#F7F8FD] via-[#F2F5FF] to-[#F4F0FC] text-slate-900">
      {/* Decorative background */}
      <div className="pattern-grid pointer-events-none absolute inset-0 mask-fade-b" />
      <div className="animate-float pointer-events-none absolute -left-24 top-20 h-80 w-80 rounded-full bg-indigo-300/30 blur-3xl" />
      <div className="animate-float pointer-events-none absolute -right-24 top-96 h-96 w-96 rounded-full bg-violet-300/30 blur-3xl [animation-delay:3s]" />
      <Navbar
        socketConnected={systemStatus.socketConnected}
        onOpenBooking={openBooking}
        onOpenAuth={openAuth}
      />

      <main className="relative mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Outlet
          context={{
            ...systemStatus,
            openBooking,
            openAuth,
          }}
        />
      </main>

      <footer className="glass relative border-t border-slate-200/70 py-5 text-center text-xs font-medium text-slate-500">
        Real-Time AI Forecasts &bull; Virtual Token Booking &bull; Smart Turn
        Alerts
      </footer>

      <BookingModal
        isOpen={bookingState.open}
        initialVenue={bookingState.venue}
        onClose={closeBooking}
      />
      <AuthModal
        isOpen={authState.open}
        defaultMode={authState.mode}
        onClose={closeAuth}
      />
    </div>
  );
}
