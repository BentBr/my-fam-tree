import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { vuetifyTheme } from '@/design-system'
import { THEME_CHROME_COLORS } from '@/design-system/themePreference'
import { checkManifest } from '../../scripts/check-prerender.js'

// Vitest runs from the package root (`fe/`).
const text = readFileSync(resolve(process.cwd(), 'public/manifest.webmanifest'), 'utf8')
const manifest = JSON.parse(text) as {
    name: string
    start_url: string
    theme_color: string
    background_color: string
    icons: { src: string; sizes: string; type: string }[]
}

describe('web app manifest', () => {
    it('passes the build check', () => {
        expect(checkManifest(text)).toEqual([])
    })

    it('uses the colours of the light theme', () => {
        expect(manifest.theme_color).toBe(THEME_CHROME_COLORS.light)
        const background = vuetifyTheme.themes.slothlikeLight.colors?.['background']
        expect(typeof background).toBe('string')
        expect(manifest.background_color.toLowerCase()).toBe(
            typeof background === 'string' ? background.toLowerCase() : '',
        )
    })

    it('points at icon files that exist', () => {
        expect(manifest.icons.map((icon) => icon.sizes)).toEqual(['192x192', '512x512'])
        for (const icon of manifest.icons) {
            expect(icon.type).toBe('image/png')
            expect(existsSync(resolve(process.cwd(), `public${icon.src}`)), icon.src).toBe(true)
        }
    })

    it('is linked from the page template', () => {
        const indexHtml = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')
        expect(indexHtml).toContain('<link rel="manifest" href="/manifest.webmanifest" />')
    })
})

describe('checkManifest', () => {
    it('reports a manifest that does not parse, lacks a field or an icon size', () => {
        expect(checkManifest('{')).toEqual(['does not parse as JSON'])
        const broken = JSON.stringify({ ...manifest, name: '', icons: [manifest.icons[0]] })
        expect(checkManifest(broken)).toEqual(['"name" is missing', 'no 512x512 icon'])
    })
})
