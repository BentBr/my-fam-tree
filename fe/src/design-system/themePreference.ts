/**
 * Theme preference shared by the pre-paint scripts in `index.html` and the app.
 *
 * The public pages are prerendered in the light theme. `index.html` decides the
 * visitor's theme before first paint (`theme-init`: stored choice, else the
 * system setting), records it on `<html data-theme>` and switches the
 * prerendered markup (`theme-apply`). The app starts Vuetify with that same
 * theme so hydration matches the DOM, and there is no light flash for
 * dark-mode visitors.
 *
 * `index.html` cannot import this module, so it repeats the storage key, the
 * Vuetify theme names and the colours; `tests/design-system/themePreference.test.ts`
 * keeps the two equal.
 */

export type ResolvedTheme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'my-fam-tree:theme'

/** Vuetify theme registered for each resolved theme (see `theme.ts`). */
export const VUETIFY_THEME_NAMES: Record<ResolvedTheme, string> = {
    light: 'slothlikeLight',
    dark: 'slothlikeDark',
}

/** Browser-chrome colour (`<meta name="theme-color">`) per theme. */
export const THEME_CHROME_COLORS: Record<ResolvedTheme, string> = {
    light: '#F26A1F',
    dark: '#1A0E05',
}

/** The theme `index.html` chose for this visit; light while prerendering. */
export function initialTheme(): ResolvedTheme {
    if (typeof document === 'undefined') return 'light'
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
}

/** Keep `<html data-theme>` and the browser-chrome colour in step with the active theme. */
export function applyThemeToDocument(theme: ResolvedTheme): void {
    const html = document.documentElement
    if (html.getAttribute('data-theme') !== theme) {
        html.setAttribute('data-theme', theme)
    }
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
        meta.setAttribute('content', THEME_CHROME_COLORS[theme])
    })
}
