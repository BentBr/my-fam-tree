/**
 * The public content pages (features, guides, background), read from the
 * registry in `src/content/pages.json`.
 *
 * The registry is the single list of these pages: the router, the head
 * metadata, the navigation and the links on the home page read it here, and
 * the build (`vite.config.ts`, the sitemap and the prerender check) reads the
 * same file through `scripts/content-pages.js`.
 *
 * The pages are switched at build time by `VITE_CONTENT_PAGES`. They are on
 * unless the variable is the literal string `false`.
 */
import { isContentImageId } from '@/content/images'
import type { ContentImageId } from '@/content/images'
import registry from '@/content/pages.json'

export const CONTENT_GROUPS = ['features', 'guides', 'about'] as const
export type ContentGroup = (typeof CONTENT_GROUPS)[number]

export interface ContentPage {
    /** Locale-agnostic path below `/en` and `/de`, without a leading slash. */
    slug: string
    /** Key of the page's copy under the `content` i18n namespace. */
    key: string
    group: ContentGroup
    /** Day the page's content last changed for readers (`YYYY-MM-DD`). */
    lastmod: string
}

/** A screenshot inside a section: which image, and its text in the page's language. */
export interface ContentSectionImage {
    id: ContentImageId
    alt: string
    caption: string
}

/** One section of a page's body, as stored in the i18n catalogue. */
export interface ContentSection {
    heading: string
    paragraphs: string[]
    /** List shown after the paragraphs; numbered when `ordered` (the `steps` key). */
    list: string[]
    ordered: boolean
    /** Screenshots shown after the text (the `images` key); usually none. */
    images: ContentSectionImage[]
}

function isGroup(value: string): value is ContentGroup {
    return (CONTENT_GROUPS as readonly string[]).includes(value)
}

/** Every page in the registry, whatever the flag says. */
export const ALL_CONTENT_PAGES: readonly ContentPage[] = registry.map((entry) => {
    if (!isGroup(entry.group)) throw new Error(`content page "${entry.key}" has an unknown group "${entry.group}"`)
    return { ...entry, group: entry.group }
})

/** Read at call time, so a test can switch it with `vi.stubEnv`. */
export function contentPagesEnabled(): boolean {
    return import.meta.env.VITE_CONTENT_PAGES !== 'false'
}

/** The pages the site serves: the registry, or nothing when switched off. */
export function contentPages(): readonly ContentPage[] {
    return contentPagesEnabled() ? ALL_CONTENT_PAGES : []
}

export interface ContentPageGroup {
    group: ContentGroup
    pages: ContentPage[]
}

/** `pages` by group, in the order of `CONTENT_GROUPS`; empty groups are left out. */
export function groupContentPages(pages: readonly ContentPage[]): ContentPageGroup[] {
    return CONTENT_GROUPS.map((group) => ({ group, pages: pages.filter((page) => page.group === group) })).filter(
        (entry) => entry.pages.length > 0,
    )
}

export function contentRouteName(key: string): string {
    return `content-${key}`
}

/** The page a route name belongs to, if it is a content route. */
export function contentPageByRouteName(name: string): ContentPage | undefined {
    return ALL_CONTENT_PAGES.find((page) => contentRouteName(page.key) === name)
}

/** Turns one message of a `tm()` result into text (the view passes vue-i18n's `rt`). */
export type MessageResolver = (message: unknown) => string

function texts(value: unknown, resolve: MessageResolver): string[] {
    if (!Array.isArray(value)) return []
    return value.map((item: unknown) => resolve(item)).filter((text) => text !== '')
}

/** A section's `images`; an entry without a known `id` or without alt text is dropped. */
function sectionImages(value: unknown, resolve: MessageResolver): ContentSectionImage[] {
    if (!Array.isArray(value)) return []
    return value.flatMap((entry: unknown): ContentSectionImage[] => {
        if (typeof entry !== 'object' || entry === null) return []
        const image = entry as Record<string, unknown>
        const id = resolve(image['id'])
        const alt = resolve(image['alt'])
        if (!isContentImageId(id) || alt === '') return []
        return [{ id, alt, caption: resolve(image['caption']) }]
    })
}

/**
 * Typed view of a page's `sections` message, as vue-i18n's `tm()` returns
 * it. A section has a `heading`, `paragraphs` and either a bullet `list` or
 * numbered `steps`, and optionally `images`. Anything that is not a section is dropped, so a
 * malformed catalogue renders less instead of breaking the prerender.
 */
export function readContentSections(raw: unknown, resolve: MessageResolver): ContentSection[] {
    if (!Array.isArray(raw)) return []
    return raw.flatMap((entry: unknown): ContentSection[] => {
        if (typeof entry !== 'object' || entry === null) return []
        const section = entry as Record<string, unknown>
        const heading = resolve(section['heading'])
        if (heading === '') return []
        const steps = texts(section['steps'], resolve)
        return [
            {
                heading,
                paragraphs: texts(section['paragraphs'], resolve),
                list: steps.length > 0 ? steps : texts(section['list'], resolve),
                ordered: steps.length > 0,
                images: sectionImages(section['images'], resolve),
            },
        ]
    })
}
