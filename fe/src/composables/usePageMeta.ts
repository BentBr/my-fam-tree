import { computed, toValue } from 'vue'
import type { MaybeRefOrGetter } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useHead } from '@unhead/vue'
import type { ResolvableScript } from '@unhead/vue'

import { useLocaleStore } from '@/stores/locale'
import type { SupportedLocale } from '@/stores/locale'
import { articleJsonLd, breadcrumbJsonLd, serializeJsonLd, webApplicationJsonLd } from '@/utils/structuredData'
import type { JsonLdNode } from '@/utils/structuredData'

/**
 * Per-page head metadata — the single source of truth for `<title>`,
 * `<meta name="description">`, the OpenGraph / Twitter card block,
 * `<link rel="canonical">`, and the hreflang alternates.
 *
 * Every view (public *and* authenticated) gets its metadata through
 * this one composable rather than hand-rolling a `useHead` call —
 * "never copy code, abstract it". Callers hand us i18n KEYS via a
 * descriptor (which may itself be reactive); we resolve them through
 * `t()` inside reactive getters so the document head re-renders whenever
 * the locale switches OR the active route's descriptor changes. We
 * register exactly ONE `useHead`, driven by computed arrays, so this is
 * safe to mount once at the app root.
 *
 * Three flavours:
 *
 *   - **Indexable page** (the public home): full title + description +
 *     the complete OG/Twitter set + canonical (+ hreflang and structured
 *     data when requested), `robots: index, follow`.
 *
 *   - **App route** (`appRoute`: sign-in, tree, admin, …): a translated
 *     title + description + OG block, so the tab and a shared link read
 *     sensibly, but `robots: noindex, nofollow` and NO canonical, hreflang
 *     or `og:url`. These pages are an empty shell to a crawler and must
 *     not be indexed; a canonical would contradict the noindex.
 *
 *   - **noindex page** (`noindex`: `/imprint`, `/data-policy`): ONLY a
 *     minimal title + `<meta name="robots" content="noindex, nofollow">`.
 *     No description, no OG, no canonical, no hreflang — these are legal
 *     pages we deliberately keep out of every index and preview.
 */
export interface PageMetaDescriptor {
    /** i18n key for the page-specific title segment (required). */
    titleKey: string
    /** i18n key for the meta description. Omitted on noindex pages. */
    descriptionKey?: string
    /**
     * Legal / non-indexable page. When `true` we emit only the title +
     * `robots: noindex,nofollow` and skip description/OG/canonical/hreflang.
     */
    noindex?: boolean
    /**
     * Client-rendered app or auth route. Keeps title, description and the
     * OG block but is `noindex, nofollow` and carries no canonical,
     * hreflang or `og:url`. Set by the route-meta dispatcher for every
     * route that is not part of the public site.
     */
    appRoute?: boolean
    /**
     * schema.org blocks to emit as JSON-LD. Only for indexable pages;
     * ignored on `noindex` / `appRoute` pages. `'webApplication'` is the
     * landing page; `'article'` (a content page) emits an `Article` and a
     * `BreadcrumbList` (Home → page) and needs `lastmod`.
     */
    structuredData?: 'webApplication' | 'article'
    /** Day the page's content last changed (`YYYY-MM-DD`), for `'article'`. */
    lastmod?: string
    /**
     * Absolute path used for `og:url` + `<link rel="canonical">` +
     * hreflang. Defaults to `/` when omitted; the route-meta dispatcher
     * fills in the live route path for pages that don't pin one.
     */
    canonicalPath?: string
    /**
     * Emit hreflang alternates (`en` / `de` / `x-default`). Only the
     * truly public, indexable pages want these; defaults to `false`.
     */
    hreflang?: boolean
}

// Brand wordmark appended to every tab title so the browser tab always
// carries the product name regardless of which page key is active.
const BRAND_SUFFIX = 'My Family Tree'

// Stable, NON-hashed OG image served from `fe/public/brand/`. It must be
// an absolute URL (card validators reject relative ones) and must not be
// content-hashed (the baked `index.html` fallback references the same
// fixed path, so a scraper that never runs our JS still resolves it).
const OG_IMAGE_PATH = '/brand/og-1200x630.png'

// Public origin the site is served from. Baked at build time from
// `VITE_BASE_URL` (CI sets it); falls back to the production domain so a
// local `pnpm build` still emits sensible absolute URLs.
const PUBLIC_BASE_URL: string =
    (import.meta.env['VITE_BASE_URL'] as string | undefined)?.replace(/\/$/, '') ?? 'https://my-fam-tree.eu'

const OG_IMAGE_URL = `${PUBLIC_BASE_URL}${OG_IMAGE_PATH}`

// Same value as `index.html`. It has to be repeated here: unhead ships a
// default viewport tag (without `viewport-fit`) that replaces the
// template's one in every prerendered page unless the app declares its own.
// `viewport-fit=cover` is what lets the layout reach under the iOS notch.
const VIEWPORT: MetaTag = { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' }

function ogLocaleFor(locale: SupportedLocale): string {
    return locale === 'de' ? 'de_DE' : 'en_GB'
}

/** Absolute URL for an app path (`canonicalPath` override case). */
function canonicalUrlFor(path: string | undefined): string {
    const p = path ?? '/'
    return `${PUBLIC_BASE_URL}${p === '/' || p === '' ? '/' : p}`
}

/**
 * Strip a leading `/en` or `/de` locale segment off a public route path,
 * returning the locale-agnostic remainder (`''` for the home page). The
 * public site is locale-PREFIXED, so `/de/imprint` → `/imprint`,
 * `/en` → ``. Used to build the per-locale canonical + hreflang URLs.
 */
function stripLocalePrefix(path: string): string {
    const stripped = path.replace(/^\/(en|de)(?=\/|$)/, '')
    return stripped === '/' ? '' : stripped
}

/** Locale-prefixed absolute URL: `https://base/de/imprint`, `https://base/en`. */
function localizedUrl(locale: SupportedLocale, suffix: string): string {
    return `${PUBLIC_BASE_URL}/${locale}${suffix}`
}

// Same story for `ResolvableMeta`: a union whose arms key on `name` XOR
// `property` (a both-optional shape matches no arm and falls into the
// charset arm's requirements). Each tag declares exactly one.
type MetaTag = { name: string; content: string } | { property: string; content: string }
// unhead's `ResolvableLink` is a discriminated union: the `rel: "alternate"`
// arm REQUIRES a `type`. Literal rel + explicit type keep us assignable.
type LinkTag =
    { rel: 'canonical'; href: string } | { rel: 'alternate'; href: string; hreflang: string; type: 'text/html' }

/**
 * Wire the document head for the active page. Accepts a (possibly
 * reactive) descriptor; intended to be called ONCE — pass a getter from
 * the route-meta dispatcher so navigations re-target the same head.
 */
export function usePageMeta(descriptor: MaybeRefOrGetter<PageMetaDescriptor>): void {
    const { t } = useI18n()
    const locale = useLocaleStore()
    const route = useRoute()

    const d = computed<PageMetaDescriptor>(() => toValue(descriptor))

    const pageTitle = computed(() => `${t(d.value.titleKey)} · ${BRAND_SUFFIX}`)

    // Canonical URL. For the locale-prefixed public pages we build it from
    // the live route path so it carries the right `/en` or `/de` prefix
    // and survives the static prerender (where the path IS the locale
    // source of truth). A descriptor may pin an explicit `canonicalPath`
    // for non-public pages that want a fixed self-canonical.
    const localeSuffix = computed(() => stripLocalePrefix(route.path))
    const canonical = computed(() =>
        d.value.canonicalPath !== undefined
            ? canonicalUrlFor(d.value.canonicalPath)
            : localizedUrl(locale.locale, localeSuffix.value),
    )

    const description = computed(() =>
        d.value.descriptionKey !== undefined ? t(d.value.descriptionKey) : t('meta.default.description'),
    )

    const metaTags = computed<MetaTag[]>(() => {
        if (d.value.noindex === true) {
            return [VIEWPORT, { name: 'robots', content: 'noindex, nofollow' }]
        }
        const ogLocale = ogLocaleFor(locale.locale)
        const altLocale = ogLocaleFor(locale.locale === 'de' ? 'en' : 'de')
        const title = pageTitle.value
        const appRoute = d.value.appRoute === true
        return [
            VIEWPORT,
            { name: 'description', content: description.value },
            { name: 'robots', content: appRoute ? 'noindex, nofollow' : 'index, follow' },
            { property: 'og:type', content: d.value.structuredData === 'article' ? 'article' : 'website' },
            { property: 'og:site_name', content: t('meta.siteName') },
            { property: 'og:title', content: title },
            { property: 'og:description', content: description.value },
            { property: 'og:image', content: OG_IMAGE_URL },
            // `og:url` names the canonical address; app routes have none.
            ...(appRoute ? [] : [{ property: 'og:url', content: canonical.value }]),
            { property: 'og:locale', content: ogLocale },
            { property: 'og:locale:alternate', content: altLocale },
            { name: 'twitter:card', content: 'summary_large_image' },
            { name: 'twitter:title', content: title },
            { name: 'twitter:description', content: description.value },
            { name: 'twitter:image', content: OG_IMAGE_URL },
        ]
    })

    const linkTags = computed<LinkTag[]>(() => {
        if (d.value.noindex === true || d.value.appRoute === true) return []
        const links: LinkTag[] = [{ rel: 'canonical', href: canonical.value }]
        if (d.value.hreflang === true) {
            // hreflang points at the locale-PREFIXED variants (`/en…`,
            // `/de…`) that vite-ssg actually prerenders — each is a real,
            // crawlable URL, not a query-string hint. x-default → English.
            const suffix = localeSuffix.value
            links.push(
                { rel: 'alternate', hreflang: 'en', href: localizedUrl('en', suffix), type: 'text/html' },
                { rel: 'alternate', hreflang: 'de', href: localizedUrl('de', suffix), type: 'text/html' },
                { rel: 'alternate', hreflang: 'x-default', href: localizedUrl('en', suffix), type: 'text/html' },
            )
        }
        return links
    })

    // A content page: the article itself, and where it sits below the home page.
    function articleNodes(lastmod: string): Record<string, JsonLdNode> {
        const headline = t(d.value.titleKey)
        return {
            'ld-article': articleJsonLd({
                headline,
                description: description.value,
                url: canonical.value,
                locale: locale.locale,
                image: OG_IMAGE_URL,
                lastmod,
            }),
            'ld-breadcrumb': breadcrumbJsonLd([
                { name: t('content.breadcrumbHome'), url: localizedUrl(locale.locale, '') },
                { name: headline, url: canonical.value },
            ]),
        }
    }

    // Structured data, only where the page is meant to be indexed.
    const scriptTags = computed<ResolvableScript[]>(() => {
        if (d.value.noindex === true || d.value.appRoute === true) return []
        let nodes: Record<string, JsonLdNode> = {}
        if (d.value.structuredData === 'webApplication') {
            nodes = {
                'ld-web-application': webApplicationJsonLd({
                    name: t('meta.siteName'),
                    description: description.value,
                    url: canonical.value,
                    locale: locale.locale,
                    image: OG_IMAGE_URL,
                }),
            }
        } else if (d.value.structuredData === 'article' && d.value.lastmod !== undefined) {
            nodes = articleNodes(d.value.lastmod)
        }
        return Object.entries(nodes).map(([key, node]) => ({
            type: 'application/ld+json',
            key,
            textContent: serializeJsonLd(node),
        }))
    })

    // One reactive getter for the WHOLE head input (officially supported by
    // unhead v2) — per-key `ResolvableArray` typings reject both bare getters
    // and ComputedRefs of our tag shapes, while the whole-object form infers
    // the items structurally and re-resolves on locale/route changes.
    useHead(() => ({
        title: pageTitle.value,
        htmlAttrs: { lang: locale.locale },
        meta: metaTags.value,
        link: linkTags.value,
        script: scriptTags.value,
    }))
}
