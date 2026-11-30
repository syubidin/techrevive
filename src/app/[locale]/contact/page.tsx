import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import { isLocale, site } from "@/config/site";
import { phoneHref, waLink } from "@/lib/contact";
import { getMessages } from "@/lib/i18n";
import { Icon, socialIcon } from "@/components/icons";
import { ContactForm } from "@/components/contact-form";
import { PageHero } from "@/components/page-hero";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getMessages(locale);
  return pageMetadata({ locale, path: "/contact", title: t.contactPage.title, description: t.contactPage.intro });
}

export default async function ContactPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ m?: string | string[] }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const c = getMessages(locale).contactPage;
  const { m } = await searchParams;
  // Pesan awal (mis. dari tombol "Tanya produk ini"); dipotong dan hanya teks biasa karena dirender sebagai isi textarea.
  const prefill = (Array.isArray(m) ? m[0] : m ?? "").slice(0, 300);
  const socials = site.social.filter((s) => s.url);
  const info = [
    { icon: "clock" as const, body: site.businessHours[locale] },
    { icon: "map-pin" as const, body: c.areaDesc },
    { icon: "package" as const, body: c.qcDesc },
  ];
  return (
    <>
      <PageHero title={c.title} intro={c.intro} icon="phone" />
      <div className="container-x grid gap-10 py-8 sm:py-12 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
        <div className="card self-start p-5 sm:p-8"><ContactForm t={c} locale={locale} defaultMessage={prefill} turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined} /></div>
        <aside className="space-y-8 lg:border-l lg:border-[var(--line)] lg:pl-12">
          <section>
            <h2 className="text-xl font-bold">{c.waTitle}</h2>
            <p className="muted mt-1 text-sm">{c.waDesc}</p>
            <a href={waLink(c.waText)} target="_blank" rel="noopener noreferrer" className="btn btn-accent btn-lg mt-4 w-full sm:w-auto"><Icon name="message-circle" />{c.waButton}</a>
          </section>
          <section>
            <h2 className="font-bold">{c.phoneTitle}</h2>
            <a href={phoneHref()} className="mt-1 inline-flex min-h-11 items-center gap-2 text-lg font-semibold hover:underline"><Icon name="phone" size={18} />{site.phone.display}</a>
          </section>
          <ul className="muted space-y-2.5 text-sm">
            {info.map((i) => <li key={i.body} className="flex gap-2.5"><Icon name={i.icon} size={18} className="mt-0.5 shrink-0" />{i.body}</li>)}
          </ul>
          {socials.length > 0 && (
            <section>
              <h2 className="font-bold">{c.socialTitle}</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {socials.map((s) => (
                  <li key={s.key}><a href={s.url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm"><Icon name={socialIcon(s.key)} size={16} />{s.label}</a></li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
