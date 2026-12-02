import React, { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Camera,
  CheckCircle2,
  Download,
  Plus,
  Printer,
  QrCode,
  Search,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AttendanceRecord,
  Booking,
  GymSlot,
  GymZone,
  UserProfile,
  UserRole,
} from '../types/gym';
import {
  exportRowsToCsv,
  formatReadableDate,
  formatTime12h,
  formatTimestampReadable,
  getOffsetDateStr,
  getTodayDateStr,
  minutesUntilSlot,
  validateNewSlotInput,
} from '../lib/gymUtils';

interface AdminConsoleProps {
  currentUser: UserProfile;
  slots: GymSlot[];
  users: UserProfile[];
  bookings: Booking[];
  attendance: AttendanceRecord[];
  onCreateSlot: (input: {
    slotDate: string;
    startTime: string;
    endTime: string;
    zone: GymZone;
    title: string;
    maxCapacity: number;
  }) => Promise<void>;
  onSeedCampusSchedule: () => Promise<number>;
  onToggleSlotActive: (slot: GymSlot) => Promise<void>;
  onDeleteSlot: (slot: GymSlot) => Promise<void>;
  onUpdateUserRole: (user: UserProfile, newRole: UserRole) => Promise<void>;
  onDeleteUser: (user: UserProfile) => Promise<void>;
  onCheckInQr: (qrCode: string, overrideWindow: boolean) => Promise<{
    booking: Booking;
  }>;
}

type AdminTab = 'slots' | 'scanner' | 'members' | 'reports';

const ZONE_OPTIONS: GymZone[] = [
  'Strength & Free Weights',
  'Cardio & Conditioning',
  'Functional Turf',
  'All Campus Zones',
];

export const AdminConsole: React.FC<AdminConsoleProps> = ({
  currentUser,
  slots,
  users,
  bookings,
  attendance,
  onCreateSlot,
  onSeedCampusSchedule,
  onToggleSlotActive,
  onDeleteSlot,
  onUpdateUserRole,
  onDeleteUser,
  onCheckInQr,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('slots');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Slot creation state
  const [slotDate, setSlotDate] = useState(getTodayDateStr());
  const [startTime, setStartTime] = useState('16:00');
  const [endTime, setEndTime] = useState('17:30');
  const [zone, setZone] = useState<GymZone>('All Campus Zones');
  const [title, setTitle] = useState('Afternoon Campus Conditioning');
  const [maxCapacity, setMaxCapacity] = useState(25);
  const [creatingSlot, setCreatingSlot] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Scanner state
  const [qrInput, setQrInput] = useState('');
  const [overrideWindow, setOverrideWindow] = useState(false);
  const [scanningBusy, setScanningBusy] = useState(false);
  const [lastScanned, setLastScanned] = useState<Booking | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Member directory state
  const [memberSearch, setMemberSearch] = useState('');
  const [deleteUserTarget, setDeleteUserTarget] = useState<UserProfile | null>(null);

  // Reports state
  const [reportType, setReportType] = useState<'attendance' | 'usage' | 'status'>('attendance');

  const today = getTodayDateStr();

  const todayCheckIns = useMemo(
    () => attendance.filter((a) => a.slotDate === today).length,
    [attendance, today]
  );

  const confirmedBookings = useMemo(
    () => bookings.filter((b) => b.status === 'confirmed'),
    [bookings]
  );

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.uumId.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.faculty || '').toLowerCase().includes(q)
    );
  }, [users, memberSearch]);

  const slotErrors = useMemo(
    () =>
      validateNewSlotInput(
        { slotDate, startTime, endTime, maxCapacity: Number(maxCapacity), title },
        slots
      ),
    [slotDate, startTime, endTime, maxCapacity, title, slots]
  );

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (slotErrors.length > 0) return;
    setFeedback(null);
    setCreatingSlot(true);
    try {
      await onCreateSlot({
        slotDate,
        startTime,
        endTime,
        zone,
        title: title.trim(),
        maxCapacity: Number(maxCapacity),
      });
      setFeedback({ type: 'success', text: `Published "${title.trim()}" on ${formatReadableDate(slotDate)}.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Failed to create slot.' });
    } finally {
      setCreatingSlot(false);
    }
  };

  const handleSeedSchedule = async () => {
    setFeedback(null);
    setSeeding(true);
    try {
      const created = await onSeedCampusSchedule();
      setFeedback({
        type: 'success',
        text:
          created > 0
            ? `Added ${created} campus training sessions across ${formatReadableDate(today)} and ${formatReadableDate(getOffsetDateStr(1))}.`
            : 'Standard campus slots already exist for today and tomorrow.',
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Failed to seed schedule.' });
    } finally {
      setSeeding(false);
    }
  };

  const handleVerifyQr = async (codeToScan: string) => {
    const clean = codeToScan.trim();
    if (!clean) return;
    setFeedback(null);
    setScanningBusy(true);
    try {
      const res = await onCheckInQr(clean, overrideWindow);
      setLastScanned(res.booking);
      setQrInput('');
      setFeedback({
        type: 'success',
        text: `Check-in recorded for ${res.booking.userName} (${res.booking.uumId}) · ${res.booking.zone}.`,
      });
    } catch (err) {
      setLastScanned(null);
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'QR verification failed.' });
    } finally {
      setScanningBusy(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCameraScanner = async () => {
    setFeedback(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setFeedback({ type: 'error', text: 'Camera API is unavailable in this browser. Use manual QR code input below.' });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });

      const Detector = (window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
        };
      }).BarcodeDetector;

      if (Detector) {
        const detector = new Detector({ formats: ['qr_code'] });
        const poll = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              stopCamera();
              void handleVerifyQr(codes[0].rawValue);
              return;
            }
          } catch {
            // ignore transient frame error
          }
          if (streamRef.current) {
            setTimeout(() => void poll(), 450);
          }
        };
        setTimeout(() => void poll(), 500);
      }
    } catch {
      setFeedback({
        type: 'error',
        text: 'Camera permission was denied or no camera was detected. Use manual QR verification below.',
      });
    }
  };

  // Report datasets
  const attendanceByDate = useMemo(() => {
    const counts = new Map<string, number>();
    for (const rec of attendance) {
      counts.set(rec.slotDate, (counts.get(rec.slotDate) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, value]) => ({ label, value }));
  }, [attendance]);

  const usageByHour = useMemo(() => {
    const buckets = new Map<string, { booked: number; capacity: number }>();
    for (const s of slots) {
      const cur = buckets.get(s.startTime) || { booked: 0, capacity: 0 };
      cur.booked += s.currentBookings;
      cur.capacity += s.maxCapacity;
      buckets.set(s.startTime, cur);
    }
    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([hour, data]) => ({
        label: formatTime12h(hour),
        value: data.capacity > 0 ? Math.round((data.booked / data.capacity) * 100) : 0,
        detail: `${data.booked}/${data.capacity} spots`,
      }));
  }, [slots]);

  const statusBreakdown = useMemo(() => {
    const confirmed = bookings.filter((b) => b.status === 'confirmed').length;
    const completed = bookings.filter((b) => b.status === 'completed').length;
    const cancelled = bookings.filter((b) => b.status === 'cancelled').length;
    return [
      { label: 'Confirmed Upcoming', value: confirmed },
      { label: 'Checked-In Completed', value: completed },
      { label: 'Cancelled', value: cancelled },
    ];
  }, [bookings]);

  const activeReportRows =
    reportType === 'attendance'
      ? attendanceByDate.map((r) => ({ ...r, detail: `${r.value} check-ins` }))
      : reportType === 'usage'
      ? usageByHour
      : statusBreakdown.map((r) => ({ ...r, detail: `${r.value} bookings` }));

  const maxChartValue = Math.max(1, ...activeReportRows.map((r) => r.value));

  const handleExportCsv = () => {
    exportRowsToCsv(
      `uum-smart-gym-${reportType}-report.csv`,
      ['Label', 'Metric', 'Detail'],
      activeReportRows.map((r) => [r.label, r.value, r.detail])
    );
  };

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-8">
      {/* Admin Header */}
      <div className="no-print flex flex-col md:flex-row md:items-end justify-between gap-6 pb-7 border-b border-blue-400/15">
        <div>
          <p className="text-xs font-medium text-blue-400 mb-1.5">
            Pusat Sukan UUM · Operations & Check-In
          </p>
          <h1 className="font-display text-4xl font-bold text-white tracking-tight">
            Admin Console
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage daily training slots, verify student QR passes, assign roles, and review utilization reports.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSeedSchedule}
          disabled={seeding}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0C192E] hover:bg-[#142645] border border-blue-400/25 text-blue-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          {seeding ? 'Publishing…' : 'Publish Standard Campus Schedule'}
        </button>
      </div>

      {/* KPI Strip */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0B172B] border border-blue-400/15 rounded-xl p-5">
          <p className="text-xs text-slate-400 mb-2">Registered Members</p>
          <p className="font-display text-3xl font-bold text-white tabular-nums">{users.length}</p>
          <p className="text-xs text-slate-400 mt-1">Students, staff & admins</p>
        </div>
        <div className="bg-[#0B172B] border border-blue-400/15 rounded-xl p-5">
          <p className="text-xs text-slate-400 mb-2">Confirmed Bookings</p>
          <p className="font-display text-3xl font-bold text-white tabular-nums">
            {confirmedBookings.length}
          </p>
          <p className="text-xs text-slate-400 mt-1">Active QR entry passes</p>
        </div>
        <div className="bg-[#0B172B] border border-blue-400/15 rounded-xl p-5">
          <p className="text-xs text-slate-400 mb-2">Today&apos;s Check-Ins</p>
          <p className="font-display text-3xl font-bold text-emerald-300 tabular-nums">
            {todayCheckIns}
          </p>
          <p className="text-xs text-slate-400 mt-1">Verified via reception scan</p>
        </div>
        <div className="bg-[#0B172B] border border-blue-400/15 rounded-xl p-5">
          <p className="text-xs text-slate-400 mb-2">Active Slots</p>
          <p className="font-display text-3xl font-bold text-blue-300 tabular-nums">
            {slots.filter((s) => s.isActive && s.slotDate >= today).length}
          </p>
          <p className="text-xs text-slate-400 mt-1">Open upcoming windows</p>
        </div>
      </div>

      {/* Feedback */}
      {feedback && (
        <div
          className={`no-print p-4 rounded-xl border text-sm flex items-center justify-between gap-4 ${
            feedback.type === 'success'
              ? 'bg-emerald-950/50 border-emerald-500/30 text-emerald-200'
              : 'bg-rose-950/50 border-rose-500/30 text-rose-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline opacity-80 hover:opacity-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Segmented Admin Tabs */}
      <div className="no-print flex flex-wrap items-center gap-2 p-1.5 bg-[#0B172B] border border-blue-400/15 rounded-xl w-fit">
        {(
          [
            { id: 'slots', label: 'Session Slots', icon: Plus },
            { id: 'scanner', label: 'QR Check-In', icon: QrCode },
            { id: 'members', label: 'Member Directory', icon: Users },
            { id: 'reports', label: 'Analytics & Reports', icon: BarChart3 },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (activeTab === 'scanner' && tab.id !== 'scanner') stopCamera();
                setActiveTab(tab.id);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: SESSION SLOTS */}
      {activeTab === 'slots' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Create Slot Panel */}
          <form
            onSubmit={handleAddSlot}
            className="lg:col-span-4 bg-[#0B172B] border border-blue-400/15 rounded-xl p-6 space-y-4 h-fit"
          >
            <h2 className="font-display text-2xl font-bold text-white">Create Training Slot</h2>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Session Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 bg-[#060D1A] border border-blue-400/20 rounded-lg text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Zone</label>
              <select
                value={zone}
                onChange={(e) => setZone(e.target.value as GymZone)}
                className="w-full px-3 py-2 bg-[#060D1A] border border-blue-400/20 rounded-lg text-sm text-white"
              >
                {ZONE_OPTIONS.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Date</label>
              <input
                type="date"
                required
                min={today}
                value={slotDate}
                onChange={(e) => setSlotDate(e.target.value)}
                className="w-full px-3 py-2 bg-[#060D1A] border border-blue-400/20 rounded-lg text-sm text-white font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Start Time</label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 bg-[#060D1A] border border-blue-400/20 rounded-lg text-sm text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">End Time</label>
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2 bg-[#060D1A] border border-blue-400/20 rounded-lg text-sm text-white font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Max Capacity (1 – 100)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                required
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#060D1A] border border-blue-400/20 rounded-lg text-sm text-white font-mono"
              />
            </div>

            {slotErrors.length > 0 && (
              <div className="p-3 rounded-lg bg-amber-950/50 border border-amber-500/30 text-xs text-amber-200 space-y-1">
                {slotErrors.map((err) => (
                  <p key={err}>• {err}</p>
                ))}
              </div>
            )}

            <button
              type="submit"
              disabled={creatingSlot || slotErrors.length > 0}
              className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              {creatingSlot ? 'Creating Slot…' : 'Publish Slot'}
            </button>
          </form>

          {/* Existing Slots Table */}
          <div className="lg:col-span-8 bg-[#0B172B] border border-blue-400/15 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-blue-400/15 flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-white">Scheduled Gym Slots</h2>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {slots.length} total
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-blue-400/15 text-xs text-slate-400 bg-[#081224]">
                    <th className="py-3 px-5">Session</th>
                    <th className="py-3 px-5">Schedule</th>
                    <th className="py-3 px-5">Capacity</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-blue-400/10 text-sm">
                  {slots.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-400">
                        No slots created yet. Use the form or &ldquo;Publish Standard Campus Schedule&rdquo;.
                      </td>
                    </tr>
                  ) : (
                    slots.map((slot) => (
                      <tr key={slot.id} className="hover:bg-blue-500/5">
                        <td className="py-3.5 px-5">
                          <div className="font-medium text-white">{slot.title}</div>
                          <div className="text-xs text-slate-400">{slot.zone}</div>
                        </td>
                        <td className="py-3.5 px-5 whitespace-nowrap">
                          <div className="text-slate-200">{formatReadableDate(slot.slotDate)}</div>
                          <div className="font-mono tabular-nums text-xs text-blue-300">
                            {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                          </div>
                        </td>
                        <td className="py-3.5 px-5 font-mono tabular-nums text-slate-200">
                          {slot.currentBookings}/{slot.maxCapacity}
                        </td>
                        <td className="py-3.5 px-5">
                          <span
                            className={`text-xs font-medium ${
                              slot.isActive ? 'text-emerald-300' : 'text-slate-400'
                            }`}
                          >
                            {slot.isActive ? 'Active' : 'Paused'}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void onToggleSlotActive(slot)}
                              className="px-3 py-1 bg-[#12223E] hover:bg-[#193056] text-xs font-medium text-slate-200 rounded-md cursor-pointer"
                            >
                              {slot.isActive ? 'Pause' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              disabled={slot.currentBookings > 0}
                              title={
                                slot.currentBookings > 0
                                  ? 'Cannot delete slot with active bookings'
                                  : 'Delete slot'
                              }
                              onClick={() => void onDeleteSlot(slot)}
                              className={`p-1.5 rounded-md ${
                                slot.currentBookings > 0
                                  ? 'text-slate-600 cursor-not-allowed'
                                  : 'text-rose-400 hover:bg-rose-950/60 cursor-pointer'
                              }`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: QR CHECK-IN SCANNER */}
      {activeTab === 'scanner' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 bg-[#0B172B] border border-blue-400/15 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Reception QR Pass Verification
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Scan student QR pass or enter pass code (`UUMGYM-...`).
                </p>
              </div>
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={() => void startCameraScanner()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer shrink-0"
                >
                  <Camera className="w-4 h-4" />
                  Open Camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-lg cursor-pointer shrink-0"
                >
                  Stop Camera
                </button>
              )}
            </div>

            {cameraActive && (
              <div className="rounded-xl overflow-hidden bg-black border border-blue-400/25">
                <video ref={videoRef} className="w-full max-h-64 object-cover" muted playsInline />
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleVerifyQr(qrInput);
              }}
              className="space-y-3"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="Paste or scan UUMGYM-..."
                  className="flex-1 px-3.5 py-2.5 bg-[#060D1A] border border-blue-400/20 rounded-lg text-sm text-white font-mono placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  disabled={scanningBusy || !qrInput.trim()}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold rounded-lg cursor-pointer shrink-0"
                >
                  {scanningBusy ? 'Verifying…' : 'Check In'}
                </button>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={overrideWindow}
                  onChange={(e) => setOverrideWindow(e.target.checked)}
                  className="rounded border-blue-400/30 bg-[#060D1A] text-blue-600"
                />
                Staff override (allow check-in outside the 30-min early / 60-min post window)
              </label>
            </form>

            {lastScanned && (
              <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/30 space-y-1.5">
                <div className="flex items-center gap-2 text-emerald-300 text-sm font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Verified Entry</span>
                </div>
                <p className="text-sm text-white font-medium">
                  {lastScanned.userName} ({lastScanned.uumId})
                </p>
                <p className="text-xs text-slate-300">
                  {lastScanned.zone} · {formatReadableDate(lastScanned.slotDate)} at{' '}
                  {formatTime12h(lastScanned.startTime)}
                </p>
              </div>
            )}

            {/* Quick Select Confirmed Bookings */}
            <div className="pt-4 border-t border-blue-400/15 space-y-2.5">
              <p className="text-xs font-medium text-slate-400">
                Active Confirmed Passes (Click to Verify)
              </p>
              {confirmedBookings.length === 0 ? (
                <p className="text-xs text-slate-500">No pending confirmed bookings right now.</p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {confirmedBookings.map((b) => {
                    const mins = minutesUntilSlot(b.slotDate, b.startTime);
                    return (
                      <div
                        key={b.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#071121] border border-blue-400/15"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">
                            {b.userName} · <span className="font-mono text-blue-300">{b.uumId}</span>
                          </p>
                          <p className="text-xs text-slate-400 font-mono truncate">
                            {formatReadableDate(b.slotDate)} {formatTime12h(b.startTime)} · {mins > 0 ? `in ${mins}m` : 'live'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleVerifyQr(b.qrCode)}
                          className="px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600 border border-blue-500/40 text-blue-200 hover:text-white text-xs font-medium rounded-md transition-colors cursor-pointer shrink-0"
                        >
                          Verify
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Recent Attendance Log */}
          <div className="lg:col-span-6 bg-[#0B172B] border border-blue-400/15 rounded-xl overflow-hidden h-fit">
            <div className="px-6 py-4 border-b border-blue-400/15 flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-white">Recent Check-Ins</h2>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {attendance.length} logged
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-blue-400/15 text-xs text-slate-400 bg-[#081224]">
                    <th className="py-3 px-5">Member</th>
                    <th className="py-3 px-5">Session</th>
                    <th className="py-3 px-5">Checked In</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-blue-400/10 text-sm">
                  {attendance.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-10 text-center text-slate-400">
                        No attendance check-ins logged yet.
                      </td>
                    </tr>
                  ) : (
                    attendance.slice(0, 15).map((rec) => (
                      <tr key={rec.id}>
                        <td className="py-3 px-5">
                          <div className="font-medium text-white">{rec.userName}</div>
                          <div className="font-mono text-xs text-blue-300">{rec.uumId}</div>
                        </td>
                        <td className="py-3 px-5">
                          <div className="text-slate-200">{rec.zone}</div>
                          <div className="font-mono text-xs text-slate-400">
                            {formatReadableDate(rec.slotDate)} · {formatTime12h(rec.startTime)}
                          </div>
                        </td>
                        <td className="py-3 px-5 font-mono text-xs text-slate-300">
                          {formatTimestampReadable(rec.checkInTime)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MEMBER DIRECTORY */}
      {activeTab === 'members' && (
        <div className="bg-[#0B172B] border border-blue-400/15 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-blue-400/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-bold text-white">UUM Member Directory</h2>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Search name, UUM ID, email…"
                className="pl-9 pr-3.5 py-2 bg-[#060D1A] border border-blue-400/20 rounded-lg text-xs text-white w-64"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-blue-400/15 text-xs text-slate-400 bg-[#081224]">
                  <th className="py-3 px-5">UUM ID</th>
                  <th className="py-3 px-5">Member</th>
                  <th className="py-3 px-5">School / Dept</th>
                  <th className="py-3 px-5">Role</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-400/10 text-sm">
                {filteredMembers.map((member) => {
                  const isSelf = member.uid === currentUser.uid;
                  return (
                    <tr key={member.uid} className="hover:bg-blue-500/5">
                      <td className="py-3.5 px-5 font-mono text-blue-300">{member.uumId}</td>
                      <td className="py-3.5 px-5">
                        <div className="font-medium text-white">{member.name}</div>
                        <div className="text-xs text-slate-400">{member.email}</div>
                      </td>
                      <td className="py-3.5 px-5 text-xs text-slate-300">
                        {member.faculty || '—'}
                      </td>
                      <td className="py-3.5 px-5">
                        <select
                          aria-label={`Role for ${member.name}`}
                          value={member.role}
                          disabled={isSelf}
                          onChange={(e) =>
                            void onUpdateUserRole(member, e.target.value as UserRole)
                          }
                          className="px-2.5 py-1.5 bg-[#060D1A] border border-blue-400/20 rounded-md text-xs text-white disabled:opacity-60"
                        >
                          <option value="student">Student</option>
                          <option value="staff">Staff</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        {isSelf ? (
                          <span className="inline-flex items-center gap-1 text-xs text-blue-300">
                            <Shield className="w-3.5 h-3.5" />
                            You
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteUserTarget(member)}
                            className="p-1.5 text-rose-400 hover:bg-rose-950/60 rounded-md cursor-pointer"
                            title="Delete member"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: ANALYTICS & REPORTS */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="no-print flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-1 p-1 bg-[#0B172B] border border-blue-400/15 rounded-lg">
              {(
                [
                  { id: 'attendance', label: 'Attendance by Date' },
                  { id: 'usage', label: 'Peak Hour Utilization (%)' },
                  { id: 'status', label: 'Booking Status Breakdown' },
                ] as const
              ).map((rt) => (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => setReportType(rt.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    reportType === rt.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {rt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B172B] hover:bg-[#132544] border border-blue-400/20 text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print Report
              </button>
            </div>
          </div>

          <div className="bg-[#0B172B] border border-blue-400/15 rounded-xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                {reportType === 'attendance'
                  ? 'Daily Gym Attendance Report'
                  : reportType === 'usage'
                  ? 'Hourly Capacity Utilization (%)'
                  : 'Reservation Status Distribution'}
              </h2>
              <p className="text-xs text-slate-400">
                Universiti Utara Malaysia Smart Gym · Live operational summary
              </p>
            </div>

            {activeReportRows.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">
                No records available for this report yet.
              </p>
            ) : (
              <div className="space-y-4">
                {activeReportRows.map((row) => {
                  const widthPct = Math.max(4, Math.round((row.value / maxChartValue) * 100));
                  return (
                    <div key={row.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-200">{row.label}</span>
                        <span className="font-mono tabular-nums text-blue-300">
                          {row.value}
                          {reportType === 'usage' ? '%' : ''} · {row.detail}
                        </span>
                      </div>
                      <div className="h-3 bg-[#060D1A] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-500 rounded-full transition-all"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete User Confirmation Modal */}
      {deleteUserTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#040914]/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDeleteUserTarget(null)}
        >
          <div
            className="max-w-md w-full bg-[#0C192E] border border-blue-400/25 rounded-2xl p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-2xl font-bold text-white mb-2">
              Remove Member Profile?
            </h3>
            <p className="text-sm text-slate-300 mb-5">
              Remove <span className="text-white font-semibold">{deleteUserTarget.name}</span> ({deleteUserTarget.uumId}) from the UUM Smart Gym directory?
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteUserTarget(null)}
                className="px-4 py-2 bg-[#12223E] text-slate-200 text-sm rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = deleteUserTarget;
                  setDeleteUserTarget(null);
                  void onDeleteUser(target);
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                Delete Member
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
