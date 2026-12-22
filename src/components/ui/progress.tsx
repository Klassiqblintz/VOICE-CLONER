import * as React from "react";
import { cn } from "@/lib/utils";

type ProgressProps = React.HTMLAttributes<HTMLDivElement> & {
  value: number;
  variant?: "default" | "accent" | "success";
  className?: string;
};

function Progress({
  className,
  value,
  variant = "default",
  ...props
}: ProgressProps) {
  const max = 100;
  const progress = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(progress)}
      className={cn(
        "w-full rounded-full bg-muted overflow-hidden",
        className
      )}
      {...props}
    >
      <div
        className={cn(
          "h-full rounded-full transition-all duration-300",
          variant === "default" && "bg-primary",
          variant === "accent" && "bg-accent",
          variant === "success" && "bg-success"
        )}
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

Progress.displayName = "Progress";

export { Progress };
