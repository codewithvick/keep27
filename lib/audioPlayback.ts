/**
 * Coordinates audio playback across the entire app so only one
 * voice note or preview clip can ever play at the same time.
 */

type PauseHandler = () => void;

let activeId: string | null = null;
let activePause: PauseHandler | null = null;

export function claimAudioPlayback(id: string, onPause: PauseHandler): void {
  if (activeId && activeId !== id && activePause) {
    try {
      activePause();
    } catch {
      // Ignore if previous element already unmounted
    }
  }
  activeId = id;
  activePause = onPause;
}

export function releaseAudioPlayback(id: string): void {
  if (activeId === id) {
    activeId = null;
    activePause = null;
  }
}

export function pauseAllAudioPlayback(): void {
  if (activePause) {
    try {
      activePause();
    } catch {
      // Ignore
    }
  }
  activeId = null;
  activePause = null;
}
