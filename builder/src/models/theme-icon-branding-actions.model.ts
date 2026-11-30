import type { IconPackName, ResourceIconKey } from '@/models/icons.model'
import type { PanelBrandingSetting, PanelBrandingSettings } from '@/models/panel-branding.model'

export type ThemeIconBrandingActions = {
  setIconPack: (value: IconPackName) => void
  setSemanticResourceIcon: (key: ResourceIconKey, icon: string) => void
  resetSemanticResourceIcon: (key: ResourceIconKey) => void
  resetIconConfiguration: () => void
  setBranding: (settings: PanelBrandingSettings) => void
  setBrandingSetting: (setting: PanelBrandingSetting, value: PanelBrandingSettings[PanelBrandingSetting]) => void
  resetBranding: () => void
  resetBrandingSetting: (setting: PanelBrandingSetting) => void
}
