import * as React from "react";
import { cn } from "@/lib/utils";

interface TooltipProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "content"> {
  content: React.ReactNode;
  children: React.ReactNode;
}

function Tooltip({ content, children, className }: TooltipProps) {
  const [isVisible, setIsVisible] = React.useState(false);
  const [position, setPosition] = React.useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  const handleMouseEnter = (e: React.MouseEvent) => {
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    setPosition({ top: rect.bottom + 8, left: rect.left + rect.width / 2 - 40 });
    setIsVisible(true);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    setPosition({
      top: rect.bottom + 8,
      left: Math.min(
        Math.max(rect.left + rect.width / 2 - 40, 8),
        window.innerWidth - 48
      ),
    });
  };

  const handleMouseLeave = () => setIsVisible(false);

  return (
    <div
      className={cn("relative inline-block", className)}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {children}
      {isVisible && (
        <div
          className="tooltip absolute z-50 pointer-events-none"
          style={{ position: "fixed", top: position.top, left: position.left }}
          role="tooltip"
        >
          {content}
        </div>
      )}
    </div>
  );
}
Tooltip.displayName = "Tooltip";

export { Tooltip };
