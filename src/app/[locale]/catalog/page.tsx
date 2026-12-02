import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/config/site";
import { db } from "@/lib/db";
import { getCatalogMeta, getSpecDefs } from "@/lib/catalog-cache";
import { formatIdr, getMessages, pick } from "@/lib/i18n";
import { buildCatalogQuery, PAGE_SIZE } from "@/lib/catalog-query";
import { rankedProductIds } from "@/lib/search";
import { publicProductSelect } from "@/lib/products";
import { CatalogFilters, type SpecFilter } from "@/components/catalog-filters";
import { ProductCard } from "@/components/product-card";
import { FilterSheet } from "@/components/filter-sheet";
import { Icon } from "@/components/icons";
import { NeedsFinder } from "@/components/needs-finder";
import { buildFilterChips } from "@/lib/filter-chips";
import { abs, breadcrumbLd, pageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/json-ld";

export const dynamic = "force-dynamic"; // bergantung pada query string

type SearchParams = Record<string, string | string[] | undefined>;

export async function generateMetadata({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return { title: "Catalog" };
  const t = getMessages(locale);
  const sp = toParams(await searchParams);
  const keys = [...new Set(sp.keys())];
  if (keys.length === 0) return pageMetadata({ locale, path: "/catalog", title: t.catalog.title, description: t.meta.catalogDescription });

  // Hanya "satu kategori tanpa filter lain" yang layak diindeks (halaman kategori). Kombinasi filter, pencarian,
  // urutan, dan halaman ke-2 dst. diberi noindex agar tidak ada ribuan URL kembar di mesin pencari.
  const slug = sp.get("category") ?? "";
  if (keys.length === 1 && keys[0] === "category" && sp.getAll("category").length === 1 && /^[a-z0-9-]{1,60}$/.test(slug)) {
    const { categories } = await getCatalogMeta().catch(() => ({ categories: [] as Array<{ slug: string; nameId: string; nameEn: string }> }));
    const c = categories.find((x) => x.slug === slug);
    if (c) {
      const name = pick(locale, c.nameId, c.nameEn);
      return pageMetadata({ locale, path: "/catalog", canonicalQuery: `?category=${slug}`, title: t.meta.categoryTitle.replace("{name}", name), description: t.meta.categoryDescription.replaceAll("{name}", name) });
    }
  }
  return pageMetadata({ locale, path: "/catalog", title: t.catalog.title, description: t.meta.catalogDescription, noindex: true });
}

const MAX_PARAM_KEYS = 40; // batasi jumlah parameter agar URL berisi ratusan kunci tidak membebani render/formulir

function toParams(raw: SearchParams): URLSearchParams {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(raw).slice(0, MAX_PARAM_KEYS)) {
    if (k.length > 60) continue;
    if (Array.isArray(v)) v.slice(0, 20).forEach((x) => sp.append(k, x));
    else if (v !== undefined) sp.set(k, v);
  }
  return sp;
}

export default async function CatalogPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getMessages(locale);
  const sp = toParams(await searchParams);

  // Definisi spek dimuat untuk kategori terpilih (maks 1 kategori) agar filter relevan.
  const selectedCategories = sp.getAll("category").flatMap((c) => c.split(","));
  // Data filter di-cache (jarang berubah); hanya daftar produk yang dihitung ulang tiap permintaan.
  const [meta, specDefs] = await Promise.all([
    getCatalogMeta().catch(() => ({ categories: [], brands: [], features: [] as string[] })),
    selectedCategories.length === 1 ? getSpecDefs(selectedCategories[0]).catch(() => []) : Promise.resolve([]),
  ]);
  const { categories, brands, features } = meta;
  const specs: SpecFilter[] = specDefs.map((d) => ({ key: d.key, label: pick(locale, d.labelId, d.labelEn), type: d.type, unit: d.unit, options: d.options }));

  // Pencarian pintar: peringkat id dihitung di database (toleran salah ketik), lalu digabung dengan filter lain.
  const rawQ = (sp.get("q") ?? "").trim();
  const ranked = rawQ ? await rankedProductIds(rawQ) : undefined;
  const { where, orderBy, skip, take, sort, page } = buildCatalogQuery(sp, specDefs.map((d) => ({ key: d.key, type: d.type })), ranked);
  const byRelevance = !!ranked && sort === "relevance";
  const [products, total] = await (async () => {
    if (!byRelevance) {
      return Promise.all([
        db.product.findMany({ where, orderBy, skip, take, select: publicProductSelect }),
        db.product.count({ where }),
      ]);
    }
    // Urutan relevansi: ambil id yang lolos filter, urutkan menurut peringkat, ambil satu halaman, lalu muat datanya.
    const rank = new Map(ranked.map((id, i) => [id, i]));
    const ok = await db.product.findMany({ where, select: { id: true }, take: ranked.length || 1 });
    const ordered = ok.map((o) => o.id).sort((a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0));
    const pageIds = ordered.slice(skip, skip + take);
    const rows = pageIds.length ? await db.product.findMany({ where: { id: { in: pageIds } }, select: publicProductSelect }) : [];
    const pos = new Map(pageIds.map((id, i) => [id, i]));
    return [rows.sort((a, b) => (pos.get(a.id) ?? 0) - (pos.get(b.id) ?? 0)), ordered.length] as const;
  })().catch(() => [[], 0] as const);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const link = (patch: Record<string, string>) => {
    const q = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(patch)) q.set(k, v);
    return `/${locale}/catalog?${q.toString()}`;
  };
  const sortOptions = [
    ...(rawQ ? ([["relevance", t.catalog.sortRelevance]] as const) : []),
    ["newest", t.catalog.sortNewest],
    ["price_asc", t.catalog.sortPriceAsc],
    ["price_desc", t.catalog.sortPriceDesc],
  ] as const;

  const chips = buildFilterChips(sp);
  const catName = new Map(categories.map((c) => [c.slug, pick(locale, c.nameId, c.nameEn)]));
  const brandName = new Map(brands.map((b) => [b.slug, b.name]));
  const specLabel = new Map(specs.map((x) => [`s.${x.key}`, x.label]));
  const chipLabel = (kind: string, value: string): string => {
    switch (kind) {
      case "category": return catName.get(value) ?? value;
      case "brand": return brandName.get(value) ?? value;
      case "condition": return t.condition[value as "USED" | "REFURBISHED"] ?? value;
      case "grade": return t.grade[value as "A" | "B" | "C"] ?? value;
      case "availability": return t.availabilityShort[value as "CHECK" | "VERIFIED" | "PREORDER"] ?? value;
      case "feature": return value.replace(/-/g, " ");
      case "q": return `"${value}"`;
      case "minPrice": return `${t.catalog.price} \u2265 ${formatIdr(Number(value))}`;
      case "maxPrice": return `${t.catalog.price} \u2264 ${formatIdr(Number(value))}`;
      case "battery": return `${t.catalog.battery} \u2265 ${value}%`;
      default: return `${specLabel.get(kind) ?? kind.replace(/^s\./, "")}: ${value}`;
    }
  };
  const chipHref = (rest: string) => `/${locale}/catalog${rest ? `?${rest}` : ""}`;
  const sortNow = sp.get("sort") ?? (rawQ ? "relevance" : "newest");

  return (
    <div className="container-x py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{t.catalog.title}</h1>
          <p className="muted mt-1 text-sm">{t.catalog.results.replace("{n}", String(total))}</p>
          <details className="group mt-2 text-sm">
            <summary className="muted flex min-h-9 cursor-pointer list-none items-center gap-1.5 font-semibold"><Icon name="info" size={16} />{t.catalog.legendTitle}<Icon name="chevron-down" size={14} className="transition-transform group-open:rotate-180" /></summary>
            <dl className="mt-1 grid gap-x-6 gap-y-1 sm:grid-cols-2">
              {t.catalog.legend.map((l) => <div key={l.k} className="flex gap-2"><dt className="font-semibold">{l.k}:</dt><dd className="muted">{l.v}</dd></div>)}
            </dl>
            <Link href={`/${locale}/policy#status`} className="mt-1 inline-block font-semibold underline underline-offset-4">{t.catalog.legendMore} →</Link>
          </details>
          <div className="mt-3"><NeedsFinder locale={locale} t={t} categories={categories} auto variant="primary" /></div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:mt-8 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-8">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <FilterSheet title={t.catalog.filters} count={chips.length} closeLabel={t.catalog.closeFilters}>
            <CatalogFilters locale={locale} t={t} sp={sp} categories={categories} brands={brands} features={features} specs={specs} />
          </FilterSheet>
        </aside>

        <section className="min-w-0">
          {chips.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label={t.catalog.activeFilters}>
              {chips.map((c) => (
                <Link key={c.id} href={chipHref(c.rest)} className="chip chip-filter" aria-label={`${t.catalog.clearAll}: ${chipLabel(c.kind, c.value)}`}>
                  {chipLabel(c.kind, c.value)}<Icon name="x" size={14} />
                </Link>
              ))}
              <Link href={`/${locale}/catalog`} className="muted inline-flex min-h-9 items-center underline underline-offset-4">{t.catalog.clearAll}</Link>
            </div>
          )}

          {products.length > 0 && (
            <JsonLd
              data={[
                { "@context": "https://schema.org", "@type": "ItemList", itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/${locale}/product/${p.slug}`), name: pick(locale, p.nameId, p.nameEn) })) },
                breadcrumbLd([{ name: t.common.home, path: `/${locale}` }, { name: t.product.breadcrumbCatalog, path: `/${locale}/catalog` }]),
              ]}
            />
          )}
          {products.length > 0 && <p className="muted mb-3 flex items-start gap-2 text-xs sm:text-sm"><Icon name="compare" size={16} className="mt-0.5 shrink-0" />{t.catalog.compareTip}</p>}

          <nav className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-[var(--line)] text-sm" aria-label={t.catalog.sortLabel}>
            <span className="muted flex shrink-0 items-center gap-1"><Icon name="sort" size={16} />{t.catalog.sort}:</span>
            {sortOptions.map(([value, label]) => (
              <Link key={value} href={link({ sort: value, page: "1" })} aria-current={sortNow === value ? "true" : undefined}
                className={`-mb-px inline-flex min-h-11 shrink-0 items-center border-b-2 font-semibold ${sortNow === value ? "border-[var(--color-brand-600)] text-[var(--fg)]" : "muted border-transparent hover:text-[var(--fg)]"}`}>{label}</Link>
            ))}
          </nav>

          {products.length === 0 ? (
            <div className="card grid place-items-center gap-3 p-10 text-center">
              <span className="muted"><Icon name="search" size={36} /></span>
              <p className="muted">{t.catalog.empty}</p>
              <p className="muted max-w-sm text-sm">{t.finder.emptyHint}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <NeedsFinder locale={locale} t={t} categories={categories} variant="primary" />
                <Link href={`/${locale}/catalog`} className="btn btn-ghost">{t.catalog.reset}</Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
              {products.map((p, i) => <ProductCard key={p.id} product={p} locale={locale} t={t} priority={i < 2} />)}
            </div>
          )}

          {pages > 1 && (
            <nav className="mt-10 flex flex-wrap items-center justify-center gap-3 text-sm" aria-label="Pagination">
              {page > 1 && <Link className="btn btn-ghost" href={link({ page: String(page - 1) })} rel="prev"><Icon name="chevron-left" size={16} />{t.catalog.prev}</Link>}
              <span className="muted">{page} / {pages}</span>
              {page < pages && <Link className="btn btn-ghost" href={link({ page: String(page + 1) })} rel="next">{t.catalog.next}<Icon name="chevron-right" size={16} /></Link>}
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
