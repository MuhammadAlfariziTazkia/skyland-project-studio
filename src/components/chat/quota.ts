import { LIMITS } from '../../lib/limits';

/**
 * The device's consultations in the last few days, so the chat can explain "Start over" before the server has
 * to refuse it. Its own key: starting over clears the conversation, never this. Clearing it only moves the
 * refusal to the server (src/lib/quota.ts), which counts the same thing.
 */
export const QUOTA_STORE = 'skyland-chat-quota-v1';

function read(now: number): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(QUOTA_STORE) ?? '{}') as { starts?: unknown };
    const starts = Array.isArray(raw.starts) ? raw.starts.filter((t): t is number => typeof t === 'number' && t <= now) : [];
    return starts.filter((t) => t > now - LIMITS.deviceWindowMs).sort((a, b) => a - b);
  } catch {
    return [];
  }
}

/** Consultations still available on this device. */
export const startsLeft = (now = Date.now()) => Math.max(0, LIMITS.devicePerWindow - read(now).length);

/** When the oldest counted consultation leaves the window, i.e. when a new one becomes possible. */
export function nextStartAt(now = Date.now()): number {
  const starts = read(now);
  return starts.length ? starts[0] + LIMITS.deviceWindowMs : now;
}

export function recordStart(now = Date.now()) {
  try {
    localStorage.setItem(QUOTA_STORE, JSON.stringify({ starts: [...read(now), now].slice(-LIMITS.devicePerWindow) }));
  } catch {
    /* storage unavailable: the server still counts */
  }
}

/** A refusal from the server is the truth: the device is out of consultations until the window moves on. */
export function markExhausted(now = Date.now()) {
  const starts = read(now);
  while (starts.length < LIMITS.devicePerWindow) starts.push(now);
  try {
    localStorage.setItem(QUOTA_STORE, JSON.stringify({ starts }));
  } catch {
    /* ignore */
  }
}
