import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbLd } from "@/lib/seo";
import { pageMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import { isLocale } from "@/config/site";
import Link from "next/link";
import { getMessages } from "@/lib/i18n";
import { Icon } from "@/components/icons";
import { FaqList } from "@/components/faq-list";
import { PageHero } from "@/components/page-hero";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getMessages(locale);
  return pageMetadata({ locale, path: "/faq", title: t.faqPage.title, description: t.faqPage.intro });
}

export default async function FaqPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getMessages(locale);
  const f = t.faqPage;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: f.items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
  };
  return (
    <>
      <JsonLd data={[jsonLd, breadcrumbLd([{ name: t.common.home, path: `/${locale}` }, { name: f.title, path: `/${locale}/faq` }])]} />
      <PageHero title={f.title} intro={f.intro} icon="message-circle" />
      <div className="container-x grid gap-8 py-8 sm:py-10 lg:grid-cols-[1.6fr_1fr]">
        <FaqList items={f.items} locale={locale} moreLabel={f.more} />
        <aside className="card h-fit space-y-3 p-5 lg:sticky lg:top-24">
          <h2 className="font-bold">{f.stillAsk}</h2>
          <p className="muted text-sm">{f.stillAskDesc}</p>
          <Link href={`/${locale}/contact`} className="btn btn-primary w-full"><Icon name="mail" size={18} />{t.common.contactUs}</Link>
        </aside>
      </div>
    </>
  );
}
