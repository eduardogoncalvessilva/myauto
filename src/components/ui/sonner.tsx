"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster({ theme = "light", ...props }: ToasterProps) {
  return (
    <Sonner
      theme={theme}
      position="bottom-right"
      richColors
      closeButton
      toastOptions={{
        classNames: {
          toast:
            "!rounded-2xl !border !border-slate-200/80 !shadow-[0_12px_36px_rgba(15,23,42,0.12)] dark:!border-slate-800 !font-sans",
          title: "!text-sm !font-semibold",
          description: "!text-xs",
        },
      }}
      {...props}
    />
  );
}
