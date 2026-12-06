import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { vuetifyTheme } from '@/design-system'
import {
    applyThemeToDocument,
    initialTheme,
    THEME_CHROME_COLORS,
    THEME_STORAGE_KEY,
    VUETIFY_THEME_NAMES,
} from '@/design-system/themePreference'
import { memoryStorage } from '../helpers/memory-storage'

// `index.html` cannot import the module, so it repeats its constants in two
// inline scripts. These tests run the real scripts and compare the copies.
// Vitest runs from the package root (`fe/`).
const indexHtml = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')

function inlineScript(id: string): string {
    const match = new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`).exec(indexHtml)
    if (match?.[1] === undefined) throw new Error(`index.html has no <script id="${id}">`)
    return match[1]
}

function run(id: string): void {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval -- executing the shipped inline script is the point
    new Function(inlineScript(id))()
}

function stubSystemTheme(prefersDark: boolean): void {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('dark') && prefersDark }))
}

function addThemeColorMetas(): void {
    for (const scheme of ['light', 'dark'] as const) {
        const meta = document.createElement('meta')
        meta.setAttribute('name', 'theme-color')
        meta.setAttribute('media', `(prefers-color-scheme: ${scheme})`)
        meta.setAttribute('content', THEME_CHROME_COLORS[scheme])
        document.head.append(meta)
    }
}

function themeColors(): (string | null)[] {
    return [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.getAttribute('content'))
}

beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    stubSystemTheme(false)
    addThemeColorMetas()
})

afterEach(() => {
    vi.unstubAllGlobals()
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.removeAttribute('data-theme-ready')
    document.head.innerHTML = ''
    document.body.innerHTML = ''
})

describe('theme-init (index.html, before first paint)', () => {
    it('uses a stored dark choice even when the system is light', () => {
        localStorage.setItem(THEME_STORAGE_KEY, 'dark')
        run('theme-init')
        expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
        expect(initialTheme()).toBe('dark')
        expect(themeColors()).toEqual([THEME_CHROME_COLORS.dark, THEME_CHROME_COLORS.dark])
    })

    it('uses a stored light choice even when the system is dark', () => {
        localStorage.setItem(THEME_STORAGE_KEY, 'light')
        stubSystemTheme(true)
        run('theme-init')
        expect(initialTheme()).toBe('light')
        expect(themeColors()).toEqual([THEME_CHROME_COLORS.light, THEME_CHROME_COLORS.light])
    })

    it.each([
        ['no stored choice', null],
        ['the stored value "system"', 'system'],
        ['an unknown stored value', 'sepia'],
    ])('follows the system setting with %s', (_label, stored) => {
        if (stored !== null) localStorage.setItem(THEME_STORAGE_KEY, stored)
        stubSystemTheme(true)
        run('theme-init')
        expect(initialTheme()).toBe('dark')

        stubSystemTheme(false)
        run('theme-init')
        expect(initialTheme()).toBe('light')
    })

    it('still follows the system setting when storage is blocked', () => {
        vi.stubGlobal('localStorage', {
            getItem: () => {
                throw new Error('SecurityError')
            },
        })
        stubSystemTheme(true)
        run('theme-init')
        expect(initialTheme()).toBe('dark')
    })
})

describe('theme-apply (index.html, after the prerendered markup)', () => {
    const light = `v-theme--${VUETIFY_THEME_NAMES.light}`
    const dark = `v-theme--${VUETIFY_THEME_NAMES.dark}`

    beforeEach(() => {
        document.body.innerHTML = `<div id="app"><div class="v-application ${light}"><header class="v-toolbar ${light}"></header></div></div>`
    })

    it('switches the prerendered light markup to dark and reveals the page', () => {
        document.documentElement.setAttribute('data-theme', 'dark')
        run('theme-apply')
        expect(document.querySelectorAll(`.${light}`)).toHaveLength(0)
        expect(document.querySelectorAll(`.${dark}`)).toHaveLength(2)
        expect(document.documentElement.hasAttribute('data-theme-ready')).toBe(true)
    })

    it('leaves light markup alone', () => {
        document.documentElement.setAttribute('data-theme', 'light')
        run('theme-apply')
        expect(document.querySelectorAll(`.${light}`)).toHaveLength(2)
        expect(document.querySelectorAll(`.${dark}`)).toHaveLength(0)
        expect(document.documentElement.hasAttribute('data-theme-ready')).toBe(true)
    })
})

describe('index.html stays in step with the theme module', () => {
    it('declares the theme-color metas with the module colours', () => {
        expect(indexHtml).toContain(
            `<meta name="theme-color" content="${THEME_CHROME_COLORS.light}" media="(prefers-color-scheme: light)" />`,
        )
        expect(indexHtml).toContain(
            `<meta name="theme-color" content="${THEME_CHROME_COLORS.dark}" media="(prefers-color-scheme: dark)" />`,
        )
    })

    it('paints the dark page background before the stylesheet loads', () => {
        const color = vuetifyTheme.themes.slothlikeDark.colors?.['background']
        const background = typeof color === 'string' ? color : ''
        const style = /<style id="theme-init-style">([\s\S]*?)<\/style>/.exec(indexHtml)?.[1] ?? ''
        expect(background).not.toBe('')
        expect(style.toLowerCase()).toContain(`background: ${background.toLowerCase()}`)
    })

    it('names themes that Vuetify actually registers', () => {
        expect(Object.keys(vuetifyTheme.themes)).toEqual(
            expect.arrayContaining([VUETIFY_THEME_NAMES.light, VUETIFY_THEME_NAMES.dark]),
        )
        expect(vuetifyTheme.defaultTheme).toBe(VUETIFY_THEME_NAMES.light)
    })

    it('loads nothing from a third party', () => {
        expect(indexHtml).not.toMatch(/fonts\.(googleapis|gstatic)\.com/)
    })
})

describe('initialTheme / applyThemeToDocument', () => {
    it('is light when index.html set nothing', () => {
        expect(initialTheme()).toBe('light')
    })

    it('writes the theme and the browser-chrome colour to the document', () => {
        applyThemeToDocument('dark')
        expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
        expect(themeColors()).toEqual([THEME_CHROME_COLORS.dark, THEME_CHROME_COLORS.dark])

        applyThemeToDocument('light')
        expect(initialTheme()).toBe('light')
        expect(themeColors()).toEqual([THEME_CHROME_COLORS.light, THEME_CHROME_COLORS.light])
    })
})
