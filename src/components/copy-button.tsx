"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";

/** Salin teks ke clipboard dengan umpan balik "Tersalin". Cadangan execCommand untuk browser/konteks non-HTTPS. */
export function CopyButton({ text, label, copiedLabel, className = "btn btn-ghost btn-sm" }: { text: string; label: string; copiedLabel: string; className?: string }) {
  const [ok, setOk] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch { /* abaikan: pengguna masih bisa menyalin manual */ }
      ta.remove();
    }
    setOk(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOk(false), 2000);
  }

  return (
    <button type="button" onClick={copy} className={className}>
      <Icon name={ok ? "check" : "copy"} size={16} className={ok ? "text-green-600" : ""} />
      <span aria-live="polite">{ok ? copiedLabel : label}</span>
    </button>
  );
}
