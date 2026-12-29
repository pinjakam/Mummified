import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DashboardScreen } from './components/DashboardScreen'
import { DisclaimerScreen } from './components/DisclaimerScreen'
import { HomeScreen } from './components/HomeScreen'
import { OnboardingScreen } from './components/OnboardingScreen'
import { RoomPanel } from './components/RoomPanel'
import { AlarmOverlay } from './components/AlarmOverlay'
import { useNow } from './hooks/useNow'
import { useWakeLock } from './hooks/useWakeLock'
import { alcoholGrams, recommendPacing } from './lib/bac'
import {
  playChime,
  requestNotificationPermission,
  showDrinkNotification,
  unlockAudio,
} from './lib/alerts'
import { createId, createRoomCode } from './lib/format'
import { clearSession, loadState, saveState } from './lib/storage'
import {
  createRoom,
  fetchRoomMembers,
  isSupabaseConfigured,
  leaveRoom,
  errorMessage,
  publishMemberState,
  roomExists,
  signInWithUsername,
  signOut,
  signUpWithUsername,
  subscribeRoom,
} from './lib/supabase'
import type { PersistedState, Profile, RoomMemberState, Session, View } from './types'

const PENDING_ROOM_KEY = 'mummified.pendingRoom'

function initialView(state: PersistedState): View {
  if (!state.disclaimerAccepted) return 'disclaimer'
  if (!state.profile) return 'onboarding'
  return 'home'
}

function readPendingRoom(): string | null {
  return sessionStorage.getItem(PENDING_ROOM_KEY)
}

export default function App() {
  const [state, setState] = useState<PersistedState>(() => loadState())
  const [view, setView] = useState<View>(() => initialView(loadState()))
  const [editingProfile, setEditingProfile] = useState(false)
  const [roomOpen, setRoomOpen] = useState(false)
  const [pendingRoom, setPendingRoom] = useState<string | null>(() => readPendingRoom())
  const [members, setMembers] = useState<RoomMemberState[]>([])
  const [roomBusy, setRoomBusy] = useState(false)
  const [roomError, setRoomError] = useState<string | null>(null)
  const [alarm, setAlarm] = useState<string | null>(null)
  const lastAlarmKey = useRef<string | null>(null)
  const previousWaitMs = useRef<number | null>(null)
  const nowMs = useNow(1000)

  const session = state.session
  const profile = state.profile
  const activeRoomCode = session?.roomCode ?? pendingRoom
  const wake = useWakeLock(Boolean(session && view === 'session' && state.settings.wakeLock))

  useEffect(() => {
    saveState(state)
  }, [state])

  const update = useCallback((patch: Partial<PersistedState> | ((prev: PersistedState) => PersistedState)) => {
    setState((prev) => (typeof patch === 'function' ? patch(prev) : { ...prev, ...patch }))
  }, [])

  const rememberRoom = (code: string | null) => {
    setPendingRoom(code)
    if (code) sessionStorage.setItem(PENDING_ROOM_KEY, code)
    else sessionStorage.removeItem(PENDING_ROOM_KEY)
  }

  const advice = useMemo(() => {
    if (!profile || !session) return null
    return recommendPacing(session.drinks, { ...profile, targetPromille: session.targetPromille }, nowMs)
  }, [profile, session, nowMs])

  useEffect(() => {
    if (!session || !advice || view !== 'session' || session.status === 'paused') {
      previousWaitMs.current = advice?.waitMs ?? null
      return
    }

    const wasWaiting = (previousWaitMs.current ?? 0) > 0
    previousWaitMs.current = advice.waitMs
    if (advice.waitMs > 0 || !wasWaiting) return

    const key = `${session.id}:${Math.floor(advice.nextDrinkAt / 15000)}:${session.drinks.length}`
    if (lastAlarmKey.current === key) return
    lastAlarmKey.current = key

    const message = advice.suggested
      ? `${advice.suggested.name} · about ${advice.suggested.grams.toFixed(1)} g alcohol`
      : advice.headline

    setAlarm(message)
    if (state.settings.soundEnabled) {
      void playChime(state.settings.soundVolume)
    }
    if (state.settings.notificationsEnabled) {
      showDrinkNotification('Mummified — next sip', message)
    }
  }, [advice, session, view, state.settings])

  const refreshMembers = useCallback(async (roomCode: string) => {
    if (!isSupabaseConfigured()) return
    try {
      setMembers(await fetchRoomMembers(roomCode))
    } catch (err) {
      setRoomError(errorMessage(err, 'Could not refresh room'))
    }
  }, [])

  useEffect(() => {
    if (!activeRoomCode || !isSupabaseConfigured()) return

    void refreshMembers(activeRoomCode)
    const sub = subscribeRoom(activeRoomCode, () => {
      void refreshMembers(activeRoomCode)
    })
    const poll = window.setInterval(() => {
      void refreshMembers(activeRoomCode)
    }, 8000)

    return () => {
      sub.unsubscribe()
      window.clearInterval(poll)
    }
  }, [activeRoomCode, refreshMembers])

  useEffect(() => {
    if (!profile || !session?.roomCode || !advice || !isSupabaseConfigured()) return
    const handle = window.setTimeout(() => {
      void publishMemberState(session.roomCode!, {
        memberId: state.deviceId,
        displayName: profile.displayName,
        targetPromille: session.targetPromille,
        estimatedPromille: advice.currentBac,
        nextDrinkAt: advice.nextDrinkAt,
        updatedAt: Date.now(),
      }).catch((err: unknown) => {
        setRoomError(errorMessage(err, 'Could not sync room'))
      })
    }, 400)
    return () => window.clearTimeout(handle)
  }, [profile, session, advice, state.deviceId])

  const startSession = () => {
    if (!profile) return
    const next: Session = {
      id: createId(),
      startedAt: Date.now(),
      status: 'active',
      drinks: [],
      targetPromille: profile.targetPromille,
      waterReminderEnabled: true,
      roomCode: activeRoomCode,
    }
    update({ session: next })
    setView('session')
    void unlockAudio()
  }

  const logDrink = (name: string, volumeMl: number, abvPercent: number) => {
    if (!session) return
    const drink = {
      id: createId(),
      timestamp: Date.now(),
      name,
      volumeMl,
      abvPercent,
      grams: alcoholGrams(volumeMl, abvPercent),
    }
    update({ session: { ...session, drinks: [...session.drinks, drink], status: 'active' } })
    setAlarm(null)
  }

  const attachRoom = (code: string) => {
    rememberRoom(code)
    update((prev) => ({
      ...prev,
      session: prev.session ? { ...prev.session, roomCode: code } : prev.session,
    }))
  }

  const handleCreateRoom = async () => {
    setRoomBusy(true)
    setRoomError(null)
    try {
      const code = createRoomCode()
      await createRoom(code)
      attachRoom(code)
      await refreshMembers(code)
    } catch (err) {
      setRoomError(errorMessage(err, 'Could not create room'))
    } finally {
      setRoomBusy(false)
    }
  }

  const handleJoinRoom = async (code: string) => {
    setRoomBusy(true)
    setRoomError(null)
    try {
      if (code.length < 4) throw new Error('Enter a room code.')
      const exists = await roomExists(code)
      if (!exists) throw new Error('No room with that code.')
      attachRoom(code)
      await refreshMembers(code)
    } catch (err) {
      setRoomError(errorMessage(err, 'Could not join room'))
    } finally {
      setRoomBusy(false)
    }
  }

  const handleLeaveRoom = async () => {
    if (activeRoomCode && isSupabaseConfigured()) {
      try {
        await leaveRoom(activeRoomCode, state.deviceId)
      } catch {
        // Local leave still succeeds if the network call fails.
      }
    }
    rememberRoom(null)
    update((prev) => ({
      ...prev,
      session: prev.session ? { ...prev.session, roomCode: null } : prev.session,
    }))
    setMembers([])
  }

  const handleAuth = (username: string, password: string, mode: 'in' | 'up') => {
    setRoomBusy(true)
    setRoomError(null)
    const action = mode === 'up' ? signUpWithUsername : signInWithUsername
    void action(username, password)
      .then(() => update({ authUsername: username.trim() }))
      .catch((err: unknown) => {
        setRoomError(errorMessage(err, 'Auth failed'))
      })
      .finally(() => setRoomBusy(false))
  }

  const roomPanel = roomOpen ? (
    <RoomPanel
      roomCode={activeRoomCode}
      members={members}
      authUsername={state.authUsername}
      busy={roomBusy}
      error={roomError}
      nowMs={nowMs}
      onClose={() => setRoomOpen(false)}
      onCreate={() => void handleCreateRoom()}
      onJoin={(code) => void handleJoinRoom(code)}
      onLeave={() => void handleLeaveRoom()}
      onSignIn={handleAuth}
      onSignOut={() => {
        void signOut().then(() => update({ authUsername: null }))
      }}
    />
  ) : null

  if (view === 'disclaimer') {
    return (
      <DisclaimerScreen
        onAccept={() => {
          update({ disclaimerAccepted: true })
          setView(profile ? 'home' : 'onboarding')
        }}
      />
    )
  }

  if (view === 'onboarding' || editingProfile) {
    return (
      <OnboardingScreen
        initial={profile}
        onSave={(nextProfile: Profile) => {
          update({ profile: nextProfile })
          setEditingProfile(false)
          setView(session ? 'session' : 'home')
        }}
        onCancel={
          profile
            ? () => {
                setEditingProfile(false)
                setView(session && view === 'session' ? 'session' : 'home')
              }
            : undefined
        }
      />
    )
  }

  if (view === 'session' && profile && session && advice) {
    return (
      <>
        <DashboardScreen
          profile={profile}
          session={session}
          settings={state.settings}
          nowMs={nowMs}
          wakeLockActive={wake.active}
          wakeLockSupported={wake.supported}
          wakeLockError={wake.error}
          onLogDrink={logDrink}
          onUndoDrink={() => update({ session: { ...session, drinks: session.drinks.slice(0, -1) } })}
          onPauseToggle={() =>
            update({
              session: { ...session, status: session.status === 'paused' ? 'active' : 'paused' },
            })
          }
          onAdjustTarget={(target) => update({ session: { ...session, targetPromille: target } })}
          onToggleWater={() =>
            update({
              session: { ...session, waterReminderEnabled: !session.waterReminderEnabled },
            })
          }
          onToggleWakeLock={() =>
            update({ settings: { ...state.settings, wakeLock: !state.settings.wakeLock } })
          }
          onToggleSound={() =>
            update({ settings: { ...state.settings, soundEnabled: !state.settings.soundEnabled } })
          }
          onVolume={(soundVolume) => update({ settings: { ...state.settings, soundVolume } })}
          onTestSound={() => {
            void unlockAudio().then(() => playChime(state.settings.soundVolume))
          }}
          onEnableNotifications={() => {
            void requestNotificationPermission().then((permission) => {
              update({
                settings: {
                  ...state.settings,
                  notificationsEnabled: permission === 'granted',
                },
              })
            })
          }}
          onDismissGuidance={() => update({ settings: { ...state.settings, guidanceDismissed: true } })}
          onEndSession={() => {
            if (!window.confirm('End this pacing session and clear logged drinks?')) return
            update((prev) => clearSession(prev))
            setView('home')
            setAlarm(null)
          }}
          onOpenRoom={() => setRoomOpen(true)}
        />
        <AlarmOverlay visible={Boolean(alarm)} message={alarm ?? ''} onDismiss={() => setAlarm(null)} />
        {roomPanel}
      </>
    )
  }

  if (!profile) {
    return (
      <OnboardingScreen
        onSave={(nextProfile) => {
          update({ profile: nextProfile, disclaimerAccepted: true })
          setView('home')
        }}
      />
    )
  }

  return (
    <>
      <HomeScreen
        profile={profile}
        session={session}
        roomCode={activeRoomCode}
        onStart={startSession}
        onResume={() => setView('session')}
        onEditProfile={() => setEditingProfile(true)}
        onOpenRoom={() => setRoomOpen(true)}
      />
      {roomPanel}
    </>
  )
}
