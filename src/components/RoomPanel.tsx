import { useState, type FormEvent } from 'react'
import type { RoomMemberState } from '../types'
import { formatCountdown, formatPromille } from '../lib/format'
import { isSupabaseConfigured } from '../lib/supabase'

interface RoomPanelProps {
  roomCode: string | null
  members: RoomMemberState[]
  authUsername: string | null
  busy: boolean
  error: string | null
  nowMs: number
  onClose: () => void
  onCreate: () => void
  onJoin: (code: string) => void
  onLeave: () => void
  onSignIn: (username: string, password: string, mode: 'in' | 'up') => void
  onSignOut: () => void
}

export function RoomPanel({
  roomCode,
  members,
  authUsername,
  busy,
  error,
  nowMs,
  onClose,
  onCreate,
  onJoin,
  onLeave,
  onSignIn,
  onSignOut,
}: RoomPanelProps) {
  const configured = isSupabaseConfigured()
  const [code, setCode] = useState('')
  const [username, setUsername] = useState(authUsername ?? '')
  const [password, setPassword] = useState('')

  const handleJoin = (event: FormEvent) => {
    event.preventDefault()
    onJoin(code.trim().toUpperCase())
  }

  return (
    <div className="sheet" role="dialog" aria-labelledby="room-title">
      <div className="sheet-card">
        <div className="sheet-head">
          <h2 id="room-title">Group room</h2>
          <button type="button" className="btn ghost compact" onClick={onClose}>
            Close
          </button>
        </div>

        {!configured && (
          <p className="notice-inline">
            Supabase is not configured, so this device stays local-only. Add
            `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to sync friends.
          </p>
        )}

        {roomCode ? (
          <>
            <p className="room-code">
              Room <strong>{roomCode}</strong>
            </p>
            <ul className="member-list">
              {members.length === 0 && <li className="muted">Waiting for member updates…</li>}
              {members.map((member) => (
                <li key={member.memberId}>
                  <strong>{member.displayName}</strong>
                  <span>
                    {formatPromille(member.estimatedPromille)} / {formatPromille(member.targetPromille)}
                  </span>
                  <span className="muted">
                    {member.nextDrinkAt
                      ? `next ${formatCountdown(member.nextDrinkAt - nowMs)}`
                      : 'no timer'}
                  </span>
                </li>
              ))}
            </ul>
            <button type="button" className="btn secondary wide" onClick={onLeave} disabled={busy}>
              Leave room
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn primary wide" onClick={onCreate} disabled={!configured || busy}>
              Create room code
            </button>
            <form className="stack tight" onSubmit={handleJoin}>
              <label className="field">
                <span>Join with code</span>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  maxLength={8}
                  placeholder="ABC123"
                  autoCapitalize="characters"
                />
              </label>
              <button type="submit" className="btn secondary wide" disabled={!configured || busy}>
                Join room
              </button>
            </form>
          </>
        )}

        <section className="auth-block">
          <h3>Optional username login</h3>
          <p className="muted">No magic links. Username + password only, if you enable Supabase auth.</p>
          {authUsername ? (
            <button type="button" className="btn ghost wide" onClick={onSignOut}>
              Signed in as {authUsername} — sign out
            </button>
          ) : (
            <form
              className="stack tight"
              onSubmit={(event) => {
                event.preventDefault()
                onSignIn(username, password, 'in')
              }}
            >
              <label className="field">
                <span>Username</span>
                <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
              </label>
              <label className="field">
                <span>Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
              </label>
              <div className="grid-2">
                <button type="submit" className="btn secondary" disabled={!configured || busy}>
                  Sign in
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  disabled={!configured || busy}
                  onClick={() => onSignIn(username, password, 'up')}
                >
                  Create account
                </button>
              </div>
            </form>
          )}
        </section>

        {error && (
          <p className="warn">
            {error}
            {/rooms|schema cache|relation/i.test(error)
              ? ' Run the SQL in README.md to create the rooms tables.'
              : ''}
          </p>
        )}
      </div>
    </div>
  )
}
