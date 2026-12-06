<script setup lang="ts">
/**
 * AppBar menu with the content pages, shown on the public pages only (the
 * AppBar decides when). On wide screens the activator shows its label; on
 * phones (below Vuetify's `md` breakpoint, where the AppBar is crowded) it
 * shrinks to the icon and keeps the same accessible name.
 *
 * The switch is CSS, not `useDisplay()`: the prerender does not know the
 * viewport, so a script-side switch would repaint the button after load.
 *
 * Menu content is not part of the prerendered HTML, which is why the footer
 * and the home page carry the same links as plain anchors.
 */
import { useI18n } from 'vue-i18n'

import ContentLinks from './ContentLinks.vue'

const { t } = useI18n()
</script>

<template>
    <v-menu location="bottom end">
        <template #activator="{ props: activatorProps }">
            <v-btn
                class="content-nav__button"
                variant="text"
                :aria-label="t('content.nav.label')"
                :title="t('content.nav.label')"
                data-testid="content-nav"
                v-bind="activatorProps"
            >
                <v-icon class="content-nav__icon" icon="book-open" data-testid="content-nav-icon" />
                <span class="content-nav__label">{{ t('content.nav.button') }}</span>
                <v-icon class="content-nav__label" icon="chevron-down" size="small" end />
            </v-btn>
        </template>
        <v-card class="content-nav__menu" data-testid="content-nav-menu">
            <nav :aria-label="t('content.nav.label')">
                <ContentLinks testid-prefix="content-nav-link" />
            </nav>
        </v-card>
    </v-menu>
</template>

<style scoped>
.content-nav__menu {
    padding: 16px 20px;
    max-width: min(92vw, 560px);
    font-size: 14.5px;
}
/* 960px is Vuetify's `md` breakpoint (`smAndDown` ends below it). */
.content-nav__icon {
    display: none;
}
@media (max-width: 959.98px) {
    .content-nav__button {
        min-width: 44px;
        padding-inline: 10px;
    }
    .content-nav__icon {
        display: inline-flex;
    }
    .content-nav__label {
        display: none;
    }
}
</style>
