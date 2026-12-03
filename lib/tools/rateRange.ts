/** Allowed annual mortgage rate, in percent. 0 means the field is still empty. */
export const MIN_RATE = 0.1;
export const MAX_RATE = 60;

export type RateStatus = 'missing' | 'range' | 'ok';

export function rateStatus(rate: number): RateStatus {
  if (!Number.isFinite(rate) || rate <= 0) return 'missing';
  if (rate < MIN_RATE || rate > MAX_RATE) return 'range';
  return 'ok';
}
