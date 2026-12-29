import { useMemo, useState } from 'react'
import type { AppSettings, DrinkLog, Profile, Session } from '../types'
import { recommendPacing, sampleCurve } from '../lib/bac'
import { formatClock, formatCountdown, formatPromille } from '../lib/format'
import { BacChart } from './BacChart'
import { DrinkLogger } from './DrinkLogger'
import { GuidanceBanner } from './GuidanceBanner'

interface DashboardScreenProps {
  profile: Profile
  session: Session
  settings: AppSettings
  nowMs: number
  wakeLockActive: boolean
  wakeLockSupported: boolean
  wakeLockError: string | null
  onLogDrink: (name: string, volumeMl: number, abvPercent: number) => void
  onUndoDrink: () => void
  onPauseToggle: () => void
  onAdjustTarget: (target: number) => void
  onToggleWater: () => void
  onToggleWakeLock: () => void
  onToggleSound: () => void
  onVolume: (volume: number) => void
  onTestSound: () => void
  onEnableNotifications: () => void
  onDismissGuidance: () => void
  onEndSession: () => void
  onOpenRoom: () => void
}

export function DashboardScreen({
  profile,
  session,
  settings,
  nowMs,
  wakeLockActive,
  wakeLockSupported,
  wakeLockError,
  onLogDrink,
  onUndoDrink,
  onPauseToggle,
  onAdjustTarget,
  onToggleWater,
  onToggleWakeLock,
  onToggleSound,
  onVolume,
  onTestSound,
  onEnableNotifications,
  onDismissGuidance,
  onEndSession,
  onOpenRoom,
}: DashboardScreenProps) {
  const [showModel, setShowModel] = useState(false)
  const advice = useMemo(
    () => recommendPacing(session.drinks, { ...profile, targetPromille: session.targetPromille }, nowMs),
    [session.drinks, session.targetPromille, profile, nowMs],
  )

  const curve = useMemo(() => {
    const from = session.startedAt
    const to = nowMs + 2 * 3_600_000
    return sampleCurve(session.drinks, profile, from, to)
  }, [session.drinks, session.startedAt, profile, nowMs])

  const paused = session.status === 'paused'
  const waitMs = paused ? advice.waitMs : Math.max(0, advice.nextDrinkAt - nowMs)
  const due = !paused && waitMs <= 0
  const showWater = session.waterReminderEnabled && advice.waterBreak
  const gauge = Math.min(1.4, advice.currentBac / Math.max(0.3, session.targetPromille))

  return (
    <main className="screen dashboard">
      {!settings.guidanceDismissed && <GuidanceBanner onDismiss={onDismissGuidance} />}

      <header className="dash-head">
        <div>
          <p className="eyebrow">Active pacing</p>
          <h1>{paused ? 'Paused' : 'Session live'}</h1>
        </div>
        <button type="button" className="btn ghost compact" onClick={onOpenRoom}>
          {session.roomCode ? `Room ${session.roomCode}` : 'Room'}
        </button>
      </header>

      <section className={`bac-hero status-${advice.status}`}>
        <div className="gauge" style={{ ['--p' as string]: String(gauge) }}>
          <div>
            <span className="muted">Estimated</span>
            <strong>{formatPromille(advice.currentBac)}</strong>
            <span>target {formatPromille(session.targetPromille)}</span>
          </div>
        </div>
        <BacChart points={curve} nowMs={nowMs} target={session.targetPromille} />
      </section>

      <section className={`countdown-card ${due ? 'due' : ''}`}>
        <p className="muted">{advice.headline}</p>
        <strong className="timer">{due ? 'Now' : formatCountdown(waitMs)}</strong>
        <p>
          {advice.suggested
            ? `Suggested: ${advice.suggested.name} · ${advice.suggested.grams.toFixed(1)} g`
            : 'No drink suggested'}
        </p>
        <p className="muted">{advice.detail}</p>
      </section>

      {showWater && (
        <aside className="water">
          Above target — drink water, wait, and skip the next alcoholic sip.
        </aside>
      )}

      <DrinkLogger onLog={onLogDrink} />

      <section className="panel">
        <h2>Session controls</h2>
        <label className="field">
          <span>
            Adjust target <strong>{session.targetPromille.toFixed(2)}‰</strong>
          </span>
          <input
            type="range"
            min={0.3}
            max={1.5}
            step={0.05}
            value={session.targetPromille}
            onChange={(e) => onAdjustTarget(Number(e.target.value))}
          />
        </label>

        <label className="toggle">
          <input
            type="checkbox"
            checked={session.waterReminderEnabled}
            onChange={onToggleWater}
          />
          <span>Water / break reminder when trending above target</span>
        </label>

        <label className="toggle">
          <input
            type="checkbox"
            checked={settings.wakeLock}
            onChange={onToggleWakeLock}
          />
          <span>
            Keep screen awake
            {wakeLockSupported
              ? wakeLockActive
                ? ' · on'
                : ''
              : ' · not supported in this browser'}
          </span>
        </label>
        {wakeLockError && <p className="warn">{wakeLockError}</p>}

        <label className="toggle">
          <input type="checkbox" checked={settings.soundEnabled} onChange={onToggleSound} />
          <span>Sound alarm</span>
        </label>
        <label className="field">
          <span>Alarm volume</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.soundVolume}
            onChange={(e) => onVolume(Number(e.target.value))}
          />
        </label>
        <div className="grid-2">
          <button type="button" className="btn secondary" onClick={onTestSound}>
            Test chime
          </button>
          <button type="button" className="btn secondary" onClick={onEnableNotifications}>
            Enable notifications
          </button>
        </div>

        <div className="grid-2">
          <button type="button" className="btn secondary" onClick={onPauseToggle}>
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button type="button" className="btn danger" onClick={onEndSession}>
            Reset / End Session
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="sheet-head">
          <h2>Logged drinks</h2>
          {session.drinks.length > 0 && (
            <button type="button" className="btn ghost compact" onClick={onUndoDrink}>
              Undo last
            </button>
          )}
        </div>
        {session.drinks.length === 0 ? (
          <p className="muted">Nothing logged yet.</p>
        ) : (
          <ul className="drink-log">
            {[...session.drinks].reverse().map((drink: DrinkLog) => (
              <li key={drink.id}>
                <strong>{drink.name}</strong>
                <span>
                  {drink.volumeMl} ml · {drink.abvPercent}% · {drink.grams.toFixed(1)} g
                </span>
                <span className="muted">{formatClock(drink.timestamp)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <button type="button" className="btn ghost wide" onClick={() => setShowModel((v) => !v)}>
        {showModel ? 'Hide estimate notes' : 'How this estimate works'}
      </button>
      {showModel && (
        <section className="panel">
          <p>
            Widmark-style estimate: alcohol grams ÷ (weight × r), with r = 0.68 male, 0.55
            female, 0.62 otherwise. Absorption is linear over 30 minutes, or 60 after a meal.
            Elimination is about 0.15‰ per hour. Real bodies vary — treat every number as a
            rough pacing hint.
          </p>
        </section>
      )}
    </main>
  )
}
