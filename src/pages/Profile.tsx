import { useMemo } from 'react'
import { useApp } from '../store'
import { profileHints } from '../lib/hints'
import { relevantCompleteness } from '../lib/intelligence'
import { REAL } from '../data'
import { BackupPanel } from '../components/BackupPanel'
import { ProfileForm } from '../components/ProfileForm'
import { SegmentedMeter } from '../components/SegmentedMeter'
import { Button, ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { TextInput } from '../components/ui/Field'
import { useUI } from '../lib/ui-store'

export default function Profile() {
  const profile = useApp((s) => s.profile)
  const setProfile = useApp((s) => s.setProfile)
  const reset = useApp((s) => s.reset)
  const resetPreferences = useUI((s) => s.resetPreferences)
  const c = useMemo(() => relevantCompleteness(REAL, profile), [profile])
  const hints = useMemo(() => profileHints(profile).slice(0, 4), [profile])
  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_20rem]">
      <div>
        <h1 className="text-4xl font-extrabold">Your profile</h1>
        <p className="mb-6 mt-2 text-muted">
          Changes save as you type and update every match score straight away.
        </p>
        <Card className="space-y-6">
          <TextInput
            label="Your name (optional)"
            value={profile.name}
            onChange={(e) => setProfile({ name: e.target.value })}
            wrapClass="max-w-sm"
          />
          <ProfileForm
            fields={[
              'level',
              'field',
              'cat',
              'gender',
              'state',
              'income',
              'pct',
            ]}
          />
        </Card>
      </div>
      <aside aria-label="Profile progress" className="space-y-5 lg:pt-[4.5rem]">
        <Card>
          <h2 className="text-xl font-extrabold">Profile completeness</h2>
          <SegmentedMeter
            className="my-3"
            value={c.filled}
            max={c.total || 1}
            segments={c.total || 1}
            label={`${c.filled} of ${c.total} details added`}
          />
          <p className="font-bold">
            {c.filled} of {c.total} details relevant to current genuine schemes
            added. Sensitive details are optional.
          </p>
          {hints.length > 0 ? (
            <ul className="mt-3 space-y-2 text-sm">
              {hints.map((h) => (
                <li
                  key={h.key}
                  className="rounded-xl border-2 border-edge bg-accent p-2.5 font-medium text-on-accent"
                >
                  {h.text}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted">
              Profile fields for currently supported checks are complete; provider
              requirements may still need verification.
            </p>
          )}
        </Card>
        <BackupPanel />
        <ButtonLink to="/discover" variant="primary" className="w-full">
          See my matches
        </ButtonLink>
        <ButtonLink to="/onboarding" variant="ghost" className="w-full">
          Use the guided setup
        </ButtonLink>
        <Button
          variant="ghost"
          className="w-full"
          onClick={() => {
            if (
              window.confirm(
                'Reset your profile, tracker, and saved preferences?',
              )
            ) {
              reset()
              resetPreferences()
            }
          }}
        >
          Reset all data
        </Button>
      </aside>
    </div>
  )
}
