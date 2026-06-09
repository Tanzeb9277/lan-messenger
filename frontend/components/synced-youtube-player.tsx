"use client";

import { useEffect, useRef, useCallback, useId } from "react";
import type { Socket } from "socket.io-client";
import {
  loadYouTubeIframeAPI,
  YT_PLAYER_STATE,
  type YouTubePlayerInstance,
  type YouTubeShareState,
  type YouTubeSyncPayload,
} from "@/lib/youtube-player-api";

const SYNC_THRESHOLD_SEC = 0.75;
const SEEK_DETECT_THRESHOLD_SEC = 1.5;

interface SyncedYouTubePlayerProps {
  socket: Socket;
  roomId: number;
  share: YouTubeShareState;
  username: string | null;
  onSyncFromServer: (state: YouTubeShareState) => void;
}

export function SyncedYouTubePlayer({
  socket,
  roomId,
  share,
  username,
  onSyncFromServer,
}: SyncedYouTubePlayerProps) {
  const containerId = useId().replace(/:/g, "");
  const playerRef = useRef<YouTubePlayerInstance | null>(null);
  const applyingRemoteRef = useRef(false);
  const lastEmittedRef = useRef({ time: -1, playing: false });
  const lastObservedTimeRef = useRef(0);
  const shareRef = useRef(share);

  shareRef.current = share;

  const emitSync = useCallback(
    (player: YouTubePlayerInstance) => {
      if (applyingRemoteRef.current || !socket.connected) return;

      const currentTime = player.getCurrentTime();
      const isPlaying = player.getPlayerState() === YT_PLAYER_STATE.PLAYING;
      const last = lastEmittedRef.current;

      if (
        Math.abs(currentTime - last.time) < 0.25 &&
        isPlaying === last.playing
      ) {
        return;
      }

      lastEmittedRef.current = { time: currentTime, playing: isPlaying };

      socket.emit("youtube_sync", {
        roomId,
        videoId: shareRef.current.videoId,
        currentTime,
        isPlaying,
      });
    },
    [socket, roomId]
  );

  const applyRemoteSync = useCallback((payload: YouTubeSyncPayload) => {
    const player = playerRef.current;
    if (!player || payload.videoId !== shareRef.current.videoId) return;

    applyingRemoteRef.current = true;

    const drift = Math.abs(player.getCurrentTime() - payload.currentTime);
    if (drift > SYNC_THRESHOLD_SEC) {
      player.seekTo(payload.currentTime, true);
    }

    if (payload.isPlaying) {
      player.playVideo();
    } else {
      player.pauseVideo();
    }

    lastEmittedRef.current = {
      time: payload.currentTime,
      playing: payload.isPlaying,
    };
    lastObservedTimeRef.current = payload.currentTime;

    onSyncFromServer({
      ...shareRef.current,
      currentTime: payload.currentTime,
      isPlaying: payload.isPlaying,
    });

    window.setTimeout(() => {
      applyingRemoteRef.current = false;
    }, 400);
  }, [onSyncFromServer]);

  useEffect(() => {
    let destroyed = false;
    let seekPollId: ReturnType<typeof setInterval> | null = null;

    const onYoutubeSync = (payload: YouTubeSyncPayload) => {
      if (payload.updatedBy === username) return;
      applyRemoteSync(payload);
    };

    socket.on("youtube_sync", onYoutubeSync);

    const initPlayer = async () => {
      try {
        const YT = await loadYouTubeIframeAPI();
        if (destroyed) return;

        if (playerRef.current) {
          playerRef.current.destroy();
          playerRef.current = null;
        }

        const player = new YT.Player(containerId, {
          videoId: share.videoId,
          playerVars: {
            autoplay: share.isPlaying ? 1 : 0,
            rel: 0,
            modestbranding: 1,
          },
          events: {
            onReady: (event) => {
              if (destroyed) return;
              playerRef.current = event.target;

              if (share.currentTime > 0) {
                event.target.seekTo(share.currentTime, true);
              }
              if (share.isPlaying) {
                event.target.playVideo();
              } else {
                event.target.pauseVideo();
              }

              lastObservedTimeRef.current = share.currentTime;
              lastEmittedRef.current = {
                time: share.currentTime,
                playing: share.isPlaying,
              };

              seekPollId = setInterval(() => {
                const p = playerRef.current;
                if (!p || applyingRemoteRef.current) return;

                const state = p.getPlayerState();
                if (
                  state === YT_PLAYER_STATE.PLAYING ||
                  state === YT_PLAYER_STATE.PAUSED
                ) {
                  const t = p.getCurrentTime();
                  const jumped =
                    Math.abs(t - lastObservedTimeRef.current) >
                    SEEK_DETECT_THRESHOLD_SEC;

                  if (jumped) {
                    emitSync(p);
                  }
                  lastObservedTimeRef.current = t;
                }
              }, 400);
            },
            onStateChange: (event) => {
              if (destroyed || applyingRemoteRef.current) return;

              const state = event.data;
              if (
                state === YT_PLAYER_STATE.PLAYING ||
                state === YT_PLAYER_STATE.PAUSED
              ) {
                lastObservedTimeRef.current = event.target.getCurrentTime();
                emitSync(event.target);
              }
            },
          },
        });

        playerRef.current = player;
      } catch (err) {
        console.error("Failed to initialize YouTube player:", err);
      }
    };

    initPlayer();

    return () => {
      destroyed = true;
      socket.off("youtube_sync", onYoutubeSync);
      if (seekPollId) clearInterval(seekPollId);
      if (playerRef.current) {
        playerRef.current.destroy();
        playerRef.current = null;
      }
    };
  }, [share.videoId, containerId, username, socket, applyRemoteSync, emitSync]);

  return (
    <div className="relative w-full aspect-video rounded-lg overflow-hidden shadow-2xl bg-black">
      <div id={containerId} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
