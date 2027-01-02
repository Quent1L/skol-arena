import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TournamentAdmin } from '@skol-arena/shared/types/index'
import { useAppToast } from '@/composables/useAppToast'
import { tournamentApi } from './tournament.api'

/** The people who administer one tournament. Every call answers with the fresh list. */
export function useTournamentAdminsService(tournamentId: string) {
  const { t } = useI18n()
  const toast = useAppToast()
  const admins = ref<TournamentAdmin[]>([])
  const loading = ref(false)

  async function run(request: Promise<TournamentAdmin[]>): Promise<boolean> {
    loading.value = true
    try {
      admins.value = await request
      return true
    } catch (err) {
      toast.add({
        severity: 'error',
        summary: t('common.error'),
        detail: err instanceof Error ? err.message : undefined,
        life: 5000,
      })
      return false
    } finally {
      loading.value = false
    }
  }

  return {
    admins,
    loading,
    loadAdmins: () => run(tournamentApi.listAdmins(tournamentId)),
    addAdmin: (userId: string) => run(tournamentApi.addAdmin(tournamentId, userId)),
    removeAdmin: (userId: string) => run(tournamentApi.removeAdmin(tournamentId, userId)),
  }
}
