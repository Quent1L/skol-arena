<template>
  <UModal v-model:open="open" :title="t('mcp.token.create')" @after:leave="reset">
    <template #body>
      <div v-if="token" class="flex flex-col gap-4">
        <UAlert
          color="warning"
          variant="subtle"
          icon="i-fa7-solid:triangle-exclamation"
          :description="t('mcp.token.once')"
        />
        <CopyField :label="t('mcp.token.value')" :value="token" />
        <CopyField :label="t('mcp.token.claudeCode')" :value="command" />
      </div>
      <UForm
        v-else
        :schema="createMcpTokenSchema"
        :state="state"
        class="flex flex-col gap-4"
        @submit="submit"
      >
        <UFormField name="name" :label="t('mcp.token.name')" :help="t('mcp.token.nameHint')">
          <UInput v-model="state.name" size="xl" class="w-full" maxlength="100" />
        </UFormField>
        <UFormField name="scopes" :label="t('mcp.token.scopes')">
          <UCheckboxGroup v-model="state.scopes" :items="scopeItems" />
        </UFormField>
        <UFormField name="expiresInDays" :label="t('mcp.token.days')">
          <UInputNumber
            v-model="state.expiresInDays"
            :min="1"
            :max="MAX_TOKEN_DAYS"
            size="xl"
            class="w-full"
          />
        </UFormField>
        <UAlert v-if="error" color="error" variant="subtle" :description="error" />
        <div class="flex justify-end">
          <UButton
            type="submit"
            :label="t('mcp.token.create')"
            icon="i-fa7-solid:key"
            :loading="loading"
          />
        </div>
      </UForm>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  createMcpTokenSchema,
  DEFAULT_TOKEN_DAYS,
  MAX_TOKEN_DAYS,
  type CreateMcpTokenData,
  type McpPermission,
} from '@skol-arena/shared/types/index'
import CopyField from '@/components/ui/CopyField.vue'

const props = defineProps<{
  /** What the user may grant at all. */
  allowed: McpPermission[]
  url: string
  loading: boolean
  error: string | null
  create: (data: CreateMcpTokenData) => Promise<string | null>
}>()
const open = defineModel<boolean>('open', { required: true })
const { t } = useI18n()

const initial = () => ({
  name: '',
  scopes: [...props.allowed],
  expiresInDays: DEFAULT_TOKEN_DAYS,
})
const state = reactive(initial())
const token = ref<string | null>(null)

const scopeItems = computed(() =>
  props.allowed.map((value) => ({ value, label: t(`mcp.permissions.${value}.label`) })),
)
const command = computed(
  () =>
    `claude mcp add --transport http skol ${props.url} --header "Authorization: Bearer ${token.value}"`,
)

async function submit() {
  token.value = await props.create({ ...state })
}

/** The token is gone for good once the dialog closes. */
function reset() {
  token.value = null
  Object.assign(state, initial())
}
</script>
