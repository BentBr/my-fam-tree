/**
 * Theme mode composable.
 *
 * Single owner of the side effects that follow from the user's
 * `theme` choice in `useUiStore`:
 *
 *   - Writes `<html data-theme="light|dark">`, which `tokens.css` keys
 *     all colour custom properties off.
 *   - Mirrors the same value onto Vuetify's `theme.global.name` so
 *     component-level dark mode (e.g. `v-card` surface colours) lines
 *     up with the CSS variables.
 *   - When the user picks `'system'`, listens to
 *     `prefers-color-scheme` and re-applies on OS-level theme changes.
 *
 * The composable is *idempotent*: calling `apply()` multiple times with
 * the same effective theme is a no-op. Mount it once at the app root
 * (`App.vue`); other components should use `useResolvedTheme()` rather
 * than re-invoking this.
 *
 * First paint is NOT this composable's job: `index.html` sets
 * `data-theme` and switches the prerendered markup before the app loads
 * (see `design-system/themePreference.ts`), and `main.ts` starts Vuetify
 * with that theme. By the time `apply()` first runs it finds everything
 * in place.
 */

import { computed, onBeforeUnmount, onMounted, ref, watchEffect, type ComputedRef } from 'vue'
import { useTheme } from 'vuetify'

import { applyThemeToDocument, VUETIFY_THEME_NAMES, type ResolvedTheme } from '@/design-system/themePreference'
import { useUiStore, type ThemeMode } from '@/stores/ui'

const MEDIA_QUERY = '(prefers-color-scheme: dark)'

function resolveSystem(): ResolvedTheme {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return 'light'
    }
    return window.matchMedia(MEDIA_QUERY).matches ? 'dark' : 'light'
}

function resolveMode(mode: ThemeMode): ResolvedTheme {
    return mode === 'system' ? resolveSystem() : mode
}

/**
 * Wire the store's `theme` ref to the DOM + Vuetify. Returns nothing —
 * the side effects live in the `<html>` attribute and the Vuetify
 * theme. Components that need the resolved value (e.g. to swap an icon
 * between sun/moon) can read `ui.theme` and call `resolveMode()` from
 * this module if needed.
 */
export function useThemeMode(): void {
    const ui = useUiStore()
    const vuetifyTheme = useTheme()

    function apply(): void {
        const resolved = resolveMode(ui.theme)
        applyThemeToDocument(resolved)
        const wantedVuetify = VUETIFY_THEME_NAMES[resolved]
        // `theme.change(name)` is Vuetify's supported setter; assigning to
        // `theme.global.name.value` directly is deprecated (and logs a warn).
        if (vuetifyTheme.global.name.value !== wantedVuetify) {
            void vuetifyTheme.change(wantedVuetify)
        }
    }

    // Re-apply whenever the persisted choice changes (user clicked
    // the toggle, or another tab wrote localStorage). `watchEffect`
    // also covers the initial mount call.
    watchEffect(apply)

    // When mode is `'system'`, follow the OS preference live. Listener
    // is torn down on unmount; we never leak it.
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(MEDIA_QUERY)
    function onSystemChange(): void {
        if (ui.theme === 'system') apply()
    }
    mq.addEventListener('change', onSystemChange)
    onBeforeUnmount(() => {
        mq.removeEventListener('change', onSystemChange)
    })
}

/**
 * The theme currently shown, for markup that differs per theme (the
 * sun-or-moon toggle icon).
 *
 * Reports `'light'` until the component is mounted: the public pages are
 * prerendered light, and hydration must produce that same markup or Vue
 * keeps the stale server attributes. The real value follows right after
 * mount. Never derive first-render markup from the theme directly; for
 * anything larger than an icon, render both variants and switch them in
 * CSS on `[data-theme]` (see the screenshot in `HomeView.vue`).
 */
export function useResolvedTheme(): ComputedRef<ResolvedTheme> {
    const ui = useUiStore()
    const mounted = ref(false)
    onMounted(() => {
        mounted.value = true
    })
    return computed(() => (mounted.value ? resolveMode(ui.theme) : 'light'))
}
