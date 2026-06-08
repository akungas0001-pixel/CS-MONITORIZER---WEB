import React from 'react';

interface GlobalTooltipProps {
  tooltip: {
    text: string;
    x: number;
    y: number;
    width: number;
  } | null;
}

export default function GlobalTooltip({ tooltip }: GlobalTooltipProps) {
  if (!tooltip) return null;

  return (
    <div
      className="fixed z-[100] pointer-events-none"
      style={{
        left: Math.max(12, tooltip.x),
        top: Math.max(12, tooltip.y - 8),
        width: Math.max(180, tooltip.width),
      }}
    >
      <div className="rounded-lg border border-slate-200 bg-slate-950 text-slate-50 px-3 py-2 text-[11px] shadow-xl">
        {tooltip.text}
      </div>
    </div>
  );
}
