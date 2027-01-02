import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

/** Runs calls one screen makes, their failure told through `error`. */
export function useAttempt() {
  const { t } = useI18n()
  const loading = ref(false)
  const error = ref<string | null>(null)

  /** Whether the call went through. */
  async function attempt(call: () => Promise<void>): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      await call()
      return true
    } catch (err) {
      error.value = err instanceof Error ? err.message : t('common.error')
      return false
    } finally {
      loading.value = false
    }
  }

  return { loading, error, attempt }
}
