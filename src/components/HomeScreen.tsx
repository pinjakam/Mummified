import type { Profile, Session } from '../types'
import { formatPromille } from '../lib/format'

interface HomeScreenProps {
  profile: Profile
  session: Session | null
  roomCode: string | null
  onStart: () => void
  onResume: () => void
  onEditProfile: () => void
  onOpenRoom: () => void
}

export function HomeScreen({
  profile,
  session,
  roomCode,
  onStart,
  onResume,
  onEditProfile,
  onOpenRoom,
}: HomeScreenProps) {
  const hasSession = Boolean(session)

  return (
    <main className="screen home">
      <p className="eyebrow">Mummified</p>
      <h1>Hello, {profile.displayName}.</h1>
      <p className="lede">Keep a rough target. Log drinks. Get a next-sip nudge.</p>

      <section className="summary-card">
        <div>
          <span className="muted">Target</span>
          <strong>{formatPromille(session?.targetPromille ?? profile.targetPromille)}</strong>
        </div>
        <div>
          <span className="muted">Weight</span>
          <strong>{profile.weightKg} kg</strong>
        </div>
        <div>
          <span className="muted">Stomach</span>
          <strong>{profile.stomach === 'recent_meal' ? 'Recent meal' : 'Empty / light'}</strong>
        </div>
        <div>
          <span className="muted">Room</span>
          <strong>{roomCode ?? 'Solo'}</strong>
        </div>
      </section>

      <button type="button" className="btn primary xl wide" onClick={hasSession ? onResume : onStart}>
        {hasSession ? 'Resume Session' : 'Start Pacing Session'}
      </button>

      <div className="stack tight">
        <button type="button" className="btn secondary wide" onClick={onOpenRoom}>
          Join / Create Group Room
        </button>
        <button type="button" className="btn ghost wide" onClick={onEditProfile}>
          Edit profile
        </button>
      </div>

      <p className="fineprint">
        Estimates only — not medical advice and not a fitness-to-drive measure.
      </p>
    </main>
  )
}
