import type { RegistryEntry, FilamentRegistry, RegistryControl } from '@/models/theme-registry.model'

export const backgroundControl: RegistryControl = {
  id: 'background',
  valueType: 'color' as const,
  controlKind: 'css' as const,
  supportLevel: 'verified' as const,
  projection: ['preview-css', 'export-css'] as const,
  constraints: { pattern: /^#[\da-f]{6}$/i },
}

export const buttonEntry: RegistryEntry = {
  id: 'button.primary',
  label: 'Primary button',
  family: 'button',
  coverageStatus: 'partial',
  selectors: ['.fi-btn-primary'],
  controls: [backgroundControl],
  variants: ['primary', 'secondary'],
  states: ['default', 'hover'],
  filamentCompatibility: '5.x',
}

// Lookup must still fail closed if an untrusted/noncanonical registry is ambiguous.
export function createTestRegistry(): FilamentRegistry {
  return { entries: [
    { ...buttonEntry, selectors: ['.fi-shared'] },
    { ...buttonEntry, id: 'button.secondary', label: 'Secondary button', selectors: ['.fi-shared'] },
  ] }
}
