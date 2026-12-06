import { createHead } from '@unhead/vue/client'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

vi.mock('@/api/client', () => ({ client: { GET: vi.fn(), POST: vi.fn() } }))

import { i18n } from '@/i18n'
import { ALL_CONTENT_PAGES } from '@/utils/contentPages'
import HomeView from '@/views/public/HomeView.vue'

const stubs = {
    'v-btn': { template: '<button :data-testid="$attrs[\'data-testid\']"><slot /></button>' },
    'v-icon': { template: '<i :data-icon="$attrs.icon" />' },
    RouterLink: { template: '<a><slot /></a>' },
}

async function mountHome() {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: '/', component: HomeView },
            { path: '/auth/sign-in', component: { template: '<div />' } },
        ],
    })
    await router.push('/')
    await router.isReady()
    const head = createHead()
    return mount(HomeView, { global: { plugins: [createPinia(), i18n, router, head], stubs } })
}

describe('HomeView', () => {
    beforeEach(() => {
        setActivePinia(createPinia())
    })
    afterEach(() => {
        vi.unstubAllEnvs()
    })

    it('explains what it is, who it is for, how it works and the privacy stance', async () => {
        const w = await mountHome()
        const headings = w.findAll('h2').map((h) => h.text())
        expect(headings).toEqual(
            expect.arrayContaining(['What My Family Tree is', 'Who it is for', 'How it works', 'Private by design']),
        )
        expect(w.findAll('.home__steps li')).toHaveLength(3)
    })

    it('links every content page in the Learn more section', async () => {
        const w = await mountHome()
        const section = w.get('[data-testid="home-learn-more"]')
        for (const page of ALL_CONTENT_PAGES) {
            expect(section.find(`[data-testid="home-content-${page.key}"]`).exists()).toBe(true)
        }
    })

    it('has no Learn more section when the content pages are switched off', async () => {
        vi.stubEnv('VITE_CONTENT_PAGES', 'false')
        const w = await mountHome()
        expect(w.find('[data-testid="home-learn-more"]').exists()).toBe(false)
        expect(w.text()).toContain('How it works')
    })

    it('renders the hero headline + lede + both CTAs', async () => {
        const w = await mountHome()
        expect(w.find('[data-testid="public-home"]').exists()).toBe(true)
        expect(w.find('[data-testid="home-cta-primary"]').exists()).toBe(true)
        expect(w.find('[data-testid="home-cta-secondary"]').exists()).toBe(true)
        expect(w.text()).toContain('Map your family')
    })

    it('renders the three feature cards', async () => {
        const w = await mountHome()
        // Each card renders the title under public.home.features.*.title.
        expect(w.text()).toContain('One tree, every relation.')
        expect(w.text()).toContain('Gentle reminders.')
        expect(w.text()).toContain('Yours alone.')
    })

    it('renders the screenshot in both theme variants so CSS can pick one without a re-render', async () => {
        const w = await mountHome()
        // The page is prerendered once for every visitor, so the markup
        // must not depend on the theme: both variants are present and
        // `[data-theme]` on <html> decides which one is displayed. The
        // images are imported from `@/assets/brand/` (hashed by Vite), so
        // we match on the filename inside the src rather than a full path.
        const light = w.get('[data-testid="home-screenshot-light"]')
        const dark = w.get('[data-testid="home-screenshot-dark"]')
        expect(light.attributes('src')).toContain('tree-example-light-960')
        expect(dark.attributes('src')).toContain('tree-example-dark-960')
        expect(light.classes()).toContain('tree-screenshot__img--light')
        expect(dark.classes()).toContain('tree-screenshot__img--dark')
        // Lazy, so the hidden variant is never downloaded.
        expect(dark.attributes('loading')).toBe('lazy')
    })

    it('renders the same screenshot markup whatever theme is stored', async () => {
        localStorage.setItem('my-fam-tree:theme', 'dark')
        const dark = (await mountHome()).html()
        localStorage.setItem('my-fam-tree:theme', 'light')
        const light = (await mountHome()).html()
        localStorage.removeItem('my-fam-tree:theme')
        expect(dark).toBe(light)
    })

    it('renders the footer CTA button', async () => {
        const w = await mountHome()
        expect(w.find('[data-testid="home-cta-footer"]').exists()).toBe(true)
    })
})
