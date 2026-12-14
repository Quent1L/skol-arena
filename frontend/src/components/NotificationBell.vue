<script setup lang="ts">
import { useNotificationService } from '@/composables/notification/notification.service'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const { unreadCount } = useNotificationService()
</script>

<template>
  <!-- A plain trigger: NotificationDropdown decides between the popover and the page. -->
  <UButton
    :aria-label="t('notificationBell.ariaLabel')"
    color="neutral"
    variant="ghost"
    class="size-11 justify-center border border-outline-variant bg-surface-container-low p-0 hover:bg-surface-container"
  >
    <UChip
      :show="unreadCount > 0"
      :text="unreadCount"
      color="primary"
      size="3xl"
      :ui="{ base: 'text-[10px] font-bold px-1' }"
    >
      <span class="fa fa-bell text-highlighted" style="font-size: 1.1rem" />
    </UChip>
  </UButton>
</template>
