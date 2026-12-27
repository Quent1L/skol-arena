<template>
  <UCard :ui="{ body: 'space-y-4' }">
    <template #header>
      <h2 class="text-lg font-semibold text-highlighted">{{ t('tournamentAdmins.title') }}</h2>
      <p class="mt-1 text-sm text-muted">{{ t('tournamentAdmins.description') }}</p>
    </template>

    <ul class="divide-y divide-default">
      <li v-for="admin in admins" :key="admin.userId" class="flex items-center gap-3 py-2">
        <PlayerAvatar
          :name="admin.displayName"
          :color-key="admin.shortName"
          :player-id="admin.userId"
          size="sm"
          shape="square"
        />
        <span class="min-w-0 flex-1 truncate font-medium text-highlighted">
          {{ admin.displayName }}
        </span>
        <UBadge
          :label="t(`tournamentAdmins.roles.${admin.role}`)"
          :color="admin.role === 'owner' ? 'primary' : 'neutral'"
          variant="subtle"
        />
        <UButton
          v-if="canEdit && admin.role === 'co_admin'"
          icon="i-fa7-solid:user-minus"
          color="error"
          variant="ghost"
          size="sm"
          :aria-label="t('tournamentAdmins.remove', { name: admin.displayName })"
          :disabled="loading"
          @click="confirmRemove(admin)"
        />
      </li>
    </ul>

    <UFormField
      v-if="canEdit"
      :label="t('tournamentAdmins.addLabel')"
      :help="t('tournamentAdmins.addHelp')"
    >
      <div class="flex flex-col gap-2 sm:flex-row">
        <USelectMenu
          v-model="selectedUserId"
          :items="candidates"
          value-key="id"
          label-key="displayName"
          :loading="loadingUsers"
          :placeholder="t('tournamentAdmins.placeholder')"
          class="w-full sm:flex-1"
        >
          <template #empty>{{ t('tournamentAdmins.noCandidate') }}</template>
        </USelectMenu>
        <UButton
          :label="t('tournamentAdmins.add')"
          icon="i-fa7-solid:user-plus"
          class="justify-center"
          :disabled="!selectedUserId"
          :loading="loading"
          @click="handleAdd"
        />
      </div>
    </UFormField>
  </UCard>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TournamentAdmin } from '@skol-arena/shared/types/index'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { useAuth } from '@/composables/useAuth'
import { useConfirmDialog } from '@/composables/useConfirmDialog'
import { useTournamentAdminsService } from '@/composables/tournament/tournament-admins.service'
import { useUserService } from '@/composables/user/user.service'

const props = defineProps<{ tournamentId: string }>()

const { t } = useI18n()
const confirm = useConfirmDialog()
const { appUser, isSuperAdmin } = useAuth()
const { users, loading: loadingUsers, listUsers } = useUserService()
const { admins, loading, loadAdmins, addAdmin, removeAdmin } = useTournamentAdminsService(
  props.tournamentId,
)

const selectedUserId = ref<string>()

/** Same rule as the server: the owner picks the co-admins, who only see the list. */
const canEdit = computed(
  () =>
    isSuperAdmin.value ||
    admins.value.some((a) => a.role === 'owner' && a.userId === appUser.value?.id),
)

const candidates = computed(() =>
  users.value.filter(
    (user) =>
      user.role === 'tournament_admin' && !admins.value.some((admin) => admin.userId === user.id),
  ),
)

async function handleAdd() {
  if (selectedUserId.value && (await addAdmin(selectedUserId.value))) {
    selectedUserId.value = undefined
  }
}

async function confirmRemove(admin: TournamentAdmin) {
  const confirmed = await confirm({
    title: t('tournamentAdmins.removeTitle'),
    message: t('tournamentAdmins.removeConfirm', { name: admin.displayName }),
    confirmLabel: t('common.delete'),
    color: 'error',
  })
  if (confirmed) await removeAdmin(admin.userId)
}

onMounted(async () => {
  await loadAdmins()
  if (canEdit.value) await listUsers()
})
</script>
