<?php

/** Slot rows are locked first for both reservations and cancellations. */
final class BookingService
{
    private PDO $db;

    public function __construct(PDO $db) { $this->db = $db; }

    private function slot(int $id): array
    {
        $lock = $this->db->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : '';
        $stmt = $this->db->prepare('SELECT * FROM slots WHERE id = ?' . $lock);
        $stmt->execute([$id]);
        $slot = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$slot) { throw new DomainException('Slot not found.'); }
        return $slot;
    }

    private function transaction(callable $operation): string
    {
        $this->db->beginTransaction();
        try {
            $message = $operation();
            $this->db->commit();
            return $message;
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) { $this->db->rollBack(); }
            throw $error;
        }
    }

    public function book(int $userId, int $slotId): string
    {
        return $this->transaction(function () use ($userId, $slotId) {
            $slot = $this->slot($slotId);
            if (!$slot['is_active'] || strtotime($slot['slot_date'] . ' ' . $slot['start_time']) <= time()) {
                throw new DomainException('This slot is no longer available.');
            }
            $check = $this->db->prepare("SELECT id FROM bookings WHERE user_id = ? AND slot_id = ? AND status = 'confirmed'");
            $check->execute([$userId, $slotId]);
            if ($check->fetchColumn()) { throw new DomainException('You have already booked this slot.'); }
            if ($slot['current_bookings'] >= $slot['max_capacity']) {
                throw new DomainException('Slot is fully booked.');
            }
            $stmt = $this->db->prepare("INSERT INTO bookings (user_id, slot_id, qr_code, status) VALUES (?, ?, ?, 'confirmed')");
            $stmt->execute([$userId, $slotId, bin2hex(random_bytes(32))]);
            $stmt = $this->db->prepare('UPDATE slots SET current_bookings = current_bookings + 1 WHERE id = ?');
            $stmt->execute([$slotId]);
            return 'Booking successful! Your pass is available in My Bookings.';
        });
    }

    public function cancel(int $userId, int $bookingId): string
    {
        return $this->transaction(function () use ($userId, $bookingId) {
            $lookup = $this->db->prepare('SELECT slot_id FROM bookings WHERE id = ? AND user_id = ?');
            $lookup->execute([$bookingId, $userId]);
            $slotId = $lookup->fetchColumn();
            if (!$slotId) { throw new DomainException('Booking not found.'); }
            $slot = $this->slot((int) $slotId);
            if (strtotime($slot['slot_date'] . ' ' . $slot['start_time']) - time() < 3600) {
                throw new DomainException('Cancel at least one hour before the slot starts.');
            }
            $stmt = $this->db->prepare("UPDATE bookings SET status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ? AND status = 'confirmed'");
            $stmt->execute([$bookingId, $userId]);
            if ($stmt->rowCount() !== 1) { throw new DomainException('Booking is no longer confirmed.'); }
            $stmt = $this->db->prepare('UPDATE slots SET current_bookings = CASE WHEN current_bookings > 0 THEN current_bookings - 1 ELSE 0 END WHERE id = ?');
            $stmt->execute([$slotId]);
            return 'Booking cancelled successfully.';
        });
    }
}
