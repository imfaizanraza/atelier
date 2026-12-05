import { ReactNode } from "react";

export function MobileFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-beige text-ink font-sans selection:bg-lime/30">
      <div className="max-w-[430px] mx-auto min-h-screen border-x border-ink/5 bg-offwhite relative overflow-hidden">
        {/* Status bar */}
        <div className="flex justify-between items-center px-8 py-3">
          <span className="text-xs font-mono font-medium">9:41</span>
          <div className="flex gap-1.5">
            <div className="w-4 h-4 rounded-full border border-ink/10" />
            <div className="w-4 h-4 rounded-full border border-ink/10 bg-ink" />
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
