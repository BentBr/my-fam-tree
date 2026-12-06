import { describe, expect, it } from 'vitest'

import { PUBLISHER_ID, serializeJsonLd, webApplicationJsonLd } from '@/utils/structuredData'

const input = {
    name: 'My Family Tree',
    description: 'Map your family.',
    url: 'https://my-fam-tree.eu/en',
    locale: 'en',
    image: 'https://my-fam-tree.eu/brand/og-1200x630.png',
}

describe('webApplicationJsonLd', () => {
    it('describes the application and points at the Slothlike organisation', () => {
        const node = webApplicationJsonLd(input)
        expect(node).toMatchObject({
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: 'My Family Tree',
            description: 'Map your family.',
            url: 'https://my-fam-tree.eu/en',
            inLanguage: 'en',
            image: 'https://my-fam-tree.eu/brand/og-1200x630.png',
            applicationCategory: 'LifestyleApplication',
        })
        expect(node['publisher']).toMatchObject({ '@type': 'Organization', '@id': PUBLISHER_ID })
        expect(PUBLISHER_ID).toBe('https://slothlike.eu/#organization')
    })

    it('offers the application free of charge', () => {
        expect(webApplicationJsonLd(input)['offers']).toEqual({ '@type': 'Offer', price: '0', priceCurrency: 'EUR' })
    })

    it('claims no rating or review', () => {
        const node = webApplicationJsonLd(input)
        expect(node).not.toHaveProperty('aggregateRating')
        expect(node).not.toHaveProperty('review')
    })
})

describe('serializeJsonLd', () => {
    it('round-trips through JSON.parse', () => {
        const node = webApplicationJsonLd({ ...input, description: 'Eltern & Kinder — "alle"' })
        expect(JSON.parse(serializeJsonLd(node))).toEqual(node)
    })

    it('cannot close the surrounding script element', () => {
        const node = webApplicationJsonLd({ ...input, description: '</script><script>alert(1)</script>' })
        const text = serializeJsonLd(node)
        expect(text).not.toContain('<')
        expect(JSON.parse(text)).toEqual(node)
    })
})
