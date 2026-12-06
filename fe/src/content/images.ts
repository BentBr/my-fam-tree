/**
 * The screenshots shown inside the content pages.
 *
 * `pnpm generate:images` (`scripts/generate-images.js`) turns each source
 * PNG in the repo-root `assets/` into thumbnails (`<name>-480.webp`,
 * `<name>-720.webp`, never wider than the source) and a full-size
 * `<name>-full.webp`. A page shows the thumbnail and links the full image.
 *
 * `width` / `height` are the size of the full image; the `<img>` carries
 * them so the page does not jump while the image loads. A page's copy
 * refers to an image by its key here (`sections[].images[].id` in
 * `i18n/<locale>/content.json`).
 */
import auditLog480 from '@/assets/content/audit-log-480.webp'
import auditLog720 from '@/assets/content/audit-log-720.webp'
import auditLogFull from '@/assets/content/audit-log-full.webp'
import compare480 from '@/assets/content/compare-480.webp'
import compare720 from '@/assets/content/compare-720.webp'
import compareFull from '@/assets/content/compare-full.webp'
import lineage480 from '@/assets/content/lineage-480.webp'
import lineage720 from '@/assets/content/lineage-720.webp'
import lineageFull from '@/assets/content/lineage-full.webp'
import treeAngular480 from '@/assets/content/tree-angular-480.webp'
import treeAngular720 from '@/assets/content/tree-angular-720.webp'
import treeAngularFull from '@/assets/content/tree-angular-full.webp'
import treeCurved480 from '@/assets/content/tree-curved-480.webp'
import treeCurved720 from '@/assets/content/tree-curved-720.webp'
import treeCurvedFull from '@/assets/content/tree-curved-full.webp'
import upcoming480 from '@/assets/content/upcoming-480.webp'
import upcomingFull from '@/assets/content/upcoming-full.webp'

export interface ContentImage {
    /** The full-size image, linked from the thumbnail. */
    full: string
    /** Pixel size of the full image. */
    width: number
    height: number
    /** Smaller renditions, narrowest first. */
    thumbnails: readonly { src: string; width: number }[]
}

export const CONTENT_IMAGES = {
    treeAngular: {
        full: treeAngularFull,
        width: 1251,
        height: 581,
        thumbnails: [
            { src: treeAngular480, width: 480 },
            { src: treeAngular720, width: 720 },
        ],
    },
    treeCurved: {
        full: treeCurvedFull,
        width: 1255,
        height: 570,
        thumbnails: [
            { src: treeCurved480, width: 480 },
            { src: treeCurved720, width: 720 },
        ],
    },
    lineage: {
        full: lineageFull,
        width: 1142,
        height: 568,
        thumbnails: [
            { src: lineage480, width: 480 },
            { src: lineage720, width: 720 },
        ],
    },
    compare: {
        full: compareFull,
        width: 1132,
        height: 673,
        thumbnails: [
            { src: compare480, width: 480 },
            { src: compare720, width: 720 },
        ],
    },
    upcoming: {
        full: upcomingFull,
        width: 558,
        height: 698,
        thumbnails: [{ src: upcoming480, width: 480 }],
    },
    auditLog: {
        full: auditLogFull,
        width: 884,
        height: 375,
        thumbnails: [
            { src: auditLog480, width: 480 },
            { src: auditLog720, width: 720 },
        ],
    },
} as const satisfies Record<string, ContentImage>

export type ContentImageId = keyof typeof CONTENT_IMAGES

export function isContentImageId(value: string): value is ContentImageId {
    return Object.hasOwn(CONTENT_IMAGES, value)
}

/** `srcset` of an image: every thumbnail plus the full image, by width. */
export function contentImageSrcset(image: ContentImage): string {
    return [...image.thumbnails, { src: image.full, width: image.width }]
        .map((entry) => `${entry.src} ${String(entry.width)}w`)
        .join(', ')
}
