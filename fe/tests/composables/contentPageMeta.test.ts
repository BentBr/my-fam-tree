/**
 * Head metadata of the content pages: `useRouteMeta` builds their descriptor
 * from the registry, `usePageMeta` renders it.
 */
import { createHead } from '@unhead/vue/server'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

vi.mock('@/api/client', () => ({ client: { GET: vi.fn(), POST: vi.fn() } }))

import { useRouteMeta } from '@/composables/useRouteMeta'
import { i18n } from '@/i18n'
import { contentRoutes } from '@/router/contentRoutes'
import { useLocaleStore, type SupportedLocale } from '@/stores/locale'

async function headAt(path: string, locale: SupportedLocale): Promise<string> {
    const router = createRouter({ history: createMemoryHistory(), routes: contentRoutes() })
    await router.push(path)
    await router.isReady()
    const head = createHead()
    const pinia = createPinia()
    setActivePinia(pinia)
    const Host = defineComponent({
        setup() {
            useRouteMeta()
            return () => h('div')
        },
    })
    mount(Host, { global: { plugins: [pinia, i18n, router, head] } })
    const store = useLocaleStore()
    store.bindToI18n(i18n)
    store.applyFromUrl(locale)
    await nextTick()
    return head.render().headTags
}

function jsonLd(headTags: string): Record<string, unknown>[] {
    return [...headTags.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)].map(
        (m) => JSON.parse(m[1] ?? '{}') as Record<string, unknown>,
    )
}

describe('content page head', () => {
    afterEach(() => {
        i18n.global.locale.value = 'en'
    })

    it('gives a content page its own title, description, canonical and hreflang', async () => {
        const tags = await headAt('/en/guides/create-a-family-tree', 'en')
        expect(tags).toContain('<title>Create a family tree online: step-by-step guide · My Family Tree</title>')
        expect(tags).toContain('<meta name="description" content="How to start a family tree online:')
        expect(tags).toContain('content="index, follow"')
        expect(tags).toContain('<link rel="canonical" href="https://my-fam-tree.eu/en/guides/create-a-family-tree">')
        expect(tags).toContain('hreflang="de" href="https://my-fam-tree.eu/de/guides/create-a-family-tree"')
        expect(tags).toContain('hreflang="x-default" href="https://my-fam-tree.eu/en/guides/create-a-family-tree"')
        expect(tags).toContain('<meta property="og:type" content="article">')
    })

    it('emits a localised Article and a two-item BreadcrumbList', async () => {
        const tags = await headAt('/de/guides/kinship-terms', 'de')
        const nodes = jsonLd(tags)
        expect(nodes.map((n) => n['@type'])).toEqual(['Article', 'BreadcrumbList'])
        const [article, breadcrumb] = nodes
        const url = 'https://my-fam-tree.eu/de/guides/kinship-terms'
        expect(article).toMatchObject({
            '@context': 'https://schema.org',
            headline: 'Verwandtschaftsgrade erklärt: Großtante, Cousin 2. Grades & Co.',
            url,
            inLanguage: 'de',
            datePublished: '2026-12-06',
            dateModified: '2026-12-06',
            mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        })
        expect(article?.['author']).toMatchObject({ '@id': 'https://slothlike.eu/#organization' })
        expect(breadcrumb?.['itemListElement']).toEqual([
            { '@type': 'ListItem', position: 1, name: 'Startseite', item: 'https://my-fam-tree.eu/de' },
            {
                '@type': 'ListItem',
                position: 2,
                name: 'Verwandtschaftsgrade erklärt: Großtante, Cousin 2. Grades & Co.',
                item: url,
            },
        ])
        expect(tags).toContain('content="de_DE"')
    })
})
