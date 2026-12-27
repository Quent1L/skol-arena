/**
 * Navigation Guards to protect authenticated routes
 */

import type { RouteLocationNormalized } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { isNetworkError } from '@/utils/HttpErrors'
import { errorService } from '@/composables/useErrorService.ts'

/**
 * Unreachable backend: we have NO information about the session, so redirecting to
 * /login would be a false logout. Send to /offline instead, leaving the session state
 * "unknown" to be retried on the next navigation.
 */
function offlineRedirect(to: RouteLocationNormalized) {
  return { name: 'offline', query: { redirect: to.fullPath } }
}

function loginRedirect(to: RouteLocationNormalized) {
  return { path: '/login', query: { redirect: to.fullPath } }
}

/**
 * Middleware to verify authentication
 */
export async function requireAuth(to: RouteLocationNormalized) {
  const { isAuthenticated, isInitialized, initialize } = useAuth()

  try {
    if (!isInitialized.value) {
      await initialize()
    }

    if (isAuthenticated.value) {
      return
    } else {
      return loginRedirect(to)
    }
  } catch (error) {
    console.error('❌ Error during authentication check:', error)

    if (error instanceof Error && error.cause === 'INVITATION_CODE_REQUIRED') {
      const hasCookieCode = document.cookie
        .split('; ')
        .some((row) => row.startsWith('invitation_code='))
      if (!hasCookieCode) {
        errorService.showError(error)
      }
      return '/submit-invitation'
    }

    if (isNetworkError(error)) {
      return offlineRedirect(to)
    }

    return loginRedirect(to)
  }
}

/** The admin area: super admins, and tournament admins for their own tournaments. */
export function requireAdmin(to: RouteLocationNormalized) {
  return requireRole(to, ({ isAdmin }) => isAdmin.value)
}

/** The admin screens that act on the whole instance. */
export function requireSuperAdmin(to: RouteLocationNormalized) {
  return requireRole(to, ({ isSuperAdmin }) => isSuperAdmin.value)
}

async function requireRole(
  to: RouteLocationNormalized,
  isAllowed: (auth: ReturnType<typeof useAuth>) => boolean,
) {
  const auth = useAuth()
  const { isAuthenticated, isAdmin, isInitialized, initialize } = auth

  try {
    // Initialize the session if not already done
    if (!isInitialized.value) {
      await initialize()
    }

    if (!isAuthenticated.value) {
      console.warn('No logged-in user')
      return loginRedirect(to)
    } else if (isAllowed(auth)) {
      console.log('User is admin, access granted')
      return
    } else {
      console.warn('User logged in but not allowed here')
      return {
        // The one admin section open to a tournament admin.
        path: isAdmin.value ? '/admin/tournaments' : '/',
        replace: true,
      }
    }
  } catch (error) {
    console.error('Error checking admin status:', error)

    // On INVITATION_CODE_REQUIRED, redirect to /submit-invitation
    // (the application code is carried by `cause`, see ApiConfig.ts)
    if (error instanceof Error && error.cause === 'INVITATION_CODE_REQUIRED') {
      return '/submit-invitation'
    }

    if (isNetworkError(error)) {
      return offlineRedirect(to)
    }

    // Other errors - redirect to login
    return loginRedirect(to)
  }
}

/**
 * Middleware to protect the settings page (blocks locked kiosks)
 */
export async function requireSettingsAccess(to: RouteLocationNormalized) {
  const { isAuthenticated, userRole, isInitialized, initialize } = useAuth()

  try {
    if (!isInitialized.value) {
      await initialize()
    }

    if (!isAuthenticated.value) {
      return loginRedirect(to)
    }

    if (userRole.value === 'kiosk' && localStorage.getItem('kiosk_settings_locked') === 'true') {
      return { path: '/', replace: true }
    }

    return
  } catch (error) {
    console.error('Error checking settings access:', error)

    if (isNetworkError(error)) {
      return offlineRedirect(to)
    }

    return loginRedirect(to)
  }
}

/**
 * Middleware to redirect already logged-in users
 */
export async function redirectIfAuthenticated(to: RouteLocationNormalized) {
  const { isAuthenticated, isInitialized, initialize } = useAuth()

  try {
    if (!isInitialized.value) {
      await initialize()
    }

    if (isAuthenticated.value) {
      const redirect = typeof to.query.redirect === 'string' ? to.query.redirect : '/'
      return { path: redirect, replace: true }
    }
  } catch (error) {
    console.error('Error during redirect check:', error)

    // With no backend response we cannot claim the user is logged out:
    // showing /login would be misleading.
    if (isNetworkError(error)) {
      return offlineRedirect(to)
    }
  }
}

/**
 * Example usage in the router:
 *
 * {
 *   path: '/dashboard',
 *   component: DashboardView,
 *   beforeEnter: requireAuth
 * }
 *
 * {
 *   path: '/admin',
 *   component: AdminView,
 *   beforeEnter: requireAdmin
 * }
 */
