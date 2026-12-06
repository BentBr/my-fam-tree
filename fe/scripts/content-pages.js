// The content-page registry for the Node side of the build: the prerender
// route list (`vite.config.ts`), the sitemap and the prerender check all read
// it here. The app reads the same file through `src/utils/contentPages.ts`.

import { readFileSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const REGISTRY = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'content', 'pages.json')

/** Content pages are on unless `VITE_CONTENT_PAGES` is the literal string `false`. */
export function contentPagesEnabled(env = process.env) {
    return env.VITE_CONTENT_PAGES !== 'false'
}

/** Every page in the registry, whatever the flag says. */
export function readContentPages() {
    return JSON.parse(readFileSync(REGISTRY, 'utf8'))
}

/** The pages this build serves: the registry, or nothing when switched off. */
export function enabledContentPages(env = process.env) {
    return contentPagesEnabled(env) ? readContentPages() : []
}
