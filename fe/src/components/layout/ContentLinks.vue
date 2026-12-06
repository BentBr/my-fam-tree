<script setup lang="ts">
/**
 * The content pages as plain links, grouped (Features / Guides /
 * Background). One list for every place that links them: the footer, the
 * home page, the related block of a content page and the AppBar menu.
 *
 * The links are `RouterLink`s with the locale prefix, so the prerendered
 * HTML carries real `<a href="/de/…">` anchors that crawlers follow. Renders
 * nothing when the content pages are switched off (`VITE_CONTENT_PAGES`).
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { useLocalizedPath } from '@/composables/useLocalizedPath'
import { contentPages, groupContentPages } from '@/utils/contentPages'

const props = withDefaults(
    defineProps<{
        /** `data-testid` prefix; each link gets `<prefix>-<page key>`. */
        testidPrefix: string
        /** Key of a page to leave out (the page the list is shown on). */
        exclude?: string | null
    }>(),
    { exclude: null },
)

const { t } = useI18n()
const localized = useLocalizedPath()

const groups = computed(() => groupContentPages(contentPages().filter((page) => page.key !== props.exclude)))
</script>

<template>
    <div v-if="groups.length > 0" class="content-links">
        <div v-for="entry in groups" :key="entry.group" class="content-links__group">
            <p class="content-links__heading">{{ t(`content.groups.${entry.group}`) }}</p>
            <ul class="content-links__list">
                <li v-for="page in entry.pages" :key="page.key">
                    <RouterLink :to="localized(`/${page.slug}`)" :data-testid="`${props.testidPrefix}-${page.key}`">
                        {{ t(`content.${page.key}.navLabel`) }}
                    </RouterLink>
                </li>
            </ul>
        </div>
    </div>
</template>

<style scoped>
.content-links {
    display: flex;
    flex-wrap: wrap;
    gap: 16px 40px;
}
.content-links__heading {
    color: var(--text-3);
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    margin: 0 0 6px;
}
.content-links__list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
}
.content-links__list a {
    color: var(--text-2);
    text-decoration: none;
    border-bottom: 1px dashed transparent;
}
.content-links__list a:hover,
.content-links__list a.router-link-active {
    color: var(--acc-strong);
    border-bottom-color: currentColor;
}
</style>
