<template>
  <div class="min-h-screen main-app">
    <NotificationsInit>
      <AppHeader v-if="route.name !== 'offline'" />
      <BreadcrumbMenu v-if="route.name !== 'offline' && !isMobile && !route.meta.hideBreadcrumb" />
      <RouterView v-slot="{ Component }">
        <!-- A title morph (utils/title-morph.ts) crossfades the pages itself. -->
        <Transition name="fade" mode="out-in" appear :css="!titleMorphActive && !expectedReveal">
          <!-- The tournament page survives a visit to a match or a player, the home list
               a visit to a tournament: coming back costs no reload on a mobile connection,
               and the card a tournament was opened from is there to return to. -->
          <KeepAlive :include="['TournamentsView', 'TournamentDetailView']" :max="2">
            <component :is="Component" :key="routeKey" />
          </KeepAlive>
        </Transition>
      </RouterView>
      <PwaInstallBanner />
      <UpdateNotice />
      <AnnouncementPopup v-if="isAuthenticated" />
      <VotePrompt v-if="isAuthenticated" />
    </NotificationsInit>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { useTitle } from '@vueuse/core'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const route = useRoute()

const pageTitle = computed(() =>
  route.meta.title
    ? t('appWrapper.pageTitle', { title: route.meta.title })
    : t('appWrapper.appTitle'),
)
useTitle(pageTitle)

// Use the parent (first matched) route's resolved path as the component key.
// This prevents remounting the parent component when only a child route (e.g. a tab) changes.
// For leaf routes (no children), falls back to route.path for the usual per-page remount behaviour.
const routeKey = computed(() => {
  const { matched, params, path } = route
  if (matched.length <= 1) return path
  const parentPath = matched[0].path
  return parentPath.replace(/:([^/]+)/g, (_, p) => (params[p] as string) ?? '')
})
import AppHeader from '@/components/AppHeader.vue'
import BreadcrumbMenu from '@/components/BreadcrumbMenu.vue'
import NotificationsInit from '@/components/NotificationsInit.vue'
import AnnouncementPopup from '@/components/announcement/AnnouncementPopup.vue'
import VotePrompt from '@/components/votes/VotePrompt.vue'
import { useAuth } from '@/composables/useAuth'
import PwaInstallBanner from '@/components/PwaInstallBanner.vue'
import { useViewport } from '@/composables/useViewport'
import { titleMorphActive } from '@/utils/title-morph'
// The reveal card covers the page swap after a ranked save: no fade to wait out.
import { expectedReveal } from '@/composables/ranked/match-save-reveal'

const { isMobile } = useViewport()
const { isAuthenticated } = useAuth()
</script>

<style>
/* Transitions de base */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94);
  will-change: opacity;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* Vertical slide transition (upward) */
.slide-up-enter-active,
.slide-up-leave-active {
  transition: all 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}

.slide-up-enter-from {
  transform: translateY(100%);
  opacity: 0;
}

.slide-up-leave-to {
  transform: translateY(-100%);
  opacity: 0;
}

/* Positioning to avoid layout issues */
.slide-up-enter-active,
.slide-up-leave-active {
  position: absolute;
  width: 100%;
  top: 0;
  left: 0;
  min-height: 100vh;
}

/* Container to avoid positioning issues */
#app {
  position: relative;
  overflow-x: clip; /* clip (not hidden) avoids creating a scroll container, which would break position:sticky */
}

/* Performance improvement */
.slide-up-enter-active,
.slide-up-leave-active {
  will-change: transform, opacity;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

/* Responsive: reduce animations on mobile for better performance */
@media (max-width: 768px) {
  .slide-up-enter-active,
  .slide-up-leave-active {
    transition-duration: 0.3s;
  }
}

/* Reduce animations if the user prefers less motion */
@media (prefers-reduced-motion: reduce) {
  .slide-up-enter-active,
  .slide-up-leave-active {
    transition-duration: 0.1s;
    transform: none !important;
  }
}
</style>
