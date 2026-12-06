import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import deMeta from '@/i18n/de/meta.json'
import { checkShell } from '../../scripts/check-prerender.js'
import { GERMAN_SHELL_TITLE, germanShell } from '../../scripts/generate-shell.js'

// The real shell template; Vitest runs from the package root (`fe/`).
const indexHtml = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')
const description = deMeta.meta.default.description

describe('germanShell', () => {
    const shell = germanShell(indexHtml, description)

    it('turns the English shell into a German one that passes the build check', () => {
        expect(checkShell(indexHtml, 'en')).toEqual([])
        expect(checkShell(shell, 'de')).toEqual([])
        expect(checkShell(indexHtml, 'de')).toContain('<html lang> is "en", expected "de"')
    })

    it('translates the title, every description and the Open Graph locale', () => {
        expect(shell).toContain('<html lang="de">')
        expect(shell).toContain(`<title>${GERMAN_SHELL_TITLE}</title>`)
        expect(shell.split(GERMAN_SHELL_TITLE)).toHaveLength(4)
        expect(shell.split(description)).toHaveLength(4)
        expect(shell).not.toContain('never miss a birthday')
        // The template's comments (stripped from the build) still mention the English title.
        expect(shell.replace(/<!--[\s\S]*?-->/g, '')).not.toContain('by Slothlike')
        expect(shell).toMatch(/property="og:locale"\s+content="de_DE"/)
        expect(shell).toMatch(/property="og:locale:alternate"\s+content="en_GB"/)
    })

    it('leaves everything else as it was: noindex, theme scripts, mount point', () => {
        expect(shell).toContain('<meta name="robots" content="noindex, nofollow" />')
        expect(shell).toContain('<script id="theme-init">')
        expect(shell).toContain('<div id="app"></div>')
        expect(shell.length).toBeGreaterThan(indexHtml.length - 200)
    })

    it('escapes a description that contains markup characters', () => {
        expect(germanShell(indexHtml, 'Eltern & "Kinder" <alle>')).toContain(
            'content="Eltern &amp; &quot;Kinder&quot; &lt;alle>"',
        )
    })

    it('fails instead of writing a half-translated shell when the markup changed', () => {
        expect(() => germanShell(indexHtml.replace('<html lang="en">', '<html>'), description)).toThrow(
            /German shell: .* not found/,
        )
        expect(() => germanShell(indexHtml.replace(/<meta property="og:locale" [^>]*>/, ''), description)).toThrow(
            /og:locale not found/,
        )
    })
})
