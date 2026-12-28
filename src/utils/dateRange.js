import dayjs from 'dayjs';

// Batas rentang date picker daterange (mis. 90 hari): setelah tanggal pertama dipilih, tanggal yang membuat
// rentang lebih dari maxDays hari (inklusif) dinonaktifkan. Satu limiter per picker (state tanggal pertama).
export function createRangeLimit(maxDays) {
  let first = null;
  return {
    maxDays,
    onCalendarChange: ([start, end] = []) => {
      first = start && !end ? start : null;
    },
    onVisibleChange: (visible) => {
      if (!visible) first = null;
    },
    disabledDate: (t) => !!maxDays && !!first && Math.abs(dayjs(t).startOf('day').diff(dayjs(first).startOf('day'), 'day')) >= maxDays,
  };
}

// Default rentang filter tanggal wajib: n hari terakhir (YYYY-MM-DD)
export const lastDaysRange = (n = 30) => [dayjs().subtract(n - 1, 'day').format('YYYY-MM-DD'), dayjs().format('YYYY-MM-DD')];

// Rentang [dari, sampai] (YYYY-MM-DD) melebihi maxDays hari? (mis. dari shortcut)
export const exceedsRange = (range, maxDays) =>
  !!(maxDays && Array.isArray(range) && range[0] && range[1] && dayjs(range[1]).diff(dayjs(range[0]), 'day') + 1 > maxDays);
