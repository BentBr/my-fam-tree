<script setup lang="ts">
/**
 * A screenshot inside a content page: a thumbnail that links the full-size
 * image, with a caption.
 *
 * The browser picks the rendition from `srcset` (480 / 720 wide thumbnails,
 * then the full image for dense screens), so a phone does not download the
 * full screenshot. The link is a plain anchor to the full image: it works
 * without script and in the prerendered page. `width` / `height` reserve
 * the space before the image loads.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { CONTENT_IMAGES, contentImageSrcset } from '@/content/images'
import type { ContentImage, ContentImageId } from '@/content/images'

const props = defineProps<{
    imageId: ContentImageId
    alt: string
    caption: string
    /** `sizes` attribute: the rendered width of the thumbnail. */
    sizes: string
}>()

const { t } = useI18n()

const image = computed<ContentImage>(() => CONTENT_IMAGES[props.imageId])
// The widest thumbnail is the fallback `src`; an image with none shows the full one.
const fallback = computed(() => image.value.thumbnails.at(-1)?.src ?? image.value.full)
</script>

<template>
    <figure
        class="content-figure"
        :style="{ maxWidth: `${String(image.width)}px` }"
        :data-testid="`content-figure-${props.imageId}`"
    >
        <a
            class="content-figure__link"
            :href="image.full"
            target="_blank"
            rel="noopener"
            :title="t('content.figure.enlarge')"
        >
            <img
                :src="fallback"
                :srcset="contentImageSrcset(image)"
                :sizes="props.sizes"
                :width="image.width"
                :height="image.height"
                loading="lazy"
                decoding="async"
                :alt="props.alt"
            />
        </a>
        <figcaption v-if="props.caption !== ''" class="content-figure__caption">{{ props.caption }}</figcaption>
    </figure>
</template>

<style scoped>
/* Never wider than the full image (inline max-width), so a narrow
   screenshot is not blown up to the column width. */
.content-figure {
    margin: 0 auto;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 8px;
}
.content-figure__link {
    display: block;
    border-radius: var(--r-md);
    cursor: zoom-in;
}
.content-figure__link:focus-visible {
    outline: 2px solid var(--acc-strong);
    outline-offset: 3px;
}
.content-figure img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: var(--r-md);
    border: 1px solid var(--border);
    box-shadow: var(--shadow-md);
}
.content-figure__caption {
    color: var(--text-3);
    font-size: 13px;
    line-height: 1.45;
    text-align: center;
}
</style>
