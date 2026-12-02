import type { GymSlot } from '../types/gym';

export function getTodayDateStr(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getOffsetDateStr(daysOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatReadableDate(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  const today = getTodayDateStr();
  const tomorrow = getOffsetDateStr(1);

  if (dateStr === today) return 'Today';
  if (dateStr === tomorrow) return 'Tomorrow';

  return date.toLocaleDateString('en-MY', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTime12h(time24: string): string {
  if (!time24 || !time24.includes(':')) return time24;
  const [hStr, mStr] = time24.split(':');
  let h = Number(hStr);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mStr} ${ampm}`;
}

export function parseSlotStartMs(slotDate: string, startTime: string): number {
  const [y, m, d] = slotDate.split('-').map(Number);
  const [hh, mm] = startTime.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0).getTime();
}

export function minutesUntilSlot(slotDate: string, startTime: string): number {
  const diffMs = parseSlotStartMs(slotDate, startTime) - Date.now();
  return Math.floor(diffMs / 60000);
}

export function canCancelBooking(slotDate: string, startTime: string): { allowed: boolean; reason?: string } {
  const mins = minutesUntilSlot(slotDate, startTime);
  if (mins < 60) {
    return {
      allowed: false,
      reason: mins <= 0
        ? 'Session has already started.'
        : `Cancellations must be made at least 60 minutes before start (${mins} min remaining).`,
    };
  }
  return { allowed: true };
}

export function validateNewSlotInput(
  input: {
    slotDate: string;
    startTime: string;
    endTime: string;
    maxCapacity: number;
    title: string;
  },
  existingSlots: GymSlot[]
): string[] {
  const errors: string[] = [];
  const today = getTodayDateStr();

  if (!input.title || input.title.trim().length < 3 || input.title.trim().length > 100) {
    errors.push('Session title must be between 3 and 100 characters.');
  }

  if (!input.slotDate || input.slotDate < today) {
    errors.push('Date cannot be in the past.');
  }

  if (!input.startTime || !input.endTime) {
    errors.push('Start and end times are required.');
  } else {
    const [sh, sm] = input.startTime.split(':').map(Number);
    const [eh, em] = input.endTime.split(':').map(Number);
    const startMins = sh * 60 + sm;
    const endMins = eh * 60 + em;

    if (endMins <= startMins) {
      errors.push('End time must be after start time.');
    } else {
      const duration = endMins - startMins;
      if (duration < 30) errors.push('Minimum slot duration is 30 minutes.');
      if (duration > 240) errors.push('Maximum slot duration is 4 hours.');
    }
  }

  if (!Number.isInteger(input.maxCapacity) || input.maxCapacity < 1 || input.maxCapacity > 100) {
    errors.push('Capacity must be between 1 and 100 members.');
  }

  if (errors.length === 0) {
    const sameDayActive = existingSlots.filter(
      (s) => s.slotDate === input.slotDate && s.isActive
    );
    const overlap = sameDayActive.find(
      (s) => !(s.endTime <= input.startTime || s.startTime >= input.endTime)
    );
    if (overlap) {
      errors.push(
        `Time overlaps with "${overlap.title}" (${formatTime12h(overlap.startTime)} – ${formatTime12h(overlap.endTime)}).`
      );
    }
  }

  return errors;
}

export function buildQrPayload(uumId: string, slotId: string, suffix: string): string {
  const cleanId = uumId.replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanSlot = slotId.replace(/[^a-zA-Z0-9_-]/g, '');
  return `UUMGYM-${cleanId}-${cleanSlot}-${suffix}`;
}

export function formatTimestampReadable(ts: unknown): string {
  if (!ts) return '—';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toLocaleString('en-MY', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
  }
  if (ts instanceof Date) {
    return ts.toLocaleString('en-MY');
  }
  return String(ts);
}

export function exportRowsToCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
