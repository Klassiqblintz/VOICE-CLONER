"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { toast } from "@/store/toast";
import { useInworldVoices, useInworldTTS, useInworldModels } from "@/hooks/use-inworld";
import { getLanguageLabel } from "@/lib/inworld";
import { Mic, Volume2, Send, Download, Loader2, Wand2, Globe, Music, MessageSquare } from "lucide-react";

const SAMPLE_SCRIPTS = [
  { label: "Audiobook narration", text: "It was a long and dusty road, and the sun had begun to set behind the distant hills." },
  { label: "Tutorial / explainer", text: "In this video, we're going to walk through the entire process step by step." },
  { label: "YouTube voiceover", text: "Hey everyone, welcome back to the channel! Today we're trying something completely different." },
  { label: "Podcast intro", text: "Welcome to the show. I'm your host, and this is where big ideas meet ordinary conversations." },
  { label: "E-learning course", text: "Let's begin with module one. By the end of this lesson, you'll understand the core concepts." },
  { label: "Social media ad", text: "Are you ready? Our biggest sale of the year is on — and it ends tonight." },
  { label: "Commercial spot", text: "Introducing the only solution you'll need this season. Trusted by thousands." },
  { label: "Documentary narration", text: "In the year 1999, a small team set out to change the way the world communicated." },
];

export function KikiTtsTab() {
  const { data: voices, isLoading } = useInworldVoices({ isOwner: true });
  const ttsMutation = useInworldTTS();
  const { INWORLD_MODELS, DELIVERY_MODES, STEERING_TAGS, SUPPORTED_LANGUAGES } = useInworldModels();

  const [voiceId, setVoiceId] = useState("");
  const [text, setText] = useState("");
  const [steering, setSteering] = useState("");
  const [language, setLanguage] = useState("en");
  const [model, setModel] = useState<"inworld-tts-2" | "inworld-tts-1.5-max" | "inworld-tts-1.5-mini">("inworld-tts-2");
  const [deliveryMode, setDeliveryMode] = useState<"STABLE" | "BALANCED" | "EXPRESSIVE">("BALANCED");
  const [speed, setSpeed] = useState(1);
  const [temperature, setTemperature] = useState(0.7);
  const [format, setFormat] = useState<"mp3" | "wav" | "opus" | "mulaw" | "alaw">("mp3");
  const [sampleRate, setSampleRate] = useState(24000);
  const [generating, setGenerating] = useState(false);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultLabel, setResultLabel] = useState("");
  const [resultGenerationId, setResultGenerationId] = useState<string | null>(null);

  function insertScript(text: string) {
    setText(text);
  }

  function insertSteering(tag: string) {
    setSteering(prev => prev + (prev ? " " : "") + tag);
  }

  async function generate() {
    if (!voiceId) {
      toast("Pick a voice first — clone one or add one from the library", "error");
      return;
    }
    if (!text.trim()) {
      toast("Enter some text to speak", "error");
      return;
    }
    setGenerating(true);
    setResultUrl(null);
    try {
      const res = await ttsMutation.mutateAsync({
        text: text.trim(),
        voiceId,
        language,
        model,
        deliveryMode,
        speed,
        temperature,
        outputFormat: format,
        sampleRate,
      });
      setResultUrl(res.audioUrl);
      setResultGenerationId(res.generationId);
      setResultLabel(`${getLanguageLabel(language)} · ${model} · ${deliveryMode}`);
      toast("Audio generated", "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error while generating";
      toast(msg, "error");
    } finally {
      setGenerating(false);
    }
  }

  function download() {
    if (!resultUrl || !resultGenerationId) return;
    const a = document.createElement("a");
    a.href = resultUrl;
    a.download = `klassiq-voice-${resultGenerationId}.${format === "wav" ? "wav" : format}`;
    a.click();
  }

  function share() {
    if (!resultUrl) return;
    navigator.clipboard.writeText(resultUrl).then(() => {
      toast("Link copied to clipboard", "success");
    }).catch(() => {
      window.open(resultUrl, "_blank");
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="kv-voice">Voice</Label>
            <Select id="kv-voice" value={voiceId} onChange={(e) => setVoiceId(e.target.value)} disabled={generating}>
              <option value="">Select a voice…</option>
              {isLoading && <option disabled>Loading voices…</option>}
              {voices?.voices?.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} {v.type === "professional" ? "⭐" : v.type === "designed" ? "✨" : ""}
                </option>
              ))}
            </Select>
            <p className="text-xs text-muted-foreground">
              No voices yet? Clone one in the Clone tab or add one from the Library.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="kv-lang" className="flex items-center gap-1">
              <Globe className="h-3.5 w-3.5 text-muted-foreground" /> Language
            </Label>
            <Select id="kv-lang" value={language} onChange={(e) => { setLanguage(e.target.value); }} disabled={generating}>
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.name}</option>
              ))}
            </Select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="kv-model" className="flex items-center gap-1">
              <Wand2 className="h-3.5 w-3.5 text-muted-foreground" /> Model
            </Label>
            <Select id="kv-model" value={model} onChange={(e) => setModel(e.target.value as "inworld-tts-2" | "inworld-tts-1.5-max" | "inworld-tts-1.5-mini")} disabled={generating}>
              {INWORLD_MODELS.map((m) => (
                <option key={m.id} value={m.id}>{m.name} — {m.description}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="kv-delivery" className="flex items-center gap-1">
              <Wand2 className="h-3.5 w-3.5 text-muted-foreground" /> Delivery Mode
            </Label>
            <Select id="kv-delivery" value={deliveryMode} onChange={(e) => setDeliveryMode(e.target.value as "STABLE" | "BALANCED" | "EXPRESSIVE")} disabled={generating}>
              {DELIVERY_MODES.map((d) => (
                <option key={d.id} value={d.id}>{d.name} — {d.description}</option>
              ))}
            </Select>
          </div>
        </div>

        {model === "inworld-tts-2" && (
          <div className="space-y-2">
            <Label htmlFor="kv-steering" className="flex items-center gap-1">
              <Wand2 className="h-3.5 w-3.5 text-muted-foreground" /> Steering Tags
            </Label>
            <div className="space-y-2">
              <Textarea
                id="kv-steering"
                rows={3}
                placeholder="Add steering tags like: [Speak softly] Hello [laugh] How are you? [sigh]"
                value={steering}
                onChange={(e) => setSteering(e.target.value)}
                disabled={generating}
                maxLength={500}
              />
              <p className="text-xs text-muted-foreground">
                Use brackets for steering: <code>[Speak softly]</code>, <code>[whisper]</code>, <code>[excited]</code>
                {" "}Non-verbals: <code>[laugh]</code>, <code>[sigh]</code>, <code>[breathe]</code>, <code>[cough]</code>, <code>[hmm]</code>
              </p>
              <div className="flex flex-wrap gap-1">
                {Object.entries(STEERING_TAGS).flatMap(([, tags]) =>
                  tags.map(tag => (
                    <Button
                      key={tag}
                      variant="outline"
                      size="sm"
                      onClick={() => insertSteering(tag)}
                      disabled={generating}
                      className="text-xs"
                    >
                      {tag}
                    </Button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="kv-format" className="flex items-center gap-1">
              <Music className="h-3.5 w-3.5 text-muted-foreground" /> Output Format
            </Label>
            <Select id="kv-format" value={format} onChange={(e) => setFormat(e.target.value as "mp3" | "wav" | "opus" | "mulaw" | "alaw")} disabled={generating}>
              <option value="mp3">MP3</option>
              <option value="wav">WAV</option>
              <option value="opus">OPUS</option>
              <option value="mulaw">Mulaw</option>
              <option value="alaw">A-law</option>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="kv-sr">Sample Rate</Label>
            <Select id="kv-sr" value={String(sampleRate)} onChange={(e) => setSampleRate(Number(e.target.value))} disabled={generating}>
              <option value="8000">8 kHz</option>
              <option value="16000">16 kHz</option>
              <option value="22050">22.05 kHz</option>
              <option value="24000">24 kHz</option>
              <option value="44100">44.1 kHz</option>
              <option value="48000">48 kHz</option>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="kv-speed">Speed — {speed.toFixed(2)}×</Label>
          <Slider
            id="kv-speed"
            min={0.5}
            max={2}
            step={0.05}
            value={speed}
            onValueChange={setSpeed}
            disabled={generating}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="kv-temp">Temperature — {temperature.toFixed(1)}</Label>
          <Slider
            id="kv-temp"
            min={0}
            max={2}
            step={0.1}
            value={temperature}
            onValueChange={setTemperature}
            disabled={generating}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="kv-text" className="flex items-center gap-1">
            <Mic className="h-3.5 w-3.5 text-muted-foreground" /> Text
          </Label>
          <Select id="kv-script" value="" onChange={(e) => insertScript(e.target.value)} disabled={generating}>
            <option value="">Insert a sample line…</option>
            {SAMPLE_SCRIPTS.map((s) => (
              <option key={s.label} value={s.text}>{s.label}</option>
            ))}
          </Select>
          <Textarea
            id="kv-text"
            rows={6}
            placeholder="Type or paste the words you want this voice to speak… Add steering tags like [Speak softly] or non-verbals like [laugh]"
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={generating}
            maxLength={5000}
          />
          <p className="text-right text-xs text-muted-foreground">{text.length} / 5000</p>
        </div>

        <Button onClick={generate} disabled={generating} loading={generating} className="w-full">
          {generating ? "Speaking…" : <><Send className="h-4 w-4" /> Generate Speech</>}
        </Button>
      </div>

      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-5">
          <h3 className="mb-2 flex items-center gap-2 font-medium">
            <Mic className="h-4 w-4 text-muted-foreground" /> Result
          </h3>
          {resultUrl ? (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">{resultLabel}</p>
              <audio controls src={resultUrl} className="w-full" />
              <div className="flex gap-2">
                <Button variant="outline" onClick={share}>
                  <MessageSquare className="h-4 w-4" /> Share
                </Button>
                <Button variant="outline" onClick={download}>
                  <Download className="h-4 w-4" /> Download
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border py-10 text-center">
              {generating ? (
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              ) : (
                <>
                  <Volume2 className="h-8 w-8 text-muted-foreground/50" />
                  <p className="text-sm text-muted-foreground">
                    Your generated speech will appear here.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}