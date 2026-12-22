import * as React from "react";
import { cn } from "@/lib/utils";

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "text" | "circular" | "rectangular";
  width?: string | number;
  height?: string | number;
}

function Skeleton({
  className,
  variant = "text",
  width,
  height,
  ...props
}: SkeletonProps) {
  return (
    <div
      className={cn(
        "animate-pulse rounded bg-muted",
        {
          "rounded-full": variant === "circular",
          "rounded-md": variant === "rectangular",
        },
        className
      )}
      style={{
        width,
        height,
        minWidth: variant === "text" ? "100%" : undefined,
        minHeight: variant === "text" ? "1rem" : undefined,
      } as React.CSSProperties}
      {...props}
    />
  );
}
Skeleton.displayName = "Skeleton";

export { Skeleton };
