import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAppToast } from '@/composables/useAppToast'
import { championshipRoundApi } from './championship-round.api'
import type { ClientChampionshipRoundsResponse } from '@skol-arena/shared/types/index'

/** State and actions of a championship's drawn rounds. */
export function useChampionshipRoundService() {
  const toast = useAppToast()
  const { t } = useI18n()

  const data = ref<ClientChampionshipRoundsResponse | null>(null)
  const loading = ref(false)

  async function run(call: () => Promise<ClientChampionshipRoundsResponse>) {
    loading.value = true
    try {
      data.value = await call()
      return data.value
    } catch (err: unknown) {
      const detail = err instanceof Error ? err.message : t('championshipRounds.errors.failed')
      toast.add({ severity: 'error', summary: t('common.error'), detail, life: 6000 })
      throw err
    } finally {
      loading.value = false
    }
  }

  const load = (tournamentId: string) => run(() => championshipRoundApi.list(tournamentId))

  async function generate(tournamentId: string) {
    await run(() => championshipRoundApi.generate(tournamentId))
    toast.add({ severity: 'success', summary: t('championshipRounds.toast.generated'), life: 4000 })
  }

  async function reset(tournamentId: string) {
    await run(() => championshipRoundApi.reset(tournamentId))
    toast.add({ severity: 'success', summary: t('championshipRounds.toast.reset'), life: 4000 })
  }

  return { data, loading, load, generate, reset }
}
