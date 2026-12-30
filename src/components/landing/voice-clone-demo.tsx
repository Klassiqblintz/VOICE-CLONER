"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Repeat } from "lucide-react";

type DemoRole = {
  id: "female" | "male";
  label: string;
  initials: string;
  avatar: string; // image src
  audio: { original: string; cloned: string };
};

const ROLES: DemoRole[] = [
  {
    id: "female",
    label: "Female voice",
    initials: "F",
    avatar: "/demo/female-avatar.png",
    audio: { original: "/demo/female-original.mp3", cloned: "/demo/female-cloned.mp3" },
  },
  {
    id: "male",
    label: "Male voice",
    initials: "M",
    avatar: "/demo/male-avatar.png",
    audio: { original: "/demo/male-original.mp3", cloned: "/demo/male-cloned.mp3" },
  },
];

function bars(seed: number, n: number) {
  return Array.from({ length: n }, (_, i) => {
    const v = Math.abs(Math.sin(seed * 0.9 + i * 0.55) * Math.cos(seed + i * 0.21));
    return 3 + v * 13;
  });
}

function Wave({ seed, active, progress }: { seed: number; active: boolean; progress: number }) {
  const heights = bars(seed, 46);
  return (
    <div className="flex h-7 min-w-0 flex-1 items-center gap-[2px] overflow-hidden" aria-hidden>
      {heights.map((h, i) => {
        const played = i / heights.length < progress;
        return (
          <span
            key={i}
            className="min-w-0 flex-1 rounded-full transition-colors"
            style={{
              maxWidth: "3px",
              height: `${active && played ? h * 1.15 : h * 0.75}px`,
              background: played && (active || progress > 0) ? "#7C3AED" : "rgba(255,255,255,0.22)",
            }}
          />
        );
      })}
    </div>
  );
}

export function VoiceCloneDemo() {
  const [roleIdx, setRoleIdx] = useState(0);
  const [playing, setPlaying] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const role = ROLES[roleIdx];

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      const a = audioRef.current;
      if (a && a.duration && isFinite(a.duration) && a.duration > 0) {
        setProgress(Math.min(a.currentTime / a.duration, 1));
      } else {
        setProgress((p) => (p + 0.02 >= 1 ? 1 : p + 0.02));
      }
    }, 250);
    return () => clearInterval(t);
  }, [playing]);

  useEffect(() => () => audioRef.current?.pause(), []);

  function stop() {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlaying(null);
    setProgress(0);
  }

  function play(id: string, src: string) {
    if (playing === id) return stop();
    stop();
    const a = new Audio(src);
    audioRef.current = a;
    a.onended = stop;
    a.play().catch(() => undefined);
    setProgress(0.001);
    setPlaying(id);
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.15fr)] gap-3 sm:gap-5">
        {/* Original voice */}
        <div className="flex flex-col items-center">
          <p className="mb-3 text-[11px] font-medium uppercase tracking-wider text-white/45">Original Voice</p>
          <button
            type="button"
            onClick={() => play("original", role.audio.original)}
            aria-label={playing === "original" ? "Pause original voice" : "Play original voice"}
            className="relative aspect-square w-full max-w-[190px] overflow-hidden rounded-[28px] bg-[#0B0B14] shadow-inner shadow-black/40 ring-1 ring-white/10 transition-transform active:scale-[0.98]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={role.avatar} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <span className="absolute left-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#10101B] shadow-md">
              {playing === "original" ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 translate-x-[1px]" />}
            </span>
            <span className="absolute inset-x-3 bottom-3 h-1 overflow-hidden rounded-full bg-white/25">
              <span
                className="block h-full rounded-full bg-white/90 transition-[width] duration-100"
                style={{ width: playing === "original" ? `${progress * 100}%` : "0%" }}
              />
            </span>
          </button>
        </div>

        {/* Cloned voice */}
        <div className="flex min-w-0 flex-col">
          <p className="mb-3 text-[11px] font-medium uppercase tracking-wider text-white/45">Cloned Voice</p>
          <div className="flex flex-1 flex-col justify-start">
            {(() => {
              const id = "cloned";
              const active = playing === id;
              return (
                <button
                  type="button"
                  onClick={() => play(id, role.audio.cloned)}
                  aria-label={active ? "Pause cloned voice" : "Play cloned voice"}
                  className={`flex w-full min-w-0 items-center gap-2 overflow-hidden rounded-full border py-1.5 pl-1.5 pr-3 transition-colors ${
                    active
                      ? "border-[#A78BFA] bg-[#7C3AED]/20"
                      : "border-white/[0.08] bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]"
                  }`}
                >
                  <span className="relative flex h-9 w-9 shrink-0 items-center justify-center">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0B0B14] text-base ring-1 ring-white/10">
                      😍
                    </span>
                    <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#10101B] shadow">
                      {active ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 translate-x-[0.5px]" />}
                    </span>
                  </span>
                  <Wave seed={role.id === "male" ? 11 : 1} active={active} progress={active ? progress : 0} />
                </button>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Switch roles */}
      <button
        type="button"
        onClick={() => {
          stop();
          setRoleIdx((i) => (i + 1) % ROLES.length);
        }}
        className="flex w-full items-center gap-3 rounded-full border border-white/[0.08] bg-white/[0.03] py-2.5 pl-2.5 pr-5 text-left transition-colors hover:border-[#7C3AED]/50 hover:bg-[#7C3AED]/10"
      >
        <span className="relative flex h-12 w-12 shrink-0 items-center justify-center">
          {ROLES.map((r, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={r.id}
              src={r.avatar}
              alt=""
              className={`absolute h-8 w-8 rounded-full object-cover ring-2 ring-[#10101B] ${i === 0 ? "left-0" : "left-[16px]"} ${i === roleIdx ? "z-10" : "opacity-70"}`}
              aria-hidden
            />
          ))}
        </span>
        <span className="flex-1 text-sm font-medium text-white">
          Try to switch roles
          <span className="block text-[11px] font-normal text-white/45">Now showing: {role.label}</span>
        </span>
        <Repeat className="h-4 w-4 text-white/40" />
      </button>
    </div>
  );
}
