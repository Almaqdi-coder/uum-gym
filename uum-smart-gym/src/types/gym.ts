export type UserRole = 'student' | 'staff' | 'admin';

export type GymZone =
  | 'Strength & Free Weights'
  | 'Cardio & Conditioning'
  | 'Functional Turf'
  | 'All Campus Zones';

export type BookingStatus = 'confirmed' | 'cancelled' | 'completed';

export interface UserProfile {
  uid: string;
  uumId: string;
  name: string;
  email: string;
  phone?: string;
  faculty?: string;
  role: UserRole;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface GymSlot {
  id: string;
  slotDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  zone: GymZone;
  title: string;
  maxCapacity: number;
  currentBookings: number;
  isActive: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface Booking {
  id: string;
  userId: string;
  userName: string;
  uumId: string;
  slotId: string;
  slotDate: string;
  startTime: string;
  endTime: string;
  zone: string;
  status: BookingStatus;
  qrCode: string;
  cancelledAt?: unknown;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface AttendanceRecord {
  id: string;
  bookingId: string;
  userId: string;
  userName: string;
  uumId: string;
  slotId: string;
  slotDate: string;
  startTime: string;
  zone: string;
  checkedInBy: string;
  checkInTime: unknown;
}

export type AppView = 'landing' | 'dashboard' | 'admin';
