import type { Metadata } from "next";
import { abs, breadcrumbLd, pageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/json-ld";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/config/site";
import { getMessages } from "@/lib/i18n";
import { Icon, type IconName } from "@/components/icons";
import { PageHero } from "@/components/page-hero";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getMessages(locale);
  return pageMetadata({ locale, path: "/how-it-works", title: t.howPage.title, description: t.howPage.intro });
}

export default async function HowPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getMessages(locale);
  const h = t.howPage;
  const L = (p: string) => `/${locale}${p}`;
  const howTo = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: h.title,
    description: h.intro,
    inLanguage: locale,
    step: h.steps.map((s, i) => ({ "@type": "HowToStep", position: i + 1, name: s.t, text: s.d, url: abs(`/${locale}/how-it-works#step-${i + 1}`) })),
  };
  const crumbs = breadcrumbLd([{ name: t.common.home, path: `/${locale}` }, { name: h.title, path: `/${locale}/how-it-works` }]);
  return (
    <>
      <JsonLd data={[howTo, crumbs]} />
      <PageHero title={h.title} intro={h.intro} icon="info" />
      <div className="container-x grid gap-8 py-8 sm:py-10 lg:grid-cols-[1.4fr_1fr]">
        <ol className="space-y-4">
          {h.steps.map((s, i) => (
            <li key={s.t} id={`step-${i + 1}`} className="card flex scroll-mt-24 gap-4 p-5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[var(--color-ink-900)] text-white"><Icon name={h.stepIcons[i] as IconName} /></span>
              <div>
                <p className="muted text-xs font-bold uppercase tracking-wide">{i + 1}</p>
                <h2 className="font-bold">{s.t}</h2>
                <p className="muted mt-1 text-sm leading-relaxed">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-bold"><Icon name="wallet" size={18} />{h.payTitle}</h2>
            <p className="mt-3 font-semibold">{h.pay.join(" · ")}</p>
            <p className="muted mt-3 text-sm">{h.payNote}</p>
            <Link href={L("/policy#payment")} className="mt-3 inline-block text-sm font-semibold text-[var(--color-brand-600)] underline-offset-4 hover:underline dark:text-[var(--color-brand-300)]">{h.payLink}</Link>
          </section>
          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-bold"><Icon name="truck" size={18} />{h.deliveryTitle}</h2>
            <ul className="muted mt-3 space-y-2 text-sm">
              {h.delivery.map((d) => <li key={d} className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 shrink-0" />{d}</li>)}
            </ul>
            <Link href={L("/policy#delivery")} className="mt-3 inline-block text-sm font-semibold text-[var(--color-brand-600)] underline-offset-4 hover:underline dark:text-[var(--color-brand-300)]">{h.deliveryLink}</Link>
          </section>
          <section className="card flex gap-3 p-5">
            <Icon name="shield-check" className="mt-0.5 shrink-0 text-green-600" />
            <div><p className="font-bold">{t.product.noWarrantyTitle}</p><p className="muted mt-1 text-sm">{t.trust.noWarranty}</p></div>
          </section>
          <div className="flex flex-wrap gap-2">
            <Link href={L("/catalog")} className="btn btn-primary">{h.cta}<Icon name="arrow-right" size={16} /></Link>
            <Link href={L("/track")} className="btn btn-ghost">{h.trackCta}</Link>
          </div>
        </div>
      </div>
    </>
  );
}
