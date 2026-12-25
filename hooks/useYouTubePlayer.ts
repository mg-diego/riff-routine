"use client";

// A YouTube player driven through the IFrame API, for what a plain embed can't do: read the
// current second (to follow the chords) and jump to one (bars, loops).
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useSounding } from '@/hooks/useSounding';

export interface YTPlayer {
  getCurrentTime(): number;
  getPlayerState(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  getDuration(): number;
  setPlaybackRate(rate: number): void;
  setVolume(volume: number): void;
  mute(): void;
  unMute(): void;
  /** Not in the documented API, but stable: the video's title. */
  getVideoData?(): { title?: string };
  destroy(): void;
}
interface YTNamespace {
  Player: new (el: HTMLElement, options: object) => YTPlayer;
}
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const PLAYING = 1;
const BUFFERING = 3;

let apiPromise: Promise<YTNamespace> | null = null;

/** The API script, loaded once per page. */
export function loadApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromise) {
    apiPromise = new Promise(resolve => {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { previous?.(); if (window.YT) resolve(window.YT); };
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.head.appendChild(script);
    });
  }
  return apiPromise;
}

export interface YouTubeControls {
  ready: boolean;
  playing: boolean;
  /** Current second of the video, or null before the player is ready. */
  getTime: () => number | null;
  /** Jump to a second and play. */
  seekTo: (seconds: number) => void;
}

/**
 * Mounts a player for `videoId` inside `host` while `active` (the panel loads it on the first
 * click, autoplaying). The API swaps its element for an iframe, so it gets a child of `host`
 * that React doesn't own.
 */
export function useYouTubePlayer(host: RefObject<HTMLDivElement | null>, videoId: string | null, active: boolean): YouTubeControls {
  const player = useRef<YTPlayer | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  useSounding(playing);

  useEffect(() => {
    const container = host.current;
    if (!active || !videoId || !container) return;
    let cancelled = false;
    let created: YTPlayer | null = null;
    loadApi().then(YT => {
      if (cancelled) return;
      const el = document.createElement('div');
      container.appendChild(el);
      created = new YT.Player(el, {
        videoId,
        playerVars: { autoplay: 1, rel: 0, playsinline: 1 },
        events: {
          onReady: () => { if (!cancelled) { player.current = created; setReady(true); } },
          onStateChange: (e: { data: number }) => { if (!cancelled) setPlaying(e.data === PLAYING || e.data === BUFFERING); },
        },
      });
    });
    return () => {
      cancelled = true;
      created?.destroy();
      player.current = null;
      container.replaceChildren();
      setReady(false);
      setPlaying(false);
    };
  }, [host, videoId, active]);

  const getTime = useCallback(() => {
    const p = player.current;
    return p ? p.getCurrentTime() : null;
  }, []);
  const seekTo = useCallback((seconds: number) => {
    const p = player.current;
    if (!p) return;
    p.seekTo(Math.max(0, seconds), true);
    p.playVideo();
  }, []);

  return { ready, playing, getTime, seekTo };
}
