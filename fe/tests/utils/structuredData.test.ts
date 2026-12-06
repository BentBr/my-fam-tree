import { describe, expect, it } from 'vitest'

import {
    articleJsonLd,
    breadcrumbJsonLd,
    PUBLISHER_ID,
    serializeJsonLd,
    webApplicationJsonLd,
} from '@/utils/structuredData'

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

describe('articleJsonLd', () => {
    const article = {
        headline: 'Kinship terms explained',
        description: 'What is a second cousin?',
        url: 'https://my-fam-tree.eu/en/guides/kinship-terms',
        locale: 'en',
        image: 'https://my-fam-tree.eu/brand/og-1200x630.png',
        lastmod: '2026-12-06',
    }

    it('describes the page as an Article by Slothlike, dated from the registry', () => {
        const node = articleJsonLd(article)
        expect(node).toMatchObject({
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: 'Kinship terms explained',
            description: 'What is a second cousin?',
            url: article.url,
            inLanguage: 'en',
            image: article.image,
            datePublished: '2026-12-06',
            dateModified: '2026-12-06',
            mainEntityOfPage: { '@type': 'WebPage', '@id': article.url },
        })
        expect(node['author']).toMatchObject({ '@type': 'Organization', '@id': PUBLISHER_ID, name: 'Slothlike' })
        expect(node['publisher']).toEqual(node['author'])
    })
})

describe('breadcrumbJsonLd', () => {
    it('numbers the crumbs from one, in order', () => {
        const node = breadcrumbJsonLd([
            { name: 'Home', url: 'https://my-fam-tree.eu/en' },
            { name: 'Kinship terms', url: 'https://my-fam-tree.eu/en/guides/kinship-terms' },
        ])
        expect(node['@type']).toBe('BreadcrumbList')
        expect(node['itemListElement']).toEqual([
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://my-fam-tree.eu/en' },
            {
                '@type': 'ListItem',
                position: 2,
                name: 'Kinship terms',
                item: 'https://my-fam-tree.eu/en/guides/kinship-terms',
            },
        ])
    })

    it('is an empty list without crumbs', () => {
        expect(breadcrumbJsonLd([])['itemListElement']).toEqual([])
    })
})
