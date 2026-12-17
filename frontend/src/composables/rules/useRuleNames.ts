import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { disciplineApi } from '@/composables/discipline/discipline.api'
import { organizationApi } from '@/composables/organization/organization.api'
import { outcomeReasonApi } from '@/composables/outcome-reason.api'
import { outcomeTypeApi } from '@/composables/outcome-type.api'
import { userApi } from '@/composables/user/user.api'
import { useRulesService } from './rules.service'

/** A list that fails to load leaves its ids unnamed, it does not hide the rules. */
const orNone = <T>(list: Promise<T[]>): Promise<T[]> => list.catch(() => [])

/** Turns what a stored condition holds (ids, minutes, day numbers) into words. */
export function useRuleNames() {
  const { t } = useI18n()
  const { catalog, loadCatalog } = useRulesService()
  /** Every entity a condition may point at: ids are UUIDs, so one map holds them all. */
  const names = ref(new Map<string, string>())

  async function load() {
    const [users, disciplines, sites, types, reasons] = await Promise.all([
      orNone(userApi.list()),
      orNone(disciplineApi.list()),
      orNone(organizationApi.list()),
      orNone(outcomeTypeApi.list()),
      orNone(outcomeReasonApi.list()),
      loadCatalog('match_submitted'),
    ])
    names.value = new Map([
      ...users.map((u) => [u.id, u.displayName] as const),
      ...[...disciplines, ...sites, ...types, ...reasons].map((e) => [e.id, e.name] as const),
    ])
  }

  const facts = computed(() => new Map(catalog.value.map((f) => [f.key, f])))

  const factLabel = (key: string) => facts.value.get(key)?.label ?? key
  const nameOf = (id: string) => names.value.get(id) ?? t('ruleDetails.unknown')

  function valueLabel(factKey: string, value: unknown): string {
    if (Array.isArray(value)) return value.map((v) => valueLabel(factKey, v)).join(', ')
    if (typeof value === 'boolean') return t(value ? 'common.yes' : 'common.no')
    const ref = facts.value.get(factKey)?.ref
    if (ref === 'weekday') return t(`ruleDetails.weekdays.${value}`)
    if (ref === 'time' && typeof value === 'number') {
      return [Math.floor(value / 60), value % 60].map((n) => String(n).padStart(2, '0')).join(':')
    }
    return ref ? nameOf(String(value)) : String(value)
  }

  return { load, factLabel, nameOf, valueLabel }
}

export type RuleNames = ReturnType<typeof useRuleNames>
