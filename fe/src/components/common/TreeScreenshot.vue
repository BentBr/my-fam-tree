<script setup lang="ts">
/**
 * Screenshot of the tree view, in both themes.
 *
 * The variants are emitted by `pnpm generate:images` (from
 * `assets/example-{light,dark}.png` into
 * `src/assets/brand/tree-example-{light,dark}-{960,1280}.webp`). BOTH are
 * rendered and CSS shows the one matching `<html data-theme>`: the public
 * pages are prerendered once for every visitor, so the markup must not
 * depend on the theme (a JS switch would flash the light screenshot on a
 * dark page and mismatch on hydration). The hidden image is `display: none`
 * and lazy, so it is not downloaded.
 */
import treeExampleDark960 from '@/assets/brand/tree-example-dark-960.webp'
import treeExampleDark1280 from '@/assets/brand/tree-example-dark-1280.webp'
import treeExampleLight960 from '@/assets/brand/tree-example-light-960.webp'
import treeExampleLight1280 from '@/assets/brand/tree-example-light-1280.webp'

const props = withDefaults(
    defineProps<{
        alt: string
        caption: string
        /** `data-testid` prefix; the images get `<prefix>-light` / `<prefix>-dark`. */
        testidPrefix: string
        /** `sizes` attribute: the rendered width of the figure. */
        sizes?: string
    }>(),
    { sizes: '(max-width: 768px) 100vw, 1100px' },
)

const variants = [
    { theme: 'light', src: treeExampleLight960, srcset: `${treeExampleLight960} 960w, ${treeExampleLight1280} 1280w` },
    { theme: 'dark', src: treeExampleDark960, srcset: `${treeExampleDark960} 960w, ${treeExampleDark1280} 1280w` },
] as const
</script>

<template>
    <figure class="tree-screenshot">
        <img
            v-for="variant in variants"
            :key="variant.theme"
            :class="`tree-screenshot__img--${variant.theme}`"
            :data-testid="`${props.testidPrefix}-${variant.theme}`"
            :src="variant.src"
            :srcset="variant.srcset"
            :sizes="props.sizes"
            width="1245"
            height="732"
            loading="lazy"
            decoding="async"
            :alt="props.alt"
        />
        <figcaption class="tree-screenshot__caption">{{ props.caption }}</figcaption>
    </figure>
</template>

<style scoped>
.tree-screenshot {
    margin: 0;
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
}
.tree-screenshot img {
    width: 100%;
    height: auto;
    border-radius: var(--r-lg);
    border: 1px solid var(--border);
    box-shadow: var(--shadow-lg);
    display: block;
}
/* One screenshot per theme; `<html data-theme>` picks the visible one. */
.tree-screenshot .tree-screenshot__img--dark,
[data-theme='dark'] .tree-screenshot .tree-screenshot__img--light {
    display: none;
}
[data-theme='dark'] .tree-screenshot .tree-screenshot__img--dark {
    display: block;
}
.tree-screenshot__caption {
    color: var(--text-3);
    font-size: 13px;
    text-align: center;
    max-width: 58ch;
}
</style>
