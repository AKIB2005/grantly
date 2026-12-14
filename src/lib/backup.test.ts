import { describe, expect, it } from 'vitest'
import { emptyProfile } from '../match'
import { createBackup, validateBackup } from './backup'

describe('workspace backup and recovery validation', () => {
  it('exports a versioned backup flagged with personal information and validates it cleanly', () => {
    const backup = createBackup({
      profile: { ...emptyProfile, name: 'Riya', level: 'Undergraduate', pct: 84 },
      apps: [
        {
          id: '1',
          status: 'preparing',
          notes: 'Checked portal',
          docs: ['Aadhaar card'],
          personalDeadline: '2026-12-05',
        },
      ],
      docReadiness: {
        'Aadhaar card': { status: 'ready' },
      },
      annualExpense: 90000,
    })
    expect(backup.containsPersonalInfo).toBe(true)
    expect(backup.schemaVersion).toBe(1)

    const parsed = validateBackup(JSON.parse(JSON.stringify(backup)))
    expect(parsed.ok).toBe(true)
    if (parsed.ok) {
      expect(parsed.summary.appCount).toBe(1)
      expect(parsed.backup.data.annualExpense).toBe(90000)
    }
  })

  it('rejects malformed or incompatible backups without applying them', () => {
    expect(validateBackup(null).ok).toBe(false)
    expect(validateBackup({ app: 'other', schemaVersion: 1 }).ok).toBe(false)
    expect(validateBackup({ app: 'grantly', schemaVersion: 99 }).ok).toBe(false)
    const badProfile = createBackup({
      profile: emptyProfile,
      apps: [],
      docReadiness: {},
      annualExpense: null,
    })
    badProfile.data.profile.pct = 140
    expect(validateBackup(badProfile).ok).toBe(false)
  })
})
