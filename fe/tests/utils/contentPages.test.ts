import { afterEach, describe, expect, it, vi } from 'vitest'

import {
    ALL_CONTENT_PAGES,
    contentPageByRouteName,
    contentPages,
    contentPagesEnabled,
    contentRouteName,
    groupContentPages,
    readContentSections,
} from '@/utils/contentPages'

const identity = (message: unknown): string => (typeof message === 'string' ? message : '')

describe('contentPagesEnabled', () => {
    afterEach(() => {
        vi.unstubAllEnvs()
    })

    it('is on when the variable is not set', () => {
        vi.stubEnv('VITE_CONTENT_PAGES', undefined)
        expect(contentPagesEnabled()).toBe(true)
        expect(contentPages()).toHaveLength(ALL_CONTENT_PAGES.length)
    })

    it('is off only for the literal string false', () => {
        vi.stubEnv('VITE_CONTENT_PAGES', 'false')
        expect(contentPagesEnabled()).toBe(false)
        expect(contentPages()).toEqual([])
    })

    it.each(['true', '0', 'no', 'FALSE', ''])('stays on for %j', (value) => {
        vi.stubEnv('VITE_CONTENT_PAGES', value)
        expect(contentPagesEnabled()).toBe(true)
    })
})

describe('registry helpers', () => {
    it('finds a page by its route name and nothing for other routes', () => {
        expect(contentRouteName('kinshipTerms')).toBe('content-kinshipTerms')
        expect(contentPageByRouteName('content-kinshipTerms')?.slug).toBe('guides/kinship-terms')
        expect(contentPageByRouteName('home')).toBeUndefined()
        expect(contentPageByRouteName('content-nope')).toBeUndefined()
    })

    it('groups pages in the fixed group order and leaves empty groups out', () => {
        const groups = groupContentPages(ALL_CONTENT_PAGES)
        expect(groups.map((g) => g.group)).toEqual(['features', 'guides', 'about'])
        expect(groups.flatMap((g) => g.pages)).toHaveLength(ALL_CONTENT_PAGES.length)
        const guidesOnly = ALL_CONTENT_PAGES.filter((p) => p.group === 'guides')
        expect(groupContentPages(guidesOnly).map((g) => g.group)).toEqual(['guides'])
        expect(groupContentPages([])).toEqual([])
    })
})

describe('readContentSections', () => {
    it('reads paragraphs, a bullet list and numbered steps', () => {
        const sections = readContentSections(
            [
                { heading: 'A', paragraphs: ['one', 'two'], list: ['x', 'y'] },
                { heading: 'B', steps: ['first', 'second'] },
            ],
            identity,
        )
        expect(sections).toEqual([
            { heading: 'A', paragraphs: ['one', 'two'], list: ['x', 'y'], ordered: false },
            { heading: 'B', paragraphs: [], list: ['first', 'second'], ordered: true },
        ])
    })

    it('drops entries that are not sections instead of throwing', () => {
        const sections = readContentSections(
            [null, 'text', { paragraphs: ['no heading'] }, { heading: 'ok', paragraphs: 'not a list' }],
            identity,
        )
        expect(sections).toEqual([{ heading: 'ok', paragraphs: [], list: [], ordered: false }])
        expect(readContentSections(undefined, identity)).toEqual([])
        expect(readContentSections({ heading: 'x' }, identity)).toEqual([])
    })

    it('runs every message through the resolver and skips empty results', () => {
        const resolve = (message: unknown): string => (message === 'skip' ? '' : `<${String(message)}>`)
        const [section] = readContentSections([{ heading: 'h', paragraphs: ['p', 'skip'] }], resolve)
        expect(section).toEqual({ heading: '<h>', paragraphs: ['<p>'], list: [], ordered: false })
    })
})
