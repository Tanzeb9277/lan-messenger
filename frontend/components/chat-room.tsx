"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "./auth-provider";
import { SyncedYouTubePlayer } from "./synced-youtube-player";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LogOut, Play, Square, Send, Youtube } from "lucide-react";
import type { YouTubeShareState } from "@/lib/youtube-player-api";

interface FloatingMessage {
  id: string;
  content: string;
  username: string;
  x: number;
  startTime: number;
}

function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
    /^([a-zA-Z0-9_-]{11})$/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

const ROOM_ID = 1;

export function ChatRoom() {
  const { socket, username, logout } = useAuth();
  const [message, setMessage] = useState("");
  const [floatingMessages, setFloatingMessages] = useState<FloatingMessage[]>([]);
  const [youtubeShare, setYoutubeShare] = useState<YouTubeShareState | null>(null);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<number | null>(null);

  const handleShareStateUpdate = useCallback((state: YouTubeShareState) => {
    setYoutubeShare(state);
  }, []);

  const addFloatingMessage = (msg: { id: number; content: string; username: string }) => {
    const newFloating: FloatingMessage = {
      id: `${msg.id}-${Date.now()}-${Math.random()}`,
      content: msg.content,
      username: msg.username,
      x: Math.random() * 80 + 10,
      startTime: Date.now(),
    };
    setFloatingMessages((prev) => [...prev, newFloating]);
  };

  useEffect(() => {
    if (!socket) return;

    const onHistory = (messages: { id: number; content: string; username: string }[]) => {
      messages.forEach(addFloatingMessage);
    };

    const onNewMessage = (msg: { id: number; content: string; username: string }) => {
      addFloatingMessage(msg);
    };

    const onYoutubeShare = (data: YouTubeShareState | null) => {
      if (!data) {
        setYoutubeShare(null);
        return;
      }
      setYoutubeShare({
        videoId: data.videoId,
        sharedBy: data.sharedBy,
        currentTime: data.currentTime ?? 0,
        isPlaying: data.isPlaying ?? true,
      });
    };

    const onYoutubeSync = (data: {
      videoId: string;
      currentTime: number;
      isPlaying: boolean;
      sharedBy?: string;
    }) => {
      setYoutubeShare((prev) => {
        if (!prev || prev.videoId !== data.videoId) return prev;
        return {
          ...prev,
          currentTime: data.currentTime,
          isPlaying: data.isPlaying,
        };
      });
    };

    const onConnect = () => {
      socket.emit("join_room", ROOM_ID);
    };

    socket.on("connect", onConnect);
    socket.on("message_history", onHistory);
    socket.on("new_message", onNewMessage);
    socket.on("youtube_share", onYoutubeShare);
    socket.on("youtube_sync", onYoutubeSync);

    if (socket.connected) {
      socket.emit("join_room", ROOM_ID);
    }

    return () => {
      socket.off("connect", onConnect);
      socket.off("message_history", onHistory);
      socket.off("new_message", onNewMessage);
      socket.off("youtube_share", onYoutubeShare);
      socket.off("youtube_sync", onYoutubeSync);
    };
  }, [socket]);

  useEffect(() => {
    const FLOAT_DURATION = 10000;

    const animate = () => {
      const now = Date.now();
      setFloatingMessages((prev) =>
        prev.filter((msg) => now - msg.startTime < FLOAT_DURATION)
      );
      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !socket) return;

    socket.emit("send_message", { roomId: ROOM_ID, content: message });
    setMessage("");
  };

  const startYouTubeShare = () => {
    const videoId = extractYouTubeId(youtubeUrl);
    if (!videoId || !socket || !username) return;

    socket.emit("youtube_share", {
      videoId,
      sharedBy: username,
      currentTime: 0,
      isPlaying: true,
    });
    setYoutubeShare({
      videoId,
      sharedBy: username,
      currentTime: 0,
      isPlaying: true,
    });
    setYoutubeUrl("");
  };

  const stopYouTubeShare = () => {
    if (!socket) return;
    socket.emit("youtube_share", null);
    setYoutubeShare(null);
  };

  const updateYouTubeShare = () => {
    const videoId = extractYouTubeId(youtubeUrl);
    if (!videoId || !socket || !username || !youtubeShare) return;

    socket.emit("youtube_share", {
      videoId,
      sharedBy: username,
      currentTime: 0,
      isPlaying: true,
    });
    setYoutubeShare({
      videoId,
      sharedBy: username,
      currentTime: 0,
      isPlaying: true,
    });
    setYoutubeUrl("");
  };

  const FLOAT_DURATION = 10000;

  return (
    <div
      ref={containerRef}
      className="relative min-h-screen bg-background overflow-hidden"
    >
      <header className="fixed top-0 left-0 right-0 z-50 bg-card/80 backdrop-blur-sm border-b px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold text-sm">
            {username?.charAt(0).toUpperCase()}
          </div>
          <span className="font-medium">{username}</span>
        </div>
        <Button variant="ghost" size="sm" onClick={logout}>
          <LogOut className="h-4 w-4 mr-2" />
          Logout
        </Button>
      </header>

      <div className="pt-16 pb-24 flex flex-col items-center justify-center min-h-screen p-4">
        {youtubeShare && socket ? (
          <div className="w-full max-w-4xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Youtube className="h-4 w-4 text-red-500" />
                <span>
                  Shared by <strong>{youtubeShare.sharedBy}</strong>
                  <span className="mx-2 text-border">|</span>
                  {youtubeShare.isPlaying ? "Playing" : "Paused"} — synced for everyone
                </span>
              </div>
              {youtubeShare.sharedBy === username && (
                <Button variant="destructive" size="sm" onClick={stopYouTubeShare}>
                  <Square className="h-4 w-4 mr-2" />
                  Stop Sharing
                </Button>
              )}
            </div>

            <SyncedYouTubePlayer
              socket={socket}
              roomId={ROOM_ID}
              share={youtubeShare}
              username={username}
              onSyncFromServer={handleShareStateUpdate}
            />

            {youtubeShare.sharedBy === username && (
              <div className="mt-4 flex gap-2">
                <Input
                  type="text"
                  placeholder="Paste new YouTube URL to update..."
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  className="flex-1"
                />
                <Button onClick={updateYouTubeShare} disabled={!youtubeUrl}>
                  Update Video
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center space-y-6">
            <div className="space-y-2">
              <Youtube className="h-16 w-16 mx-auto text-muted-foreground/50" />
              <h2 className="text-xl font-semibold">No video is being shared</h2>
              <p className="text-muted-foreground">
                Share a YouTube video — play, pause, and seek stay in sync for everyone in the room
              </p>
            </div>
            <div className="flex gap-2 max-w-md mx-auto">
              <Input
                type="text"
                placeholder="Paste YouTube URL here..."
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                className="flex-1"
              />
              <Button onClick={startYouTubeShare} disabled={!youtubeUrl}>
                <Play className="h-4 w-4 mr-2" />
                Share
              </Button>
            </div>
          </div>
        )}
      </div>

      {floatingMessages.map((msg) => {
        const elapsed = Date.now() - msg.startTime;
        const progress = elapsed / FLOAT_DURATION;
        const bottom = progress * 100;
        const opacity =
          progress < 0.1 ? progress * 10 : progress > 0.8 ? (1 - progress) * 5 : 1;

        return (
          <div
            key={msg.id}
            className="fixed pointer-events-none z-40 px-3 py-2 rounded-full bg-primary/90 text-primary-foreground text-sm font-medium shadow-lg max-w-xs truncate"
            style={{
              left: `${msg.x}%`,
              bottom: `${Math.min(bottom, 100)}%`,
              transform: "translateX(-50%)",
              opacity,
              transition: "opacity 0.3s ease",
            }}
          >
            <span className="text-primary-foreground/70 mr-1">{msg.username}:</span>
            {msg.content}
          </div>
        );
      })}

      <form
        onSubmit={sendMessage}
        className="fixed bottom-0 left-0 right-0 z-50 bg-card/80 backdrop-blur-sm border-t p-4"
      >
        <div className="max-w-2xl mx-auto flex gap-2">
          <Input
            type="text"
            placeholder="Type a message..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" disabled={!message.trim()}>
            <Send className="h-4 w-4" />
            <span className="sr-only">Send message</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
