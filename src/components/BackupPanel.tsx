import { useRef, useState } from 'react'
import { useApp } from '../store'
import {
  downloadBackupFile,
  validateBackup,
  type GrantlyBackup,
  type BackupSummary,
} from '../lib/backup'
import { useUI } from '../lib/ui-store'
import { Dialog } from './Dialog'
import { IconBackup } from './Icons'
import { Button } from './ui/Button'
import { Card } from './ui/Card'

export function BackupPanel() {
  const { profile, apps, docReadiness, annualExpense, importWorkspace } = useApp()
  const toast = useUI((s) => s.toast)
  const fileInput = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<{
    backup: GrantlyBackup
    summary: BackupSummary
  } | null>(null)

  const handleExport = () => {
    const filename = downloadBackupFile({
      profile,
      apps,
      docReadiness,
      annualExpense,
    })
    toast(`Exported backup (${filename})`)
  }

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(null)
    try {
      const text = await file.text()
      const parsed: unknown = JSON.parse(text)
      const result = validateBackup(parsed)
      if (!result.ok) {
        setError(result.error)
        return
      }
      setPending({ backup: result.backup, summary: result.summary })
    } catch {
      setError('Could not read file as valid JSON.')
    }
  }

  const confirmImport = () => {
    if (!pending) return
    importWorkspace(pending.backup.data)
    setPending(null)
    setError(null)
    toast('Workspace restored from backup')
  }

  return (
    <Card as="section" aria-labelledby="backup-heading">
      <h2 id="backup-heading" className="flex items-center gap-2 text-xl font-extrabold">
        <IconBackup size={18} /> Local backup and recovery
      </h2>
      <p className="mt-2 text-sm text-muted">
        Save or restore your profile, tracker lifecycle, planning dates, and document readiness locally.
      </p>
      <div
        role="note"
        className="mt-3 rounded-xl border-2 border-edge bg-paper p-3 text-sm"
      >
        <span className="font-extrabold">Privacy notice:</span> Exported backup files contain your personal profile details, application notes, and planning dates in plain text JSON. Keep exported files private.
      </div>
      <div className="mt-4 flex flex-col gap-2">
        <Button variant="primary" onClick={handleExport} className="w-full">
          Export workspace backup (.json)
        </Button>
        <input
          ref={fileInput}
          id="backup-import-input"
          type="file"
          accept="application/json,.json"
          onChange={handleFile}
          className="sr-only"
          aria-label="Choose a Grantly JSON backup file to restore"
        />
        <Button
          variant="ghost"
          onClick={() => fileInput.current?.click()}
          className="w-full"
        >
          Import backup file (.json)
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm font-bold text-accent-text">
          {error}
        </p>
      )}

      <Dialog
        open={!!pending}
        onClose={() => setPending(null)}
        labelledBy="confirm-restore-title"
        variant="center"
      >
        {pending && (
          <div>
            <h3 id="confirm-restore-title" className="text-2xl font-extrabold">
              Replace current workspace?
            </h3>
            <p className="mt-2 text-sm text-muted">
              Restoring this validated backup will replace your current local profile, tracked applications, and document readiness states.
            </p>
            <dl className="mt-4 divide-y-2 divide-edge rounded-xl border-2 border-edge text-sm">
              <div className="flex justify-between gap-3 p-3">
                <dt className="text-muted">Backup created</dt>
                <dd className="font-bold">
                  {new Date(pending.summary.exportedAt).toLocaleString('en-IN')}
                </dd>
              </div>
              <div className="flex justify-between gap-3 p-3">
                <dt className="text-muted">Profile in file</dt>
                <dd className="font-bold">{pending.summary.profileLabel}</dd>
              </div>
              <div className="flex justify-between gap-3 p-3">
                <dt className="text-muted">Tracked scholarships</dt>
                <dd className="font-bold">
                  {pending.summary.appCount} (currently {apps.length})
                </dd>
              </div>
              <div className="flex justify-between gap-3 p-3">
                <dt className="text-muted">Document readiness entries</dt>
                <dd className="font-bold">{pending.summary.docEntryCount}</dd>
              </div>
            </dl>
            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <Button variant="ghost" onClick={() => setPending(null)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={confirmImport}>
                Replace current workspace
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </Card>
  )
}
