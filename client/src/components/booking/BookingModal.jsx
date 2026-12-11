import { CheckCircle2, Clock, QrCode, Sparkles, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { tokensApi, venuesApi } from '../../services/apiClient';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

export function BookingModal({ isOpen, onClose, initialVenue = null }) {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [venues, setVenues] = useState([]);
  const [selectedVenueId, setSelectedVenueId] = useState('');
  const [selectedDepartmentId, setSelectedDepartmentId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [preferredDate, setPreferredDate] = useState(
    () => new Date().toISOString().split('T')[0]
  );
  const [partySize, setPartySize] = useState(1);
  const [travelTimeMinutes, setTravelTimeMinutes] = useState(15);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookedToken, setBookedToken] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setBookedToken(null);
    setError('');
    setCustomerName(user?.name || '');
    setContactInfo(user?.phone || user?.email || '');
    setTravelTimeMinutes(user?.defaultTravelMinutes || 15);

    venuesApi
      .list({ travelTime: user?.defaultTravelMinutes || 15 })
      .then((res) => {
        const list = res.venues || [];
        setVenues(list);
        const target =
          initialVenue && list.find((v) => v._id === initialVenue._id)
            ? initialVenue
            : list[0];
        if (target) {
          setSelectedVenueId(target._id);
          setSelectedDepartmentId(target.departments?.[0]?._id || '');
        }
      })
      .catch(() => {});
  }, [isOpen, initialVenue, user]);

  if (!isOpen) return null;

  const activeVenue = venues.find((v) => v._id === selectedVenueId);
  const departments = activeVenue?.departments || [];

  const handleVenueChange = (venueId) => {
    setSelectedVenueId(venueId);
    const v = venues.find((item) => item._id === venueId);
    setSelectedDepartmentId(v?.departments?.[0]?._id || '');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await tokensApi.book({
        customerName,
        contactInfo,
        venueId: selectedVenueId,
        departmentId: selectedDepartmentId,
        preferredDate,
        partySize: Number(partySize),
        travelTimeMinutes: Number(travelTimeMinutes),
        notes,
      });
      setBookedToken(res.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {bookedToken
                  ? 'Virtual Token Confirmed'
                  : 'Book Virtual Queue Token'}
              </h2>
              <p className="text-xs text-slate-500">
                {bookedToken
                  ? 'Show this QR code at check-in or track live wait predictions.'
                  : 'Reserve your spot remotely and arrive right on time.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {bookedToken ? (
          <div className="space-y-5 p-6">
            <div className="flex flex-col items-center justify-between gap-5 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-indigo-50/50 p-5 sm:flex-row">
              <div className="space-y-2 text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{bookedToken.status}</span>
                </div>
                <p className="text-3xl font-bold tracking-tight text-slate-900">
                  Token {bookedToken.tokenNumber}
                </p>
                <p className="text-sm font-medium text-slate-700">
                  {bookedToken.venue?.name}
                </p>
                <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                  <Badge variant="brand">
                    Queue: {bookedToken.department?.name}
                  </Badge>
                  <Badge variant="success">
                    Est. Wait: {bookedToken.estimatedWaitMinutes} min
                  </Badge>
                  {bookedToken.counter?.name ? (
                    <Badge variant="neutral">{bookedToken.counter.name}</Badge>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
                <QRCodeSVG
                  value={bookedToken.qrPayload || bookedToken.tokenNumber}
                  size={104}
                />
                <span className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-slate-500">
                  <QrCode className="h-3 w-3" /> Check-in QR
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-indigo-50/80 px-4 py-3 text-xs text-indigo-900">
              <span className="flex items-center gap-2 font-medium">
                <Clock className="h-4 w-4 text-indigo-600" />
                {bookedToken.arrivalRecommendation?.recommendation_message ||
                  `Estimated turn in ~${bookedToken.estimatedWaitMinutes} minutes.`}
              </span>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={onClose}>
                Done
              </Button>
              <Button
                onClick={() => {
                  onClose();
                  navigate(`/tracker/${bookedToken._id}`);
                }}
              >
                Open Live Token Tracker
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 p-6">
            {error ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Phone or Email *
                </label>
                <input
                  type="text"
                  required
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Venue *
                </label>
                <select
                  required
                  value={selectedVenueId}
                  onChange={(e) => handleVenueChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                >
                  {venues.map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Department / Service *
                </label>
                <select
                  required
                  value={selectedDepartmentId}
                  onChange={(e) => setSelectedDepartmentId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                >
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name} (~{d.avgServiceMinutes}m/visit)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Preferred Date
                </label>
                <input
                  type="date"
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Number of People
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={partySize}
                  onChange={(e) => setPartySize(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Travel Time (min)
                </label>
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={travelTimeMinutes}
                  onChange={(e) => setTravelTimeMinutes(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Optional Notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any accessibility requirements, document notes, or seating preferences..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting || !selectedDepartmentId}>
                {submitting ? 'Generating Token...' : 'Confirm Virtual Token'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
