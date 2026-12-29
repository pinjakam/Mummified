export type Sex = 'male' | 'female' | 'other'
export type StomachState = 'empty' | 'recent_meal'
export type SessionStatus = 'active' | 'paused'

export interface Profile {
  displayName: string
  age: number | null
  weightKg: number
  sex: Sex
  stomach: StomachState
  targetPromille: number
}

export interface DrinkLog {
  id: string
  timestamp: number
  name: string
  volumeMl: number
  abvPercent: number
  grams: number
}

export interface Session {
  id: string
  startedAt: number
  status: SessionStatus
  drinks: DrinkLog[]
  targetPromille: number
  waterReminderEnabled: boolean
  roomCode: string | null
}

export interface AppSettings {
  wakeLock: boolean
  soundEnabled: boolean
  soundVolume: number
  notificationsEnabled: boolean
  guidanceDismissed: boolean
}

export interface PersistedState {
  disclaimerAccepted: boolean
  profile: Profile | null
  session: Session | null
  settings: AppSettings
  deviceId: string
  authUsername: string | null
}

export interface RoomMemberState {
  memberId: string
  displayName: string
  targetPromille: number
  estimatedPromille: number
  nextDrinkAt: number | null
  updatedAt: number
}

export interface DrinkPreset {
  id: string
  name: string
  volumeMl: number
  abvPercent: number
}

export type View = 'disclaimer' | 'onboarding' | 'home' | 'session'
