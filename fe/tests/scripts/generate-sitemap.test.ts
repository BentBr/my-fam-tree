import { describe, expect, it } from 'vitest'

import { readContentPages } from '../../scripts/content-pages.js'
import { buildSitemapArtifacts, pages, sitemapPages } from '../../scripts/generate-sitemap.js'

describe('generate-sitemap', () => {
    it('gives each page the date its content last changed, not the build date', () => {
        const artifacts = buildSitemapArtifacts([
            { suffix: '', lastmod: '2026-03-01' },
            { suffix: '/guide', lastmod: '2026-07-15' },
        ])
        const en = artifacts['sitemap_en.xml'] ?? ''
        expect(en).toMatch(/<loc>https:\/\/my-fam-tree\.eu\/en<\/loc>\s*<lastmod>2026-03-01<\/lastmod>/)
        expect(en).toMatch(/<loc>https:\/\/my-fam-tree\.eu\/en\/guide<\/loc>\s*<lastmod>2026-07-15<\/lastmod>/)
        const today = new Date().toISOString().slice(0, 10)
        expect(en).not.toContain(today)
    })

    it('dates the sitemap index with the newest page', () => {
        const artifacts = buildSitemapArtifacts([
            { suffix: '', lastmod: '2026-03-01' },
            { suffix: '/guide', lastmod: '2026-07-15' },
        ])
        const index = artifacts['sitemap.xml'] ?? ''
        expect(index.match(/<lastmod>2026-07-15<\/lastmod>/g)).toHaveLength(2)
        expect(index).toContain('https://my-fam-tree.eu/sitemap_de.xml.gz')
    })

    it('emits no changefreq or priority', () => {
        const artifacts = buildSitemapArtifacts()
        for (const name of ['sitemap_en.xml', 'sitemap_de.xml']) {
            expect(artifacts[name]).not.toContain('changefreq')
            expect(artifacts[name]).not.toContain('priority')
        }
    })

    it('cross-links the locale variants of a page with hreflang', () => {
        const de = buildSitemapArtifacts([{ suffix: '', lastmod: '2026-03-01' }])['sitemap_de.xml'] ?? ''
        expect(de).toContain('<loc>https://my-fam-tree.eu/de</loc>')
        expect(de).toContain('hreflang="en" href="https://my-fam-tree.eu/en"')
        expect(de).toContain('hreflang="de" href="https://my-fam-tree.eu/de"')
        expect(de).toContain('hreflang="x-default" href="https://my-fam-tree.eu/en"')
    })

    it('does not disallow the noindex pages in robots.txt', () => {
        // A disallowed page is never fetched, so its noindex is never seen.
        const robots = buildSitemapArtifacts()['robots.txt'] ?? ''
        expect(robots).not.toContain('Disallow')
        expect(robots).toContain('Sitemap: https://my-fam-tree.eu/sitemap.xml.gz')
    })

    it('rejects a lastmod that is not a calendar date', () => {
        expect(() => buildSitemapArtifacts([{ suffix: '', lastmod: 'today' }])).toThrow(/invalid lastmod/)
        expect(() => buildSitemapArtifacts([{ suffix: '', lastmod: '2026-13-40' }])).toThrow(/invalid lastmod/)
    })

    it('keeps real dates on the shipped page list', () => {
        expect(pages.length).toBeGreaterThan(0)
        expect(() => buildSitemapArtifacts(pages)).not.toThrow()
        expect(pages.map((p) => p.suffix)).toContain('')
    })

    it('lists the content pages with their registry dates when they are on', () => {
        const sitePages = sitemapPages({})
        const registry = readContentPages()
        expect(sitePages).toHaveLength(1 + registry.length)
        expect(sitePages).toContainEqual({ suffix: '/guides/kinship-terms', lastmod: '2026-12-06' })
        const de = buildSitemapArtifacts(sitePages)['sitemap_de.xml'] ?? ''
        expect(de).toContain('<loc>https://my-fam-tree.eu/de/features/family-tree</loc>')
        expect(de).toContain('hreflang="en" href="https://my-fam-tree.eu/en/features/family-tree"')
        expect(de).toContain('hreflang="x-default" href="https://my-fam-tree.eu/en/features/family-tree"')
    })

    it('lists only the home page when the content pages are switched off', () => {
        const sitePages = sitemapPages({ VITE_CONTENT_PAGES: 'false' })
        expect(sitePages).toEqual([{ suffix: '', lastmod: '2026-12-06' }])
        const en = buildSitemapArtifacts(sitePages)['sitemap_en.xml'] ?? ''
        expect(en).not.toContain('/features/')
        expect(en).not.toContain('/guides/')
    })
})
