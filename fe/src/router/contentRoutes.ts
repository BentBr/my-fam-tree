import type { RouteRecordRaw } from 'vue-router'

import { contentPages, contentRouteName } from '@/utils/contentPages'

import { LANG } from './lang'

/**
 * One public, prerendered route per content page in the registry
 * (`src/content/pages.json`), all rendered by `ContentPageView`. Empty when
 * `VITE_CONTENT_PAGES` is `false`, so the pages do not exist at all in such
 * a build.
 *
 * Kept out of `router/index.ts` on purpose: nginx serves these pages as
 * prerendered files, not through its SPA route map, and the arch-test that
 * compares that map with the router reads the literal route lines of
 * `index.ts`.
 */
export function contentRoutes(): RouteRecordRaw[] {
    return contentPages().map((page) => ({
        path: `/${LANG}/${page.slug}`,
        name: contentRouteName(page.key),
        component: () => import('@/views/public/ContentPageView.vue'),
        meta: { layout: 'public', public: true },
    }))
}
