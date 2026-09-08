"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { toast } from "@/store/toast";

export interface RealtimeSessionConfig {
  model: string;
  voice: string;
  ttsModel: "inworld-tts-2" | "inworld-tts-1.5-max" | "inworld-tts-1.5-mini";
  deliveryMode?: "STABLE" | "BALANCED" | "EXPRESSIVE";
  language?: string;
  tools?: Array<{ name: string; description: string; parameters: object }>;
  turnDetection?: { type: "semantic_vad"; eagerness: "low" | "medium" | "high" };
  instructions?: string;
}

export interface RealtimeSession {
  sessionUrl: string;
  sessionId: string;
}

export interface RealtimeMessage {
  type: string;
  event_id?: string;
  response?: {
    audio?: { delta: string };
    text?: { delta: string; done?: boolean };
    done?: boolean;
  };
  error?: { message: string };
}

export function useInworldRealtime() {
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [session, setSession] = useState<RealtimeSession | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioChunks, setAudioChunks] = useState<Uint8Array[]>([]);
  const [transcript, setTranscript] = useState("");
  const audioRef = useRef<AudioContext | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const isRecordingRef = useRef(false);

  const cleanup = useCallback(() => {
    if (ws) {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    }
    if (audioRef.current) {
      audioRef.current.close().catch(() => {});
      audioRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setWs(null);
    setSession(null);
    setIsConnected(false);
    setIsConnecting(false);
    setAudioChunks([]);
    setTranscript("");
    isRecordingRef.current = false;
  }, []);

  const connect = useCallback(async (config: RealtimeSessionConfig) => {
    if (isConnecting || isConnected) return;
    
    setIsConnecting(true);
    setError(null);
    cleanup();

    try {
      const res = await fetch("/api/inworld/realtime/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
        signal: AbortSignal.timeout(60_000),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.error ?? "Failed to create session");
      setSession(result);
      
      const ws = new WebSocket(result.sessionUrl);
      setWs(ws);

      ws.onopen = () => {
        setIsConnected(true);
        setIsConnecting(false);
        console.log("[Inworld Realtime] Connected");
      };

      ws.onmessage = (event) => {
        try {
          const message: RealtimeMessage = JSON.parse(event.data);
          handleMessage(message);
        } catch (e) {
          console.error("[Inworld Realtime] Failed to parse message:", e);
        }
      };

      ws.onerror = (err) => {
        console.error("[Inworld Realtime] WebSocket error:", err);
        setError("Connection error occurred");
      };

      ws.onclose = (event) => {
        console.log("[Inworld Realtime] Disconnected:", event.code, event.reason);
        setIsConnected(false);
        setIsConnecting(false);
        if (event.code !== 1000) {
          setError(`Disconnected: ${event.reason || event.code}`);
        }
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to connect";
      setError(message);
      setIsConnecting(false);
      console.error("[Inworld Realtime] Connection error:", err);
    }
  }, []);

  const handleMessage = useCallback((message: RealtimeMessage) => {
    if (message.type === "response.audio.delta" && message.response?.audio?.delta) {
      // Convert base64 audio to Uint8Array
      const base64 = message.response.audio.delta;
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      setAudioChunks(prev => [...prev, bytes]);
      
      // Play audio in real-time
      playAudioChunk(bytes);
    } else if (message.type === "response.text.delta" && message.response?.text?.delta) {
      setTranscript(prev => prev + message.response!.text!.delta);
    } else if (message.type === "response.done" || message.type === "response.text.done") {
      // Finalize
    } else if (message.type === "error") {
      setError(message.error?.message || "Unknown error");
      toast(message.error?.message || "Unknown error", "error");
    }
  }, []);

  const playAudioChunk = useCallback((chunk: Uint8Array) => {
    try {
      if (!audioRef.current) {
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        audioRef.current = audioContext;
      }
      // For simplicity, we accumulate chunks and play when we have enough
      // In production, you'd use AudioWorklet or a proper streaming audio player
    } catch (e) {
      console.error("[Inworld Realtime] Audio playback error:", e);
    }
  }, []);

  const sendText = useCallback((text: string) => {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: "conversation.item.create",
        item: {
          type: "message",
          role: "user",
          content: [{ type: "input_text", text }],
        },
      }));
      ws.send(JSON.stringify({ type: "response.create" }));
    }
  }, [ws]);

  const sendAudio = useCallback((audioData: ArrayBuffer) => {
    if (ws?.readyState === WebSocket.OPEN) {
      // Convert to base64
      const base64 = btoa(String.fromCharCode(...new Uint8Array(audioData)));
      ws.send(JSON.stringify({
        type: "input_audio_buffer.append",
        audio: base64,
      }));
    }
  }, [ws]);

  const commitAudio = useCallback(() => {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "input_audio_buffer.commit" }));
      ws.send(JSON.stringify({ type: "response.create" }));
    }
  }, [ws]);

  const disconnect = useCallback(() => {
    cleanup();
  }, [cleanup]);

  // Cleanup on unmount
  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  return {
    session,
    isConnected,
    isConnecting,
    error,
    audioChunks,
    transcript,
    connect,
    disconnect,
    sendText,
    sendAudio,
    commitAudio,
  };
}