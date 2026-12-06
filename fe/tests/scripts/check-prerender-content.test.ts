import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { readContentPages } from '../../scripts/content-pages.js'
import { checkDist, checkPage, expectedPages, type PrerenderedPage } from '../../scripts/check-prerender.js'

const BASE = 'https://my-fam-tree.eu'
const ROUTE = '/de/guides/kinship-terms'
const URL = `${BASE}${ROUTE}`
const OFF = { VITE_CONTENT_PAGES: 'false' }

function page(route: string): PrerenderedPage {
    const found = expectedPages({}).find((p) => p.route === route)
    if (found === undefined) throw new Error(`no prerendered page for ${route}`)
    return found
}

interface Overrides {
    article?: Record<string, unknown> | null
    breadcrumb?: Record<string, unknown> | null
    body?: string
}

function contentHtml(overrides: Overrides = {}): string {
    const article =
        overrides.article === undefined
            ? {
                  '@type': 'Article',
                  url: URL,
                  inLanguage: 'de',
                  headline: 'Verwandtschaftsgrade',
                  dateModified: '2026-12-06',
              }
            : overrides.article
    const breadcrumb =
        overrides.breadcrumb === undefined
            ? {
                  '@type': 'BreadcrumbList',
                  itemListElement: [
                      { '@type': 'ListItem', position: 1, name: 'Startseite', item: `${BASE}/de` },
                      { '@type': 'ListItem', position: 2, name: 'Verwandtschaftsgrade', item: URL },
                  ],
              }
            : overrides.breadcrumb
    const jsonLd = [article, breadcrumb]
        .filter((node) => node !== null)
        .map((node) => `<script type="application/ld+json">${JSON.stringify(node)}</script>`)
        .join('')
    const head = `<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
        <script id="theme-init">;(function () {})()</script>
        <meta name="description" content="Was ist eine Cousine 2. Grades?">
        <meta name="robots" content="index, follow">
        <link rel="canonical" href="${URL}">
        <link rel="alternate" hreflang="en" href="${BASE}/en/guides/kinship-terms" type="text/html">
        <link rel="alternate" hreflang="de" href="${URL}" type="text/html">
        <link rel="alternate" hreflang="x-default" href="${BASE}/en/guides/kinship-terms" type="text/html">
        <meta property="og:url" content="${URL}"><meta property="og:locale" content="de_DE">
        <meta property="og:title" content="t"><meta property="og:description" content="d">
        <meta property="og:image" content="${BASE}/brand/og-1200x630.png">
        <meta name="twitter:card" content="summary_large_image">${jsonLd}`
    const body = overrides.body ?? '<div id="app"><main><h1>Verwandtschaftsgrade erklärt</h1></main></div>'
    return `<!DOCTYPE html><html lang="de"><head><title>Verwandtschaftsgrade · My Family Tree</title>${head}</head><body>${body}<script id="theme-apply">;(function () {})()</script></body></html>`
}

describe('check-prerender: content pages', () => {
    it('expects every registry page in both locales when the flag is on, and none when off', () => {
        const registry = readContentPages()
        const content = expectedPages({}).filter((p) => p.kind === 'content')
        expect(content).toHaveLength(registry.length * 2)
        expect(content).toContainEqual({
            route: ROUTE,
            file: 'de/guides/kinship-terms.html',
            locale: 'de',
            kind: 'content',
        })
        expect(expectedPages(OFF).some((p) => p.kind === 'content')).toBe(false)
    })

    it('accepts a content page with its own head, Article and BreadcrumbList', () => {
        expect(checkPage(contentHtml(), page(ROUTE), BASE)).toEqual([])
    })

    it('reports missing Article and BreadcrumbList blocks', () => {
        const problems = checkPage(contentHtml({ article: null, breadcrumb: null }), page(ROUTE), BASE)
        expect(problems).toEqual(['Article JSON-LD is missing', 'BreadcrumbList JSON-LD is missing'])
    })

    it('reports an Article for another page or locale', () => {
        const article = { '@type': 'Article', url: `${BASE}/en/guides/kinship-terms`, inLanguage: 'en' }
        const problems = checkPage(contentHtml({ article }), page(ROUTE), BASE)
        expect(problems).toContain(`Article url is "${BASE}/en/guides/kinship-terms", expected "${URL}"`)
        expect(problems).toContain('Article inLanguage is "en"')
        expect(problems).toContain('Article headline is missing')
        expect(problems).toContain('Article dateModified is missing')
    })

    it('reports a breadcrumb that does not end at the page', () => {
        const breadcrumb = {
            '@type': 'BreadcrumbList',
            itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Startseite', item: `${BASE}/de` }],
        }
        expect(checkPage(contentHtml({ breadcrumb }), page(ROUTE), BASE)).toEqual([
            `BreadcrumbList does not end at "${URL}"`,
        ])
    })

    it('reports two h1 elements and a missing one', () => {
        const two = contentHtml({ body: '<div id="app"><h1>A</h1><h1 class="x">B</h1></div>' })
        expect(checkPage(two, page(ROUTE), BASE)).toEqual(['expected one <h1>, found 2'])
        const none = contentHtml({ body: '<div id="app"><h2>A</h2></div>' })
        expect(checkPage(none, page(ROUTE), BASE)).toEqual(['expected one <h1>, found 0'])
    })

    it('checks hreflang against the page, not the home page', () => {
        const html = contentHtml().replace(
            `hreflang="en" href="${BASE}/en/guides/kinship-terms"`,
            `hreflang="en" href="${BASE}/en"`,
        )
        expect(checkPage(html, page(ROUTE), BASE)).toEqual([
            `hreflang en is "${BASE}/en", expected "${BASE}/en/guides/kinship-terms"`,
        ])
    })
})

describe('check-prerender: a build with the content pages switched off', () => {
    let dist = ''
    afterEach(async () => {
        if (dist !== '') await rm(dist, { recursive: true, force: true })
        dist = ''
    })

    it('reports a content page file that should not exist', async () => {
        dist = await mkdtemp(path.join(tmpdir(), 'check-prerender-'))
        await mkdir(path.join(dist, 'en', 'features'), { recursive: true })
        await writeFile(path.join(dist, 'en', 'features', 'sharing.html'), '<html></html>')
        const results = await checkDist(dist, BASE, OFF)
        expect(results).toContainEqual({
            file: 'en/features/sharing.html',
            problems: ['content pages are switched off, but this page exists'],
        })
        // The off build does not look for the content pages it should not have.
        expect(results.some((r) => r.file === 'de/features/sharing.html')).toBe(false)
    })

    it('expects the content pages when the flag is on', async () => {
        dist = await mkdtemp(path.join(tmpdir(), 'check-prerender-'))
        const results = await checkDist(dist, BASE, {})
        expect(results).toContainEqual({ file: 'de/guides/kinship-terms.html', problems: ['file is missing'] })
    })
})
