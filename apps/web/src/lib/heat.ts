import type { DateRange, InterestData } from './admin-api';
import { formatDay } from './reports';

export const HEAT_LEVELS = 5;

/** 0 for nothing, then 1 (few) to 5 (as many as the busiest cell). */
export const heatLevel = (value: number, max: number) =>
  value > 0 && max > 0 ? Math.ceil((value / max) * HEAT_LEVELS) : 0;

export const viewsText = (n: number) => `${n} ${n === 1 ? 'view' : 'views'}`;

export const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const hour = (h: number) => `${String(h).padStart(2, '0')}:00`;

/** Every third hour is labelled; 24 labels would not fit. */
export const HOUR_COLUMNS = Array.from({ length: 24 }, (_, h) => ({
  short: h % 3 === 0 ? String(h) : '',
  full: hour(h),
}));

/** Column heads for the report's periods, thinned out when there are many. */
export function periodColumns(periods: DateRange[]) {
  const every = periods.length > 13 ? 5 : 1;
  return periods.map((p, i) => ({
    short: i % every === 0 ? formatDay(p.from) : '',
    full: p.from === p.to ? formatDay(p.from) : `${formatDay(p.from)} – ${formatDay(p.to)}`,
  }));
}

/** "Friday, 20:00", or null before there are any views. */
export function busiestTime(hours: InterestData['hours']): string | null {
  let best = { views: 0, day: 0, hour: 0 };
  hours.forEach((row, day) =>
    row.forEach((views, h) => {
      if (views > best.views) best = { views, day, hour: h };
    }),
  );
  return best.views ? `${WEEKDAYS[best.day]}, ${hour(best.hour)}` : null;
}
