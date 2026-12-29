import type { RegistryEntry } from '@/models/theme-registry.model'
import { showcaseEntry } from '@/registry/theme-registry-catalog-showcases-entry'

const colorControl: RegistryEntry['controls'][number] = { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } }

export const supportRegistryEntries: readonly RegistryEntry[] = [
  showcaseEntry('support.avatar', 'Avatar', 'support', ['.fi-avatar'], [], []),
  showcaseEntry('support.badge', 'Badge', 'support', ['.fi-badge'], [], [], [colorControl]),
  showcaseEntry('support.breadcrumbs', 'Breadcrumbs', 'support', ['.fi-breadcrumbs'], ['ltr', 'rtl'], ['default'], [colorControl]),
  showcaseEntry('support.dropdown', 'Dropdown', 'support', ['.fi-dropdown', '.fi-dropdown-panel'], [], []),
  showcaseEntry('support.icon-button', 'Icon button', 'support', ['.fi-icon-btn'], [], []),
  showcaseEntry('support.icon', 'Icon', 'support', ['.fi-icon'], [], []),
  showcaseEntry('support.input', 'Input wrapper', 'support', ['.fi-input-wrp', '.fi-input'], [], [], [colorControl]),
  showcaseEntry('support.link', 'Link', 'support', ['.fi-link'], [], [], [colorControl]),
  showcaseEntry('support.loading-indicator', 'Loading indicator', 'support', ['.fi-loading-indicator'], [], ['loading']),
  showcaseEntry('support.loading-section', 'Loading section', 'support', ['.fi-loading-section'], [], ['loading']),
  showcaseEntry('support.pagination', 'Pagination', 'support', ['.fi-pagination'], [], [], [colorControl]),
  showcaseEntry(
    'support.tooltip',
    'Tooltip',
    'support',
    ['.tippy-box', '.tippy-arrow'],
    [],
    [],
    [
      { id: 'background', controlKind: 'css-variable', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
      colorControl,
    ],
  ),
]
