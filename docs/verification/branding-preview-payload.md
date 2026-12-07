# Branding preview payload diagnostic

`node scripts/branding-preview-payload.mjs` builds the base64 `ftb_branding`
query value used to preview panel branding. It reuses the builder's authoritative
defaults and validation from `builder/src/utils/panel-branding-validation.ts`
rather than maintaining a second copy of the rules.

## Usage

```sh
node scripts/branding-preview-payload.mjs
node scripts/branding-preview-payload.mjs --json '{"appName":"Acme Admin"}'
node scripts/branding-preview-payload.mjs --input branding.json --base-url http://127.0.0.1:4175/demo/admin
node scripts/branding-preview-payload.mjs --json '{"appName":"Acme Admin"}' --format json
```

The output includes the complete settings object, the base64 payload, and an
optional full preview URL. `--format json` emits the same fields as JSON.
`--base-url` must be an absolute `http` or `https` URL; an existing
`ftb_branding` query parameter is replaced and URL fragments are preserved.

## Defaults, invalid input, and fallback

- Missing top-level settings inherit the authoritative defaults.
- When `explicitSettings` is omitted, the settings supplied by the caller are
  marked explicit so the preview applies them instead of inheriting host values.
- Invalid input is never coerced. The command reports the failing path and
  message, emits the authoritative default payload, and exits `2`.
- Valid input exits `0`; unreadable files and malformed JSON exit `1`; missing
  option values, unknown arguments, conflicting inputs, unsupported formats, and
  invalid base URLs exit `2`.

A regression test sends generated payloads through the production PHP
`PanelBrandingSettings::validatedQueryPayload` boundary. The helper therefore
does not relax the production validation contract; it only completes missing
settings before applying that contract.

## Related

- Theme import and relay boundaries: [`ARCHITECTURE.md`](../../ARCHITECTURE.md#verification-and-local-mcp-navigation)
- Production relay note: [`actual-client-verification.md`](../ai-operability/actual-client-verification.md#production-note)
