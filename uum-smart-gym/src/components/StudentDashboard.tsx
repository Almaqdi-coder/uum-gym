import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Dumbbell,
  QrCode,
  Search,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { Booking, GymSlot, GymZone, UserProfile } from '../types/gym';
import {
  canCancelBooking,
  formatReadableDate,
  formatTime12h,
  getOffsetDateStr,
  getTodayDateStr,
  minutesUntilSlot,
} from '../lib/gymUtils';

interface StudentDashboardProps {
  profile: UserProfile;
  slots: GymSlot[];
  bookings: Booking[];
  onBookSlot: (slot: GymSlot) => Promise<void>;
  onCancelBooking: (booking: Booking) => Promise<void>;
  onOpenQrPass: (booking: Booking) => void;
  onUpdateProfile: (updates: { uumId: string; name: string; phone: string; faculty: string }) => Promise<void>;
}

const ZONES: ('All' | GymZone)[] = [
  'All',
  'Strength & Free Weights',
  'Cardio & Conditioning',
  'Functional Turf',
  'All Campus Zones',
];

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  profile,
  slots,
  bookings,
  onBookSlot,
  onCancelBooking,
  onOpenQrPass,
  onUpdateProfile,
}) => {
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'tomorrow'>('all');
  const [zoneFilter, setZoneFilter] = useState<'All' | GymZone>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [busySlotId, setBusySlotId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [editName, setEditName] = useState(profile.name);
  const [editPhone, setEditPhone] = useState(profile.phone || '');
  const [editFaculty, setEditFaculty] = useState(profile.faculty || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const today = getTodayDateStr();
  const tomorrow = getOffsetDateStr(1);

  const confirmedSlotIds = useMemo(() => {
    return new Set(bookings.filter((b) => b.status === 'confirmed').map((b) => b.slotId));
  }, [bookings]);

  const upcomingBookings = useMemo(() => {
    return bookings
      .filter((b) => b.status === 'confirmed' && b.slotDate >= today)
      .sort((a, b) => `${a.slotDate} ${a.startTime}`.localeCompare(`${b.slotDate} ${b.startTime}`));
  }, [bookings, today]);

  const completedCount = useMemo(
    () => bookings.filter((b) => b.status === 'completed').length,
    [bookings]
  );

  const nextBooking = upcomingBookings[0] || null;

  const filteredSlots = useMemo(() => {
    return slots
      .filter((s) => s.isActive && s.slotDate >= today)
      .filter((s) => {
        if (dateFilter === 'today') return s.slotDate === today;
        if (dateFilter === 'tomorrow') return s.slotDate === tomorrow;
        return true;
      })
      .filter((s) => (zoneFilter === 'All' ? true : s.zone === zoneFilter))
      .filter((s) => {
        if (!searchTerm.trim()) return true;
        const q = searchTerm.toLowerCase();
        return s.title.toLowerCase().includes(q) || s.zone.toLowerCase().includes(q);
      })
      .sort((a, b) => `${a.slotDate} ${a.startTime}`.localeCompare(`${b.slotDate} ${b.startTime}`));
  }, [slots, today, tomorrow, dateFilter, zoneFilter, searchTerm]);

  const handleReserve = async (slot: GymSlot) => {
    setFeedback(null);
    setBusySlotId(slot.id);
    try {
      await onBookSlot(slot);
      setFeedback({
        type: 'success',
        text: `Reserved "${slot.title}" for ${formatReadableDate(slot.slotDate)} at ${formatTime12h(slot.startTime)}. Your QR pass is ready below.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to complete booking.',
      });
    } finally {
      setBusySlotId(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setFeedback(null);
    try {
      await onCancelBooking(cancelTarget);
      setFeedback({
        type: 'success',
        text: `Cancelled booking for ${formatReadableDate(cancelTarget.slotDate)} (${formatTime12h(cancelTarget.startTime)}).`,
      });
      setCancelTarget(null);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Cancellation failed.',
      });
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await onUpdateProfile({
        uumId: profile.uumId,
        name: editName.trim() || profile.name,
        phone: editPhone.trim(),
        faculty: editFaculty.trim(),
      });
      setEditingProfile(false);
      setFeedback({ type: 'success', text: 'Campus member profile updated.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not update profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-10">
      {/* Header & Profile Summary */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-8 border-b border-blue-400/15">
        <div>
          <p className="text-xs font-medium text-blue-400 mb-1.5">
            UUM Member Workspace · {profile.faculty || 'Universiti Utara Malaysia'}
          </p>
          <h1 className="font-display text-4xl font-bold text-white tracking-tight">
            Welcome back, {profile.name}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
            <span className="font-mono text-blue-300">UUM ID: {profile.uumId}</span>
            <span aria-hidden="true">·</span>
            <span>{profile.email}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{profile.role} Access</span>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {nextBooking && (
            <button
              type="button"
              onClick={() => onOpenQrPass(nextBooking)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              Next Entry Pass
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEditName(profile.name);
              setEditPhone(profile.phone || '');
              setEditFaculty(profile.faculty || '');
              setEditingProfile((prev) => !prev);
            }}
            className="px-4 py-2.5 bg-[#0C192E] hover:bg-[#132544] border border-blue-400/20 text-slate-200 text-sm font-medium rounded-lg transition-colors cursor-pointer"
          >
            {editingProfile ? 'Close Profile' : 'Edit Profile'}
          </button>
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-center justify-between gap-4 ${
            feedback.type === 'success'
              ? 'bg-emerald-950/50 border-emerald-500/30 text-emerald-200'
              : 'bg-rose-950/50 border-rose-500/30 text-rose-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline opacity-80 hover:opacity-100 cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Optional Profile Editor */}
      {editingProfile && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-[#0B172B] border border-blue-400/20 rounded-xl p-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full px-3.5 py-2 bg-[#060D1A] border border-blue-400/20 rounded-lg text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Phone Number</label>
            <input
              type="tel"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
              placeholder="+60 1X-XXXX XXXX"
              className="w-full px-3.5 py-2 bg-[#060D1A] border border-blue-400/20 rounded-lg text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Faculty / School</label>
            <input
              type="text"
              value={editFaculty}
              onChange={(e) => setEditFaculty(e.target.value)}
              className="w-full px-3.5 py-2 bg-[#060D1A] border border-blue-400/20 rounded-lg text-sm text-white"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="py-2.5 px-4 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
          >
            {savingProfile ? 'Saving…' : 'Save Changes'}
          </button>
        </form>
      )}

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0B172B] border border-blue-400/15 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Upcoming Sessions</span>
            <Calendar className="w-4 h-4 text-blue-400" />
          </div>
          <p className="font-display text-3xl font-bold text-white tabular-nums">
            {upcomingBookings.length}
          </p>
          <p className="text-xs text-slate-400 mt-1">Active confirmed reservations</p>
        </div>

        <div className="bg-[#0B172B] border border-blue-400/15 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Completed Check-Ins</span>
            <UserCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="font-display text-3xl font-bold text-white tabular-nums">
            {completedCount}
          </p>
          <p className="text-xs text-slate-400 mt-1">Verified campus workouts</p>
        </div>

        <div className="bg-[#0B172B] border border-blue-400/15 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Open Campus Slots</span>
            <Dumbbell className="w-4 h-4 text-blue-400" />
          </div>
          <p className="font-display text-3xl font-bold text-white tabular-nums">
            {slots.filter((s) => s.isActive && s.slotDate >= today && s.currentBookings < s.maxCapacity).length}
          </p>
          <p className="text-xs text-slate-400 mt-1">Available to reserve now</p>
        </div>

        <div className="bg-[#0B172B] border border-blue-400/15 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Next Session</span>
            <Clock className="w-4 h-4 text-blue-400" />
          </div>
          {nextBooking ? (
            <>
              <p className="font-display text-2xl font-bold text-white tabular-nums">
                {formatReadableDate(nextBooking.slotDate)} · {formatTime12h(nextBooking.startTime)}
              </p>
              <p className="text-xs text-blue-300 mt-1 truncate">{nextBooking.zone}</p>
            </>
          ) : (
            <>
              <p className="font-display text-2xl font-bold text-slate-300">No Upcoming</p>
              <p className="text-xs text-slate-400 mt-1">Pick a slot below to start</p>
            </>
          )}
        </div>
      </div>

      {/* Section 1: Available Training Slots */}
      <section className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-bold text-white tracking-tight">
              Available Training Slots
            </h2>
            <p className="text-sm text-slate-400">
              Select a date and zone to reserve your spot at the Sintok Sports Complex.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Date segmented filter */}
            <div className="flex items-center gap-1 p-1 bg-[#0B172B] border border-blue-400/15 rounded-lg">
              {(
                [
                  { id: 'all', label: 'All Dates' },
                  { id: 'today', label: 'Today' },
                  { id: 'tomorrow', label: 'Tomorrow' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDateFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    dateFilter === tab.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search session or zone…"
                className="pl-9 pr-3.5 py-2 bg-[#0B172B] border border-blue-400/15 rounded-lg text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 w-52"
              />
            </div>
          </div>
        </div>

        {/* Zone filter tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {ZONES.map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZoneFilter(z)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                zoneFilter === z
                  ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                  : 'bg-[#0B172B] border-blue-400/15 text-slate-400 hover:text-slate-200'
              }`}
            >
              {z}
            </button>
          ))}
        </div>

        {filteredSlots.length === 0 ? (
          <div className="bg-[#0B172B] border border-blue-400/15 rounded-xl p-10 text-center">
            <p className="text-sm text-slate-300 mb-2">
              No training slots match your current filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setDateFilter('all');
                setZoneFilter('All');
                setSearchTerm('');
              }}
              className="text-xs font-medium text-blue-400 hover:text-blue-300 underline cursor-pointer"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredSlots.map((slot) => {
              const alreadyBooked = confirmedSlotIds.has(slot.id);
              const spotsLeft = Math.max(0, slot.maxCapacity - slot.currentBookings);
              const isFull = spotsLeft === 0;
              const pct = Math.min(100, Math.round((slot.currentBookings / slot.maxCapacity) * 100));
              const isPastStart = minutesUntilSlot(slot.slotDate, slot.startTime) < -30;

              return (
                <div
                  key={slot.id}
                  className="bg-[#0B172B] border border-blue-400/15 rounded-xl p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-400 mb-2.5">
                      <span className="truncate">{slot.zone}</span>
                      <span className="font-mono tabular-nums text-blue-300 shrink-0">
                        {formatReadableDate(slot.slotDate)}
                      </span>
                    </div>

                    <h3 className="font-display text-2xl font-bold text-white mb-1">
                      {slot.title}
                    </h3>
                    <p className="font-mono tabular-nums text-sm text-slate-300 mb-5">
                      {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                    </p>

                    <div className="mb-5">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span
                          className={
                            isFull
                              ? 'text-rose-400 font-medium'
                              : pct >= 80
                              ? 'text-amber-300 font-medium'
                              : 'text-slate-300'
                          }
                        >
                          {isFull ? 'Full' : `${spotsLeft} spots open`}
                        </span>
                        <span className="font-mono tabular-nums text-slate-400">
                          {slot.currentBookings}/{slot.maxCapacity}
                        </span>
                      </div>
                      <div className="h-2 bg-[#060D1A] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isFull ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-blue-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {alreadyBooked ? (
                    <div className="w-full py-2.5 px-4 bg-emerald-950/50 border border-emerald-500/30 text-emerald-300 text-xs font-semibold rounded-lg flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      Already Reserved
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isFull || isPastStart || busySlotId === slot.id}
                      onClick={() => handleReserve(slot)}
                      className={`w-full py-2.5 px-4 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                        isFull || isPastStart
                          ? 'bg-[#122038] text-slate-500 cursor-not-allowed'
                          : 'bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-60'
                      }`}
                    >
                      {busySlotId === slot.id
                        ? 'Reserving…'
                        : isFull
                        ? 'Session Full'
                        : isPastStart
                        ? 'Window Closed'
                        : 'Reserve Session'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: My Bookings & Digital Entry Passes */}
      <section id="my-bookings" className="pt-4 border-t border-blue-400/15 space-y-5">
        <div>
          <h2 className="font-display text-3xl font-bold text-white tracking-tight">
            My Bookings & Digital Entry Passes
          </h2>
          <p className="text-sm text-slate-400">
            Open your QR code pass for gym reception check-in. Cancellations close 60 minutes prior to start time.
          </p>
        </div>

        {bookings.length === 0 ? (
          <div className="bg-[#0B172B] border border-blue-400/15 rounded-xl p-10 text-center">
            <QrCode className="w-8 h-8 text-blue-400 mx-auto mb-3" />
            <p className="text-sm text-slate-300">
              You have no gym reservations yet. Choose an available training slot above to generate your first QR pass.
            </p>
          </div>
        ) : (
          <div className="bg-[#0B172B] border border-blue-400/15 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-blue-400/15 text-xs font-medium text-slate-400 bg-[#081224]">
                    <th className="py-3.5 px-5">Date & Time</th>
                    <th className="py-3.5 px-5">Zone</th>
                    <th className="py-3.5 px-5">Pass Code</th>
                    <th className="py-3.5 px-5">Status</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-blue-400/10 text-sm">
                  {bookings.map((booking) => {
                    const cancelCheck = canCancelBooking(booking.slotDate, booking.startTime);
                    return (
                      <tr key={booking.id} className="hover:bg-blue-500/5 transition-colors">
                        <td className="py-4 px-5 whitespace-nowrap">
                          <div className="font-medium text-white">
                            {formatReadableDate(booking.slotDate)}
                          </div>
                          <div className="font-mono tabular-nums text-xs text-slate-400">
                            {formatTime12h(booking.startTime)} – {formatTime12h(booking.endTime)}
                          </div>
                        </td>
                        <td className="py-4 px-5 text-slate-300">{booking.zone}</td>
                        <td className="py-4 px-5 font-mono text-xs text-blue-300">
                          {booking.qrCode}
                        </td>
                        <td className="py-4 px-5 whitespace-nowrap">
                          {booking.status === 'confirmed' && (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Confirmed
                            </span>
                          )}
                          {booking.status === 'completed' && (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-300">
                              <UserCheck className="w-3.5 h-3.5" />
                              Checked In
                            </span>
                          )}
                          {booking.status === 'cancelled' && (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400">
                              <XCircle className="w-3.5 h-3.5" />
                              Cancelled
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {booking.status === 'confirmed' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onOpenQrPass(booking)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer"
                                >
                                  <QrCode className="w-3.5 h-3.5" />
                                  View Pass
                                </button>
                                <button
                                  type="button"
                                  disabled={!cancelCheck.allowed}
                                  title={cancelCheck.reason || 'Cancel this reservation'}
                                  onClick={() => setCancelTarget(booking)}
                                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                                    cancelCheck.allowed
                                      ? 'border-rose-500/30 text-rose-300 hover:bg-rose-950/60 cursor-pointer'
                                      : 'border-slate-700 text-slate-500 cursor-not-allowed'
                                  }`}
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                            {booking.status === 'completed' && (
                              <button
                                type="button"
                                onClick={() => onOpenQrPass(booking)}
                                className="px-3 py-1.5 bg-[#12223E] hover:bg-[#193056] text-slate-200 text-xs font-medium rounded-md cursor-pointer"
                              >
                                Receipt
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Cancel Confirmation Modal */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#040914]/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCancelTarget(null)}
        >
          <div
            className="max-w-md w-full bg-[#0C192E] border border-blue-400/25 rounded-2xl p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-2xl font-bold text-white mb-2">
              Cancel Training Reservation?
            </h3>
            <p className="text-sm text-slate-300 mb-5 leading-relaxed">
              This will release your spot for{' '}
              <span className="text-white font-medium">
                {formatReadableDate(cancelTarget.slotDate)} at {formatTime12h(cancelTarget.startTime)}
              </span>{' '}
              ({cancelTarget.zone}) so another UUM student can book it.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 bg-[#12223E] hover:bg-[#182E52] text-slate-200 text-sm font-medium rounded-lg cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={handleConfirmCancel}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                {cancelling ? 'Cancelling…' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
