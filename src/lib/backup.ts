import { emptyProfile, type Profile } from '../match'
import { isValidIsoDate } from './dates'
import { normalizeStatus } from './lifecycle'
import { recoverState, type WorkspaceSnapshot } from '../store'

export const BACKUP_APP = 'grantly'
export const BACKUP_SCHEMA_VERSION = 1

export type GrantlyBackup = {
  app: typeof BACKUP_APP
  schemaVersion: typeof BACKUP_SCHEMA_VERSION
  exportedAt: string
  containsPersonalInfo: true
  data: WorkspaceSnapshot
}

export type BackupSummary = {
  exportedAt: string
  profileLabel: string
  appCount: number
  docEntryCount: number
  hasExpense: boolean
}

export type BackupValidationResult =
  | { ok: true; backup: GrantlyBackup; summary: BackupSummary }
  | { ok: false; error: string }

export function createBackup(snapshot: WorkspaceSnapshot): GrantlyBackup {
  return {
    app: BACKUP_APP,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    containsPersonalInfo: true,
    data: {
      profile: { ...snapshot.profile },
      apps: snapshot.apps.map((a) => ({ ...a })),
      docReadiness: { ...snapshot.docReadiness },
      annualExpense: snapshot.annualExpense,
    },
  }
}

export function serializeBackup(snapshot: WorkspaceSnapshot): string {
  return JSON.stringify(createBackup(snapshot), null, 2)
}

export function validateBackup(raw: unknown): BackupValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Backup file must be a JSON object.' }
  }
  const obj = raw as Record<string, unknown>
  if (obj.app !== BACKUP_APP) {
    return {
      ok: false,
      error: 'Unrecognized backup file. Expected a Grantly workspace export.',
    }
  }
  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported backup schema version (${String(obj.schemaVersion ?? 'missing')}).`,
    }
  }
  if (typeof obj.exportedAt !== 'string' || Number.isNaN(Date.parse(obj.exportedAt))) {
    return { ok: false, error: 'Backup timestamp is missing or invalid.' }
  }
  if (!obj.data || typeof obj.data !== 'object' || Array.isArray(obj.data)) {
    return { ok: false, error: 'Backup payload is missing workspace data.' }
  }

  const dataObj = obj.data as Record<string, unknown>
  if (!dataObj.profile || typeof dataObj.profile !== 'object' || Array.isArray(dataObj.profile)) {
    return { ok: false, error: 'Backup profile section is missing or invalid.' }
  }
  if (!Array.isArray(dataObj.apps)) {
    return { ok: false, error: 'Backup tracked applications list must be an array.' }
  }

  const rawProfile = dataObj.profile as Record<string, unknown>
  const recovered = recoverState(dataObj)

  // Ensure profile fields in the backup are type-valid (reject corrupted numbers/strings).
  for (const [key, val] of Object.entries(rawProfile)) {
    if (key in emptyProfile && recovered.profile[key as keyof Profile] !== val) {
      return {
        ok: false,
        error: `Profile field "${key}" contains an invalid value.`,
      }
    }
  }

  // Ensure every app entry in the backup is structurally valid (including legacy statuses).
  for (const item of dataObj.apps) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, error: 'Backup contains a malformed tracked application entry.' }
    }
    const a = item as Record<string, unknown>
    if (typeof a.id !== 'string' || !a.id.trim()) {
      return { ok: false, error: 'A tracked application in the backup has a missing ID.' }
    }
    if (!normalizeStatus(a.status)) {
      return {
        ok: false,
        error: `Unsupported application status "${String(a.status)}" in backup.`,
      }
    }
    if (typeof a.notes !== 'string' || !Array.isArray(a.docs)) {
      return { ok: false, error: 'A tracked application in the backup has invalid notes or documents.' }
    }
    if (typeof a.personalDeadline === 'string' && !isValidIsoDate(a.personalDeadline)) {
      return { ok: false, error: 'A tracked application has an invalid personal target date.' }
    }
    if (typeof a.renewalDate === 'string' && !isValidIsoDate(a.renewalDate)) {
      return { ok: false, error: 'A tracked application has an invalid renewal date.' }
    }
  }

  if (
    dataObj.annualExpense !== undefined &&
    dataObj.annualExpense !== null &&
    (typeof dataObj.annualExpense !== 'number' ||
      !Number.isFinite(dataObj.annualExpense) ||
      dataObj.annualExpense < 0)
  ) {
    return { ok: false, error: 'Annual education expense in backup must be a non-negative number.' }
  }

  const profileParts = [
    recovered.profile.name,
    recovered.profile.level,
    recovered.profile.field,
  ].filter(Boolean)

  return {
    ok: true,
    backup: {
      app: BACKUP_APP,
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: obj.exportedAt,
      containsPersonalInfo: true,
      data: recovered,
    },
    summary: {
      exportedAt: obj.exportedAt,
      profileLabel: profileParts.length ? profileParts.join(' · ') : 'Blank / anonymous profile',
      appCount: recovered.apps.length,
      docEntryCount: Object.keys(recovered.docReadiness).length,
      hasExpense: recovered.annualExpense !== null,
    },
  }
}

export function downloadBackupFile(snapshot: WorkspaceSnapshot): string {
  const json = serializeBackup(snapshot)
  const dateStamp = new Date().toISOString().slice(0, 10)
  const filename = `grantly-backup-${dateStamp}.json`
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return filename
}
