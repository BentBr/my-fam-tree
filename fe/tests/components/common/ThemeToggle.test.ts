import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'

import ThemeToggle from '@/components/common/ThemeToggle.vue'
import { i18n } from '@/i18n'
import { useUiStore } from '@/stores/ui'
import { memoryStorage } from '../../helpers/memory-storage'

// Stub the prefers-color-scheme query so `useResolvedTheme()`
// returns a deterministic value when the store's mode is `system`.
function stubMatchMedia(prefersDark: boolean): void {
    vi.stubGlobal('matchMedia', (q: string) => ({
        matches: q.includes('dark') ? prefersDark : !prefersDark,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
    }))
}

function stubStorage(): void {
    vi.stubGlobal('localStorage', memoryStorage())
}

describe('ThemeToggle', () => {
    beforeEach(() => {
        setActivePinia(createPinia())
        stubStorage()
        stubMatchMedia(false)
    })

    it('renders a single icon button labelled with the next-state hint', () => {
        const w = mount(ThemeToggle, {
            global: {
                plugins: [i18n],
                stubs: {
                    'v-btn': { template: '<button class="b" :aria-label="$attrs[\'aria-label\']"><slot /></button>' },
                    'v-icon': { template: '<i :data-icon="$attrs.icon" />' },
                },
            },
        })
        const btn = w.find('button.b')
        expect(btn.exists()).toBe(true)
        // System resolves to light (matchMedia stubbed false) → toggle to dark.
        expect(btn.attributes('aria-label')).toMatch(/dark/i)
        expect(w.find('[data-icon="moon"]').exists()).toBe(true)
    })

    it('toggling persists an explicit theme choice', async () => {
        const ui = useUiStore()
        const w = mount(ThemeToggle, {
            global: {
                plugins: [i18n],
                stubs: {
                    'v-btn': {
                        template: '<button class="b" @click="$emit(\'click\')"><slot /></button>',
                        emits: ['click'],
                    },
                    'v-icon': true,
                },
            },
        })
        await w.find('button.b').trigger('click')
        expect(ui.theme).toBe('dark')
    })

    const iconStubs = {
        'v-btn': { template: '<button class="b" :aria-label="$attrs[\'aria-label\']"><slot /></button>' },
        'v-icon': { template: '<i :data-icon="$attrs.icon" />' },
    }

    it('shows the sun once mounted when the resolved theme is dark', async () => {
        useUiStore().setTheme('dark')
        const w = mount(ThemeToggle, { global: { plugins: [i18n], stubs: iconStubs } })
        await nextTick()
        expect(w.find('[data-icon="sun"]').exists()).toBe(true)
        expect(w.find('button.b').attributes('aria-label')).toMatch(/light/i)
    })

    it('prerenders the light variant whatever theme is stored, so hydration matches', async () => {
        // The public pages are prerendered once for every visitor; markup
        // that depended on the stored theme would mismatch on hydration.
        const pinia = createPinia()
        setActivePinia(pinia)
        useUiStore().setTheme('dark')
        const app = createSSRApp(ThemeToggle)
        app.use(pinia)
        app.use(i18n)
        app.component('VBtn', iconStubs['v-btn'])
        app.component('VIcon', iconStubs['v-icon'])
        const html = await renderToString(app)
        expect(html).toContain('data-icon="moon"')
        expect(html).not.toContain('data-icon="sun"')
    })
})
