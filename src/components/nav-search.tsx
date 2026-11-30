"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { Icon } from "./icons";
import { SearchBox } from "./search-box";

/** Satu-satunya pencarian situs: ikon di navbar yang membuka panel pencarian di atas halaman (dialog bawaan = fokus terkunci, ESC menutup). */
export function NavSearch({ locale, t }: { locale: Locale; t: Messages }) {
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  useEffect(() => { ref.current?.close(); }, [pathname]);

  return (
    <>
      <button type="button" aria-label={t.hero.search} title={t.hero.search} onClick={() => ref.current?.showModal()} className="btn btn-ghost !h-11 !w-11 !p-0">
        <Icon name="search" size={20} />
      </button>
      <dialog ref={ref} className="nav-search" aria-label={t.hero.search} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <form action={`/${locale}/catalog`} method="get" role="search" className="container-x flex items-center gap-2 py-3">
          <SearchBox id="nav-q" locale={locale} t={t} placeholder={t.hero.searchPlaceholder} label={t.hero.search} autoFocus />
          <button type="button" className="btn btn-ghost !h-11 !w-11 !p-0" aria-label={t.nav.close} onClick={() => ref.current?.close()}><Icon name="x" size={20} /></button>
        </form>
      </dialog>
    </>
  );
}
