/**
 * Thin typed wrapper around the YouTube IFrame Player API.
 *
 * We isolate every direct reference to the global `YT` object here so the rest
 * of the app talks to a small, mockable surface instead of an untyped global.
 * `useYouTubePlayer` is the only consumer.
 */

export const YT_PLAYER_STATE = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const;

export interface YTPlayer {
  getCurrentTime(): number;
  getDuration(): number;
  getPlaybackRate(): number;
  destroy?(): void;
}

export interface YTStateChangeEvent {
  data: number;
  target: YTPlayer;
}

export interface YTErrorEvent {
  /** One of the YouTube IFrame API error codes (2, 5, 100, 101, 150). */
  data: number;
  target: YTPlayer;
}

export interface YTPlayerOptions {
  videoId: string;
  events?: {
    onReady?: (event: { target: YTPlayer }) => void;
    onStateChange?: (event: YTStateChangeEvent) => void;
    onError?: (event: YTErrorEvent) => void;
  };
}

/** Maps a YouTube IFrame API error code to a user-facing message. */
export function describeYouTubeError(code: number): string {
  switch (code) {
    case 2:
      return 'This video could not be loaded (invalid video ID).';
    case 5:
      return 'This video can’t be played in this player.';
    case 100:
      return 'This video is unavailable — it may have been removed or made private.';
    case 101:
    case 150:
      return 'The owner of this video doesn’t allow it to be embedded.';
    default:
      return 'This video is currently unavailable.';
  }
}

export interface YTNamespace {
  Player: new (el: HTMLElement, options: YTPlayerOptions) => YTPlayer;
  PlayerState: typeof YT_PLAYER_STATE;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const IFRAME_API_SRC = 'https://www.youtube.com/iframe_api';

let apiPromise: Promise<YTNamespace> | null = null;

/**
 * Loads the IFrame API script exactly once and resolves when `window.YT` is
 * ready. Subsequent calls share the same promise.
 */
export function ensureYouTubeApi(): Promise<YTNamespace> {
  if (typeof window !== 'undefined' && window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (apiPromise) return apiPromise;

  apiPromise = new Promise<YTNamespace>((resolve) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (window.YT) resolve(window.YT);
    };

    const tag = document.createElement('script');
    tag.src = IFRAME_API_SRC;
    document.head.appendChild(tag);
  });

  return apiPromise;
}
