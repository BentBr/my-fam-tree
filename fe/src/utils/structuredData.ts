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

/**
 * `WebApplication` node for the landing page.
 *
 * No `offers` yet: whether the hosted service is free of charge is an open
 * product decision, and a price must not be claimed before it is. No
 * ratings or reviews either; there are none to cite.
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
        publisher: {
            '@type': 'Organization',
            '@id': PUBLISHER_ID,
            name: 'Slothlike',
            url: 'https://slothlike.eu',
        },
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
