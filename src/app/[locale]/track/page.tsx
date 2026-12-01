import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/config/site";
import { normalizeCode } from "@/lib/track";
import { getMessages } from "@/lib/i18n";
import { Icon } from "@/components/icons";
import { PageHero } from "@/components/page-hero";
import { TrackForm } from "@/components/track-form";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: isLocale(locale) ? getMessages(locale).track.title : "Track", robots: { index: false } };
}

export default async function TrackPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ code?: string }> }) {
  const { locale } = await params;
  const initialCode = normalizeCode(String((await searchParams).code ?? "").slice(0, 30)) ?? "";
  if (!isLocale(locale)) notFound();
  const t = getMessages(locale);
  return (
    <>
      <PageHero title={t.track.title} intro={t.track.intro} icon="package" />
      <div className="container-x py-8 sm:py-10">
        <p className="muted mb-6 flex max-w-2xl items-start gap-2 text-sm leading-relaxed">
          <Icon name="shield-check" size={18} className="mt-0.5 shrink-0" />
          <span>{t.track.policyNote}{" "}<Link href={`/${locale}/policy#returns`} className="font-semibold text-[var(--color-brand-600)] underline-offset-4 hover:underline dark:text-[var(--color-brand-300)]">{t.track.policyLink}</Link></span>
        </p>
        <TrackForm locale={locale} t={t} contactHref={`/${locale}/contact`} initialCode={initialCode} />
      </div>
    </>
  );
}
