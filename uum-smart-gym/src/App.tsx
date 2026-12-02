import React, { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  buildQrPayload,
  getOffsetDateStr,
  getTodayDateStr,
  minutesUntilSlot,
} from './lib/gymUtils';
import type {
  AppView,
  AttendanceRecord,
  Booking,
  GymSlot,
  GymZone,
  UserProfile,
  UserRole,
} from './types/gym';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { LandingView } from './components/LandingView';
import { OnboardingModal } from './components/OnboardingModal';
import { StudentDashboard } from './components/StudentDashboard';
import { AdminConsole } from './components/AdminConsole';
import { QrPassModal } from './components/QrPassModal';

function GymAppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [profileChecked, setProfileChecked] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [savingOnboarding, setSavingOnboarding] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [currentView, setCurrentView] = useState<AppView>('landing');
  const [activeQrBooking, setActiveQrBooking] = useState<Booking | null>(null);

  // Live Firestore Collections
  const [slots, setSlots] = useState<GymSlot[]>([]);
  const [myBookings, setMyBookings] = useState<Booking[]>([]);
  const [allBookings, setAllBookings] = useState<Booking[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);

  // 1. Auth Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setUserProfile(null);
        setProfileChecked(true);
        setMyBookings([]);
        setAllBookings([]);
        setAllUsers([]);
        setAttendanceRecords([]);
        setCurrentView('landing');
      } else {
        setProfileChecked(false);
      }
    });
    return () => unsub();
  }, []);

  // 2. Public Slots Listener (no PII)
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'slots'),
      (snap) => {
        const list: GymSlot[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<GymSlot, 'id'>),
        }));
        list.sort((a, b) => `${a.slotDate} ${a.startTime}`.localeCompare(`${b.slotDate} ${b.startTime}`));
        setSlots(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'slots');
      }
    );
    return () => unsub();
  }, []);

  // 3. Load User Profile when signed in
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const userRef = doc(db, 'users', firebaseUser.uid);
    const unsub = onSnapshot(
      userRef,
      (snap) => {
        if (snap.exists()) {
          setUserProfile(snap.data() as UserProfile);
        } else {
          setUserProfile(null);
        }
        setProfileChecked(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
      }
    );
    return () => unsub();
  }, [authReady, firebaseUser]);

  // 4. Student's own Bookings Listener (secure query matching resource.data.userId == auth.uid)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const q = query(collection(db, 'bookings'), where('userId', '==', firebaseUser.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Booking[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Booking, 'id'>),
        }));
        list.sort((a, b) => `${b.slotDate} ${b.startTime}`.localeCompare(`${a.slotDate} ${a.startTime}`));
        setMyBookings(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'bookings');
      }
    );
    return () => unsub();
  }, [authReady, firebaseUser]);

  // 5. Admin Collections Listeners (only when authenticated as bootstrap admin or admin)
  const isBootstrapAdmin =
    Boolean(firebaseUser?.emailVerified) && firebaseUser?.email === BOOTSTRAP_ADMIN_EMAIL;
  const canQueryAllAdminCollections = isBootstrapAdmin;

  useEffect(() => {
    if (!authReady || !firebaseUser || !canQueryAllAdminCollections) return;

    const unsubBookings = onSnapshot(
      collection(db, 'bookings'),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Booking, 'id'>) }));
        list.sort((a, b) => `${b.slotDate} ${b.startTime}`.localeCompare(`${a.slotDate} ${a.startTime}`));
        setAllBookings(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'bookings')
    );

    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        setAllUsers(snap.docs.map((d) => d.data() as UserProfile));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'users')
    );

    const unsubAttendance = onSnapshot(
      collection(db, 'attendance'),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AttendanceRecord, 'id'>),
        }));
        setAttendanceRecords(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'attendance')
    );

    return () => {
      unsubBookings();
      unsubUsers();
      unsubAttendance();
    };
  }, [authReady, firebaseUser, canQueryAllAdminCollections]);

  // Actions
  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setCurrentView('dashboard');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setCurrentView('landing');
  };

  const handleNavigate = useCallback((view: AppView, sectionId?: string) => {
    setCurrentView(view);
    if (sectionId) {
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleOnboardingSubmit = async (data: {
    uumId: string;
    name: string;
    phone: string;
    faculty: string;
  }) => {
    if (!firebaseUser) return;
    setSavingOnboarding(true);
    try {
      const role: UserRole =
        firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL && firebaseUser.emailVerified
          ? 'admin'
          : 'student';

      const batch = writeBatch(db);
      const userRef = doc(db, 'users', firebaseUser.uid);
      batch.set(userRef, {
        uid: firebaseUser.uid,
        uumId: data.uumId,
        name: data.name,
        email: firebaseUser.email || '',
        phone: data.phone,
        faculty: data.faculty,
        role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (role === 'admin') {
        batch.set(doc(db, 'admins', firebaseUser.uid), {
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          grantedAt: serverTimestamp(),
        });
      }

      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser.uid}`);
    } finally {
      setSavingOnboarding(false);
    }
  };

  const handleUpdateProfile = async (updates: {
    uumId: string;
    name: string;
    phone: string;
    faculty: string;
  }) => {
    if (!firebaseUser) return;
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        uumId: updates.uumId,
        name: updates.name,
        phone: updates.phone,
        faculty: updates.faculty,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    }
  };

  // Atomic Slot Booking
  const handleBookSlot = async (slot: GymSlot) => {
    if (!firebaseUser || !userProfile) throw new Error('Sign in required.');
    const slotSnap = await getDoc(doc(db, 'slots', slot.id));
    if (!slotSnap.exists()) throw new Error('Slot is no longer available.');
    const latestSlot = slotSnap.data() as Omit<GymSlot, 'id'>;
    if (!latestSlot.isActive) throw new Error('This session is currently paused.');
    if (latestSlot.currentBookings >= latestSlot.maxCapacity) {
      throw new Error('This session just reached full capacity.');
    }

    const bookingId = `bk_${firebaseUser.uid.slice(0, 8)}_${slot.id.slice(0, 8)}_${Date.now()}`;
    const qrCode = buildQrPayload(userProfile.uumId, slot.id, String(Date.now()).slice(-6));

    const batch = writeBatch(db);
    batch.set(doc(db, 'bookings', bookingId), {
      userId: firebaseUser.uid,
      userName: userProfile.name,
      uumId: userProfile.uumId,
      slotId: slot.id,
      slotDate: latestSlot.slotDate,
      startTime: latestSlot.startTime,
      endTime: latestSlot.endTime,
      zone: latestSlot.zone,
      status: 'confirmed',
      qrCode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'slots', slot.id), {
      currentBookings: latestSlot.currentBookings + 1,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `bookings/${bookingId}`);
    }
  };

  // Atomic Booking Cancellation (with 1-hour rule)
  const handleCancelBooking = async (booking: Booking) => {
    const mins = minutesUntilSlot(booking.slotDate, booking.startTime);
    if (mins < 60) {
      throw new Error('Cancellations must be made at least 1 hour before the session begins.');
    }
    const slotRef = doc(db, 'slots', booking.slotId);
    const slotSnap = await getDoc(slotRef);
    const currentCount = slotSnap.exists()
      ? Math.max(0, (slotSnap.data() as { currentBookings: number }).currentBookings - 1)
      : 0;

    const batch = writeBatch(db);
    batch.update(doc(db, 'bookings', booking.id), {
      status: 'cancelled',
      cancelledAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (slotSnap.exists()) {
      batch.update(slotRef, {
        currentBookings: currentCount,
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `bookings/${booking.id}`);
    }
  };

  // Admin: Create Slot
  const handleCreateSlot = async (input: {
    slotDate: string;
    startTime: string;
    endTime: string;
    zone: GymZone;
    title: string;
    maxCapacity: number;
  }) => {
    const slotId = `slot_${input.slotDate.replace(/-/g, '')}_${input.startTime.replace(':', '')}_${Date.now().toString().slice(-4)}`;
    try {
      await setDoc(doc(db, 'slots', slotId), {
        slotDate: input.slotDate,
        startTime: input.startTime,
        endTime: input.endTime,
        zone: input.zone,
        title: input.title,
        maxCapacity: input.maxCapacity,
        currentBookings: 0,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `slots/${slotId}`);
    }
  };

  // Admin: Seed Standard Campus Schedule
  const handleSeedCampusSchedule = async (): Promise<number> => {
    const today = getTodayDateStr();
    const tomorrow = getOffsetDateStr(1);
    const templates: Array<{
      slotDate: string;
      startTime: string;
      endTime: string;
      zone: GymZone;
      title: string;
      maxCapacity: number;
    }> = [
      {
        slotDate: today,
        startTime: '08:00',
        endTime: '09:30',
        zone: 'Strength & Free Weights',
        title: 'Morning Strength Block',
        maxCapacity: 25,
      },
      {
        slotDate: today,
        startTime: '10:30',
        endTime: '12:00',
        zone: 'Cardio & Conditioning',
        title: 'Midday Endurance & Rowers',
        maxCapacity: 20,
      },
      {
        slotDate: today,
        startTime: '17:00',
        endTime: '18:30',
        zone: 'Functional Turf',
        title: 'Post-Lecture Athletic Turf',
        maxCapacity: 25,
      },
      {
        slotDate: today,
        startTime: '20:00',
        endTime: '21:30',
        zone: 'All Campus Zones',
        title: 'Evening Open Campus Floor',
        maxCapacity: 30,
      },
      {
        slotDate: tomorrow,
        startTime: '08:00',
        endTime: '09:30',
        zone: 'Strength & Free Weights',
        title: 'Morning Barbell & Squat Block',
        maxCapacity: 25,
      },
      {
        slotDate: tomorrow,
        startTime: '17:00',
        endTime: '18:30',
        zone: 'All Campus Zones',
        title: 'Evening Student Conditioning',
        maxCapacity: 30,
      },
    ];

    const batch = writeBatch(db);
    let added = 0;

    for (const tpl of templates) {
      const overlaps = slots.some(
        (s) =>
          s.slotDate === tpl.slotDate &&
          s.isActive &&
          !(s.endTime <= tpl.startTime || s.startTime >= tpl.endTime)
      );
      if (!overlaps) {
        const id = `slot_${tpl.slotDate.replace(/-/g, '')}_${tpl.startTime.replace(':', '')}`;
        batch.set(doc(db, 'slots', id), {
          ...tpl,
          currentBookings: 0,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        added += 1;
      }
    }

    if (added > 0) {
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'slots');
      }
    }
    return added;
  };

  const handleToggleSlotActive = async (slot: GymSlot) => {
    try {
      await updateDoc(doc(db, 'slots', slot.id), {
        isActive: !slot.isActive,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `slots/${slot.id}`);
    }
  };

  const handleDeleteSlot = async (slot: GymSlot) => {
    if (slot.currentBookings > 0) {
      throw new Error('Cannot delete a slot that already has confirmed bookings.');
    }
    try {
      await deleteDoc(doc(db, 'slots', slot.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `slots/${slot.id}`);
    }
  };

  const handleUpdateUserRole = async (user: UserProfile, newRole: UserRole) => {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', user.uid), {
      role: newRole,
      updatedAt: serverTimestamp(),
    });
    if (newRole === 'admin') {
      batch.set(doc(db, 'admins', user.uid), {
        uid: user.uid,
        email: user.email,
        grantedAt: serverTimestamp(),
      });
    } else {
      batch.delete(doc(db, 'admins', user.uid));
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleDeleteUser = async (user: UserProfile) => {
    try {
      await deleteDoc(doc(db, 'users', user.uid));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}`);
    }
  };

  // Admin: QR Check-in Verification
  const handleCheckInQr = async (
    qrCode: string,
    overrideWindow: boolean
  ): Promise<{ booking: Booking }> => {
    if (!firebaseUser) throw new Error('Not authenticated.');
    const pool = allBookings.length > 0 ? allBookings : myBookings;
    const match = pool.find((b) => b.qrCode === qrCode);
    if (!match) {
      throw new Error('No booking found matching that QR code.');
    }
    if (match.status === 'completed') {
      throw new Error(`${match.userName} is already checked in for this session.`);
    }
    if (match.status === 'cancelled') {
      throw new Error('This booking was cancelled and is no longer valid.');
    }

    if (!overrideWindow) {
      const mins = minutesUntilSlot(match.slotDate, match.startTime);
      if (mins > 30) {
        throw new Error(`Too early: check-in opens 30 minutes prior (in ${mins} minutes).`);
      }
      if (mins < -60) {
        throw new Error('Session window has passed more than 60 minutes ago.');
      }
    }

    const attId = `att_${match.id}`;
    const batch = writeBatch(db);
    batch.set(doc(db, 'attendance', attId), {
      bookingId: match.id,
      userId: match.userId,
      userName: match.userName,
      uumId: match.uumId,
      slotId: match.slotId,
      slotDate: match.slotDate,
      startTime: match.startTime,
      zone: match.zone,
      checkedInBy: firebaseUser.uid,
      checkInTime: serverTimestamp(),
    });
    batch.update(doc(db, 'bookings', match.id), {
      status: 'completed',
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      return { booking: { ...match, status: 'completed' } };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `attendance/${attId}`);
    }
  };

  const handleStartAction = () => {
    if (!firebaseUser) {
      void handleSignIn();
    } else if (userProfile?.role === 'admin' || userProfile?.role === 'staff') {
      setCurrentView('admin');
    } else {
      setCurrentView('dashboard');
    }
  };

  const handleSelectSlotOnLanding = () => {
    if (!firebaseUser) {
      void handleSignIn();
    } else {
      setCurrentView('dashboard');
    }
  };

  return (
    <div className="min-h-screen bg-[#060D1A] text-slate-100 flex flex-col">
      <Navbar
        currentView={currentView}
        onNavigate={handleNavigate}
        isAuthenticated={Boolean(firebaseUser)}
        userProfile={userProfile}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        signingIn={signingIn}
      />

      {authError && (
        <div className="max-w-[1280px] mx-auto w-full px-6 pt-4">
          <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-500/30 text-sm text-rose-200 flex items-center justify-between gap-4">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="text-xs underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {currentView === 'landing' && (
          <LandingView
            slots={slots}
            isAuthenticated={Boolean(firebaseUser)}
            userProfile={userProfile}
            onStartAction={handleStartAction}
            onSelectSlotAction={handleSelectSlotOnLanding}
          />
        )}

        {currentView === 'dashboard' && firebaseUser && userProfile && (
          <StudentDashboard
            profile={userProfile}
            slots={slots}
            bookings={myBookings}
            onBookSlot={handleBookSlot}
            onCancelBooking={handleCancelBooking}
            onOpenQrPass={(b) => setActiveQrBooking(b)}
            onUpdateProfile={handleUpdateProfile}
          />
        )}

        {currentView === 'admin' &&
          firebaseUser &&
          userProfile &&
          (userProfile.role === 'admin' || userProfile.role === 'staff') && (
            <AdminConsole
              currentUser={userProfile}
              slots={slots}
              users={allUsers.length > 0 ? allUsers : [userProfile]}
              bookings={allBookings.length > 0 ? allBookings : myBookings}
              attendance={attendanceRecords}
              onCreateSlot={handleCreateSlot}
              onSeedCampusSchedule={handleSeedCampusSchedule}
              onToggleSlotActive={handleToggleSlotActive}
              onDeleteSlot={handleDeleteSlot}
              onUpdateUserRole={handleUpdateUserRole}
              onDeleteUser={handleDeleteUser}
              onCheckInQr={handleCheckInQr}
            />
          )}

        {currentView !== 'landing' && (!firebaseUser || !profileChecked) && (
          <div className="max-w-[1280px] mx-auto px-6 py-24 text-center text-slate-400 text-sm">
            Loading your UUM Smart Gym workspace…
          </div>
        )}
      </main>

      {/* First-Time UUM Onboarding Modal */}
      {firebaseUser && profileChecked && !userProfile && (
        <OnboardingModal
          defaultName={firebaseUser.displayName || 'UUM Member'}
          email={firebaseUser.email || ''}
          onSubmit={handleOnboardingSubmit}
          submitting={savingOnboarding}
        />
      )}

      {/* QR Digital Entry Pass Modal */}
      <QrPassModal booking={activeQrBooking} onClose={() => setActiveQrBooking(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GymAppContent />
    </ErrorBoundary>
  );
}
