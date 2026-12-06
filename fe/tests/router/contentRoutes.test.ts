import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

vi.mock('@/api/client', () => ({ client: { GET: vi.fn(), POST: vi.fn() } }))

import { routes } from '@/router'
import { contentRoutes } from '@/router/contentRoutes'
import { ALL_CONTENT_PAGES } from '@/utils/contentPages'

describe('contentRoutes', () => {
    afterEach(() => {
        vi.unstubAllEnvs()
    })

    it('makes one public, prerenderable route per registry page', () => {
        const generated = contentRoutes()
        expect(generated).toHaveLength(ALL_CONTENT_PAGES.length)
        const kinship = generated.find((r) => r.name === 'content-kinshipTerms')
        expect(kinship?.path).toBe('/:lang(en|de)/guides/kinship-terms')
        for (const route of generated) {
            expect(route.meta).toEqual({ layout: 'public', public: true })
        }
    })

    it('makes no routes when the content pages are switched off', () => {
        vi.stubEnv('VITE_CONTENT_PAGES', 'false')
        expect(contentRoutes()).toEqual([])
    })

    it('puts the content routes before the locale normalizer', () => {
        const names = routes.map((r) => r.name)
        const catchAll = names.indexOf('locale-normalizer')
        expect(catchAll).toBe(names.length - 1)
        for (const page of ALL_CONTENT_PAGES) {
            expect(names.indexOf(`content-${page.key}`)).toBeGreaterThan(-1)
            expect(names.indexOf(`content-${page.key}`)).toBeLessThan(catchAll)
        }
    })

    it('resolves a content URL in either locale to its page', () => {
        const router = createRouter({ history: createMemoryHistory(), routes })
        const de = router.resolve('/de/features/sharing')
        expect(de.name).toBe('content-sharing')
        expect(de.params['lang']).toBe('de')
        expect(router.resolve('/en/privacy-first-genealogy').name).toBe('content-privacyFirstGenealogy')
    })
})
