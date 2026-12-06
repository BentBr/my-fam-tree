import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { ref, type Ref } from 'vue'

vi.mock('@/api/hooks/upcoming', () => ({
    useUpcoming: vi.fn(),
}))

vi.mock('vue-router', () => ({
    useRouter: () => ({ push: routerPush }),
}))

import { useUpcoming } from '@/api/hooks/upcoming'
import UpcomingView from '@/views/upcoming/UpcomingView.vue'
import { i18n } from '@/i18n'

const routerPush = vi.fn()

interface QueryState {
    data: { value: unknown }
    isLoading: { value: boolean }
    error: { value: Error | null }
}

const mocked = useUpcoming as unknown as ReturnType<typeof vi.fn>

function stubs() {
    return {
        'v-toolbar': { template: '<div><slot /></div>' },
        'v-toolbar-title': { template: '<div><slot /></div>' },
        'v-spacer': { template: '<div />' },
        // v-btn-toggle accepts v-model + emits 'update:modelValue'; mirror that
        // so the test can observe filter changes via the toggle calls.
        'v-btn-toggle': {
            template: '<div data-testid="upcoming-filter"><slot /></div>',
            props: ['modelValue'],
            emits: ['update:modelValue'],
        },
        'v-btn': {
            template:
                '<button :data-testid="$attrs[\'data-testid\']" @click="$emit(\'click\', $event)"><slot /></button>',
            inheritAttrs: false,
            emits: ['click'],
        },
        'v-skeleton-loader': { template: '<div class="skel" />' },
        'v-alert': {
            template: '<div class="alert" :data-testid="$attrs[\'data-testid\']"><slot /></div>',
            inheritAttrs: false,
        },
        'v-card': { template: '<div><slot /></div>' },
        'v-card-title': { template: '<div><slot /></div>' },
        'v-card-text': { template: '<div><slot /></div>' },
        'v-list': { template: '<ul :data-testid="$attrs[\'data-testid\']"><slot /></ul>', inheritAttrs: false },
        'v-list-item': {
            template:
                '<li :data-testid="$attrs[\'data-testid\']" @click="$emit(\'click\', $event)"><slot /><slot name="append" /></li>',
            inheritAttrs: false,
            emits: ['click'],
        },
        'v-list-item-title': { template: '<div class="title"><slot /></div>' },
        'v-list-item-subtitle': { template: '<div class="sub"><slot /></div>' },
        'v-chip': {
            template: '<span class="chip" :data-testid="$attrs[\'data-testid\']"><slot /></span>',
            inheritAttrs: false,
        },
    }
}

function mountView(state: QueryState) {
    mocked.mockReturnValueOnce(state)
    return mount(UpcomingView, {
        global: {
            plugins: [createPinia(), i18n],
            stubs: stubs(),
        },
    })
}

describe('UpcomingView', () => {
    it('renders rows from the upcoming query', () => {
        const w = mountView({
            data: ref([
                {
                    kind: 'birthday',
                    next_date: '2026-12-01',
                    years: 30,
                    person_id: 'p1',
                    partnership_id: null,
                    label: 'Alice — 30th birthday',
                },
                {
                    kind: 'wedding_anniversary',
                    next_date: '2027-01-15',
                    years: 5,
                    person_id: null,
                    partnership_id: 'pa1',
                    label: 'Alice & Bob — 5th anniversary',
                },
            ]),
            isLoading: ref(false),
            error: ref<Error | null>(null),
        })
        expect(w.find('[data-testid="upcoming-list"]').exists()).toBe(true)
        expect(w.find('[data-testid="upcoming-row-birthday"]').exists()).toBe(true)
        expect(w.find('[data-testid="upcoming-row-wedding_anniversary"]').exists()).toBe(true)
        expect(w.text()).toContain('Alice — 30th birthday')
    })

    const localisedRows = () => ({
        data: ref([
            {
                kind: 'birthday',
                next_date: '2027-01-14',
                years: 42,
                name: 'Lars Krause',
                label: 'Lars Krause — 42nd birthday',
            },
            {
                kind: 'death_anniversary',
                next_date: '2027-03-13',
                years: 7,
                name: 'Hannelore Müller',
                label: 'Hannelore Müller — 7th memorial',
            },
            {
                kind: 'wedding_anniversary',
                next_date: '2027-04-02',
                years: 3,
                name: 'Anna & Klaus',
                label: 'Anna & Klaus — 3rd anniversary',
            },
            {
                kind: 'wedding_anniversary',
                next_date: '2027-05-02',
                years: 21,
                name: '',
                label: 'Partnership — 21st anniversary',
            },
        ]),
        isLoading: ref(false),
        error: ref<Error | null>(null),
    })
    const titles = (w: ReturnType<typeof mountView>) => w.findAll('.title').map((el) => el.text())

    it("writes the row labels in German for a German user, not the API's English line", () => {
        i18n.global.locale.value = 'de'
        try {
            expect(titles(mountView(localisedRows()))).toEqual([
                'Lars Krause — 42. Geburtstag',
                'Hannelore Müller — 7. Gedenktag',
                'Anna & Klaus — 3. Jahrestag',
                'Partnerschaft — 21. Jahrestag',
            ])
        } finally {
            i18n.global.locale.value = 'en'
        }
    })

    it('writes the row labels with English ordinals for an English user', () => {
        expect(titles(mountView(localisedRows()))).toEqual([
            'Lars Krause — 42nd birthday',
            'Hannelore Müller — 7th memorial',
            'Anna & Klaus — 3rd anniversary',
            'Partnership — 21st anniversary',
        ])
    })

    it('keeps the API label for a kind it has no translation for', () => {
        i18n.global.locale.value = 'de'
        try {
            const w = mountView({
                data: ref([
                    { kind: 'name_day', next_date: '2027-01-14', years: 1, name: 'Anna', label: 'Anna — name day' },
                ]),
                isLoading: ref(false),
                error: ref<Error | null>(null),
            })
            expect(titles(w)).toEqual(['Anna — name day'])
        } finally {
            i18n.global.locale.value = 'en'
        }
    })

    it('labels the anniversary filter in English on the English page', () => {
        const w = mountView({ data: ref([]), isLoading: ref(false), error: ref<Error | null>(null) })
        expect(w.get('[data-testid="upcoming-filter-anniversary"]').text()).toBe('Anniversary')
    })

    it('renders the empty state when the query returns no rows', () => {
        const w = mountView({
            data: ref([]),
            isLoading: ref(false),
            error: ref<Error | null>(null),
        })
        expect(w.find('[data-testid="upcoming-empty"]').exists()).toBe(true)
    })

    it('renders the error state when the query errors', () => {
        const w = mountView({
            data: ref<unknown>(undefined),
            isLoading: ref(false),
            error: ref(new Error('boom')),
        })
        expect(w.find('[data-testid="upcoming-error"]').exists()).toBe(true)
    })

    it('toggling birthday once enters filter=birthday; clicking again reverts to all', async () => {
        // Capture the filter ref the view passes into useUpcoming so the
        // test can observe its value across toggle interactions. The
        // mock returns an empty-data state on every invocation so the
        // list renders the empty card rather than the row template
        // (formatDate would throw on placeholder rows).
        let capturedFilter: { value: string } | null = null
        mocked.mockImplementation((filterRef: { value: string }) => {
            capturedFilter = filterRef
            return { data: ref([]), isLoading: ref(false), error: ref<Error | null>(null) }
        })

        const w = mount(UpcomingView, {
            global: { plugins: [createPinia(), i18n], stubs: stubs() },
        })

        // Initial: filter ref starts at 'all'.
        expect(capturedFilter).not.toBeNull()
        expect((capturedFilter as unknown as Ref<string>).value).toBe('all')

        // First click on Birthday ⇒ filter becomes 'birthday'.
        await w.find('[data-testid="upcoming-filter-birthday"]').trigger('click')
        expect((capturedFilter as unknown as Ref<string>).value).toBe('birthday')

        // Second click on Birthday ⇒ filter reverts to 'all'.
        await w.find('[data-testid="upcoming-filter-birthday"]').trigger('click')
        expect((capturedFilter as unknown as Ref<string>).value).toBe('all')

        // Click on Anniversary ⇒ filter becomes 'anniversary'.
        await w.find('[data-testid="upcoming-filter-anniversary"]').trigger('click')
        expect((capturedFilter as unknown as Ref<string>).value).toBe('anniversary')
    })
})
