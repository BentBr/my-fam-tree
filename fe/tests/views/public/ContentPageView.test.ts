import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

vi.mock('@/api/client', () => ({ client: { GET: vi.fn(), POST: vi.fn() } }))

import { i18n } from '@/i18n'
import { contentRoutes } from '@/router/contentRoutes'
import { useLocaleStore, type SupportedLocale } from '@/stores/locale'
import { ALL_CONTENT_PAGES } from '@/utils/contentPages'
import ContentPageView from '@/views/public/ContentPageView.vue'

const stubs = {
    'v-btn': {
        props: ['to'],
        template: '<a :href="to" :data-testid="$attrs[\'data-testid\']"><slot /></a>',
    },
}

async function mountPage(path: string, locale: SupportedLocale = 'en') {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            ...contentRoutes(),
            { path: '/:lang(en|de)/auth/sign-in', name: 'sign-in', component: { template: '<div />' } },
        ],
    })
    await router.push(path)
    await router.isReady()
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useLocaleStore()
    store.bindToI18n(i18n)
    store.applyFromUrl(locale)
    return mount(ContentPageView, { global: { plugins: [pinia, i18n, router], stubs } })
}

describe('ContentPageView', () => {
    beforeEach(() => {
        setActivePinia(createPinia())
    })
    afterEach(() => {
        i18n.global.locale.value = 'en'
    })

    it('renders the page from its English copy: eyebrow, one h1, lede and sections', async () => {
        const w = await mountPage('/en/guides/create-a-family-tree')
        expect(w.find('[data-testid="content-page-createFamilyTree"]').exists()).toBe(true)
        expect(w.findAll('h1')).toHaveLength(1)
        expect(w.get('h1').text()).toBe('How to create a family tree online')
        expect(w.text()).toContain('Guides')
        const headings = w.findAll('.content-page__section h2').map((h) => h.text())
        expect(headings).toContain('Step by step')
        expect(headings.length).toBeGreaterThanOrEqual(2)
    })

    it('renders steps as a numbered list and lists as bullets', async () => {
        const guide = await mountPage('/en/guides/create-a-family-tree')
        const steps = guide.get('ol[data-testid="content-steps"]')
        expect(steps.findAll('li').length).toBe(6)
        expect(steps.text()).toContain('Sign in')

        const reminders = await mountPage('/en/features/birthday-reminders')
        const bullets = reminders.get('ul[data-testid="content-list"]')
        expect(bullets.findAll('li').length).toBe(4)
        expect(reminders.find('ol').exists()).toBe(false)
    })

    it('renders the German copy on the German URL', async () => {
        const w = await mountPage('/de/guides/kinship-terms', 'de')
        expect(w.get('h1').text()).toBe('Verwandtschaftsgrade erklärt')
        expect(w.text()).toContain('Ratgeber')
        expect(w.text()).toContain('Schwippschwager')
    })

    it('links every other content page with the locale prefix, but not itself', async () => {
        const w = await mountPage('/de/features/sharing', 'de')
        const related = w.get('[data-testid="content-related"]')
        const hrefs = related.findAll('a').map((a) => a.attributes('href'))
        expect(hrefs).toHaveLength(ALL_CONTENT_PAGES.length - 1)
        expect(hrefs).not.toContain('/de/features/sharing')
        expect(hrefs).toContain('/de/guides/kinship-terms')
        for (const href of hrefs) expect(href).toMatch(/^\/de\//)
    })

    it('points both calls to action at the localised sign-in page', async () => {
        const w = await mountPage('/de/privacy-first-genealogy', 'de')
        expect(w.get('[data-testid="content-cta-primary"]').attributes('href')).toBe('/de/auth/sign-in')
        expect(w.get('[data-testid="content-cta-secondary"]').attributes('href')).toBe('/de/auth/sign-in')
    })

    it('shows the tree screenshot in both themes on the tree page only', async () => {
        const tree = await mountPage('/en/features/family-tree')
        expect(tree.get('[data-testid="content-screenshot-light"]').attributes('src')).toContain('tree-example-light')
        expect(tree.get('[data-testid="content-screenshot-dark"]').attributes('src')).toContain('tree-example-dark')
        const other = await mountPage('/en/features/relationships')
        expect(other.find('[data-testid="content-screenshot-light"]').exists()).toBe(false)
    })

    it('shows a section screenshot as a thumbnail that links the full-size image', async () => {
        const w = await mountPage('/en/features/birthday-reminders')
        const figure = w.get('[data-testid="content-figure-upcoming"]')
        const img = figure.get('img')
        expect(img.attributes('src')).toContain('upcoming-480')
        expect(img.attributes('srcset')).toMatch(/upcoming-480\S* 480w, \S*upcoming-full\S* 558w$/)
        expect(img.attributes('width')).toBe('558')
        expect(img.attributes('height')).toBe('698')
        expect(img.attributes('loading')).toBe('lazy')
        expect(img.attributes('alt')).toContain('Upcoming dates page')
        const link = figure.get('a')
        expect(link.attributes('href')).toContain('upcoming-full')
        expect(link.attributes('title')).toBe('Open the image at full size')
        expect(figure.get('figcaption').text()).not.toBe('')
    })

    it('puts two screenshots of one section side by side with half-width sizes', async () => {
        const w = await mountPage('/de/features/family-tree', 'de')
        const pair = w.get('.content-page__figures--pair')
        const imgs = pair.findAll('img')
        expect(imgs).toHaveLength(2)
        expect(imgs[0]?.attributes('src')).toContain('tree-angular-720')
        expect(imgs[1]?.attributes('src')).toContain('tree-curved-720')
        for (const img of imgs) expect(img.attributes('sizes')).toContain('352px')
        expect(pair.text()).toContain('Eckige Verbindungslinien')
        // The single screenshots of the page use the full column width.
        expect(w.get('[data-testid="content-figure-lineage"] img').attributes('sizes')).toContain('720px')
        expect(w.get('[data-testid="content-figure-compare"] a').attributes('title')).toBe(
            'Bild in voller Größe öffnen',
        )
    })

    it('has no figures on a page without screenshots', async () => {
        const w = await mountPage('/en/features/relationships')
        expect(w.find('.content-page__figures').exists()).toBe(false)
    })

    it('renders nothing on a route that is not a content page', async () => {
        const w = await mountPage('/en/auth/sign-in')
        expect(w.find('article').exists()).toBe(false)
    })
})
