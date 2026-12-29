import type { AppSettings, PersistedState, Profile, Session } from '../types'
import { createId } from './format'

const STORAGE_KEY = 'mummified.v1'

export const DEFAULT_SETTINGS: AppSettings = {
  wakeLock: false,
  soundEnabled: true,
  soundVolume: 0.7,
  notificationsEnabled: false,
  guidanceDismissed: false,
}

export const DEFAULT_PROFILE: Profile = {
  displayName: '',
  age: null,
  weightKg: 70,
  sex: 'other',
  stomach: 'empty',
  targetPromille: 1,
}

function emptyState(): PersistedState {
  return {
    disclaimerAccepted: false,
    profile: null,
    session: null,
    settings: { ...DEFAULT_SETTINGS },
    deviceId: createId(),
    authUsername: null,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyState()
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) return emptyState()

    const fallback = emptyState()
    return {
      disclaimerAccepted: Boolean(parsed.disclaimerAccepted),
      profile: isRecord(parsed.profile) ? ({ ...DEFAULT_PROFILE, ...parsed.profile } as Profile) : null,
      session: isRecord(parsed.session) ? (parsed.session as unknown as Session) : null,
      settings: isRecord(parsed.settings)
        ? { ...DEFAULT_SETTINGS, ...(parsed.settings as Partial<AppSettings>) }
        : { ...DEFAULT_SETTINGS },
      deviceId: typeof parsed.deviceId === 'string' ? parsed.deviceId : fallback.deviceId,
      authUsername: typeof parsed.authUsername === 'string' ? parsed.authUsername : null,
    }
  } catch {
    return emptyState()
  }
}

export function saveState(state: PersistedState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export function clearSession(state: PersistedState): PersistedState {
  return { ...state, session: null }
}

export function resetAll(): PersistedState {
  const next = emptyState()
  saveState(next)
  return next
}
