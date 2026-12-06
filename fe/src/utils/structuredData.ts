/**
 * schema.org structured data (JSON-LD) for the public pages.
 *
 * Pure builders: `usePageMeta` feeds them translated copy and the page URL
 * and hands the result to the document head, so the block is part of the
 * prerendered HTML that crawlers read.
 */

/** `@id` of the Slothlike organisation node published on slothlike.eu. */
export const PUBLISHER_ID = 'https://slothlike.eu/#organization'

export interface WebApplicationInput {
    name: string
    description: string
    /** Absolute URL of the page describing the application. */
    url: string
    /** Language of `name` / `description` (`en`, `de`). */
    locale: string
    /** Absolute URL of a preview image. */
    image: string
}

export type JsonLdNode = Record<string, unknown>

const FREE_OFFER: JsonLdNode = { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }

/** The Slothlike organisation: publisher of the application, author and publisher of the articles. */
const ORGANISATION: JsonLdNode = {
    '@type': 'Organization',
    '@id': PUBLISHER_ID,
    name: 'Slothlike',
    url: 'https://slothlike.eu',
}

/**
 * `WebApplication` node for the landing page.
 *
 * The service is free of charge (decided 2026-12-06, "for now"): the offer
 * states a price of 0. Change `FREE_OFFER` when pricing is introduced; a
 * stale price in structured data is a claim search engines show to users.
 * No ratings or reviews; there are none to cite.
 */
export function webApplicationJsonLd(input: WebApplicationInput): JsonLdNode {
    return {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: input.name,
        description: input.description,
        url: input.url,
        image: input.image,
        inLanguage: input.locale,
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript',
        offers: FREE_OFFER,
        publisher: ORGANISATION,
    }
}

export interface ArticleInput {
    headline: string
    description: string
    /** Absolute URL of the article page. */
    url: string
    /** Language of the article (`en`, `de`). */
    locale: string
    /** Absolute URL of a preview image. */
    image: string
    /** Day the content last changed (`YYYY-MM-DD`); also used as the publication date. */
    lastmod: string
}

/**
 * `Article` node for a content page. The registry keeps one date per page,
 * so `datePublished` and `dateModified` are both that date: the pages were
 * first published with it, and it moves when their content changes.
 */
export function articleJsonLd(input: ArticleInput): JsonLdNode {
    return {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: input.headline,
        description: input.description,
        url: input.url,
        inLanguage: input.locale,
        image: input.image,
        datePublished: input.lastmod,
        dateModified: input.lastmod,
        author: ORGANISATION,
        publisher: ORGANISATION,
        mainEntityOfPage: { '@type': 'WebPage', '@id': input.url },
    }
}

export interface BreadcrumbItem {
    name: string
    /** Absolute URL of the crumb's page. */
    url: string
}

/** `BreadcrumbList` node; only crumbs that are real pages belong in it. */
export function breadcrumbJsonLd(items: readonly BreadcrumbItem[]): JsonLdNode {
    return {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: items.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: item.name,
            item: item.url,
        })),
    }
}

/**
 * Serialise a node for a `<script type="application/ld+json">` body. `<` is
 * escaped so no text (a translated string containing `</script>`, say) can
 * end the script element early.
 */
export function serializeJsonLd(node: JsonLdNode): string {
    return JSON.stringify(node).replace(/</g, '\\u003c')
}
