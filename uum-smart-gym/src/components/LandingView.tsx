import React from 'react';
import { ArrowRight, Calendar, Clock, MapPin, QrCode, ShieldCheck } from 'lucide-react';
import type { GymSlot, UserProfile } from '../types/gym';
import { formatReadableDate, formatTime12h } from '../lib/gymUtils';

interface LandingViewProps {
  slots: GymSlot[];
  isAuthenticated: boolean;
  userProfile: UserProfile | null;
  onStartAction: () => void;
  onSelectSlotAction: (slotId: string) => void;
}

const HERO_IMG = '/src/assets/images/hero_uum_gym_training_1796200907065.jpg';
const STRENGTH_IMG = '/src/assets/images/zone_strength_students_1796200907473.jpg';
const CARDIO_IMG = '/src/assets/images/zone_cardio_students_1796200907095.jpg';
const FUNCTIONAL_IMG = '/src/assets/images/zone_functional_students_1796200906994.jpg';
const PASS_IMG = '/src/assets/images/campus_pass_checkin_1796200907243.jpg';

export const LandingView: React.FC<LandingViewProps> = ({
  slots,
  isAuthenticated,
  userProfile,
  onStartAction,
  onSelectSlotAction,
}) => {
  const upcomingSlots = slots.filter((s) => s.isActive).slice(0, 6);

  return (
    <div id="top" className="bg-[#060D1A] text-slate-100">
      {/* 1. Hero Split + 4-Column Campus Strip */}
      <section className="max-w-[1280px] mx-auto px-6 pt-10 pb-16 lg:pt-14 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Copy Column */}
          <div className="lg:col-span-5 flex flex-col justify-between py-2">
            <div>
              <p className="text-xs font-medium tracking-wide text-blue-400 mb-4">
                Universiti Utara Malaysia · Sintok Campus Sports Complex
              </p>
              <h1 className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-white leading-[0.98] [text-wrap:balance] mb-6">
                Train Stronger Between Lectures.
              </h1>
              <p className="text-base text-slate-300 leading-relaxed max-w-md mb-8">
                Built for UUM students and staff. Check real-time floor capacity across strength, cardio, and turf zones, reserve your 90-minute training block, and check in with your digital QR pass.
              </p>

              <div className="flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={onStartAction}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  {isAuthenticated
                    ? userProfile?.role === 'admin'
                      ? 'Open Admin Console'
                      : 'Reserve a Session'
                    : 'Sign In to Book Session'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#zones"
                  className="text-sm font-medium text-slate-300 hover:text-white underline underline-offset-8 decoration-blue-500/60 transition-colors"
                >
                  Explore training zones
                </a>
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-blue-400/15 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
              <span>Olympic Power Racks</span>
              <span aria-hidden="true">·</span>
              <span>Cardio & Rowing Row</span>
              <span aria-hidden="true">·</span>
              <span>Instant QR Entry</span>
            </div>
          </div>

          {/* Right Dominant 16:9 Athletic Photography */}
          <div className="lg:col-span-7 relative rounded-2xl overflow-hidden bg-[#0C192E] border border-blue-400/20 min-h-[340px] lg:min-h-[460px]">
            <img
              src={HERO_IMG}
              alt="Universiti Utara Malaysia students training with barbells and dumbbells inside the dark-blue campus gym"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover lg:h-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#060D1A]/90 via-[#060D1A]/25 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-blue-300 mb-1">
                  Pusat Sukan UUM · Main Conditioning Floor
                </p>
                <p className="font-display text-2xl font-bold text-white tracking-tight">
                  Strength, Conditioning & Student Athletics
                </p>
              </div>
              <span className="font-mono tabular-nums text-xs text-slate-200 bg-[#060D1A]/80 backdrop-blur-sm border border-blue-400/25 px-3 py-1.5 rounded-md">
                Open 06:30 – 22:00 MYT
              </span>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Campus Facility Strip Below Hero */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#0B172B] border border-blue-400/15 rounded-xl p-5">
            <div className="flex items-center gap-2 text-blue-400 text-xs font-medium mb-2">
              <Clock className="w-4 h-4 shrink-0" />
              <span>Daily Campus Hours</span>
            </div>
            <p className="font-display text-2xl font-bold text-white tabular-nums">
              06:30 – 22:00
            </p>
            <p className="text-xs text-slate-400 mt-1">Monday through Sunday sessions</p>
          </div>

          <div className="bg-[#0B172B] border border-blue-400/15 rounded-xl p-5">
            <div className="flex items-center gap-2 text-blue-400 text-xs font-medium mb-2">
              <MapPin className="w-4 h-4 shrink-0" />
              <span>Campus Location</span>
            </div>
            <p className="font-display text-2xl font-bold text-white">
              Sintok Sports Complex
            </p>
            <p className="text-xs text-slate-400 mt-1">Universiti Utara Malaysia, Kedah</p>
          </div>

          <div className="bg-[#0B172B] border border-blue-400/15 rounded-xl p-5">
            <div className="flex items-center gap-2 text-blue-400 text-xs font-medium mb-2">
              <QrCode className="w-4 h-4 shrink-0" />
              <span>Digital Entry Control</span>
            </div>
            <p className="font-display text-2xl font-bold text-white">
              Instant QR Pass
            </p>
            <p className="text-xs text-slate-400 mt-1">30-minute early reception check-in</p>
          </div>

          <div className="bg-[#0B172B] border border-blue-400/15 rounded-xl p-5">
            <div className="flex items-center gap-2 text-blue-400 text-xs font-medium mb-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Smart Capacity</span>
            </div>
            <p className="font-display text-2xl font-bold text-white tabular-nums">
              20 – 30 Athletes
            </p>
            <p className="text-xs text-slate-400 mt-1">Capped per slot for zero wait times</p>
          </div>
        </div>
      </section>

      {/* 2. Training Zones Photographic Bento Grid */}
      <section id="zones" className="border-t border-blue-400/15 bg-[#081224] py-20">
        <div className="max-w-[1280px] mx-auto px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <p className="text-xs font-medium text-blue-400 mb-2">
                Campus Training Spaces
              </p>
              <h2 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-tight [text-wrap:balance]">
                Dedicated Zones for Every Student Goal
              </h2>
            </div>
            <p className="text-sm text-slate-300 max-w-md leading-relaxed">
              Every training zone inside UUM Smart Gym is equipped for solo sessions, varsity conditioning, and guided peer spotting.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Wide Featured Zone (col-span-7) */}
            <figure className="lg:col-span-7 group relative rounded-2xl overflow-hidden bg-[#0C192E] border border-blue-400/20 min-h-[380px]">
              <img
                src={STRENGTH_IMG}
                alt="UUM students performing barbell deadlifts and spotting in the Strength and Free Weights zone"
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#060D1A]/95 via-[#060D1A]/35 to-transparent" />
              <figcaption className="absolute bottom-0 left-0 right-0 p-7">
                <p className="text-xs font-medium text-blue-300 mb-1.5">
                  01. Strength & Free Weights · Calibrated Plates & Power Racks
                </p>
                <h3 className="font-display text-3xl font-bold text-white mb-2">
                  Barbell Platforms & Heavy Free Weights
                </h3>
                <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
                  Six competition-grade squat racks, Olympic deadlift platforms, and full dumbbell runs up to 50 kg for structured progressive overload.
                </p>
              </figcaption>
            </figure>

            {/* Right Stack of 2 Zones (col-span-5) */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              <figure className="group relative rounded-2xl overflow-hidden bg-[#0C192E] border border-blue-400/20 flex-1 min-h-[220px]">
                <img
                  src={CARDIO_IMG}
                  alt="University students running on commercial treadmills and Concept2 rowers beside campus windows"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#060D1A]/95 via-[#060D1A]/40 to-transparent" />
                <figcaption className="absolute bottom-0 left-0 right-0 p-6">
                  <p className="text-xs font-medium text-blue-300 mb-1">
                    02. Cardio & Conditioning · Campus Window Deck
                  </p>
                  <h3 className="font-display text-2xl font-bold text-white">
                    Treadmills, Ergometers & Endurance
                  </h3>
                </figcaption>
              </figure>

              <figure className="group relative rounded-2xl overflow-hidden bg-[#0C192E] border border-blue-400/20 flex-1 min-h-[220px]">
                <img
                  src={FUNCTIONAL_IMG}
                  alt="Students performing kettlebell and battle rope conditioning on dark athletic turf"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#060D1A]/95 via-[#060D1A]/40 to-transparent" />
                <figcaption className="absolute bottom-0 left-0 right-0 p-6">
                  <p className="text-xs font-medium text-blue-300 mb-1">
                    03. Functional Turf · Sleds, Kettlebells & Ropes
                  </p>
                  <h3 className="font-display text-2xl font-bold text-white">
                    Sprint Lanes & Athletic Conditioning
                  </h3>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Live Campus Schedule Preview (Real Firestore Slots) */}
      <section id="schedule" className="border-t border-blue-400/15 bg-[#060D1A] py-20">
        <div className="max-w-[1280px] mx-auto px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-medium text-blue-400 mb-2">
                Live Session Availability
              </p>
              <h2 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-tight [text-wrap:balance]">
                Upcoming Training Windows
              </h2>
            </div>
            <button
              type="button"
              onClick={onStartAction}
              className="inline-flex items-center gap-2 text-sm font-semibold text-blue-400 hover:text-blue-300 cursor-pointer shrink-0"
            >
              View Full Booking Calendar
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {upcomingSlots.length === 0 ? (
            <div className="bg-[#0B172B] border border-blue-400/15 rounded-2xl p-10 text-center">
              <Calendar className="w-8 h-8 text-blue-400 mx-auto mb-3" />
              <h3 className="font-display text-2xl font-bold text-white mb-2">
                Schedule Ready for Campus Activation
              </h3>
              <p className="text-sm text-slate-300 max-w-md mx-auto mb-6">
                Sign in with your UUM account to view live campus slots or publish today&apos;s training schedule from the Admin Console.
              </p>
              <button
                type="button"
                onClick={onStartAction}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {isAuthenticated ? 'Open Workspace' : 'Sign In with UUM Google'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {upcomingSlots.map((slot) => {
                const spotsLeft = Math.max(0, slot.maxCapacity - slot.currentBookings);
                const pct = Math.min(100, Math.round((slot.currentBookings / slot.maxCapacity) * 100));
                const isFull = spotsLeft === 0;

                return (
                  <div
                    key={slot.id}
                    className="bg-[#0B172B] border border-blue-400/15 hover:border-blue-400/35 rounded-xl p-6 flex flex-col justify-between transition-colors"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-400 mb-3">
                        <span>{slot.zone}</span>
                        <span className="font-mono tabular-nums text-blue-300">
                          {formatReadableDate(slot.slotDate)}
                        </span>
                      </div>

                      <h3 className="font-display text-2xl font-bold text-white mb-1">
                        {slot.title}
                      </h3>
                      <p className="font-mono tabular-nums text-sm text-slate-300 mb-5">
                        {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                      </p>

                      {/* Capacity bar */}
                      <div className="mb-5">
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className={isFull ? 'text-rose-400 font-medium' : 'text-slate-300'}>
                            {isFull ? 'Session Full' : `${spotsLeft} spots available`}
                          </span>
                          <span className="font-mono tabular-nums text-slate-400">
                            {slot.currentBookings}/{slot.maxCapacity}
                          </span>
                        </div>
                        <div className="h-2 bg-[#060D1A] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isFull ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-blue-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isFull}
                      onClick={() => onSelectSlotAction(slot.id)}
                      className={`w-full py-2.5 px-4 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                        isFull
                          ? 'bg-[#122038] text-slate-500 cursor-not-allowed'
                          : 'bg-blue-600 hover:bg-blue-500 text-white'
                      }`}
                    >
                      {isFull ? 'Full Capacity' : isAuthenticated ? 'Reserve Spot' : 'Sign In to Reserve'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 4. Digital Entry Pass & 3-Step Campus Flow */}
      <section id="entry-pass" className="border-t border-blue-400/15 bg-[#081224] py-20">
        <div className="max-w-[1280px] mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 relative rounded-2xl overflow-hidden bg-[#0C192E] border border-blue-400/20 min-h-[340px]">
              <img
                src={PASS_IMG}
                alt="Student scanning a digital QR gym entry pass on smartphone at the navy blue reception kiosk"
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full h-full object-cover lg:h-full"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#060D1A]/85 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-6 right-6">
                <p className="text-xs font-medium text-blue-300 mb-1">
                  Automated Reception Check-In
                </p>
                <p className="font-display text-2xl font-bold text-white">
                  Scan Your QR Pass in Seconds
                </p>
              </div>
            </div>

            <div id="how-it-works" className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-blue-400 mb-2">
                Three-Step Campus Workflow
              </p>
              <h2 className="font-display text-4xl font-bold text-white tracking-tight [text-wrap:balance] mb-8">
                Less Queuing. More Training.
              </h2>

              <ol className="space-y-6">
                <li className="flex gap-5 pb-6 border-b border-blue-400/15">
                  <span className="font-mono tabular-nums text-lg font-semibold text-blue-400 shrink-0">
                    01.
                  </span>
                  <div>
                    <h3 className="font-display text-2xl font-bold text-white mb-1">
                      Link Your UUM Matric or Staff ID
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Sign in once with Google and attach your UUM ID and academic school so every reservation is tied to your campus record.
                    </p>
                  </div>
                </li>

                <li className="flex gap-5 pb-6 border-b border-blue-400/15">
                  <span className="font-mono tabular-nums text-lg font-semibold text-blue-400 shrink-0">
                    02.
                  </span>
                  <div>
                    <h3 className="font-display text-2xl font-bold text-white mb-1">
                      Reserve an Open Training Window
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Filter by date and training zone, check live spot counts, and lock in your session. Plans shifted? Cancel at least 1 hour prior.
                    </p>
                  </div>
                </li>

                <li className="flex gap-5">
                  <span className="font-mono tabular-nums text-lg font-semibold text-blue-400 shrink-0">
                    03.
                  </span>
                  <div>
                    <h3 className="font-display text-2xl font-bold text-white mb-1">
                      Present Your Digital QR Entry Pass
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Open your high-contrast QR pass from My Passes, scan at reception up to 30 minutes early, and track your workout attendance.
                    </p>
                  </div>
                </li>
              </ol>

              <div className="mt-8">
                <button
                  type="button"
                  onClick={onStartAction}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  {isAuthenticated ? 'Go to Student Dashboard' : 'Get Started Now'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-blue-400/15 bg-[#050B16] py-10">
        <div className="max-w-[1280px] mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="font-display text-xl font-bold text-white">UUM Smart Gym</p>
            <p className="text-xs text-slate-400 mt-1">
              Universiti Utara Malaysia · Sintok, 06010 Bukit Kayu Hitam, Kedah
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <a href="#zones" className="hover:text-white transition-colors">
              Training Zones
            </a>
            <a href="#schedule" className="hover:text-white transition-colors">
              Schedule
            </a>
            <a href="#how-it-works" className="hover:text-white transition-colors">
              How It Works
            </a>
            <span>© {new Date().getFullYear()} UUM Smart Gym</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
