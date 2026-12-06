import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import ContentNav from '@/components/layout/ContentNav.vue'
import { i18n } from '@/i18n'
import { contentRoutes } from '@/router/contentRoutes'
import { useLocaleStore } from '@/stores/locale'
import { ALL_CONTENT_PAGES } from '@/utils/contentPages'

// The menu renders its activator and its content side by side, so a test can
// see both without opening an overlay.
const stubs = {
    'v-menu': { template: '<div><slot name="activator" :props="{}" /><slot /></div>' },
    'v-btn': {
        template:
            '<button :data-testid="$attrs[\'data-testid\']" :aria-label="$attrs[\'aria-label\']"><slot /></button>',
    },
    'v-icon': { template: '<i :data-testid="$attrs[\'data-testid\']" />' },
    'v-card': { template: '<div :data-testid="$attrs[\'data-testid\']"><slot /></div>' },
}

async function mountNav(locale: 'en' | 'de' = 'en') {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: '/:lang(en|de)', component: { template: '<div />' } }, ...contentRoutes()],
    })
    await router.push(`/${locale}`)
    await router.isReady()
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useLocaleStore()
    store.bindToI18n(i18n)
    store.applyFromUrl(locale)
    return mount(ContentNav, { global: { plugins: [pinia, i18n, router], stubs } })
}

describe('ContentNav', () => {
    afterEach(() => {
        vi.unstubAllEnvs()
        i18n.global.locale.value = 'en'
    })

    it('renders one activator with its label, its phone icon and an accessible name', async () => {
        // Which of label and icon shows is decided in CSS by viewport width,
        // so the prerendered button is the same for every visitor.
        const w = await mountNav()
        const buttons = w.findAll('[data-testid="content-nav"]')
        expect(buttons).toHaveLength(1)
        const button = w.get('[data-testid="content-nav"]')
        expect(button.text()).toBe('Features & guides')
        expect(button.attributes('aria-label')).toBe('Features and guides')
        expect(button.find('[data-testid="content-nav-icon"]').exists()).toBe(true)
        expect(button.find('.content-nav__label').exists()).toBe(true)
    })

    it('lists every content page, grouped, with the locale prefix', async () => {
        const w = await mountNav('de')
        const menu = w.get('[data-testid="content-nav-menu"]')
        const links = menu.findAll('a')
        expect(links).toHaveLength(ALL_CONTENT_PAGES.length)
        expect(menu.get('[data-testid="content-nav-link-kinshipTerms"]').attributes('href')).toBe(
            '/de/guides/kinship-terms',
        )
        expect(menu.text()).toContain('Funktionen')
        expect(menu.text()).toContain('Ratgeber')
        expect(menu.text()).toContain('Hintergrund')
    })

    it('lists nothing when the content pages are switched off', async () => {
        vi.stubEnv('VITE_CONTENT_PAGES', 'false')
        const w = await mountNav()
        expect(w.get('[data-testid="content-nav-menu"]').findAll('a')).toHaveLength(0)
    })
})
