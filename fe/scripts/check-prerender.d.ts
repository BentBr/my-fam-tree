import type { FlagEnv } from './content-pages.js'

export interface PrerenderedPage {
    route: string
    file: string
    locale: 'en' | 'de'
    kind: 'home' | 'legal' | 'content'
}
export interface FileProblems {
    file: string
    problems: string[]
}
export const SHELL_TITLE: string
export function expectedPages(env?: FlagEnv): PrerenderedPage[]
export function checkPage(html: string, page: PrerenderedPage, baseUrl: string): string[]
export function checkShell(html: string, locale?: 'en' | 'de'): string[]
export function checkManifest(text: string): string[]
export function checkRobots(text: string): string[]
export function checkDist(distDir: string, baseUrl: string, env?: FlagEnv): Promise<FileProblems[]>
