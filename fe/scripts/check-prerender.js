#!/usr/bin/env node
// Checks the build output (`fe/dist/`) after prerendering: every public page
// must carry its own head (language, title, description, canonical, hreflang,
// robots, structured data), and the SPA shell must stay out of the index.
//
// Runs as the last step of `pnpm build`, so a build whose pages lost their
// head tags fails instead of shipping. The unit tests of `usePageMeta` cannot
// see that: they render the head in isolation, while a prerender can drop it
// (as it did when vite-ssg and the app used different unhead majors).
//
// The content pages (`src/content/pages.json`) are expected when the build
// has them and must be absent when `VITE_CONTENT_PAGES=false`.

import { promises as fs } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

import { contentPagesEnabled, readContentPages } from './content-pages.js'
import { GERMAN_SHELL_FILE, GERMAN_SHELL_TITLE } from './generate-shell.js'

/** `<title>` of the SPA shell; a prerendered page that still has it lost its head. */
export const SHELL_TITLE = 'My Family Tree · by Slothlike'
const SHELL_TITLES = { en: SHELL_TITLE, de: GERMAN_SHELL_TITLE }
const BRAND_SUFFIX = '· My Family Tree'
const LOCALES = ['en', 'de']
const OG_LOCALES = { en: 'en_GB', de: 'de_DE' }
const LEGAL_SUFFIXES = ['/imprint', '/data-policy']

function contentFiles(locale) {
    return readContentPages().map((page) => ({
        route: `/${locale}/${page.slug}`,
        file: `${locale}/${page.slug}.html`,
        locale,
        kind: 'content',
    }))
}

/** The prerendered pages: route, file in `dist/`, locale and kind. */
export function expectedPages(env = process.env) {
    return LOCALES.flatMap((locale) => [
        { route: `/${locale}`, file: `${locale}.html`, locale, kind: 'home' },
        ...LEGAL_SUFFIXES.map((suffix) => ({
            route: `/${locale}${suffix}`,
            file: `${locale}${suffix}.html`,
            locale,
            kind: 'legal',
        })),
        ...(contentPagesEnabled(env) ? contentFiles(locale) : []),
    ])
}

function attributes(tag) {
    const attrs = {}
    const re = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>]+)))?/g
    // Drop the tag name, then read `name="value"`, `name='value'`, `name=value` and bare names.
    for (const m of tag.replace(/^<\s*[a-zA-Z]+/, '').matchAll(re)) {
        attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? ''
    }
    return attrs
}

function decode(text) {
    return text
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&#x27;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
}

/** The parts of a page's HTML the checks look at. */
export function readHead(html) {
    const head = /<head[^>]*>([\s\S]*?)<\/head>/i.exec(html)?.[1] ?? ''
    const tags = (name) => [...head.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map((m) => attributes(m[0]))
    const metas = tags('meta')
    const links = tags('link')
    const meta = (key) => metas.filter((m) => m.name === key || m.property === key).map((m) => decode(m.content ?? ''))
    const jsonLd = [
        ...html.matchAll(/<script\b[^>]*type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi),
    ].map((m) => {
        try {
            return JSON.parse(m[1])
        } catch {
            return null
        }
    })
    return {
        lang: attributes(/<html\b[^>]*>/i.exec(html)?.[0] ?? '<html>').lang ?? '',
        title: decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1] ?? '').trim(),
        meta,
        canonicals: links.filter((l) => l.rel === 'canonical').map((l) => l.href ?? ''),
        alternates: Object.fromEntries(
            links
                .filter((l) => l.rel === 'alternate' && l.hreflang !== undefined)
                .map((l) => [l.hreflang, l.href ?? '']),
        ),
        jsonLd,
        raw: html,
    }
}

function exactlyOne(values, what, problems) {
    if (values.length !== 1) problems.push(`expected one ${what}, found ${String(values.length)}`)
    return values[0] ?? ''
}

function checkCommon(head, page, problems) {
    if (head.lang !== page.locale) problems.push(`<html lang> is "${head.lang}", expected "${page.locale}"`)
    if (head.title === '' || head.title === SHELL_TITLE) {
        problems.push(`title is the shell's ("${head.title}"), not the page's`)
    } else if (!head.title.endsWith(BRAND_SUFFIX)) {
        problems.push(`title "${head.title}" does not end with "${BRAND_SUFFIX}"`)
    }
    if (/fonts\.(googleapis|gstatic)\.com/.test(head.raw)) problems.push('loads fonts from Google')
    checkViewport(head, problems)
    checkThemeScripts(head.raw, problems)
    // The page content itself: an empty mount point means nothing was prerendered.
    if (/<div id=["']?app["']?[^>]*>\s*<\/div>/.test(head.raw)) problems.push('<div id="app"> is empty')
}

// Both inline scripts from index.html must survive the build: without
// theme-init a dark-mode visitor gets a light flash, and without theme-apply
// the page stays hidden for them (see index.html).
function checkThemeScripts(html, problems) {
    for (const id of ['theme-init', 'theme-apply']) {
        if (!new RegExp(`<script[^>]*id=["']?${id}["']?[\\s>]`).test(html)) problems.push(`${id} script is missing`)
    }
}

// The head library replaces the template's viewport tag with its own default
// unless the app declares one; the layout needs `viewport-fit=cover` (iOS notch).
function checkViewport(head, problems) {
    const viewport = exactlyOne(head.meta('viewport'), 'meta viewport', problems)
    if (!/viewport-fit=cover/.test(viewport)) problems.push(`viewport is "${viewport}", viewport-fit=cover is missing`)
}

// Everything an indexable page (home or content page) needs in its head.
function checkIndexable(head, page, baseUrl, problems) {
    const url = `${baseUrl}${page.route}`
    const suffix = page.route.slice(`/${page.locale}`.length)
    if (exactlyOne(head.meta('description'), 'meta description', problems).trim() === '') {
        problems.push('meta description is empty')
    }
    const robots = exactlyOne(head.meta('robots'), 'meta robots', problems)
    if (!/\bindex\b/.test(robots) || /noindex/.test(robots)) problems.push(`robots is "${robots}", expected index`)
    const canonical = exactlyOne(head.canonicals, 'canonical link', problems)
    if (canonical !== url) problems.push(`canonical is "${canonical}", expected "${url}"`)
    const wanted = { en: `${baseUrl}/en${suffix}`, de: `${baseUrl}/de${suffix}`, 'x-default': `${baseUrl}/en${suffix}` }
    for (const [hreflang, href] of Object.entries(wanted)) {
        if (head.alternates[hreflang] !== href) {
            problems.push(`hreflang ${hreflang} is "${String(head.alternates[hreflang])}", expected "${href}"`)
        }
    }
    const ogUrl = exactlyOne(head.meta('og:url'), 'og:url', problems)
    if (ogUrl !== url) problems.push(`og:url is "${ogUrl}", expected "${url}"`)
    const ogLocale = exactlyOne(head.meta('og:locale'), 'og:locale', problems)
    if (ogLocale !== OG_LOCALES[page.locale]) problems.push(`og:locale is "${ogLocale}"`)
    for (const key of ['og:title', 'og:description', 'og:image', 'twitter:card']) {
        if ((head.meta(key)[0] ?? '') === '') problems.push(`${key} is missing`)
    }
    if (head.jsonLd.includes(null)) problems.push('a JSON-LD block does not parse')
    return url
}

function jsonLdOfType(head, type) {
    return head.jsonLd.find((node) => node !== null && node['@type'] === type)
}

function checkHome(head, page, baseUrl, problems) {
    const url = checkIndexable(head, page, baseUrl, problems)
    const app = jsonLdOfType(head, 'WebApplication')
    if (app === undefined) {
        problems.push('WebApplication JSON-LD is missing')
    } else {
        if (app.url !== url) problems.push(`JSON-LD url is "${String(app.url)}", expected "${url}"`)
        if (app.inLanguage !== page.locale) problems.push(`JSON-LD inLanguage is "${String(app.inLanguage)}"`)
        if (app.offers?.['@type'] !== 'Offer' || app.offers.price === undefined)
            problems.push('JSON-LD offer is missing')
    }
}

function checkContent(head, page, baseUrl, problems) {
    const url = checkIndexable(head, page, baseUrl, problems)
    const h1s = (head.raw.match(/<h1\b/gi) ?? []).length
    if (h1s !== 1) problems.push(`expected one <h1>, found ${String(h1s)}`)
    const article = jsonLdOfType(head, 'Article')
    if (article === undefined) {
        problems.push('Article JSON-LD is missing')
    } else {
        if (article.url !== url) problems.push(`Article url is "${String(article.url)}", expected "${url}"`)
        if (article.inLanguage !== page.locale) problems.push(`Article inLanguage is "${String(article.inLanguage)}"`)
        if (typeof article.headline !== 'string' || article.headline === '')
            problems.push('Article headline is missing')
        if (typeof article.dateModified !== 'string') problems.push('Article dateModified is missing')
    }
    const crumbs = jsonLdOfType(head, 'BreadcrumbList')?.itemListElement
    if (!Array.isArray(crumbs)) {
        problems.push('BreadcrumbList JSON-LD is missing')
    } else if (crumbs.length < 2 || crumbs.at(-1)?.item !== url) {
        problems.push(`BreadcrumbList does not end at "${url}"`)
    }
}

function checkNoindex(head, problems) {
    const robots = head.meta('robots')
    if (!robots.some((r) => /noindex/.test(r))) problems.push('robots noindex is missing')
    if (robots.some((r) => !/noindex/.test(r))) problems.push('a second robots tag allows indexing')
    if (head.canonicals.length > 0) problems.push('a noindex page must not carry a canonical link')
    if (Object.keys(head.alternates).length > 0) problems.push('a noindex page must not carry hreflang links')
}

/** Problems of one prerendered page; empty when it is fine. */
export function checkPage(html, page, baseUrl) {
    const problems = []
    const head = readHead(html)
    checkCommon(head, page, problems)
    if (page.kind === 'home') checkHome(head, page, baseUrl, problems)
    else if (page.kind === 'content') checkContent(head, page, baseUrl, problems)
    else checkNoindex(head, problems)
    return problems
}

/** Problems of the SPA shell (`index.html`), served for every app route. */
export function checkShell(html, locale = 'en') {
    const problems = []
    const head = readHead(html)
    if (head.lang !== locale) problems.push(`<html lang> is "${head.lang}", expected "${locale}"`)
    if (head.title !== SHELL_TITLES[locale]) {
        problems.push(`title is "${head.title}", expected "${SHELL_TITLES[locale]}"`)
    }
    if (!/<link\s+rel=["']?manifest["']?\s+href=["']?\/manifest\.webmanifest["']?/.test(html)) {
        problems.push('link to /manifest.webmanifest is missing')
    }
    checkNoindex(head, problems)
    checkViewport(head, problems)
    if (/fonts\.(googleapis|gstatic)\.com/.test(html)) problems.push('loads fonts from Google')
    checkThemeScripts(html, problems)
    return problems
}

/** Problems of the web app manifest: it must parse and name its icons. */
export function checkManifest(text) {
    let manifest
    try {
        manifest = JSON.parse(text)
    } catch {
        return ['does not parse as JSON']
    }
    const problems = []
    for (const field of ['name', 'short_name', 'start_url', 'display']) {
        if (typeof manifest[field] !== 'string' || manifest[field] === '') problems.push(`"${field}" is missing`)
    }
    const sizes = Array.isArray(manifest.icons) ? manifest.icons.map((icon) => icon.sizes) : []
    for (const size of ['192x192', '512x512']) {
        if (!sizes.includes(size)) problems.push(`no ${size} icon`)
    }
    return problems
}

/** Problems of `robots.txt`: a disallowed page cannot show its noindex. */
export function checkRobots(text) {
    const problems = []
    for (const line of text.split('\n')) {
        if (/^Disallow:\s*\S/.test(line)) problems.push(`"${line.trim()}" hides a page's noindex from crawlers`)
    }
    if (!/^Sitemap:\s*\S+/m.test(text)) problems.push('Sitemap line is missing')
    return problems
}

/** Run every check over a build directory. Returns `{ file, problems }[]` for files with problems. */
export async function checkDist(distDir, baseUrl, env = process.env) {
    const results = []
    const read = (file) => fs.readFile(path.join(distDir, file), 'utf8').catch(() => null)
    const record = (file, html, check) => {
        const problems = html === null ? ['file is missing'] : check(html)
        if (problems.length > 0) results.push({ file, problems })
    }
    if (!contentPagesEnabled(env)) {
        // A switched-off build must not ship (or index) the content pages.
        for (const page of LOCALES.flatMap(contentFiles)) {
            if ((await read(page.file)) !== null) {
                results.push({ file: page.file, problems: ['content pages are switched off, but this page exists'] })
            }
        }
    }
    const descriptions = {}
    for (const page of expectedPages(env)) {
        const html = await read(page.file)
        record(page.file, html, (h) => checkPage(h, page, baseUrl))
        if (html !== null && page.kind === 'home') descriptions[page.locale] = readHead(html).meta('description')[0]
    }
    if (descriptions.en !== undefined && descriptions.en === descriptions.de) {
        results.push({ file: 'de.html', problems: ['description equals the English one: the page is not localised'] })
    }
    record('index.html', await read('index.html'), checkShell)
    // The German shell nginx serves for `/de/…` app routes.
    const germanShell = await read(GERMAN_SHELL_FILE)
    record(GERMAN_SHELL_FILE, germanShell, (html) => checkShell(html, 'de'))
    record('manifest.webmanifest', await read('manifest.webmanifest'), checkManifest)
    record('robots.txt', await read('robots.txt'), checkRobots)
    return results
}

async function main() {
    const dirname = path.dirname(fileURLToPath(import.meta.url))
    const distDir = path.join(path.resolve(dirname, '..'), 'dist')
    const baseUrl = (process.env.VITE_BASE_URL || 'https://my-fam-tree.eu').replace(/\/$/, '')
    const results = await checkDist(distDir, baseUrl)
    if (results.length === 0) {
        console.log('Prerendered pages: head tags, robots and structured data are in place.')
        return
    }
    for (const { file, problems } of results) {
        console.error(`dist/${file}`)
        for (const problem of problems) console.error(`  - ${problem}`)
    }
    process.exit(1)
}

// Only run when invoked as a script (not when imported by the tests).
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
    main().catch((err) => {
        console.error('Prerender check failed:', err)
        process.exit(1)
    })
}
