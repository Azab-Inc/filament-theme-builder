import type { ThemeStateCurrent } from '@/models/theme.model'
import { detectThemeExportHandoffFeatures } from '@/utils/theme-export-handoff-features'
import { panelBrandingFontCommentLines, panelBrandingNeedsWidthEnum, panelBrandingProviderCalls } from '@/utils/panel-branding-export'
import { panelProviderIconCallLines } from '@/utils/icon-export'

const BASE_IMPORTS: string[] = [
  'use Filament\\Http\\Middleware\\Authenticate;',
  'use Filament\\Http\\Middleware\\AuthenticateSession;',
  'use Filament\\Http\\Middleware\\DisableBladeIconComponents;',
  'use Filament\\Http\\Middleware\\DispatchServingFilamentEvent;',
  'use Filament\\Pages\\Dashboard;',
  'use Filament\\Panel;',
  'use Filament\\PanelProvider;',
  'use Illuminate\\Cookie\\Middleware\\AddQueuedCookiesToResponse;',
  'use Illuminate\\Cookie\\Middleware\\EncryptCookies;',
  'use Illuminate\\Foundation\\Http\\Middleware\\PreventRequestForgery;',
  'use Illuminate\\Routing\\Middleware\\SubstituteBindings;',
  'use Illuminate\\Session\\Middleware\\StartSession;',
  'use Illuminate\\View\\Middleware\\ShareErrorsFromSession;',
]

const MIDDLEWARE: string[] = [
  'EncryptCookies::class',
  'AddQueuedCookiesToResponse::class',
  'StartSession::class',
  'AuthenticateSession::class',
  'ShareErrorsFromSession::class',
  'PreventRequestForgery::class',
  'SubstituteBindings::class',
  'DisableBladeIconComponents::class',
  'DispatchServingFilamentEvent::class',
]

export function exportPanelProviderCompleteExamplePhp(theme: Readonly<ThemeStateCurrent>): string {
  const features: ReturnType<typeof detectThemeExportHandoffFeatures> = detectThemeExportHandoffFeatures(theme)
  const calls: string[] = [
    ...panelBrandingProviderCalls(theme.branding),
    ...(features.icons ? panelProviderIconCallLines(theme.icons) : []),
  ]
  const imports: string[] = [...BASE_IMPORTS]
  if (panelBrandingNeedsWidthEnum(theme.branding)) imports.push('use Filament\\Support\\Enums\\Width;')
  const lines: string[] = [
    '<?php',
    '',
    '// Filament Theme Builder — complete AdminPanelProvider example.',
    '// EXAMPLE ONLY: adapt this file to your application. Do not overwrite an existing provider without preserving its unrelated configuration.',
    '// Snippet mode is the recommended default for existing applications.',
    '// Installation: copy referenced branding assets into public/images/branding/ and load the selected font through your application\'s own font pipeline before using this provider.',
    ...panelBrandingFontCommentLines(theme.branding),
    '',
    'namespace App\\Providers\\Filament;',
    '',
    ...imports,
    '',
    'class AdminPanelProvider extends PanelProvider',
    '{',
    '    public function panel(Panel $panel): Panel',
    '    {',
    '        return $panel',
    '            ->default()',
    "            ->id('admin')",
    "            ->path('admin')",
    '            ->login()',
    ...calls.map((line: string): string => `            ${line}`),
    "            ->viteTheme('resources/css/filament/admin/theme.css')",
    '            ->pages([',
    '                Dashboard::class,',
    '            ])',
    '            ->middleware([',
    ...MIDDLEWARE.map((line: string): string => `                ${line},`),
    '            ])',
    '            ->authMiddleware([',
    '                Authenticate::class,',
    '            ]);',
    '    }',
    '}',
    '',
  ]
  return lines.join('\n')
}
