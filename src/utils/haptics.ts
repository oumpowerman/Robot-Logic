import { soundEngine } from '../game/sound.ts';

export type HapticPattern = 'tap' | 'snap' | 'remove' | 'bump' | 'success';

const VIBRATION_MS: Record<HapticPattern, number | number[]> = {
  tap: 8,
  snap: 12,
  remove: 10,
  bump: [14, 24, 14],
  success: [10, 28, 16],
};

export function triggerHaptic(pattern: HapticPattern = 'tap'): void {
  if (soundEngine.isMuted()) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;

  try {
    navigator.vibrate(VIBRATION_MS[pattern]);
  } catch {
    // Ignore vibration errors on unsupported browsers or restricted contexts
  }
}
