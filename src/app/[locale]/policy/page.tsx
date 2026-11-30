import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import { isLocale } from "@/config/site";
import { getMessages } from "@/lib/i18n";
import { Icon } from "@/components/icons";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getMessages(locale);
  return pageMetadata({ locale, path: "/policy", title: t.policy.title, description: t.meta.homeDescription });
}

export default async function PolicyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getMessages(locale);
  const { sections } = t.policy;
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{t.policy.title}</h1>
      <nav aria-label={t.policy.toc} className="tabs mt-6">
        {sections.map((s) => <a key={s.id} href={`#${s.id}`} className="tab">{s.t}</a>)}
      </nav>
      <div className="mt-10 space-y-12">
        {sections.map((s) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="scroll-mt-24">
            <h2 id={`${s.id}-h`} className="text-xl font-bold sm:text-2xl">{s.t}</h2>
            <p className="muted mt-2 leading-relaxed">{s.d}</p>
            {s.items.length > 0 && (
              <dl className="mt-4 divide-y divide-[var(--line)] border-y border-[var(--line)]">
                {s.items.map((i) => (
                  <div key={i.k} className="grid gap-1 py-3 sm:grid-cols-[11rem_1fr] sm:gap-6">
                    <dt className="font-semibold">{i.k}</dt>
                    <dd className="muted leading-relaxed">{i.v}</dd>
                  </div>
                ))}
              </dl>
            )}
            {s.warn && (
              <div role="note" className="mt-4 flex gap-3 border-l-4 border-[var(--color-danger-600)] py-1 pl-4">
                <Icon name="shield-check" size={20} className="mt-0.5 shrink-0 text-[var(--color-danger-600)]" />
                <p className="leading-relaxed"><strong>{s.warnT}.</strong> {s.warn}</p>
              </div>
            )}
            {s.list.length > 0 && (
              <div className="mt-4">
                <p className="font-semibold">{s.listT}</p>
                <ul className="muted mt-2 space-y-1.5 leading-relaxed">
                  {s.list.map((x) => <li key={x} className="flex gap-2"><span aria-hidden>–</span>{x}</li>)}
                </ul>
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
