export type VideoEventType = 'play' | 'pause' | 'seek';

export interface VideoEvent {
  type: VideoEventType;
  /** Playback position (seconds) at which the event fired. */
  position: number;
  /** For `seek`, the position the user jumped *from*. */
  from?: number;
  /** Epoch millis — when the event was captured. */
  timestamp: number;
}
