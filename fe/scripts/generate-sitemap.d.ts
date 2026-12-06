export interface SitemapPage {
    suffix: string
    lastmod: string
}
export const pages: SitemapPage[]
/** Artifacts by filename; a name that was not generated is `undefined`. */
export function buildSitemapArtifacts(sitePages?: SitemapPage[]): Partial<Record<string, string>>
export function sitemapContentType(filename: string): string
