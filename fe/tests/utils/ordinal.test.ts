import { describe, expect, it } from 'vitest'

import { formatOrdinal } from '@/utils/ordinal'

describe('formatOrdinal', () => {
    it.each([
        [1, '1st'],
        [2, '2nd'],
        [3, '3rd'],
        [4, '4th'],
        [11, '11th'],
        [12, '12th'],
        [13, '13th'],
        [21, '21st'],
        [42, '42nd'],
        [103, '103rd'],
        [112, '112th'],
    ])('writes %i as %s in English', (n, expected) => {
        expect(formatOrdinal(n, 'en')).toBe(expected)
    })

    it('writes a number and a full stop in German', () => {
        expect(formatOrdinal(42, 'de')).toBe('42.')
        expect(formatOrdinal(1, 'de-DE')).toBe('1.')
    })

    it('falls back to the English form for other locales', () => {
        expect(formatOrdinal(2, 'fr')).toBe('2nd')
    })
})
