<script setup lang="ts">
/**
 * Public home page — `/`.
 *
 * Layout (top to bottom):
 *   1. Hero: sloth-family image + headline + lede + two CTAs.
 *   2. Feature row: three cards with icon + title + body.
 *   3. What it is + who it is for (plain text).
 *   4. How it works: three numbered steps.
 *   5. Tree screenshot (both themes, see `TreeScreenshot`).
 *   6. Privacy stance.
 *   7. Learn more: links to every content page (only when the build has
 *      them, `VITE_CONTENT_PAGES`).
 *   8. Footer CTA: bold "Create an account" call.
 *
 * Head metadata (title, description, OG/Twitter, canonical, hreflang)
 * is owned centrally by `useRouteMeta` (mounted in `App.vue`) via the
 * shared `usePageMeta` composable — the route's `meta` descriptor names
 * the i18n keys, so this view declares no head of its own.
 */
import { useI18n } from 'vue-i18n'

import TreeScreenshot from '@/components/common/TreeScreenshot.vue'
import ContentLinks from '@/components/layout/ContentLinks.vue'
import { useLocalizedPath } from '@/composables/useLocalizedPath'
import { contentPagesEnabled } from '@/utils/contentPages'

// Importing the brand imagery from `@/assets/` lets Vite hash the
// resolved URLs (`/assets/sloth-family-960-[hash].webp`) at build time.
// A regenerated image lands at a new URL → browsers + CDNs fetch
// fresh on the next visit, no cache-control bypass needed.
import slothFamilyHero from '@/assets/brand/sloth-family-960.webp'

const { t } = useI18n()
// CTA targets carry the active locale in the PRERENDERED HTML so
// crawlers / no-JS clients keep their language without a redirect hop.
const localized = useLocalizedPath()

interface Feature {
    key: 'relations' | 'reminders' | 'privacy'
    icon: string
}
const features: Feature[] = [
    { key: 'relations', icon: 'network' },
    { key: 'reminders', icon: 'bell' },
    { key: 'privacy', icon: 'lock' },
]

const steps = ['create', 'add', 'invite'] as const
const showLearnMore = contentPagesEnabled()
</script>

<template>
    <article class="home" data-testid="public-home">
        <!-- Hero -->
        <section class="home__hero">
            <div class="home__hero-text">
                <p class="home__eyebrow">{{ t('public.home.hero.eyebrow') }}</p>
                <h1 class="home__title display">{{ t('public.home.hero.title') }}</h1>
                <p class="home__lede">{{ t('public.home.hero.lede') }}</p>
                <div class="home__cta">
                    <v-btn
                        color="primary"
                        variant="flat"
                        size="large"
                        :to="localized('/auth/sign-in')"
                        data-testid="home-cta-primary"
                    >
                        {{ t('public.home.hero.ctaPrimary') }}
                    </v-btn>
                    <v-btn
                        variant="text"
                        size="large"
                        :to="localized('/auth/sign-in')"
                        data-testid="home-cta-secondary"
                    >
                        {{ t('public.home.hero.ctaSecondary') }}
                    </v-btn>
                </div>
            </div>
            <div class="home__hero-image">
                <img
                    :src="slothFamilyHero"
                    width="960"
                    height="640"
                    loading="eager"
                    decoding="async"
                    :alt="t('public.home.hero.imageAlt')"
                />
            </div>
        </section>

        <!-- Features -->
        <section class="home__features">
            <div v-for="f in features" :key="f.key" class="home__feature">
                <v-icon :icon="f.icon" size="32" color="primary" />
                <h2 class="home__feature-title display">{{ t(`public.home.features.${f.key}.title`) }}</h2>
                <p class="home__feature-body">{{ t(`public.home.features.${f.key}.body`) }}</p>
            </div>
        </section>

        <!-- What it is, who it is for -->
        <section class="home__text">
            <h2 class="home__section-title display">{{ t('public.home.intro.heading') }}</h2>
            <p>{{ t('public.home.intro.body') }}</p>
            <p>{{ t('public.home.intro.closed') }}</p>
            <h2 class="home__section-title display">{{ t('public.home.audience.heading') }}</h2>
            <p>{{ t('public.home.audience.body') }}</p>
        </section>

        <!-- How it works -->
        <section class="home__steps-section">
            <h2 class="home__section-title display">{{ t('public.home.steps.heading') }}</h2>
            <ol class="home__steps">
                <li v-for="(step, index) in steps" :key="step" class="home__feature">
                    <span class="home__step-number" aria-hidden="true">{{ index + 1 }}</span>
                    <h3 class="home__feature-title display">{{ t(`public.home.steps.${step}.title`) }}</h3>
                    <p class="home__feature-body">{{ t(`public.home.steps.${step}.body`) }}</p>
                </li>
            </ol>
        </section>

        <!-- Real tree-view screenshot, in both themes. -->
        <section class="home__screenshot">
            <TreeScreenshot
                class="home__screenshot-figure"
                :alt="t('public.home.screenshot.alt')"
                :caption="t('public.home.screenshot.caption')"
                testid-prefix="home-screenshot"
            />
        </section>

        <section class="home__text">
            <h2 class="home__section-title display">{{ t('public.home.privacyStance.heading') }}</h2>
            <p>{{ t('public.home.privacyStance.body') }}</p>
        </section>

        <!-- Plain links to every content page (prerendered, crawlable). -->
        <section v-if="showLearnMore" class="home__text" data-testid="home-learn-more">
            <h2 class="home__section-title display">{{ t('public.home.learnMore.heading') }}</h2>
            <p>{{ t('public.home.learnMore.lede') }}</p>
            <ContentLinks testid-prefix="home-content" />
        </section>

        <!-- Final CTA -->
        <section class="home__cta-footer">
            <h2 class="home__cta-title display">{{ t('public.home.cta.title') }}</h2>
            <v-btn
                color="primary"
                variant="flat"
                size="x-large"
                :to="localized('/auth/sign-in')"
                data-testid="home-cta-footer"
            >
                {{ t('public.home.cta.button') }}
            </v-btn>
        </section>
    </article>
</template>

<style scoped>
.home {
    display: flex;
    flex-direction: column;
    gap: clamp(48px, 8vw, 96px);
}

/* ---- Hero ---- */
.home__hero {
    display: grid;
    grid-template-columns: 1fr;
    gap: clamp(24px, 4vw, 48px);
    align-items: center;
}
@media (min-width: 768px) {
    .home__hero {
        grid-template-columns: 1.05fr 1fr;
    }
}
.home__eyebrow {
    color: var(--acc-strong);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    font-size: 13px;
    margin: 0 0 12px;
}
.home__title {
    font-size: clamp(36px, 5vw, 56px);
    font-weight: 700;
    color: var(--text);
    line-height: 1.1;
    margin: 0 0 16px;
}
.home__lede {
    font-size: clamp(16px, 1.4vw, 18px);
    color: var(--text-2);
    line-height: 1.55;
    margin: 0 0 28px;
    max-width: 56ch;
}
.home__cta {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
}
.home__hero-image img {
    width: 100%;
    height: auto;
    border-radius: var(--r-lg);
    box-shadow: var(--shadow-lg);
    display: block;
}

/* ---- Features ---- */
.home__features {
    display: grid;
    grid-template-columns: 1fr;
    gap: clamp(24px, 3vw, 32px);
}
@media (min-width: 768px) {
    .home__features {
        grid-template-columns: repeat(3, 1fr);
    }
}
.home__feature {
    padding: 24px;
    border: 1px solid var(--border);
    border-radius: var(--r-md);
    background: var(--surface);
    display: flex;
    flex-direction: column;
    gap: 12px;
}
.home__feature-title {
    font-size: 18px;
    font-weight: 700;
    color: var(--text);
    margin: 0;
}
.home__feature-body {
    color: var(--text-2);
    font-size: 14.5px;
    line-height: 1.55;
    margin: 0;
}

/* ---- Text sections ---- */
.home__text {
    max-width: 720px;
    width: 100%;
    margin-inline: auto;
    color: var(--text-2);
    font-size: 16.5px;
    line-height: 1.65;
}
.home__text p {
    margin: 0 0 16px;
}
.home__section-title {
    font-size: clamp(22px, 2.6vw, 28px);
    font-weight: 700;
    color: var(--text);
    margin: 0 0 12px;
}
.home__text p + .home__section-title {
    margin-top: 32px;
}

/* ---- How it works ---- */
.home__steps {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: 1fr;
    gap: clamp(16px, 2vw, 24px);
}
@media (min-width: 768px) {
    .home__steps {
        grid-template-columns: repeat(3, 1fr);
    }
}
.home__step-number {
    color: var(--acc-strong);
    font-size: 28px;
    font-weight: 700;
    line-height: 1;
}

/* ---- Screenshot ---- */
.home__screenshot {
    display: flex;
    justify-content: center;
}
.home__screenshot-figure {
    max-width: 1100px;
}

/* ---- Footer CTA ---- */
.home__cta-footer {
    text-align: center;
    padding-block: clamp(32px, 5vw, 56px);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 20px;
}
.home__cta-title {
    font-size: clamp(24px, 3.4vw, 36px);
    font-weight: 700;
    color: var(--text);
    margin: 0;
}
</style>
