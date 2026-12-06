#!/usr/bin/env node
// Writes the German SPA shell, `dist/index.de.html`, after the build.
//
// App routes (sign-in, tree, admin, …) are not prerendered: nginx answers
// them with the shell, `dist/index.html`, which is English. For `/de/…`
// nginx serves this copy instead, so a client that does not run the app
// (a link preview, a crawler) still gets `lang="de"`, the German title and
// the German description. The app itself sets all of this again once it
// runs, in both shells.
//
// Each replacement must match: a shell whose markup changed fails the
// build here instead of shipping a half-translated copy.

import { promises as fs } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

export const GERMAN_SHELL_FILE = 'index.de.html'
export const GERMAN_SHELL_TITLE = 'My Family Tree · von Slothlike'

const TITLE_TAGS = [
    /(<title>)[^<]*(<\/title>)/,
    /(<meta\s+property="og:title"\s+content=")[^"]*(")/,
    /(<meta\s+name="twitter:title"\s+content=")[^"]*(")/,
]
const DESCRIPTION_TAGS = [
    /(<meta\s+name="description"\s+content=")[^"]*(")/,
    /(<meta\s+property="og:description"\s+content=")[^"]*(")/,
    /(<meta\s+name="twitter:description"\s+content=")[^"]*(")/,
]

function escapeAttribute(text) {
    return text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
}

function replaceOnce(html, pattern, replacement, what) {
    if (!pattern.test(html)) throw new Error(`German shell: ${what} not found in index.html`)
    return html.replace(pattern, replacement)
}

/** The English shell `html` with German language, title, description and Open Graph locale. */
export function germanShell(html, description) {
    let out = replaceOnce(html, /<html lang="en"/, '<html lang="de"', '<html lang="en">')
    for (const tag of TITLE_TAGS) {
        out = replaceOnce(out, tag, (_m, open, close) => `${open}${GERMAN_SHELL_TITLE}${close}`, String(tag))
    }
    for (const tag of DESCRIPTION_TAGS) {
        out = replaceOnce(out, tag, (_m, open, close) => `${open}${escapeAttribute(description)}${close}`, String(tag))
    }
    out = replaceOnce(out, /(property="og:locale"\s+content=")en_GB(")/, '$1de_DE$2', 'og:locale')
    return replaceOnce(out, /(property="og:locale:alternate"\s+content=")de_DE(")/, '$1en_GB$2', 'og:locale:alternate')
}

async function main() {
    const feRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
    const meta = JSON.parse(await fs.readFile(path.join(feRoot, 'src', 'i18n', 'de', 'meta.json'), 'utf8'))
    const shell = await fs.readFile(path.join(feRoot, 'dist', 'index.html'), 'utf8')
    await fs.writeFile(path.join(feRoot, 'dist', GERMAN_SHELL_FILE), germanShell(shell, meta.meta.default.description))
    console.log(`Wrote dist/${GERMAN_SHELL_FILE}`)
}

// Only run when invoked as a script (not when imported by the tests).
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
    main().catch((err) => {
        console.error('German shell generation failed:', err)
        process.exit(1)
    })
}
