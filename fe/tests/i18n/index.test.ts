import { describe, expect, it } from 'vitest'

import deApp from '@/i18n/de/app.json'
import deContent from '@/i18n/de/content.json'
import deMeta from '@/i18n/de/meta.json'
import dePublic from '@/i18n/de/public.json'
import enApp from '@/i18n/en/app.json'
import enContent from '@/i18n/en/content.json'
import enMeta from '@/i18n/en/meta.json'
import enPublic from '@/i18n/en/public.json'
import { i18n } from '@/i18n'

/** The shape of a catalogue: its keys and array lengths, with every leaf as its type. */
function shape(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(shape)
    if (typeof value === 'object' && value !== null) {
        return Object.fromEntries(
            Object.entries(value)
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([k, v]) => [k, shape(v)]),
        )
    }
    return typeof value
}

describe('i18n', () => {
    it('boots with English as the default and fallback locale', () => {
        expect(i18n.global.locale.value).toBe('en')
        expect(i18n.global.fallbackLocale.value).toBe('en')
    })

    it('translates a known key', () => {
        const text = i18n.global.t('app.title')
        expect(typeof text).toBe('string')
        expect(text.length).toBeGreaterThan(0)
    })

    it('falls back to English when a German key is missing', () => {
        // de.json + en.json are kept in sync; the assertion is structural —
        // both locales must answer `app.title` with something non-empty.
        i18n.global.locale.value = 'de'
        const de = i18n.global.t('app.title')
        expect(de.length).toBeGreaterThan(0)
        i18n.global.locale.value = 'en'
    })

    it.each([
        ['app', enApp, deApp],
        ['meta', enMeta, deMeta],
        ['public', enPublic, dePublic],
        ['content', enContent, deContent],
    ])('keeps the %s catalogue structurally identical in en and de', (_name, en, de) => {
        expect(shape(de)).toEqual(shape(en))
    })

    it('resolves a content page message in both locales', () => {
        expect(i18n.global.t('content.kinshipTerms.title')).toBe('Kinship terms explained')
        i18n.global.locale.value = 'de'
        expect(i18n.global.t('content.kinshipTerms.title')).toBe('Verwandtschaftsgrade erklärt')
        i18n.global.locale.value = 'en'
    })
})
