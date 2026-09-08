"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { toast } from "@/store/toast";
import { useInworldRealtime } from "@/hooks/use-inworld-realtime";
import { useInworldVoices, useInworldModels } from "@/hooks/use-inworld";
import { Mic, Bot, Loader2, Sparkles, Send, Mic2, Headphones, Zap, Volume2 } from "lucide-react";

export function KikiRealtimeTab() {
  const { data: voices, isLoading } = useInworldVoices({ isOwner: true });
  const { INWORLD_MODELS } = useInworldModels();
  const { isConnected, isConnecting, error, connect, disconnect, sendText, sendAudio } = useInworldRealtime();

  const [model, setModel] = useState("gpt-4o");
  const [voiceId, setVoiceId] = useState("");
  const [ttsModel, setTtsModel] = useState<"inworld-tts-2" | "inworld-tts-1.5-max" | "inworld-tts-1.5-mini">("inworld-tts-2");
  const [deliveryMode, setDeliveryMode] = useState<"STABLE" | "BALANCED" | "EXPRESSIVE">("BALANCED");
  const [language, setLanguage] = useState("en");
  const [instructions, setInstructions] = useState("");
  const [turnDetection, setTurnDetection] = useState<"low" | "medium" | "high">("medium");
  const [inputText, setInputText] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const audioChunksRef = useRef<Blob[]>([]);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  async function handleConnect() {
    if (!voiceId) {
      toast("Select a voice first", "error");
      return;
    }
    if (!model) {
      toast("Select an LLM model", "error");
      return;
    }

    try {
      await connect({
        model,
        voice: voiceId,
        ttsModel,
        deliveryMode,
        language,
        instructions: instructions || undefined,
        turnDetection: { type: "semantic_vad", eagerness: turnDetection },
      });
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to connect", "error");
    }
  }

  function startRecording() {
    navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        audioBlob.arrayBuffer().then(sendAudio);
      };

      recorder.start();
      setIsRecording(true);
    });
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  }

  async function handleAudioDrop(e: React.DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith("audio/")) {
      sendAudio(await file.arrayBuffer());
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-foreground bg-background p-4 text-sm text-muted-foreground">
        <div className="flex items-start gap-2">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
          Build real-time voice agents with Inworld's Realtime API. Combine STT, any LLM, and TTS-2 in a single WebSocket session with sub-second latency.
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-5">
          <div className="glass-card rounded-2xl p-5">
            <h3 className="mb-4 flex items-center gap-2 font-medium">
              <Sparkles className="h-4 w-4 text-muted-foreground" /> Session Config
            </h3>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="rt-model">LLM Model</Label>
                  <Select id="rt-model" value={model} onChange={(e) => setModel(e.target.value)} disabled={isConnected || isConnecting}>
                    <option value="gpt-4o">GPT-4o</option>
                    <option value="gpt-4o-mini">GPT-4o Mini</option>
                    <option value="claude-3-5-sonnet">Claude 3.5 Sonnet</option>
                    <option value="claude-3-haiku">Claude 3 Haiku</option>
                    <option value="gemini-1.5-pro">Gemini 1.5 Pro</option>
                    <option value="gemini-1.5-flash">Gemini 1.5 Flash</option>
                    <option value="llama-3.1-70b">Llama 3.1 70B</option>
                    <option value="llama-3.1-8b">Llama 3.1 8B</option>
                    <option value="mistral-large">Mistral Large</option>
                    <option value="mixtral-8x7b">Mixtral 8x7B</option>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rt-voice">TTS Voice</Label>
                  <Select id="rt-voice" value={voiceId} onChange={(e) => setVoiceId(e.target.value)} disabled={isConnected || isConnecting}>
                    <option value="">Select a voice…</option>
                    {voices?.voices?.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} {v.type === "professional" && "⭐"}
                      </option>
                    ))}
                  </Select>
                  <p className="text-xs text-muted-foreground">Must be an Inworld voice you own</p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="rt-tts-model">TTS Model</Label>
                  <Select id="rt-tts-model" value={ttsModel} onChange={(e) => setTtsModel(e.target.value as any)} disabled={isConnected || isConnecting}>
                    {INWORLD_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rt-delivery">Delivery Mode</Label>
                  <Select id="rt-delivery" value={deliveryMode} onChange={(e) => setDeliveryMode(e.target.value as any)} disabled={isConnected || isConnecting}>
                    <option value="STABLE">Stable</option>
                    <option value="BALANCED">Balanced</option>
                    <option value="EXPRESSIVE">Expressive</option>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="rt-lang">Language</Label>
                  <Select id="rt-lang" value={language} onChange={(e) => setLanguage(e.target.value)} disabled={isConnected || isConnecting}>
                    <option value="en">English</option>
                    <option value="es">Spanish</option>
                    <option value="fr">French</option>
                    <option value="de">German</option>
                    <option value="zh">Chinese</option>
                    <option value="ja">Japanese</option>
                    <option value="ko">Korean</option>
                    <option value="hi">Hindi</option>
                    <option value="ar">Arabic</option>
                    <option value="pt">Portuguese</option>
                    <option value="ru">Russian</option>
                    <option value="it">Italian</option>
                    <option value="tr">Turkish</option>
                    <option value="nl">Dutch</option>
                    <option value="pl">Polish</option>
                    <option value="vi">Vietnamese</option>
                    <option value="th">Thai</option>
                    <option value="id">Indonesian</option>
                    <option value="ms">Malay</option>
                    <option value="tl">Tagalog</option>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rt-turn">Turn Detection</Label>
                  <Select id="rt-turn" value={turnDetection} onChange={(e) => setTurnDetection(e.target.value as any)} disabled={isConnected || isConnecting}>
                    <option value="low">Low (patient)</option>
                    <option value="medium">Medium</option>
                    <option value="high">High (eager)</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="rt-instructions">System Instructions (optional)</Label>
                <textarea
                  id="rt-instructions"
                  rows={3}
                  placeholder="e.g. You are a helpful customer support agent. Be empathetic and concise."
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  disabled={isConnected || isConnecting}
                  className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <Button
                onClick={isConnected ? disconnect : handleConnect}
                disabled={isConnecting || (!voiceId && !isConnected) || (!model && !isConnected)}
                loading={isConnecting}
                className="w-full"
                variant={isConnected ? "destructive" : "default"}
              >
                {isConnecting ? "Connecting…" : isConnected ? "Disconnect" : "Connect Session"}
              </Button>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <h3 className="mb-4 flex items-center gap-2 font-medium">
              <Mic className="h-4 w-4 text-muted-foreground" /> Live Session
            </h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-xl bg-muted/50">
                <div className="flex items-center gap-3">
                  <div className={`h-3 w-3 rounded-full ${isConnected ? "bg-emerald-500" : "bg-muted"}`} />
                  <div>
                    <p className="font-medium">{isConnected ? "Connected" : "Disconnected"}</p>
                    <p className="text-xs text-muted-foreground">{isConnected ? "Session active" : "Ready to connect"}</p>
                  </div>
                </div>
                {error && (
                  <div className="text-destructive text-sm">{error}</div>
                )}
              </div>

              {isConnected && (
                <div className="space-y-4">
                  <div className="flex gap-2">
                    <Button
                      variant={isRecording ? "destructive" : "default"}
                      onClick={isRecording ? stopRecording : startRecording}
                      className="flex-1"
                    >
                      {isRecording ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin mr-2" /> Recording…
                        </>
                      ) : (
                        <>
                          <Mic2 className="h-4 w-4 mr-2" /> Start Recording
                        </>
                      )}
                    </Button>
                  </div>

                  <div
                    className="border-2 border-dashed border-border rounded-xl p-6 text-center"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleAudioDrop}
                  >
                    <p className="text-sm text-muted-foreground">Drag & drop audio file here, or record above</p>
                    <p className="text-xs text-muted-foreground">Supports: MP3, WAV, WebM, OGG</p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="rt-input">Send Text</Label>
                    <div className="flex gap-2">
                      <input
                        id="rt-input"
                        type="text"
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        placeholder="Type a message to send to the agent…"
                        className="flex-1 rounded-xl border border-border bg-card px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                        onKeyDown={(e) => e.key === "Enter" && sendText(inputText)}
                      />
                      <Button onClick={() => sendText(inputText)} disabled={!inputText.trim()}>
                        <Send className="h-4 w-4" /> Send
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
