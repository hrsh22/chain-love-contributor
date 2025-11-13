import * as React from "react";
import { cn } from "@/lib/utils";

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "w-full border-4 border-black bg-white px-4 py-3 text-sm font-semibold text-black shadow-[4px_4px_0px_0px_#000000] transition-all",
        "placeholder:text-[#666666] placeholder:font-normal",
        "focus-visible:outline-none focus-visible:shadow-[6px_6px_0px_0px_#000000] focus-visible:-translate-x-0.5 focus-visible:-translate-y-0.5 focus-visible:border-[#FF6B35]",
        "min-h-[120px] resize-none",
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = "Textarea";

