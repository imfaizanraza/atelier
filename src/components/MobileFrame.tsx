import { ReactNode } from "react";

export function MobileFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-beige text-ink font-sans selection:bg-lime/30">
      <div className="max-w-[430px] mx-auto min-h-screen border-x border-ink/5 bg-offwhite relative overflow-hidden pt-2">
        {children}
      </div>
    </div>
  );
}
