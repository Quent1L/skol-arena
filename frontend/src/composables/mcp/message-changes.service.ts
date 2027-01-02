import { ref } from 'vue'
import type { ClientRuleChange, CreateRuleData } from '@skol-arena/shared/types/index'
import { restoreDateValues } from '@/components/rules/condition-tree'
import { mcpApi } from './mcp.api'
import { useAttempt } from './useAttempt'

/** Date condition values, as stored: see `restoreDateValues`. */
const withStoredDates = (rule: CreateRuleData): CreateRuleData => ({
  ...rule,
  conditions: restoreDateValues(rule.conditions),
})

/** Messages an AI wrote without a proposal, and how to undo them. */
export function useMessageChangesService() {
  const changes = ref<ClientRuleChange[]>([])
  const { loading, error, attempt } = useAttempt()

  async function read() {
    changes.value = (await mcpApi.listMessageChanges()).map((change) => ({
      ...change,
      before: change.before && withStoredDates(change.before),
      after: withStoredDates(change.after),
    }))
  }

  const restore = (id: string) =>
    attempt(async () => {
      await mcpApi.restoreMessageChange(id)
      await read()
    })

  return { changes, loading, error, load: () => attempt(read), restore }
}
