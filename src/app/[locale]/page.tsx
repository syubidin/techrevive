import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { organizationLd, pageMetadata, websiteLd } from "@/lib/seo";
import Link from "next/link";
import { deliveryUrl } from "@/lib/cloudinary-url";
import { notFound } from "next/navigation";
import { isLocale } from "@/config/site";
import { getShowcase } from "@/lib/catalog-cache";
import { db } from "@/lib/db";
import { getMessages, pick } from "@/lib/i18n";
import { publicProductSelect } from "@/lib/products";
import { Icon, categoryIcon, type IconName } from "@/components/icons";
import { BrandLogo } from "@/components/brand-logo";
import { HeroSceneLoader } from "@/components/hero-scene-loader";
import { ProductCard } from "@/components/product-card";
import { ProductCarousel } from "@/components/product-carousel";
import { OrderSteps } from "@/components/order-steps";
import { FaqList } from "@/components/faq-list";
import { Visual } from "@/components/visual";
import { firstAsset, getAsset } from "@/lib/assets";

export const revalidate = 60;

/** Ulang daftar merk sampai minimal 12 entri agar marquee selalu memenuhi lebar layar. */
function cycle<T>(items: T[], min = 12): T[] {
  if (items.length === 0) return [];
  const out: T[] = [];
  while (out.length < min) out.push(...items);
  return out;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getMessages(locale);
  // Judul beranda memakai absolute agar tidak ditambah akhiran "· TechRevive" dua kali.
  const m = pageMetadata({ locale, title: t.meta.homeTitle, description: t.meta.homeDescription });
  return { ...m, title: { absolute: t.meta.homeTitle } };
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getMessages(locale);
  const L = (p: string) => `/${locale}${p}`;

  // Jika DB belum siap saat build/preview, halaman tetap tampil tanpa produk.
  const [products, showcase] = await Promise.all([
    db.product.findMany({ where: { status: "PUBLISHED", deletedAt: null }, select: publicProductSelect, orderBy: { createdAt: "desc" }, take: 8 }).catch(() => []),
    getShowcase().catch(() => ({ brands: [], categories: [] })),
  ]);
  const marquee = cycle(showcase.brands);
  const cmp = t.home.compare;
  const trustChips = t.hero.chips;
  const chipIcons: IconName[] = ["badge-check", "clock", "truck"];

  const categoryCards = showcase.categories.map((c) => {
    const imgKey = firstAsset(`categories/${c.slug}`, "categories/default");
    return (
      <Link key={c.slug} href={L(`/catalog?category=${c.slug}`)} className="card hover-lift group flex h-full flex-col overflow-hidden">
        <span className="grid aspect-[4/3] place-items-center overflow-hidden bg-[var(--color-ink-100)] dark:bg-[var(--color-ink-900)]">
          {imgKey ? (
            <Visual k={imgKey} sizes="(min-width: 768px) 25vw, 50vw" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
          ) : (
            <span className="text-[var(--color-brand-600)] dark:text-[var(--color-brand-300)]"><Icon name={categoryIcon(c.slug)} size={36} /></span>
          )}
        </span>
        <span className="flex flex-1 flex-col gap-0.5 p-3 sm:p-4">
          <span className="font-bold leading-tight">{pick(locale, c.nameId, c.nameEn)}</span>
          <span className="muted inline-flex items-center gap-1 text-xs sm:text-sm">{t.home.products.replace("{n}", String(c.count))}<Icon name="arrow-right" size={14} className="transition-transform group-hover:translate-x-1" /></span>
        </span>
      </Link>
    );
  });

  return (
    <>
      <JsonLd data={[organizationLd(locale), websiteLd(locale)]} />
      {/* HERO */}
      <section className="relative overflow-hidden">
        <Visual k="hero/hero-backdrop" sizes="100vw" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 [mask-image:linear-gradient(to_bottom,black_40%,transparent)]" />
        <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" aria-hidden />
        <div className="hero-glow absolute -top-32 left-1/2 h-96 w-[48rem] -translate-x-1/2" aria-hidden />
        <div className="container-x relative grid items-center gap-6 py-8 sm:gap-10 sm:py-14 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
          <div data-intro>
            <h1 className="text-balance text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">{t.hero.title}</h1>
            <p className="muted mt-4 max-w-xl text-base sm:text-lg">{t.hero.subtitle}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href={L("/catalog")} className="btn btn-primary btn-lg">{t.hero.browse}<Icon name="arrow-right" size={18} /></Link>
              <Link href={L("/contact")} className="btn btn-ghost btn-lg">{t.common.contactUs}</Link>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
              {trustChips.map((c, i) => (
                <li key={c} className="inline-flex items-center gap-1.5"><span className="text-[var(--color-brand-600)] dark:text-[var(--color-brand-300)]"><Icon name={chipIcons[i] ?? "check"} size={16} /></span>{c}</li>
              ))}
            </ul>
          </div>
          <div data-intro className="relative mx-auto w-full max-w-[10.5rem] sm:max-w-sm">
            {/* Globe 3D (inset-0 lalu diskalakan dari tengah) dan logo mengisi kotak persegi yang SAMA, jadi pusatnya pasti satu titik. */}
            <div data-float className="relative aspect-square">
              <div className="pointer-events-none absolute inset-0 hidden origin-center scale-[1.3] opacity-60 lg:block" aria-hidden><HeroSceneLoader /></div>
              <BrandLogo variant="full" size={420} alt="TechRevive" priority className="relative block h-full w-full object-contain" />
            </div>
          </div>
        </div>
      </section>

      {/* PRODUK TERBARU: 8 produk terakhir yang dipublikasikan */}
      <section className="container-x pt-2 sm:pt-4">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t.home.featured}</h2>
          <Link href={L("/catalog")} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold hover:underline">{t.home.viewAll}<Icon name="arrow-right" size={16} /></Link>
        </div>
        <div className="mt-5 sm:mt-6">
          {products.length > 0 ? (
            <ProductCarousel label={t.home.featured} prev={t.home.prev} next={t.home.next}>
              {products.map((p, i) => <ProductCard key={p.id} product={p} locale={locale} t={t} priority={i < 2} />)}
            </ProductCarousel>
          ) : (
            <p className="muted">{t.catalog.empty}</p>
          )}
        </div>
      </section>

      {/* KATEGORI */}
      {showcase.categories.length > 0 && (
        <section className="container-x mt-10 sm:mt-14">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t.home.categoriesTitle}</h2>
          <div className="mt-5 sm:mt-6">
            {showcase.categories.length > 4 ? (
              <ProductCarousel label={t.home.categoriesTitle} prev={t.home.prev} next={t.home.next} itemClass="w-[calc(50%-0.375rem)] shrink-0 snap-start sm:w-[calc((100%-2.5rem)/3)] lg:w-[calc((100%-3.75rem)/4)]">
                {categoryCards}
              </ProductCarousel>
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-4">
                {categoryCards.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* MERK */}
      {marquee.length > 0 && (
        <section aria-labelledby="brands-h" className="mt-14 sm:mt-20">
          <div className="container-x mb-5 flex flex-col gap-1 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
            <h2 id="brands-h" className="text-xl font-extrabold tracking-tight sm:text-2xl">{t.home.brandsTitle}</h2>
            <p className="muted text-sm">{t.home.brandsSub}</p>
          </div>
          <div className="marquee py-1">
            <ul className="marquee-track gap-3 pr-3 sm:gap-4 sm:pr-4">
              {[0, 1].map((copy) =>
                marquee.map((b, i) => (
                  <li key={`${copy}-${i}`} aria-hidden={copy === 1 ? true : undefined}>
                    <Link href={L(`/catalog?brand=${b.slug}`)} tabIndex={copy === 1 ? -1 : undefined} title={b.name} aria-label={copy === 1 ? undefined : b.name} className="brand-tile">
                      {b.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={deliveryUrl(b.logoUrl, "c_fit,w_480,h_200,f_webp,q_auto")} alt="" width={224} height={96} loading="lazy" decoding="async" draggable={false} className="brand-logo" />
                      ) : (
                        <span className="brand-name">{b.name}</span>
                      )}
                    </Link>
                  </li>
                )),
              )}
            </ul>
          </div>
        </section>
      )}

      {/* PERBANDINGAN PRODUK */}
      <section aria-labelledby="compare-h" className="container-x mt-14 sm:mt-20">
        <div className="card grid items-center gap-6 p-5 sm:gap-10 sm:p-8 lg:grid-cols-[1fr_1.05fr]">
          <div>
            <h2 id="compare-h" className="text-2xl font-extrabold tracking-tight sm:text-3xl">{cmp.title}</h2>
            <p className="muted mt-3 max-w-lg text-sm sm:text-base">{cmp.sub}</p>
            {/* Penunjuk ikon: tiruan kecil kartu produk dengan tombol bandingkan yang sama persis seperti di katalog */}
            <div className="mt-5 flex items-center gap-4 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3 sm:p-4">
              <div aria-hidden className="relative h-20 w-24 shrink-0 rounded-lg border border-[var(--line)] bg-[var(--card)] p-2 sm:w-28">
                <div className="h-8 rounded bg-[var(--color-ink-100)] dark:bg-[var(--color-ink-800)]" />
                <div className="mt-2 h-2 w-3/4 rounded bg-[var(--color-ink-100)] dark:bg-[var(--color-ink-800)]" />
                <div className="mt-1.5 h-2 w-1/2 rounded bg-[var(--color-ink-100)] dark:bg-[var(--color-ink-800)]" />
                <span className="absolute -right-3 -top-3 grid h-9 w-9 place-items-center rounded-full border border-[var(--line)] bg-[var(--card)] shadow-sm">
                  <span className="ping-ring" />
                  <Icon name="compare" size={17} />
                </span>
              </div>
              <p className="text-sm leading-relaxed"><strong>{cmp.howTitle}</strong> <span className="muted">{cmp.howDesc}</span></p>
            </div>
            <ul className="mt-4 space-y-2 sm:mt-5">
              {cmp.points.map((p) => (
                <li key={p.t} className="flex gap-3">
                  <span className="mt-0.5 text-[var(--color-brand-600)] dark:text-[var(--color-brand-300)]"><Icon name="check" size={18} /></span>
                  <div><p className="font-bold">{p.t}</p><p className="muted text-sm leading-relaxed max-sm:hidden">{p.d}</p></div>
                </li>
              ))}
            </ul>
            <Link href={L("/catalog")} className="btn btn-primary mt-5 w-full sm:mt-6 sm:w-auto"><Icon name="compare" size={18} />{cmp.cta}</Link>
          </div>
          <figure className="min-w-0">
            <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--bg)]">
              <table className="w-full table-fixed text-sm">
                <thead>
                  <tr className="border-b border-[var(--line)] text-left">
                    <th scope="col" className="w-[28%] p-3"><span className="sr-only">{cmp.rowSpec}</span></th>
                    <th scope="col" className="p-3 font-bold">{cmp.unitA}</th>
                    <th scope="col" className="p-3 font-bold">{cmp.unitB}</th>
                  </tr>
                </thead>
                <tbody>
                  {cmp.rows.map((r) => (
                    <tr key={r.l} className="border-b border-[var(--line)] last:border-0">
                      <th scope="row" className="muted p-2.5 text-left text-xs font-semibold sm:p-3">{r.l}</th>
                      {[r.a, r.b].map((v, i) => (
                        <td key={i} className={`p-2.5 sm:p-3 ${r.best === i ? "bg-brand-500/10 font-bold text-brand-700 dark:text-brand-300" : ""}`}>
                          <span className="inline-flex items-center gap-1.5">{v}{r.best === i && <><Icon name="badge-check" size={14} /><span className="sr-only">{cmp.best}</span></>}</span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <figcaption className="muted mt-3 text-xs">{cmp.note}</figcaption>
          </figure>
        </div>
      </section>

      {/* KENAPA KAMI: 3 kolom kecil sekaligus, juga di ponsel (teks pendek di ponsel, lengkap di layar lebar) */}
      <section className="section container-x">
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t.home.whyTitle}</h2>
        <ul className="mt-5 grid grid-cols-3 gap-2.5 sm:mt-6 sm:gap-6 md:gap-10">
          {t.home.why.map((w, i) => (
            <li key={w.t} className="min-w-0">
              <Visual k={["trust/why-grade", "trust/why-qc", "trust/why-human"][i] ?? ""} sizes="(min-width: 768px) 33vw, 33vw" className="aspect-square w-full rounded-xl object-cover sm:aspect-[4/3] sm:rounded-2xl" />
              <h3 className="mt-3 border-t border-[var(--line)] pt-2.5 text-[13px] font-bold leading-tight sm:mt-5 sm:pt-4 sm:text-lg">{w.t}</h3>
              <p className="muted mt-1 text-[11px] leading-snug sm:hidden">{w.s}</p>
              <p className="muted mt-2 hidden text-sm leading-relaxed sm:block">{w.d}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* CARA PESAN */}
      <section id="how" className="section container-x scroll-mt-24">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t.home.stepsTitle}</h2>
          <Link href={L("/how-it-works")} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold hover:underline">{t.home.viewAll}<Icon name="arrow-right" size={16} /></Link>
        </div>
        <div className="mt-7 sm:mt-9"><OrderSteps steps={t.home.steps} nextLabel={t.home.stepNext} againLabel={t.home.stepAgain} /></div>
      </section>

      {/* GRADE: tiap grade punya warna, huruf, dan meter sendiri */}
      <section className="section container-x">
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t.home.gradeTitle}</h2>
        <p className="muted mt-2 max-w-2xl">{t.home.gradeSub}</p>
        <div className="snap-row mt-5 grid gap-3 [--snap-w:62%] sm:mt-6 md:grid-cols-3 md:gap-4">
          {t.home.grades.map((g) => (
            <div key={g.g} data-grade={g.g} className="card overflow-hidden p-3.5 sm:p-5">
              <Visual k={`grades/grade-${g.g.toLowerCase()}`} sizes="(min-width: 768px) 33vw, 100vw" className="-mx-3.5 -mt-3.5 mb-3 aspect-[16/9] w-[calc(100%+1.75rem)] max-w-none object-cover sm:-mx-5 sm:-mt-5 sm:mb-4 sm:aspect-[4/3] sm:w-[calc(100%+2.5rem)]" />
              <div className="flex gap-3 sm:gap-4">
                <span className="grade-tile !h-10 !w-10 !text-lg sm:!h-12 sm:!w-12 sm:!text-xl" aria-hidden>{g.g}</span>
                <div>
                  <h3 className="font-bold">{g.t}</h3>
                  <p className="muted mt-1 text-xs leading-relaxed sm:text-sm">{g.d}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ RINGKAS */}
      <section className="section container-x grid gap-6 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t.home.faqTitle}</h2>
          <p className="muted mt-3 max-w-sm text-sm sm:text-base">{t.faqPage.stillAskDesc}</p>
          <Link href={L("/faq")} className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold hover:underline">{t.home.faqAll}<Icon name="arrow-right" size={16} /></Link>
        </div>
        <FaqList items={t.faqPage.items.slice(0, 5)} locale={locale} moreLabel={t.faqPage.more} />
      </section>

      {/* CTA */}
      <section className="container-x section">
        <div className="relative isolate overflow-hidden rounded-3xl bg-[var(--color-ink-900)] text-white">
          <div className="hero-glow absolute -right-20 -top-20 -z-10 h-72 w-72 opacity-60" aria-hidden />
          <div className={`grid ${getAsset("cta/banner") ? "md:grid-cols-[1.05fr_0.95fr]" : ""}`}>
            {getAsset("cta/banner") && (
              <div className="relative order-first overflow-hidden md:order-last">
                <Visual k="cta/banner" sizes="(min-width: 1280px) 560px, (min-width: 768px) 45vw, 100vw" className="aspect-[16/9] w-full object-cover sm:aspect-[16/10] md:absolute md:inset-0 md:aspect-auto md:h-full" />
                <div className="cta-fade pointer-events-none absolute inset-0" aria-hidden />
              </div>
            )}
            <div className="relative p-6 sm:p-12 md:py-14">
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t.home.ctaTitle}</h2>
              <p className="mt-3 max-w-md text-white/75">{t.home.ctaDesc}</p>
              <Link href={L("/contact")} className="btn btn-brand btn-lg mt-6"><Icon name="mail" />{t.home.ctaButton}</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
