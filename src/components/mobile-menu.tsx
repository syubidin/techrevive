"use client";

import Link from "next/link";
import { NavLink } from "./nav-link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { enter } from "@/lib/anim";
import { Icon, type IconName } from "./icons";

export interface MenuLink { href: string; label: string; icon: IconName }

/** Menu hamburger untuk layar kecil: panel geser dengan kunci scroll, tutup via ESC / ketuk latar. */
export function MobileMenu({ links, contactHref, labels }: { links: MenuLink[]; contactHref: string; labels: { open: string; close: string; contact: string } }) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) void enter(panel.current, "top"); }, [open]);

  // Menu di layar lebar tidak ada: tutup bila jendela diperlebar (mis. HP diputar) agar scroll tidak tertinggal terkunci.
  useEffect(() => {
    if (!open) return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button type="button" onClick={() => setOpen(true)} aria-label={labels.open} aria-expanded={open} className="btn btn-ghost !h-11 !w-11 !p-0">
        <Icon name="menu" />
      </button>
      {/* Dirender ke <body>: header memakai backdrop-filter, yang membuat elemen "fixed" di dalamnya menempel ke header
          (bukan ke layar) sehingga menu hanya tampil di bagian paling atas halaman. */}
      {open && createPortal(
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={labels.open}>
          <button type="button" aria-label={labels.close} className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} tabIndex={-1} />
          <div ref={panel} className="absolute inset-x-0 top-0 max-h-[100dvh] overflow-y-auto overscroll-contain rounded-b-2xl border-b border-[var(--line)] bg-[var(--bg)] p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2">
              <span className="font-extrabold">TechRevive</span>
              <button type="button" onClick={() => setOpen(false)} aria-label={labels.close} className="btn btn-ghost !h-11 !w-11 !p-0"><Icon name="x" /></button>
            </div>
            <nav className="grid gap-1" aria-label="Menu">
              {links.map((l) => (
                <NavLink key={l.href} href={l.href} variant="menu" onClick={() => setOpen(false)}>
                  <Icon name={l.icon} className="menu-icon" />
                  {l.label}
                  <Icon name="chevron-right" size={16} className="muted ml-auto" />
                </NavLink>
              ))}
            </nav>
            <Link href={contactHref} onClick={() => setOpen(false)} className="btn btn-primary btn-lg mt-3 w-full">
              <Icon name="mail" />{labels.contact}
            </Link>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
