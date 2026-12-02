/**
 * Computes whether a given Date falls within a project's allowed business hours
 * and, if not, returns the next allowed Date in that timezone.
 */

function parseHHMM(str, fallbackMinutes) {
  const m = String(str || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return fallbackMinutes;
  const h = Math.min(23, Math.max(0, Number(m[1])));
  const min = Math.min(59, Math.max(0, Number(m[2])));
  return h * 60 + min;
}

function getZonedParts(date, timeZone) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    weekday: 'short',
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const hour = Number(parts.hour) % 24;
  const minute = Number(parts.minute);
  return {
    dayOfWeek: weekdayMap[parts.weekday] ?? date.getDay(),
    minutesOfDay: hour * 60 + minute,
    hour,
    minute,
  };
}

export function isWithinBusinessHours(date, businessHours, defaultTimezone = 'America/Mexico_City') {
  if (!businessHours || !businessHours.enabled) return true;

  const tz = businessHours.timezone || defaultTimezone;
  const days =
    Array.isArray(businessHours.days) && businessHours.days.length > 0
      ? businessHours.days.map(Number)
      : [1, 2, 3, 4, 5, 6];
  const startMin = parseHHMM(businessHours.start, 8 * 60);
  const endMin = parseHHMM(businessHours.end, 20 * 60);

  let parts;
  try {
    parts = getZonedParts(date, tz);
  } catch {
    parts = getZonedParts(date, 'UTC');
  }

  if (!days.includes(parts.dayOfWeek)) return false;
  return parts.minutesOfDay >= startMin && parts.minutesOfDay < endMin;
}

/**
 * Finds the exact next timestamp when business hours open (O(8) jumps with DST adjustment).
 */
export function nextBusinessHoursDate(fromDate, businessHours, defaultTimezone = 'America/Mexico_City') {
  if (!businessHours || !businessHours.enabled) return fromDate;
  if (isWithinBusinessHours(fromDate, businessHours, defaultTimezone)) return fromDate;

  const tz = businessHours.timezone || defaultTimezone;
  const days =
    Array.isArray(businessHours.days) && businessHours.days.length > 0
      ? businessHours.days.map(Number)
      : [1, 2, 3, 4, 5, 6];
  const startMin = parseHHMM(businessHours.start, 8 * 60);

  let candidate = new Date(fromDate.getTime());
  candidate.setSeconds(0, 0);

  for (let dayOffset = 0; dayOffset < 9; dayOffset += 1) {
    let parts;
    try {
      parts = getZonedParts(candidate, tz);
    } catch {
      parts = getZonedParts(candidate, 'UTC');
    }

    if (days.includes(parts.dayOfWeek) && parts.minutesOfDay < startMin) {
      const target = new Date(candidate.getTime() + (startMin - parts.minutesOfDay) * 60_000);
      // Adjust if DST shifted the local minute across the jump
      const check = getZonedParts(target, tz);
      const diff = startMin - check.minutesOfDay;
      const adjusted = diff !== 0 ? new Date(target.getTime() + diff * 60_000) : target;
      if (adjusted > fromDate && isWithinBusinessHours(adjusted, businessHours, tz)) {
        return adjusted;
      }
    }

    // Jump to 00:00 of the next local day
    const minutesUntilNextDay = 1440 - parts.minutesOfDay;
    candidate = new Date(candidate.getTime() + Math.max(1, minutesUntilNextDay) * 60_000);
    // Align cleanly in case of DST transition at midnight
    const aligned = getZonedParts(candidate, tz);
    if (aligned.minutesOfDay > 120) {
      candidate = new Date(candidate.getTime() + (1440 - aligned.minutesOfDay) * 60_000);
    } else if (aligned.minutesOfDay > 0) {
      candidate = new Date(candidate.getTime() - aligned.minutesOfDay * 60_000);
    }
  }

  return fromDate;
}
