import { useState, type FormEvent } from 'react'
import type { Profile, Sex, StomachState } from '../types'
import { DEFAULT_PROFILE } from '../lib/storage'

interface OnboardingScreenProps {
  initial?: Profile | null
  onSave: (profile: Profile) => void
  onCancel?: () => void
}

export function OnboardingScreen({ initial, onSave, onCancel }: OnboardingScreenProps) {
  const seed = initial ?? DEFAULT_PROFILE
  const [displayName, setDisplayName] = useState(seed.displayName)
  const [age, setAge] = useState(seed.age?.toString() ?? '')
  const [weightKg, setWeightKg] = useState(String(seed.weightKg))
  const [sex, setSex] = useState<Sex>(seed.sex)
  const [stomach, setStomach] = useState<StomachState>(seed.stomach)
  const [target, setTarget] = useState(seed.targetPromille)
  const [error, setError] = useState<string | null>(null)

  const ageNumber = age.trim() === '' ? null : Number(age)
  const underage = ageNumber !== null && ageNumber < 18
  const highTarget = target > 1.2

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const weight = Number(weightKg)
    if (!Number.isFinite(weight) || weight < 35 || weight > 250) {
      setError('Enter a weight between 35 and 250 kg.')
      return
    }
    if (ageNumber !== null && (!Number.isFinite(ageNumber) || ageNumber < 13 || ageNumber > 110)) {
      setError('Age should be between 13 and 110, or left blank.')
      return
    }

    onSave({
      displayName: displayName.trim() || 'You',
      age: ageNumber,
      weightKg: weight,
      sex,
      stomach,
      targetPromille: Number(target.toFixed(2)),
    })
  }

  return (
    <main className="screen">
      <p className="eyebrow">Profile</p>
      <h1>Widmark inputs</h1>
      <p className="lede">
        These values only shape a rough curve. You can edit them later from the home screen.
      </p>

      <form className="stack" onSubmit={handleSubmit}>
        <label className="field">
          <span>Display name</span>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Optional"
            autoComplete="nickname"
          />
        </label>

        <div className="grid-2">
          <label className="field">
            <span>Weight (kg)</span>
            <input
              inputMode="decimal"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              required
            />
          </label>
          <label className="field">
            <span>Age (optional)</span>
            <input
              inputMode="numeric"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              placeholder="—"
            />
          </label>
        </div>

        <fieldset className="field">
          <legend>Sex (distribution factor r)</legend>
          <div className="choice-row">
            {(
              [
                ['male', 'Male · 0.68'],
                ['female', 'Female · 0.55'],
                ['other', 'Other · 0.62'],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className={sex === value ? 'choice active' : 'choice'}>
                <input
                  type="radio"
                  name="sex"
                  value={value}
                  checked={sex === value}
                  onChange={() => setSex(value)}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="toggle">
          <input
            type="checkbox"
            checked={stomach === 'recent_meal'}
            onChange={(e) => setStomach(e.target.checked ? 'recent_meal' : 'empty')}
          />
          <span>Recent meal — slower absorption (~60 min)</span>
        </label>

        <label className="field">
          <span>
            Target promille <strong>{target.toFixed(2)}‰</strong>
          </span>
          <input
            type="range"
            min={0.3}
            max={1.5}
            step={0.05}
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
          />
          <span className="range-ends">
            <span>0.3‰</span>
            <span>1.5‰</span>
          </span>
        </label>

        {underage && (
          <p className="warn">
            Age is under 18. Drinking laws vary; this tool is educational only and not an
            invitation to drink.
          </p>
        )}
        {highTarget && (
          <p className="warn">
            Targets above 1.2‰ raise impairment quickly. Consider a lower pacing goal.
          </p>
        )}
        {error && <p className="warn">{error}</p>}

        <button type="submit" className="btn primary wide">
          Save profile
        </button>
        {onCancel && (
          <button type="button" className="btn ghost wide" onClick={onCancel}>
            Cancel
          </button>
        )}
      </form>
    </main>
  )
}
