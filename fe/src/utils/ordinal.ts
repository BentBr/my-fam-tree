/**
 * An ordinal number as it is written in the given language: `42nd` in
 * English, `42.` in German. Used for "42nd birthday" / "42. Geburtstag".
 */
const ENGLISH_SUFFIX: Record<Intl.LDMLPluralRule, string> = {
    zero: 'th',
    one: 'st',
    two: 'nd',
    few: 'rd',
    many: 'th',
    other: 'th',
}

const englishOrdinals = new Intl.PluralRules('en', { type: 'ordinal' })

export function formatOrdinal(n: number, locale: string): string {
    if (locale.toLowerCase().startsWith('de')) return `${String(n)}.`
    return `${String(n)}${ENGLISH_SUFFIX[englishOrdinals.select(n)]}`
}
