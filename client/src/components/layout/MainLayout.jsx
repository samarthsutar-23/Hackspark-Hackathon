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
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-[#F7F8FD] via-[#F2F5FF] to-[#F4F0FC] text-slate-900">
      <Navbar
        socketConnected={systemStatus.socketConnected}
        onOpenBooking={openBooking}
        onOpenAuth={openAuth}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Outlet
          context={{
            ...systemStatus,
            openBooking,
            openAuth,
          }}
        />
      </main>

      <footer className="border-t border-slate-200/70 bg-white/60 py-5 text-center text-xs text-slate-500">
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
