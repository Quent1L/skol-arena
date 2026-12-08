<template>
  <div class="not-found-view min-h-screen p-6 flex items-center justify-center px-4 relative z-20">
    <div class="max-w-md w-full text-center relative z-30">
      <div class="space-y-8">
        <!-- Error icon -->
        <div class="flex justify-center">
          <i class="fa fa-compass text-4xl text-muted" aria-hidden="true"></i>
        </div>

        <!-- Main content -->
        <div class="space-y-4">
          <h1 class="font-headline text-6xl font-semibold tabular-nums text-white">404</h1>

          <h2 class="text-xl font-medium text-highlighted">
            {{ t('notFoundView.title') }}
          </h2>

          <p class="text-muted leading-relaxed">
            {{ t('notFoundView.description') }}
          </p>
        </div>

        <!-- Actions -->
        <div class="space-y-4">
          <div class="flex flex-col sm:flex-row gap-3 justify-center">
            <UButton
              :label="t('notFoundView.goHome')"
              icon="i-fa7-solid:house"
              size="lg"
              class="flex-1 sm:flex-none justify-center"
              @click="goHome"
            />

            <UButton
              :label="t('notFoundView.goBack')"
              icon="i-fa7-solid:arrow-left"
              color="neutral"
              variant="subtle"
              size="lg"
              class="flex-1 sm:flex-none justify-center"
              @click="goBack"
            />
          </div>

          <!-- Quick links for logged-in users -->
          <div v-if="isAuthenticated" class="pt-4 border-t border-gray-200 dark:border-gray-700">
            <p class="text-sm text-gray-500 dark:text-gray-400 mb-3">
              {{ t('notFoundView.quickLinks') }}
            </p>
            <div class="flex flex-wrap gap-2 justify-center">
              <UButton
                :label="t('notFoundView.tournaments')"
                variant="ghost"
                size="sm"
                @click="router.push('/')"
              />
              <UButton
                v-if="canManageTournaments"
                :label="t('notFoundView.administration')"
                variant="ghost"
                size="sm"
                @click="router.push('/admin/tournaments')"
              />
            </div>
          </div>
        </div>

        <!-- Message for logged-out users -->
        <div v-if="!isAuthenticated" class="pt-6 border-t border-gray-200 dark:border-gray-700">
          <p class="text-sm text-gray-500 dark:text-gray-400 mb-3">
            {{ t('notFoundView.notLoggedIn') }}
          </p>
          <div class="flex gap-2 justify-center">
            <UButton
              :label="t('notFoundView.login')"
              variant="ghost"
              size="sm"
              @click="router.push('/login')"
            />
            <UButton
              :label="t('notFoundView.register')"
              variant="ghost"
              size="sm"
              @click="router.push('/register')"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuth } from '@/composables/useAuth'

const { t } = useI18n()
const router = useRouter()
const { isAuthenticated, isSuperAdmin } = useAuth()

// Permissions
const canManageTournaments = computed(() => {
  return isAuthenticated.value && isSuperAdmin.value
})

// Actions
function goHome() {
  if (isAuthenticated.value) {
    router.push('/')
  } else {
    router.push('/public')
  }
}

function goBack() {
  // Check if there is history
  if (globalThis.history.length > 1) {
    router.back()
  } else {
    goHome()
  }
}
</script>

<style scoped>
/* Ensure clickability of interactive elements */
.not-found-view {
  pointer-events: auto;
}

.not-found-view button,
.not-found-view .p-button {
  pointer-events: auto;
  position: relative;
  z-index: 100;
}

/* Dark mode style */
.dark .not-found-view {
  color: white;
}

/* Responsive adjustments */
@media (max-width: 640px) {
  .not-found-view h1 {
    font-size: 4rem;
  }
}
</style>
