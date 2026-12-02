export interface MultiTapResult {
  triggered: boolean;
  nextTimestamps: number[];
}

/**
 * Tracks rapid taps/clicks within `windowMs` and fires when `requiredTaps` (default 5) is reached.
 */
export function registerMultiTap(
  previousTimestamps: number[],
  nowMs: number,
  requiredTaps = 5,
  windowMs = 2500
): MultiTapResult {
  const recent = previousTimestamps.filter((ts) => nowMs - ts >= 0 && nowMs - ts < windowMs);
  recent.push(nowMs);

  if (recent.length >= requiredTaps) {
    return {
      triggered: true,
      nextTimestamps: [],
    };
  }

  return {
    triggered: false,
    nextTimestamps: recent,
  };
}
