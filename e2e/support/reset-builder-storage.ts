export function resetBuilderStorage(): void {
  if (window.top !== window) return
  localStorage.clear()
  localStorage.setItem(
    'ftb-onboarding-tour',
    JSON.stringify({
      schemaVersion: 1,
      completedAt: '2026-11-19T00:00:00.000Z',
    }),
  )
}

export function resetBuilderStorageOnce(): void {
  if (window.top !== window) return
  if (sessionStorage.getItem('ftb-e2e-storage-reset') === '1') return
  sessionStorage.setItem('ftb-e2e-storage-reset', '1')
  localStorage.clear()
  localStorage.setItem(
    'ftb-onboarding-tour',
    JSON.stringify({
      schemaVersion: 1,
      completedAt: '2026-11-19T00:00:00.000Z',
    }),
  )
}
