#!/usr/bin/env node
// Emits sitemap.xml (index + per-locale) and robots.txt into the Vite
// build output (`fe/dist/`). Runs after `vite build` so the directory
// already exists. Each XML artifact is written BOTH plain and gzipped
// (`*.xml` + `*.xml.gz`) so the server can hand crawlers the compressed
// variant.
//
// The generation is also imported by the dev server (see
// `sitemapDevServer` in vite.config.ts) so `/sitemap.xml`, the per-locale
// sitemaps and `/robots.txt` are reachable in dev too — they are NOT
// locale-prefixed and must never hit the SPA's locale normalizer.
//
// Only the marketing pages are indexable: the home page (`/`) and the
// content pages (`src/content/pages.json`, unless `VITE_CONTENT_PAGES=false`)
// get a sitemap entry per locale + hreflang alternates. The imprint and
// data-policy URLs are omitted from the sitemap and carry
// `<meta name="robots" content="noindex, nofollow">` (plus the
// `X-Robots-Tag` header from nginx). They are NOT disallowed in
// robots.txt: a crawler that may not fetch a page never sees its noindex
// and can still index the bare URL.

import { promises as fs } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { gzipSync } from 'zlib'

import { enabledContentPages } from './content-pages.js'

const baseUrl = process.env.VITE_BASE_URL || 'https://my-fam-tree.eu'

// The public site is locale-PREFIXED (`/en`, `/de/imprint`, …), matching
// the routes vite-ssg prerenders. Only the home page is indexable; its
// per-locale URLs are real prefixed paths (`/en`, `/de`), not `?lang=`
// query hints, so crawlers index exactly what's served as static HTML.
const locales = ['en', 'de']

// The indexable pages, by locale-agnostic suffix (`''` = the locale root,
// `/en` and `/de`). `lastmod` is the day the page's content last changed
// for readers: set it to today in the same commit that changes the page's
// text or structure (not for refactors, styling or dependency bumps).
// A build date here would tell crawlers every page changed on every deploy.
// The content pages carry their `lastmod` in the registry.
const HOME = { suffix: '', lastmod: '2026-12-06' }

/** The sitemap's pages for a build environment (the flag decides on the content pages). */
export function sitemapPages(env = process.env) {
    return [HOME, ...enabledContentPages(env).map((page) => ({ suffix: `/${page.slug}`, lastmod: page.lastmod }))]
}

export const pages = sitemapPages()

function localeUrl(locale, suffix) {
    return `${baseUrl}/${locale}${suffix}`
}

function buildSitemap(localePaths) {
    const entries = localePaths
        .map(({ url, lastmod, alternates }) => {
            const altLinks = alternates
                .map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}" />`)
                .join('\n')
            return `  <url>
    <loc>${url}</loc>
    <lastmod>${lastmod}</lastmod>
${altLinks}
  </url>`
        })
        .join('\n')
    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries}
</urlset>
`
}

function buildIndex(localeSitemaps, lastmod) {
    // Reference the gzipped per-locale sitemaps. nginx serves `*.xml.gz`
    // with `Content-Encoding: gzip` + `Content-Type: application/xml`, so
    // crawlers fetch a compressed-on-the-wire, correctly-decoded document.
    const entries = localeSitemaps
        .map((s) => `  <sitemap><loc>${baseUrl}/${s}.gz</loc><lastmod>${lastmod}</lastmod></sitemap>`)
        .join('\n')
    return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</sitemapindex>
`
}

function buildRobots() {
    return `User-agent: *
Allow: /

Sitemap: ${baseUrl}/sitemap.xml.gz
`
}

/**
 * Build every sitemap/robots artifact in memory, keyed by filename.
 * Pure (no filesystem, no clock) so both the build writer and the dev
 * server can use it. `sitePages` defaults to the real page list.
 */
export function buildSitemapArtifacts(sitePages = pages) {
    for (const { suffix, lastmod } of sitePages) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(lastmod) || Number.isNaN(Date.parse(lastmod))) {
            throw new Error(`sitemap page "${suffix}" has an invalid lastmod "${lastmod}" (expected YYYY-MM-DD)`)
        }
    }
    // A sitemap file changed when its newest page did.
    const newest = sitePages
        .map((p) => p.lastmod)
        .sort()
        .at(-1)
    const artifacts = {}
    const localeSitemaps = []
    for (const locale of locales) {
        const localePaths = sitePages.map(({ suffix, lastmod }) => {
            const url = localeUrl(locale, suffix)
            const alternates = locales.map((l) => ({ hreflang: l, href: localeUrl(l, suffix) }))
            alternates.push({ hreflang: 'x-default', href: localeUrl('en', suffix) }) // x-default → English
            return { url, lastmod, alternates }
        })
        const filename = `sitemap_${locale}.xml`
        artifacts[filename] = buildSitemap(localePaths)
        localeSitemaps.push(filename)
    }
    artifacts['sitemap.xml'] = buildIndex(localeSitemaps, newest)
    artifacts['robots.txt'] = buildRobots()
    return artifacts
}

/** Content-Type for a generated artifact, by filename. */
export function sitemapContentType(filename) {
    return filename.endsWith('.txt') ? 'text/plain; charset=utf-8' : 'application/xml; charset=utf-8'
}

async function main() {
    const __dirname = path.dirname(fileURLToPath(import.meta.url))
    const outDir = path.join(path.resolve(__dirname, '..'), 'dist')
    await fs.mkdir(outDir, { recursive: true })

    const artifacts = buildSitemapArtifacts()
    for (const [filename, content] of Object.entries(artifacts)) {
        await fs.writeFile(path.join(outDir, filename), content, 'utf8')
        console.log(`  ${filename}`)
        // Gzip the XML artifacts as well (`*.xml.gz`); robots.txt stays plain.
        if (filename.endsWith('.xml')) {
            await fs.writeFile(path.join(outDir, `${filename}.gz`), gzipSync(Buffer.from(content, 'utf8')))
            console.log(`  ${filename}.gz`)
        }
    }
    console.log('Done.')
}

// Only run the writer when invoked as a script (not when imported).
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
    main().catch((err) => {
        console.error('Sitemap generation failed:', err)
        process.exit(1)
    })
}
