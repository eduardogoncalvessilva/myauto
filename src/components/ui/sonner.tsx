"use client";

import { useEffect, useState } from "react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster({ theme = "light", ...props }: ToasterProps) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return (
    <Sonner
      theme={theme}
      position={isMobile ? "top-center" : "bottom-right"}
      duration={2600}
      offset={isMobile ? 14 : 20}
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
