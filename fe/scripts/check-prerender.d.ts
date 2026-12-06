export interface PrerenderedPage {
    route: string
    file: string
    locale: 'en' | 'de'
    kind: 'home' | 'legal'
}
export interface FileProblems {
    file: string
    problems: string[]
}
export const SHELL_TITLE: string
export function expectedPages(): PrerenderedPage[]
export function checkPage(html: string, page: PrerenderedPage, baseUrl: string): string[]
export function checkShell(html: string): string[]
export function checkRobots(text: string): string[]
export function checkDist(distDir: string, baseUrl: string): Promise<FileProblems[]>
