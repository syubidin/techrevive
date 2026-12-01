import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/config/site";
import { db } from "@/lib/db";
import { formatDate, formatIdr, getMessages, pick } from "@/lib/i18n";
import { effectiveAvailability, publicProductSelect } from "@/lib/products";
import { AvailabilityBadge } from "@/components/availability-badge";
import { CompareToggle } from "@/components/compare-toggle";
import { InquiryForm } from "@/components/inquiry-form";
import { ProductCard } from "@/components/product-card";
import { Gallery } from "@/components/gallery";
import { Icon, categoryIcon } from "@/components/icons";
import { waLink } from "@/lib/contact";
import { Stars } from "@/components/review-panel";
import { maskName, summarize } from "@/lib/review";
import { GradeBadge } from "@/components/grade-badge";
import { JsonLd } from "@/components/json-ld";
import { abs, breadcrumbLd, pageMetadata, siteUrl } from "@/lib/seo";

export const revalidate = 60;

const slugRe = /^[a-z0-9][a-z0-9-]{0,99}$/;

const load = cache(async (slug: string) => {
  if (!slugRe.test(slug)) return null;
  return db.product
    .findFirst({
      where: { slug, status: "PUBLISHED", deletedAt: null },
      select: {
        ...publicProductSelect,
        descriptionId: true,
        descriptionEn: true,
        attributes: true,
        categoryId: true,
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], select: { url: true, alt: true } },
      },
    })
    .catch(() => null);
});

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const p = await load(slug);
  if (!p) return {};
  const name = pick(locale, p.nameId, p.nameEn);
  const t = getMessages(locale);
  const cat = pick(locale, p.category.nameId, p.category.nameEn);
  const base = (pick(locale, p.descriptionId, p.descriptionEn) || "").replace(/\s+/g, " ").trim();
  const description = (base || `${name}. ${p.brand.name}, ${t.condition[p.condition]}${p.grade ? `, ${t.grade[p.grade]}` : ""}. ${t.meta.homeDescription}`).slice(0, 158);
  return pageMetadata({ locale, path: `/product/${slug}`, title: `${name} (${cat})`.slice(0, 70), description, images: p.images.slice(0, 3).map((i) => i.url) });
}

export default async function ProductPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const p = await load(slug);
  if (!p) notFound();
  const t = getMessages(locale);
  const name = pick(locale, p.nameId, p.nameEn);
  const desc = pick(locale, p.descriptionId, p.descriptionEn);
  const status = effectiveAvailability(p);
  const attrs = Object.entries((p.attributes ?? {}) as Record<string, string | number | boolean>);

  const related = await db.product
    .findMany({ where: { status: "PUBLISHED", deletedAt: null, categoryId: p.categoryId, id: { not: p.id } }, select: publicProductSelect, take: 4, orderBy: { createdAt: "desc" } })
    .catch(() => []);

  // Hanya ulasan yang disetujui; nama disamarkan di server sehingga nama lengkap tidak pernah dikirim ke browser.
  const [reviewRows, ratingGroups] = await Promise.all([
    db.review.findMany({ where: { productId: p.id, status: "APPROVED" }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, rating: true, body: true, customerName: true, createdAt: true } }).catch(() => []),
    db.review.groupBy({ by: ["rating"], where: { productId: p.id, status: "APPROVED" }, _count: { _all: true } }).catch(() => []),
  ]);
  const rating = summarize(Object.fromEntries(ratingGroups.map((g) => [g.rating, g._count._all])));

  // JSON-LD: availability sengaja tidak dinyatakan InStock kecuali sudah terverifikasi.
  const url = abs(`/${locale}/product/${p.slug}`);
  const catLabel = pick(locale, p.category.nameId, p.category.nameEn);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    url,
    name,
    sku: p.sku,
    mpn: p.sku,
    description: (desc || name).replace(/\s+/g, " ").trim().slice(0, 500),
    category: catLabel,
    brand: { "@type": "Brand", name: p.brand.name },
    itemCondition: p.condition === "REFURBISHED" ? "https://schema.org/RefurbishedCondition" : "https://schema.org/UsedCondition",
    image: p.images.map((i) => i.url),
    additionalProperty: [
      ...(p.grade ? [{ "@type": "PropertyValue", name: "Grade", value: p.grade }] : []),
      ...(p.batteryHealth != null ? [{ "@type": "PropertyValue", name: "Battery health", value: p.batteryHealth, unitText: "%" }] : []),
      ...attrs.map(([k, v]) => ({ "@type": "PropertyValue", name: k, value: String(v) })),
    ],
    ...(rating.count > 0 && rating.avg != null
      ? {
          aggregateRating: { "@type": "AggregateRating", ratingValue: rating.avg, reviewCount: rating.count, bestRating: 5, worstRating: 1 },
          review: reviewRows.slice(0, 5).map((r) => ({ "@type": "Review", reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 }, author: { "@type": "Person", name: maskName(r.customerName) }, datePublished: r.createdAt.toISOString().slice(0, 10), reviewBody: r.body })),
        }
      : {}),
    warranty: { "@type": "WarrantyPromise", durationOfWarranty: { "@type": "QuantitativeValue", value: 1, unitCode: "MON" }, warrantyScope: "https://schema.org/FullWarranty" },
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "IDR",
      price: p.sellPrice,
      itemCondition: p.condition === "REFURBISHED" ? "https://schema.org/RefurbishedCondition" : "https://schema.org/UsedCondition",
      availability: status === "VERIFIED" ? "https://schema.org/InStock" : status === "PREORDER" ? "https://schema.org/PreOrder" : status === "SOLD_OUT" ? "https://schema.org/OutOfStock" : "https://schema.org/LimitedAvailability",
      seller: { "@type": "Organization", "@id": `${siteUrl()}/#organization`, name: "TechRevive" },
      areaServed: "Jabodetabek",
    },
  };
  const crumbs = breadcrumbLd([
    { name: t.common.home, path: `/${locale}` },
    { name: t.product.breadcrumbCatalog, path: `/${locale}/catalog` },
    { name: catLabel, path: `/${locale}/catalog?category=${p.category.slug}` },
    { name: name, path: `/${locale}/product/${p.slug}` },
  ]);

  const catName = pick(locale, p.category.nameId, p.category.nameEn);
  const L = (x: string) => `/${locale}${x}`;
  const facts: Array<{ icon: "tag" | "badge-check" | "battery" | "layers"; label: string; value: string }> = [
    { icon: "layers", label: t.catalog.condition, value: t.condition[p.condition] },
    ...(p.grade ? [{ icon: "badge-check" as const, label: t.catalog.grade, value: t.grade[p.grade] }] : []),
    ...(p.batteryHealth != null ? [{ icon: "battery" as const, label: t.product.battery, value: `${p.batteryHealth}%` }] : []),
    { icon: "tag", label: t.product.sku, value: p.sku },
  ];

  const reviewItem = (r: (typeof reviewRows)[number]) => (
    <li key={r.id} className="card space-y-2 p-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><Stars rating={r.rating} /><span className="text-sm font-semibold">{maskName(r.customerName)}</span><span className="chip chip-tone-ok"><Icon name="badge-check" size={12} />{t.product.verifiedBuyer}</span><span className="muted ml-auto text-xs">{formatDate(r.createdAt.toISOString(), locale)}</span></div>
      <p className="whitespace-pre-line text-sm leading-relaxed">{r.body}</p>
    </li>
  );

  return (
    <div className="container-x py-6 pb-28 sm:py-10 lg:pb-10">
      <JsonLd data={[jsonLd, crumbs]} />

      <nav aria-label="Breadcrumb" className="muted mb-5 flex flex-wrap items-center gap-1 text-sm">
        <Link href={L("")} className="hover:text-[var(--fg)]">{t.common.home}</Link>
        <Icon name="chevron-right" size={14} />
        <Link href={L("/catalog")} className="hover:text-[var(--fg)]">{t.product.breadcrumbCatalog}</Link>
        <Icon name="chevron-right" size={14} />
        <Link href={L(`/catalog?category=${p.category.slug}`)} className="hover:text-[var(--fg)]">{catName}</Link>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:gap-10">
        <div>
          <Gallery images={p.images} name={name} placeholderIcon={categoryIcon(p.category.slug)} imageLabel={t.product.image} />

          {desc && <p className="muted mt-8 whitespace-pre-line leading-relaxed">{desc}</p>}

          {attrs.length > 0 && (
            <section className="mt-8">
              <h2 className="text-xl font-bold">{t.product.specs}</h2>
              <dl className="card mt-4 divide-y divide-[var(--line)] text-sm">
                {attrs.map(([k, v]) => (
                  <div key={k} className="grid grid-cols-2 gap-4 px-4 py-3">
                    <dt className="muted capitalize">{k.replace(/_/g, " ")}</dt>
                    <dd className="font-medium">{typeof v === "boolean" ? (v ? t.product.yes : t.product.no) : String(v)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {p.features.length > 0 && (
            <section className="mt-8">
              <h2 className="text-xl font-bold">{t.product.features}</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {p.features.map((f) => <li key={f} className="chip capitalize"><Icon name="check" size={14} />{f.replace(/-/g, " ")}</li>)}
              </ul>
            </section>
          )}

          {rating.count > 0 && rating.avg != null && (
            <section className="mt-8" aria-labelledby="reviews-h">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 id="reviews-h" className="text-xl font-bold">{t.product.reviewsTitle}</h2>
                <span className="flex items-center gap-2 text-sm"><Stars rating={Math.round(rating.avg)} /><b>{rating.avg.toFixed(1)}</b><span className="muted">· {t.product.reviewsCount.replace("{n}", String(rating.count))}</span></span>
              </div>
              <ul className="mt-4 space-y-3">{reviewRows.slice(0, 3).map(reviewItem)}</ul>
              {reviewRows.length > 3 && (
                <details className="mt-3 group">
                  <summary className="btn btn-ghost btn-sm cursor-pointer list-none group-open:hidden">{t.product.reviewsMore}</summary>
                  <ul className="space-y-3">{reviewRows.slice(3).map(reviewItem)}</ul>
                </details>
              )}
            </section>
          )}

          <section className="mt-8 grid gap-3 sm:grid-cols-2" aria-label={t.product.trustTitle}>
            <div className="card flex gap-3 p-4">
              <Icon name="shield-check" className="mt-0.5 shrink-0 text-green-600" />
              <div><p className="font-bold">{t.product.noWarrantyTitle}</p><p className="muted mt-1 text-sm">{t.trust.noWarranty}</p></div>
            </div>
            <div className="card flex gap-3 p-4">
              <Icon name="truck" className="mt-0.5 shrink-0" />
              <div><p className="font-bold">{t.trust.area}</p><p className="muted mt-1 text-sm">{t.product.shipping}</p></div>
            </div>
          </section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div>
            <p className="muted text-xs font-semibold uppercase tracking-wide">{p.brand.name}</p>
            <h1 className="mt-2 text-balance text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">{name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-2"><AvailabilityBadge product={p} t={t} locale={locale} />{p.grade && <GradeBadge grade={p.grade} t={t} />}</div>
            <p className="mt-4 text-3xl font-extrabold sm:text-4xl">{formatIdr(p.sellPrice)}</p>
            <p className="muted mt-1 text-sm">{t.product.priceNote}</p>
          </div>

          <dl className="card grid grid-cols-2 gap-px overflow-hidden bg-[var(--line)] text-sm">
            {facts.map((f) => (
              <div key={f.label} className="flex items-center gap-2.5 bg-[var(--card)] p-3">
                <Icon name={f.icon} size={18} className="muted shrink-0" />
                <div className="min-w-0"><dt className="muted text-xs">{f.label}</dt><dd className="truncate font-semibold">{f.value}</dd></div>
              </div>
            ))}
          </dl>

          <div id="order" className="scroll-mt-24">
            {status === "SOLD_OUT" ? (
              <div className="card space-y-3 p-5">
                <p className="text-sm font-medium">{t.errors.PRODUCT_UNAVAILABLE}</p>
                <a href={waLink(t.product.askSimilarText.replace("{name}", name).replace("{sku}", p.sku))} target="_blank" rel="noopener noreferrer" className="btn btn-accent w-full"><Icon name="message-circle" size={18} />{t.product.askSimilar}</a>
              </div>
            ) : (
              <InquiryForm productId={p.id} locale={locale} t={t} turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined} />
            )}
          </div>

          {status !== "SOLD_OUT" && <a href={waLink(t.product.askWaText.replace("{name}", name).replace("{sku}", p.sku))} target="_blank" rel="noopener noreferrer" className="btn btn-ghost w-full">
            <Icon name="message-circle" size={18} />{t.product.askWa}
          </a>}
          <CompareToggle slug={p.slug} t={t} variant="full" />
        </aside>
      </div>

      {related.length > 0 && (
        <section className="section">
          <h2 className="text-2xl font-extrabold tracking-tight">{t.product.related}</h2>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {related.map((r) => <ProductCard key={r.id} product={r} locale={locale} t={t} />)}
          </div>
        </section>
      )}

      {/* Bilah CTA lengket (hanya ponsel) */}
      {status !== "SOLD_OUT" && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--line)] bg-[color-mix(in_srgb,var(--bg)_92%,transparent)] p-3 backdrop-blur-xl lg:hidden" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
          <div className="container-x flex items-center gap-3 !px-1">
            <div className="min-w-0 flex-1"><p className="truncate text-xs muted">{name}</p><p className="font-extrabold">{formatIdr(p.sellPrice)}</p></div>
            <a href="#order" className="btn btn-primary btn-lg shrink-0">{t.product.orderNow}</a>
          </div>
        </div>
      )}
    </div>
  );
}
