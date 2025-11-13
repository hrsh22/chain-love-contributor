"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface ToggleProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> {
  pressed?: boolean;
  onPressedChange?: (value: boolean) => void;
  label?: string;
}

export const Toggle = React.forwardRef<HTMLButtonElement, ToggleProps>(
  ({ pressed = false, onPressedChange, className, label, ...props }, ref) => {
    const [internal, setInternal] = React.useState<boolean>(pressed);

    React.useEffect(() => {
      setInternal(pressed);
    }, [pressed]);

    const handleClick = () => {
      const next = !internal;
      setInternal(next);
      onPressedChange?.(next);
    };

    return (
      <button
        ref={ref}
        type="button"
        data-state={internal ? "on" : "off"}
        aria-pressed={internal}
        onClick={handleClick}
        className={cn(
          "inline-flex items-center gap-3 border-4 border-black bg-white px-4 py-2 text-sm font-bold uppercase tracking-wider shadow-[4px_4px_0px_0px_#000000] transition-all cursor-pointer",
          internal
            ? "bg-[#FF6B35] text-black shadow-[6px_6px_0px_0px_#000000]"
            : "text-black",
          "hover:shadow-[6px_6px_0px_0px_#000000] hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0 active:translate-y-0 active:shadow-[2px_2px_0px_0px_#000000]",
          className,
        )}
        {...props}
      >
        <span
          className={cn(
            "flex h-7 w-12 items-center border-4 border-black bg-white p-1 transition-all",
            internal ? "bg-[#FFE66D]" : "bg-[#F7F7F7]",
          )}
        >
          <span
            className={cn(
              "h-5 w-5 bg-black transition-transform border-2 border-black",
              internal ? "translate-x-5" : "translate-x-0",
            )}
          />
        </span>
        {label ? <span>{label}</span> : null}
      </button>
    );
  },
);
Toggle.displayName = "Toggle";

