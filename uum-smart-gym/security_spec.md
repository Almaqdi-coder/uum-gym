# UUM Smart Gym Security Specification

## 1. Data Invariants
- A `UserProfile` at `/users/{userId}` can only be read by its owner (`request.auth.uid == userId`) or an admin (`isAdmin()`). Self-creation forces `role == 'student'` unless the user is a verified admin or bootstrapped owner (`al_maqdi_a@gws.uum.edu.my`). Users cannot escalate their own `role` on update.
- A `GymSlot` at `/slots/{slotId}` contains zero PII and is readable for schedule browsing. Only admins may create or delete slots or modify schedule/capacity metadata. Verified signed-in users may atomically increment/decrement `currentBookings` by `±1` only during a batch booking or cancellation alongside `/bookings/{bookingId}` mutations.
- A `Booking` at `/bookings/{bookingId}` must reference an existing active slot (`/slots/{slotId}`), enforce `userId == request.auth.uid` on creation, start with `status == 'confirmed'`, and increment the target slot's `currentBookings` atomically (`getAfter`). Once `status` reaches `'cancelled'` or `'completed'`, non-admins cannot mutate it.
- An `Attendance` record at `/attendance/{attendanceId}` can only be created/read by admins during QR pass check-in verification, referencing an existing booking.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated `get` on `/users/u1` -> DENIED.
2. Authenticated student `u1` trying to `get` `/users/u2` (PII leak) -> DENIED.
3. Authenticated student `u1` creating `/users/u1` with `role: 'admin'` -> DENIED.
4. Authenticated student `u1` updating `/users/u1` with `role: 'admin'` (Privilege Escalation) -> DENIED.
5. Authenticated student `u1` updating `/users/u1` with an extra shadow field `isVerified: true` -> DENIED.
6. Authenticated student `u1` creating `/bookings/b1` with `userId: 'u2'` (Identity Spoofing) -> DENIED.
7. Authenticated student `u1` creating `/bookings/b1` with `status: 'completed'` (State Shortcutting) -> DENIED.
8. Authenticated student `u1` creating `/bookings/b1` without atomically incrementing `/slots/{slotId}.currentBookings` -> DENIED.
9. Authenticated student `u1` updating a `'cancelled'` booking back to `'confirmed'` (Terminal State Bypass) -> DENIED.
10. Authenticated student `u1` creating `/slots/slot1` or deleting `/slots/slot1` -> DENIED.
11. Authenticated student `u1` creating `/attendance/att1` -> DENIED.
12. Any user writing a document ID > 128 characters or non-matching `^[a-zA-Z0-9_-]+$` -> DENIED.
