export interface RegistryPage {
    slug: string
    key: string
    group: string
    lastmod: string
}
/** The build environment, as far as the flag is concerned. */
export type FlagEnv = Partial<Record<string, string>>
export function contentPagesEnabled(env?: FlagEnv): boolean
export function readContentPages(): RegistryPage[]
export function enabledContentPages(env?: FlagEnv): RegistryPage[]
