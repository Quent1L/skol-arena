<template>
  <div class="flex items-center gap-4">
    <PlayerAvatar :name="name" :color-key="colorKey" :player-id="userId" size="xl" shape="square" />

    <div class="flex flex-col gap-2 min-w-0">
      <div class="flex flex-wrap gap-2">
        <UButton
          :label="hasAvatar ? t('avatarEditor.change') : t('avatarEditor.upload')"
          icon="i-fa7-solid:camera"
          :loading="busy"
          @click="pickFile"
        />
        <UButton
          v-if="hasAvatar"
          :label="t('avatarEditor.remove')"
          icon="i-fa7-solid:trash"
          color="error"
          variant="outline"
          :disabled="busy"
          @click="confirmRemove"
        />
      </div>
      <small class="text-muted">{{ t('avatarEditor.hint', { max: maxLabel }) }}</small>
      <small v-if="error" class="text-match-loss" role="alert">{{ error }}</small>
    </div>

    <input
      ref="fileInput"
      type="file"
      :aria-label="t('avatarEditor.hint', { max: maxLabel })"
      class="hidden"
      :accept="AVATAR_ACCEPTED_MIME.join(',')"
      data-testid="avatar-file-input"
      @change="onFileChosen"
    />

    <AvatarCropDialog
      v-model:visible="cropping"
      :file="chosenFile"
      :busy="busy"
      @cropped="upload"
      @unreadable="error = t('avatarEditor.unreadable')"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { AVATAR_ACCEPTED_MIME, AVATAR_MAX_UPLOAD_BYTES_DEFAULT } from '@skol-arena/shared'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import AvatarCropDialog from '@/components/avatar/AvatarCropDialog.vue'
import { useAvatarService } from '@/composables/avatar/avatar.service'
import { useAppToast } from '@/composables/useAppToast'
import { useConfirmDialog } from '@/composables/useConfirmDialog'

/**
 * Raw files over this are refused before cropping. The crop exports a 512px square,
 * so what is actually uploaded is far smaller: this only spares the browser from
 * decoding something absurd. The server enforces its own limits regardless.
 */
const MAX_PICKED_BYTES = 4 * AVATAR_MAX_UPLOAD_BYTES_DEFAULT

const props = defineProps<{
  userId: string
  name: string
  colorKey?: string
}>()

const { t, locale } = useI18n()
const confirm = useConfirmDialog()
const toast = useAppToast()
const avatarService = useAvatarService()

const fileInput = ref<HTMLInputElement | null>(null)
const chosenFile = ref<File | null>(null)
const cropping = ref(false)
const busy = ref(false)
const error = ref<string | null>(null)

const hasAvatar = computed(() => !!avatarService.versionFor(props.userId))
// "20 Mo" in French, "20 MB" in English.
const maxLabel = computed(() =>
  new Intl.NumberFormat(locale.value, { style: 'unit', unit: 'megabyte' }).format(
    Math.round(MAX_PICKED_BYTES / (1024 * 1024)),
  ),
)

function pickFile() {
  error.value = null
  fileInput.value?.click()
}

function onFileChosen(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  // Reset so choosing the same file again still fires a change.
  input.value = ''
  if (!file) return
  if (!(AVATAR_ACCEPTED_MIME as readonly string[]).includes(file.type)) {
    error.value = t('avatarEditor.unsupported')
    return
  }
  if (file.size > MAX_PICKED_BYTES) {
    error.value = t('avatarEditor.tooLarge', { max: maxLabel.value })
    return
  }
  chosenFile.value = file
  cropping.value = true
}

async function upload(blob: Blob) {
  busy.value = true
  error.value = null
  try {
    await avatarService.upload(props.userId, blob)
    cropping.value = false
    toast.add({ severity: 'success', summary: t('avatarEditor.updated'), life: 3000 })
  } catch (err: unknown) {
    error.value = err instanceof Error ? err.message : t('avatarEditor.uploadError')
  } finally {
    busy.value = false
  }
}

async function confirmRemove() {
  const confirmed = await confirm({
    title: t('avatarEditor.confirmRemoveHeader'),
    message: t('avatarEditor.confirmRemoveMessage'),
    confirmLabel: t('avatarEditor.remove'),
    color: 'error',
  })
  if (confirmed) await remove()
}

async function remove() {
  busy.value = true
  error.value = null
  try {
    await avatarService.remove(props.userId)
  } catch (err: unknown) {
    error.value = err instanceof Error ? err.message : t('avatarEditor.removeError')
  } finally {
    busy.value = false
  }
}
</script>
