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
  delta?: string;
  response?: {
    audio?: { delta: string };
    text?: { delta: string; done?: boolean };
    done?: boolean;
  };
  error?: { message: string };
}

/**
 * Inworld's Realtime transport uses OpenRouter-style model ids. Map the
 * friendly ids the UI exposes to router ids; pass unknown ids through.
 */
const MODEL_MAP: Record<string, string> = {
  "gpt-4o": "openai/gpt-4o",
  "gpt-4o-mini": "openai/gpt-4o-mini",
  "claude-3-5-sonnet": "anthropic/claude-3.5-sonnet",
  "claude-3-haiku": "anthropic/claude-3-haiku",
  "gemini-1.5-pro": "google/gemini-1.5-pro",
  "gemini-1.5-flash": "google/gemini-1.5-flash",
  "llama-3.1-70b": "meta-llama/llama-3.1-70b-instruct",
  "llama-3.1-8b": "meta-llama/llama-3.1-8b-instruct",
  "mistral-large": "mistralai/mistral-large",
  "mixtral-8x7b": "mistralai/mixtral-8x7b-instruct",
};

function toRoutedModel(id: string): string {
  return MODEL_MAP[id] ?? id;
}

function buildSession(config: RealtimeSessionConfig): Record<string, unknown> {
  const delivery =
    config.deliveryMode === undefined
      ? undefined
      : config.deliveryMode === "EXPRESSIVE"
        ? "CREATIVE"
        : config.deliveryMode;

  return {
    type: "realtime",
    model: toRoutedModel(config.model),
    output_modalities: ["audio", "text"],
    ...(config.instructions ? { instructions: config.instructions } : {}),
    audio: {
      input: {
        transcription: { model: "inworld/inworld-stt-1" },
        ...(config.turnDetection
          ? {
              turn_detection: {
                type: "semantic_vad",
                eagerness: config.turnDetection.eagerness,
                create_response: true,
                interrupt_response: true,
              },
            }
          : {}),
      },
      output: {
        voice: config.voice,
        ...(config.ttsModel ? { model: config.ttsModel } : {}),
      },
    },
    providerData: {
      stt: {
        voice_profile: true,
        ...(config.language ? { language_hints: [config.language.toUpperCase()] } : {}),
      },
      tts: {
        ...(config.language ? { language: config.language.toUpperCase() } : {}),
        ...(delivery ? { delivery_mode: delivery } : {}),
      },
    },
  };
}

async function waitForIceGathering(pc: RTCPeerConnection, timeoutMs = 4000): Promise<void> {
  if (pc.iceGatheringState === "complete") return;
  await new Promise<void>((resolve) => {
    const timer = setTimeout(finish, timeoutMs);
    function finish() {
      pc.removeEventListener("icegatheringstatechange", check);
      clearTimeout(timer);
      resolve();
    }
    function check() {
      if (pc.iceGatheringState === "complete") finish();
    }
    pc.addEventListener("icegatheringstatechange", check);
  });
}

export function useInworldRealtime() {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const handleMessage = useCallback((message: RealtimeMessage) => {
    if (message.type === "response.output_text.delta") {
      if (typeof message.delta === "string") setTranscript((prev) => prev + message.delta);
      return;
    }
    if (message.type === "response.text.delta" && message.response?.text?.delta) {
      setTranscript((prev) => prev + (message.response?.text?.delta ?? ""));
      return;
    }
    if (message.type === "error") {
      const msg = message.error?.message || "Unknown error";
      setError(msg);
      toast(msg, "error");
    }
  }, []);

  const cleanup = useCallback(() => {
    if (audioElRef.current) {
      const audioEl = audioElRef.current;
      audioElRef.current = null;
      audioEl.pause();
      audioEl.srcObject = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;

    const dc = dcRef.current;
    dcRef.current = null;
    if (dc) {
      dc.onopen = dc.onmessage = dc.onclose = dc.onerror = null;
      if (dc.readyState === "open" || dc.readyState === "connecting") dc.close();
    }

    const pc = pcRef.current;
    pcRef.current = null;
    if (pc) {
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.close();
    }

    setIsConnected(false);
    setIsConnecting(false);
    setTranscript("");
  }, []);

  const connect = useCallback(async (config: RealtimeSessionConfig) => {
    if (isConnecting || isConnected) return;

    cleanup();
    setIsConnecting(true);
    setError(null);

    let pc: RTCPeerConnection | null = null;
    let dc: RTCDataChannel | null = null;

    const teardown = () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      const audioEl = audioElRef.current;
      audioElRef.current = null;
      if (audioEl) {
        audioEl.pause();
        audioEl.srcObject = null;
      }
      if (dc) {
        dc.onopen = dc.onmessage = dc.onclose = dc.onerror = null;
        dc.close();
      }
      if (pc) {
        pc.ontrack = null;
        pc.onconnectionstatechange = null;
        pc.close();
      }
      pcRef.current = null;
      dcRef.current = null;
    };

    try {
      let iceServers: RTCIceServer[] = [];
      try {
        const iceRes = await fetch("/api/inworld/realtime/ice");
        if (iceRes.ok) {
          const iceJson = (await iceRes.json()) as { ice_servers?: RTCIceServer[] };
          iceServers = iceJson.ice_servers ?? [];
        }
      } catch {
        // ICE config is optional; fall back to browser defaults
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      pc = new RTCPeerConnection({ iceServers });
      pcRef.current = pc;

      stream.getAudioTracks().forEach((track) => pc!.addTrack(track, stream));

      pc.ontrack = (event) => {
        const audioEl = document.createElement("audio");
        audioEl.autoplay = true;
        audioEl.srcObject = new MediaStream([event.track]);
        audioElRef.current = audioEl;
      };

      pc.onconnectionstatechange = () => {
        const state = pc?.connectionState;
        if (state === "connected") {
          setIsConnected(true);
          setIsConnecting(false);
        } else if (state === "failed" || state === "closed") {
          setIsConnected(false);
          setIsConnecting(false);
          if (state === "failed") setError("Realtime connection failed");
        } else if (state === "disconnected") {
          setIsConnected(false);
        }
      };

      dc = pc.createDataChannel("oai-events", { ordered: true });
      dcRef.current = dc;

      dc.onopen = () => {
        setIsConnected(true);
        setIsConnecting(false);
        // Patch/confirm the initial config the way the docs recommend — partial
        // updates merge over the config sent during signaling.
        const channel = dc;
        if (channel && channel.readyState === "open") {
          channel.send(JSON.stringify({ type: "session.update", session: buildSession(config) }));
        }
      };
      dc.onclose = () => setIsConnected(false);
      dc.onerror = () => setError("Realtime data channel error");
      dc.onmessage = (event) => {
        try {
          handleMessage(JSON.parse(event.data));
        } catch (e) {
          console.error("[Inworld Realtime] Failed to parse message:", e);
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIceGathering(pc);

      const signalingRes = await fetch("/api/inworld/realtime/calls", {
        method: "POST",
        headers: { "Content-Type": "application/sdp" },
        body: pc.localDescription?.sdp ?? offer.sdp,
        signal: AbortSignal.timeout(60_000),
      });

      const contentType = signalingRes.headers.get("content-type") ?? "";
      let sdpAnswer: string | null = null;
      let signalingError: string | null = null;

      if (contentType.includes("application/sdp") || contentType.includes("text/")) {
        sdpAnswer = await signalingRes.text();
      } else {
        const json = (await signalingRes.json().catch(() => ({}))) as { sdp?: string; error?: unknown };
        if (signalingRes.ok && typeof json.sdp === "string") {
          sdpAnswer = json.sdp;
        } else {
          signalingError =
            typeof json.error === "string" ? json.error : JSON.stringify(json.error ?? `HTTP ${signalingRes.status}`);
        }
      }

      if (!signalingRes.ok || !sdpAnswer) {
        throw new Error(signalingError ?? `Failed to negotiate realtime session (${signalingRes.status})`);
      }

      await pc.setRemoteDescription({ type: "answer", sdp: sdpAnswer });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to connect";
      setError(message);
      setIsConnecting(false);
      setIsConnected(false);
      console.error("[Inworld Realtime] Connection error:", err);
      teardown();
    }
  }, [handleMessage, isConnecting, isConnected, cleanup]);

  const sendText = useCallback((text: string) => {
    const dc = dcRef.current;
    const trimmed = text.trim();
    if (!trimmed) return;
    if (dc?.readyState === "open") {
      dc.send(
        JSON.stringify({
          type: "conversation.item.create",
          item: { type: "message", role: "user", content: [{ type: "input_text", text: trimmed }] },
        })
      );
      dc.send(JSON.stringify({ type: "response.create" }));
    }
  }, []);

  const sendAudio = useCallback((_audioData: ArrayBuffer) => {
    // Mic audio streams over RTP automatically in the WebRTC transport —
    // no manual encoding/sending required.
  }, []);

  const disconnect = useCallback(() => {
    cleanup();
  }, [cleanup]);

  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  return {
    isConnected,
    isConnecting,
    error,
    transcript,
    connect,
    disconnect,
    sendText,
    sendAudio,
  };
}