import { describe, expect, it } from 'vitest'
import type { McpDecision } from '@skol-arena/shared/types/index'
import { i18n } from '@/i18n'
import { mountWithUi } from '@/test-support/mount'
import McpRolePermissions from '../McpRolePermissions.vue'
import McpUserPermissions from '../McpUserPermissions.vue'

const decision = (overrides: Partial<McpDecision>): McpDecision => ({
  permission: 'rules:read',
  allowed: false,
  reason: 'role_ceiling',
  exception: null,
  ...overrides,
})

describe('AI permissions', () => {
  it('offers a switch only for what a role may ever have', () => {
    const wrapper = mountWithUi(McpRolePermissions, {
      props: { settings: [], busy: false },
      global: { plugins: [i18n] },
    })
    // Three reading permissions for each of the three roles, three more for super admins.
    expect(wrapper.findAll('button[role="switch"]')).toHaveLength(12)
  })

  it('locks what the role forbids, unless an old exception is left to remove', () => {
    const decisions = [
      decision({}),
      decision({ permission: 'rules:propose', exception: true }),
      decision({ permission: 'me:read', allowed: true, reason: 'default' }),
    ]
    const wrapper = mountWithUi(McpUserPermissions, {
      props: { access: { id: 'u', displayName: 'Sam', role: 'player', decisions }, busy: false },
      global: { plugins: [i18n] },
    })
    const disabled = wrapper
      .findAll('button[role="combobox"]')
      .map((b) => b.attributes('disabled') !== undefined)
    expect(disabled).toEqual([true, false, false])
  })
})
