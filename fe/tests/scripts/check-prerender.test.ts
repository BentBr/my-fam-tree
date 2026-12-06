import { describe, expect, it } from 'vitest'

import {
    checkPage,
    checkRobots,
    checkShell,
    expectedPages,
    SHELL_TITLE,
    type PrerenderedPage,
} from '../../scripts/check-prerender.js'

const BASE = 'https://my-fam-tree.eu'
const THEME_INIT = '<script id="theme-init">;(function () {})()</script>'
const BODY = '<div id="app"><main>content</main></div><script id="theme-apply">;(function () {})()</script>'
const SHELL_BODY = '<div id="app"></div><script id="theme-apply">;(function () {})()</script>'
const VIEWPORT = '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'

function page(route: string): PrerenderedPage {
    const found = expectedPages().find((p) => p.route === route)
    if (found === undefined) throw new Error(`no prerendered page for ${route}`)
    return found
}

function homeHtml(locale: 'en' | 'de', overrides: { head?: string; lang?: string; title?: string } = {}): string {
    const url = `${BASE}/${locale}`
    const jsonLd = JSON.stringify({
        '@type': 'WebApplication',
        url,
        inLanguage: locale,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    })
    const head =
        overrides.head ??
        `${VIEWPORT}${THEME_INIT}<meta name="description" content="Map your family">
        <meta name="robots" content="index, follow">
        <link rel="canonical" href="${url}">
        <link rel="alternate" hreflang="en" href="${BASE}/en" type="text/html">
        <link rel="alternate" hreflang="de" href="${BASE}/de" type="text/html">
        <link rel="alternate" hreflang="x-default" href="${BASE}/en" type="text/html">
        <meta property="og:url" content="${url}">
        <meta property="og:locale" content="${locale === 'de' ? 'de_DE' : 'en_GB'}">
        <meta property="og:title" content="t"><meta property="og:description" content="d">
        <meta property="og:image" content="${BASE}/brand/og-1200x630.png">
        <meta name="twitter:card" content="summary_large_image">
        <script type="application/ld+json">${jsonLd}</script>`
    return `<!DOCTYPE html><html lang="${overrides.lang ?? locale}"><head><title>${
        overrides.title ?? 'Map your family · My Family Tree'
    }</title>${head}</head><body>${BODY}</body></html>`
}

describe('check-prerender: home pages', () => {
    it('accepts a page with its own complete head', () => {
        expect(checkPage(homeHtml('en'), page('/en'), BASE)).toEqual([])
        expect(checkPage(homeHtml('de'), page('/de'), BASE)).toEqual([])
    })

    it('reports a page that kept the shell head (the lost-head-tags bug)', () => {
        const html = homeHtml('de', { head: VIEWPORT + THEME_INIT, lang: 'en', title: SHELL_TITLE })
        const problems = checkPage(html, page('/de'), BASE)
        expect(problems).toContain('<html lang> is "en", expected "de"')
        expect(problems.some((p) => p.includes("title is the shell's"))).toBe(true)
        expect(problems).toContain('expected one meta description, found 0')
        expect(problems).toContain('expected one canonical link, found 0')
        expect(problems).toContain('WebApplication JSON-LD is missing')
    })

    it('reports a canonical that points at another locale', () => {
        const html = homeHtml('de').replace(`rel="canonical" href="${BASE}/de"`, `rel="canonical" href="${BASE}/en"`)
        expect(checkPage(html, page('/de'), BASE)).toContain(`canonical is "${BASE}/en", expected "${BASE}/de"`)
    })

    it('reports duplicated tags and a missing hreflang', () => {
        const html = homeHtml('en')
            .replace('<meta name="robots"', '<meta name="robots" content="noindex"><meta name="robots"')
            .replace(`<link rel="alternate" hreflang="de" href="${BASE}/de" type="text/html">`, '')
        const problems = checkPage(html, page('/en'), BASE)
        expect(problems).toContain('expected one meta robots, found 2')
        expect(problems).toContain(`hreflang de is "undefined", expected "${BASE}/de"`)
    })

    it('reports structured data that does not parse', () => {
        const html = homeHtml('en').replace('{"@type"', '{"@type')
        const problems = checkPage(html, page('/en'), BASE)
        expect(problems).toContain('a JSON-LD block does not parse')
        expect(problems).toContain('WebApplication JSON-LD is missing')
    })

    it('reports a viewport that lost viewport-fit=cover (the head library default)', () => {
        const html = homeHtml('en').replace(
            VIEWPORT,
            '<meta name="viewport" content="width=device-width,initial-scale=1">',
        )
        expect(checkPage(html, page('/en'), BASE)).toEqual([
            'viewport is "width=device-width,initial-scale=1", viewport-fit=cover is missing',
        ])
    })

    it('reports a page that lost a theme script (light flash, or a page that stays hidden)', () => {
        expect(checkPage(homeHtml('en').replace(THEME_INIT, ''), page('/en'), BASE)).toEqual([
            'theme-init script is missing',
        ])
        const withoutApply = homeHtml('en').replace(/<script id="theme-apply">.*?<\/script>/, '')
        expect(checkPage(withoutApply, page('/en'), BASE)).toEqual(['theme-apply script is missing'])
    })

    it('reports a page whose content was not prerendered', () => {
        const html = homeHtml('en').replace('<div id="app"><main>content</main></div>', '<div id="app"></div>')
        expect(checkPage(html, page('/en'), BASE)).toEqual(['<div id="app"> is empty'])
    })

    it('reports structured data without an offer', () => {
        const html = homeHtml('en').replace(/,"offers":\{[^}]*\}/, '')
        expect(checkPage(html, page('/en'), BASE)).toEqual(['JSON-LD offer is missing'])
    })

    it('reports remote Google fonts', () => {
        const html = homeHtml('en').replace(
            '</head>',
            '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto"></head>',
        )
        expect(checkPage(html, page('/en'), BASE)).toContain('loads fonts from Google')
    })

    it('reads unquoted and single-quoted attributes of a minified head', () => {
        const html = homeHtml('en')
            .replace('<html lang="en">', '<html lang=en>')
            .replace(`<link rel="canonical" href="${BASE}/en">`, `<link rel=canonical href='${BASE}/en'>`)
        expect(checkPage(html, page('/en'), BASE)).toEqual([])
    })
})

describe('check-prerender: noindex pages', () => {
    const legal = (head: string): string =>
        `<html lang="en"><head><title>Imprint · My Family Tree</title>${VIEWPORT}${THEME_INIT}${head}</head><body>${BODY}</body></html>`

    it('accepts a legal page with only title and noindex', () => {
        const html = legal('<meta name="robots" content="noindex, nofollow">')
        expect(checkPage(html, page('/en/imprint'), BASE)).toEqual([])
    })

    it('reports a legal page without noindex or with a canonical', () => {
        expect(checkPage(legal(''), page('/en/imprint'), BASE)).toContain('robots noindex is missing')
        const html = legal(
            `<meta name="robots" content="noindex, nofollow"><link rel="canonical" href="${BASE}/en/imprint">`,
        )
        expect(checkPage(html, page('/en/imprint'), BASE)).toContain('a noindex page must not carry a canonical link')
    })

    it('requires the SPA shell to be noindex, canonical-free, in its language and to set the theme early', () => {
        const MANIFEST = '<link rel="manifest" href="/manifest.webmanifest">'
        const good = `<html lang="en"><head><title>${SHELL_TITLE}</title>${VIEWPORT}${MANIFEST}
            <meta name="robots" content="noindex, nofollow">${THEME_INIT}</head><body>${SHELL_BODY}</body></html>`
        expect(checkShell(good)).toEqual([])
        // The German shell must not be a copy of the English one.
        expect(checkShell(good, 'de')).toEqual([
            '<html lang> is "en", expected "de"',
            `title is "${SHELL_TITLE}", expected "My Family Tree · von Slothlike"`,
        ])

        const bad = `<html lang="en"><head><title>${SHELL_TITLE}</title>${VIEWPORT}
            <link rel="canonical" href="${BASE}/en">
            <link rel="alternate" hreflang="de" href="${BASE}/de"></head></html>`
        expect(checkShell(bad)).toEqual([
            'link to /manifest.webmanifest is missing',
            'robots noindex is missing',
            'a noindex page must not carry a canonical link',
            'a noindex page must not carry hreflang links',
            'theme-init script is missing',
            'theme-apply script is missing',
        ])
    })
})

describe('check-prerender: robots.txt', () => {
    it('accepts a robots.txt without disallowed pages', () => {
        expect(checkRobots(`User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml.gz\n`)).toEqual([])
    })

    it('reports a Disallow line and a missing sitemap', () => {
        const problems = checkRobots('User-agent: *\nAllow: /\nDisallow: /en/imprint\n')
        expect(problems).toHaveLength(2)
        expect(problems[0]).toContain('Disallow: /en/imprint')
        expect(problems[1]).toBe('Sitemap line is missing')
    })
})

describe('check-prerender: page list', () => {
    it('covers home, imprint and data policy in both locales', () => {
        expect(expectedPages({ VITE_CONTENT_PAGES: 'false' }).map((p) => p.route)).toEqual([
            '/en',
            '/en/imprint',
            '/en/data-policy',
            '/de',
            '/de/imprint',
            '/de/data-policy',
        ])
    })
})
