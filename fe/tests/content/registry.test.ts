/**
 * Sanity of the content-page registry (`src/content/pages.json`) and of the
 * copy every page needs in both locales.
 */
import { describe, expect, it } from 'vitest'

import { CONTENT_IMAGES, contentImageSrcset } from '@/content/images'
import deContent from '@/i18n/de/content.json'
import enContent from '@/i18n/en/content.json'
import { ALL_CONTENT_PAGES, readContentSections } from '@/utils/contentPages'

import { contentPagesEnabled, enabledContentPages, readContentPages } from '../../scripts/content-pages.js'

const catalogues = { en: enContent.content, de: deContent.content } as const
const asText = (message: unknown): string => (typeof message === 'string' ? message : '')

function pageCopy(locale: keyof typeof catalogues, key: string): Record<string, unknown> {
    const copy: unknown = (catalogues[locale] as Record<string, unknown>)[key]
    if (typeof copy !== 'object' || copy === null) throw new Error(`no ${locale} copy for ${key}`)
    return copy as Record<string, unknown>
}

function words(text: string): number {
    return text.split(/\s+/).filter((w) => w !== '').length
}

describe('content registry', () => {
    it('has unique slugs and keys', () => {
        const slugs = ALL_CONTENT_PAGES.map((p) => p.slug)
        const keys = ALL_CONTENT_PAGES.map((p) => p.key)
        expect(new Set(slugs).size).toBe(slugs.length)
        expect(new Set(keys).size).toBe(keys.length)
    })

    it('uses URL-safe slugs and real calendar dates', () => {
        for (const page of ALL_CONTENT_PAGES) {
            expect(page.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/)
            expect(page.lastmod).toMatch(/^\d{4}-\d{2}-\d{2}$/)
            expect(new Date(`${page.lastmod}T00:00:00Z`).toISOString().slice(0, 10)).toBe(page.lastmod)
        }
    })

    it('is the same list for the app and for the build scripts', () => {
        expect(readContentPages()).toEqual(ALL_CONTENT_PAGES)
    })

    it.each(['en', 'de'] as const)('has complete %s copy for every page', (locale) => {
        for (const page of ALL_CONTENT_PAGES) {
            const copy = pageCopy(locale, page.key)
            const meta = copy['meta'] as Record<string, string>
            expect(meta['title'], page.key).toBeTruthy()
            const description = meta['description'] ?? ''
            expect(description.length, `${locale} ${page.key} description`).toBeGreaterThanOrEqual(120)
            expect(description.length, `${locale} ${page.key} description`).toBeLessThanOrEqual(160)
            for (const field of ['navLabel', 'title', 'lede']) expect(copy[field], `${page.key}.${field}`).toBeTruthy()
            const sections = readContentSections(copy['sections'], asText)
            expect(sections.length, `${locale} ${page.key} sections`).toBeGreaterThanOrEqual(2)
            const body = sections.flatMap((s) => [s.heading, ...s.paragraphs, ...s.list]).join(' ')
            const total = words(`${String(copy['title'])} ${String(copy['lede'])} ${body}`)
            expect(total, `${locale} ${page.key} words`).toBeGreaterThanOrEqual(300)
            expect(total, `${locale} ${page.key} words`).toBeLessThanOrEqual(500)
        }
    })

    it('gives every page its own title and description per locale', () => {
        for (const locale of ['en', 'de'] as const) {
            const titles = ALL_CONTENT_PAGES.map(
                (p) => (pageCopy(locale, p.key)['meta'] as Record<string, string>)['title'],
            )
            expect(new Set(titles).size).toBe(titles.length)
        }
        for (const page of ALL_CONTENT_PAGES) {
            const en = pageCopy('en', page.key)['meta'] as Record<string, string>
            const de = pageCopy('de', page.key)['meta'] as Record<string, string>
            expect(de['description']).not.toBe(en['description'])
        }
    })
})

describe('content screenshots', () => {
    const imagesOf = (locale: keyof typeof catalogues, key: string) =>
        readContentSections(pageCopy(locale, key)['sections'], asText).map((section) => section.images)

    it('uses the same known images in the same sections of both locales, each with alt text and caption', () => {
        for (const page of ALL_CONTENT_PAGES) {
            const en = imagesOf('en', page.key)
            const de = imagesOf('de', page.key)
            expect(de.map((images) => images.map((i) => i.id))).toEqual(en.map((images) => images.map((i) => i.id)))
            for (const [locale, sections] of [
                ['en', en],
                ['de', de],
            ] as const) {
                const raw = (pageCopy(locale, page.key)['sections'] as { images?: unknown[] }[]).map(
                    (section) => section.images?.length ?? 0,
                )
                // Nothing was dropped as unknown or unlabelled.
                expect(sections.map((images) => images.length)).toEqual(raw)
                for (const image of sections.flat()) {
                    expect(image.alt.length, `${locale} ${page.key} ${image.id} alt`).toBeGreaterThanOrEqual(20)
                    expect(image.caption, `${locale} ${page.key} ${image.id} caption`).not.toBe('')
                }
            }
        }
    })

    it('shows every screenshot on at least one page', () => {
        const used = new Set(ALL_CONTENT_PAGES.flatMap((page) => imagesOf('en', page.key).flat()).map((i) => i.id))
        expect([...used].sort()).toEqual(Object.keys(CONTENT_IMAGES).sort())
    })

    it('offers thumbnails narrower than the full image, narrowest first', () => {
        for (const [id, image] of Object.entries(CONTENT_IMAGES)) {
            const widths = image.thumbnails.map((thumb) => thumb.width)
            expect(widths.length, id).toBeGreaterThanOrEqual(1)
            expect(widths, id).toEqual([...widths].sort((a, b) => a - b))
            expect(Math.max(...widths), id).toBeLessThan(image.width)
            expect(contentImageSrcset(image).split(', ').at(-1), id).toMatch(new RegExp(` ${String(image.width)}w$`))
        }
    })
})

describe('content flag on the Node side', () => {
    it('follows the same rule as the app: only the literal false switches off', () => {
        expect(contentPagesEnabled({})).toBe(true)
        expect(contentPagesEnabled({ VITE_CONTENT_PAGES: 'true' })).toBe(true)
        expect(contentPagesEnabled({ VITE_CONTENT_PAGES: 'FALSE' })).toBe(true)
        expect(contentPagesEnabled({ VITE_CONTENT_PAGES: 'false' })).toBe(false)
    })

    it('serves the registry only when on', () => {
        expect(enabledContentPages({})).toHaveLength(ALL_CONTENT_PAGES.length)
        expect(enabledContentPages({ VITE_CONTENT_PAGES: 'false' })).toEqual([])
    })
})
