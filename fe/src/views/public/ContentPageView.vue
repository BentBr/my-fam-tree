<script setup lang="ts">
/**
 * One view for every content page (`/en/features/family-tree`, …).
 *
 * The route name says which page it is (`content-<key>`, see
 * `router/contentRoutes.ts`); everything shown comes from the page's copy
 * under `content.<key>` in the i18n catalogues: eyebrow (the group), `h1`,
 * lede, sections (`h2`, paragraphs, an optional bullet `list` or numbered
 * `steps`, optional screenshots), then links to the other content pages and a call to action.
 *
 * Head metadata (title, description, canonical, hreflang, the Article and
 * BreadcrumbList JSON-LD) comes from `useRouteMeta`, like every other page.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

import ContentFigure from '@/components/common/ContentFigure.vue'
import TreeScreenshot from '@/components/common/TreeScreenshot.vue'
import ContentLinks from '@/components/layout/ContentLinks.vue'
import { useLocalizedPath } from '@/composables/useLocalizedPath'
import { contentPageByRouteName, readContentSections } from '@/utils/contentPages'

const i18n = useI18n()
const { t } = i18n
const route = useRoute()
const localized = useLocalizedPath()

const page = computed(() => contentPageByRouteName(typeof route.name === 'string' ? route.name : ''))
const key = computed(() => page.value?.key ?? '')

// `tm()` hands back the raw messages; `rt()` turns each one into text.
function resolve(message: unknown): string {
    return message === undefined || message === null ? '' : i18n.rt(message as Parameters<typeof i18n.rt>[0])
}
const sections = computed(() => readContentSections(i18n.tm(`content.${key.value}.sections`), resolve))

// The tree screenshot is the one image there is, and it belongs to the
// page about the tree.
// Rendered width of a section screenshot: the 720px column, or half of it
// when two stand side by side (they stack below 600px).
const SINGLE_SIZES = '(max-width: 768px) 100vw, 720px'
const PAIR_SIZES = '(max-width: 600px) 100vw, 352px'

const showScreenshot = computed(() => key.value === 'familyTree')
</script>

<template>
    <article v-if="page !== undefined" class="content-page" :data-testid="`content-page-${key}`">
        <header class="content-page__header">
            <p class="content-page__eyebrow">{{ t(`content.groups.${page.group}`) }}</p>
            <h1 class="content-page__title display">{{ t(`content.${key}.title`) }}</h1>
            <p class="content-page__lede">{{ t(`content.${key}.lede`) }}</p>
        </header>

        <TreeScreenshot
            v-if="showScreenshot"
            class="content-page__screenshot"
            :alt="t('content.familyTree.image.alt')"
            :caption="t('content.familyTree.image.caption')"
            sizes="(max-width: 768px) 100vw, 720px"
            testid-prefix="content-screenshot"
        />

        <section v-for="(section, index) in sections" :key="index" class="content-page__section">
            <h2 class="content-page__heading">{{ section.heading }}</h2>
            <p v-for="(paragraph, p) in section.paragraphs" :key="p">{{ paragraph }}</p>
            <ol v-if="section.ordered" class="content-page__list" data-testid="content-steps">
                <li v-for="(item, i) in section.list" :key="i">{{ item }}</li>
            </ol>
            <ul v-else-if="section.list.length > 0" class="content-page__list" data-testid="content-list">
                <li v-for="(item, i) in section.list" :key="i">{{ item }}</li>
            </ul>
            <div
                v-if="section.images.length > 0"
                class="content-page__figures"
                :class="{ 'content-page__figures--pair': section.images.length > 1 }"
            >
                <ContentFigure
                    v-for="image in section.images"
                    :key="image.id"
                    :image-id="image.id"
                    :alt="image.alt"
                    :caption="image.caption"
                    :sizes="section.images.length > 1 ? PAIR_SIZES : SINGLE_SIZES"
                />
            </div>
        </section>

        <aside class="content-page__related" data-testid="content-related">
            <h2 class="content-page__heading">{{ t('content.related.heading') }}</h2>
            <ContentLinks testid-prefix="content-related" :exclude="key" />
        </aside>

        <section class="content-page__cta">
            <h2 class="content-page__cta-title display">{{ t('content.cta.title') }}</h2>
            <p>{{ t('content.cta.body') }}</p>
            <div class="content-page__cta-buttons">
                <v-btn
                    color="primary"
                    variant="flat"
                    size="large"
                    :to="localized('/auth/sign-in')"
                    data-testid="content-cta-primary"
                >
                    {{ t('public.home.hero.ctaPrimary') }}
                </v-btn>
                <v-btn variant="text" size="large" :to="localized('/auth/sign-in')" data-testid="content-cta-secondary">
                    {{ t('public.home.hero.ctaSecondary') }}
                </v-btn>
            </div>
        </section>
    </article>
</template>

<style scoped>
.content-page {
    max-width: 720px;
    margin-inline: auto;
    color: var(--text-2);
    font-size: 16.5px;
    line-height: 1.65;
}
.content-page__eyebrow {
    color: var(--acc-strong);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    font-size: 13px;
    margin: 0 0 12px;
}
.content-page__title {
    font-size: clamp(32px, 4.5vw, 48px);
    font-weight: 700;
    color: var(--text);
    line-height: 1.15;
    margin: 0 0 16px;
}
.content-page__lede {
    font-size: clamp(17px, 1.5vw, 19px);
    color: var(--text-2);
    line-height: 1.55;
    margin: 0 0 36px;
}
.content-page__screenshot {
    margin-bottom: 36px;
}
.content-page__section {
    margin-bottom: 28px;
}
.content-page__heading {
    font-size: 21px;
    font-weight: 700;
    color: var(--text);
    margin: 0 0 8px;
}
.content-page__section p {
    margin: 0 0 12px;
}
.content-page__list {
    margin: 0 0 12px;
    padding-left: 1.4em;
    display: flex;
    flex-direction: column;
    gap: 6px;
}
.content-page__figures {
    margin: 20px 0 8px;
    display: grid;
    gap: 16px;
}
@media (min-width: 600px) {
    .content-page__figures--pair {
        grid-template-columns: 1fr 1fr;
        align-items: start;
    }
}
.content-page__related {
    margin-top: 48px;
    padding: 24px;
    border: 1px solid var(--border);
    border-radius: var(--r-md);
    background: var(--surface);
}
.content-page__related .content-page__heading {
    margin-bottom: 16px;
}
.content-page__cta {
    margin-top: 48px;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
}
.content-page__cta-title {
    font-size: clamp(24px, 3vw, 32px);
    font-weight: 700;
    color: var(--text);
    margin: 0;
}
.content-page__cta p {
    margin: 0;
    max-width: 52ch;
}
.content-page__cta-buttons {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 12px;
}
</style>
