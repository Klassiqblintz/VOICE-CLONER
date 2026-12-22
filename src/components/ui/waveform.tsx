import * as React from "react";
import { cn } from "@/lib/utils";

interface WaveformProps {
  data: number[];
  width?: number;
  height?: number;
  currentTime?: number;
  duration?: number;
  className?: string;
}

function Waveform({
  data,
  width = 300,
  height = 80,
  currentTime = 0,
  duration,
  className,
}: WaveformProps) {
  const barCount = Math.ceil(width / 4);
  const barSpacing = 1;
  const barWidth = (width - barCount * barSpacing) / barCount;

  const bars = React.useMemo(() => {
    if (data.length === 0) return [];
    const sampled: number[] = [];
    const step = Math.max(1, Math.floor(data.length / barCount));
    for (let i = 0; i < barCount; i++) {
      const idx = Math.min(i * step, data.length - 1);
      const value = data[idx];
      sampled.push(Math.max(0, Math.min(1, value)));
    }
    return sampled;
  }, [data, barCount]);

  return (
    <div
      className={cn("waveform-container", className)}
      style={{ width, height }}
    >
      <div
        className="flex items-end h-full gap-1 px-2 py-2"
        style={{ gap: barSpacing }}
      >
        {bars.map((barHeight, i) => {
          const centerOffset = barWidth / 2 + (barWidth + barSpacing) * i;
          const isCursorActive =
            duration && duration > 0
              ? centerOffset / width >= (currentTime || 0) / duration &&
                centerOffset / width <= ((currentTime || 0) + 1) / duration
              : false;

          return (
            <div
              key={i}
              className={cn(
                "waveform-bar transition-height duration-100",
                isCursorActive ? "playing" : "active"
              )}
              style={{
                width: `${barWidth}px`,
                height: `${barHeight * 80}%`,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

Waveform.displayName = "Waveform";

export { Waveform };
