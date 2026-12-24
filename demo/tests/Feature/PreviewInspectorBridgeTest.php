<?php

namespace Tests\Feature;

use Tests\TestCase;

class PreviewInspectorBridgeTest extends TestCase
{
    public function test_preview_bridge_marks_installation_only_after_registering_handlers(): void
    {
        $body = $this->get('/demo/admin/login')->assertOk()->getContent();

        $markerPosition = strpos($body, 'window.__ftbPreviewContextBridgeInstalled = true;');
        $handlerPosition = strpos($body, "window.addEventListener('click'");

        $this->assertIsInt($markerPosition);
        $this->assertIsInt($handlerPosition);
        $this->assertGreaterThan($handlerPosition, $markerPosition);
    }

    public function test_preview_bridge_contains_the_versioned_inspector_channel(): void
    {
        $this->get('/demo/admin/login')
            ->assertOk()
            ->assertSee('INSPECTOR_PROTOCOL_VERSION', false)
            ->assertSee("'ftb:inspector:enable'", false)
            ->assertSee("'ftb:inspector:disable'", false)
            ->assertSee("'ftb:inspector:hover'", false)
            ->assertSee("'ftb:inspector:select'", false)
            ->assertSee('event.source !== window.parent', false)
            ->assertSee('allowedOrigins.includes(event.origin)', false)
            ->assertSee('ftb-inspector-hover', false)
            ->assertSee('ftb-inspector-selected', false)
            ->assertSee('candidateSelectors', false)
            ->assertSee('compoundSelectors', false)
            ->assertSee('clearInspector', false);
    }

    public function test_preview_bridge_contains_the_v4_raw_override_projection_contract(): void
    {
        $this->get('/demo/admin/login')
            ->assertOk()
            ->assertSee('rawOverrides', false)
            ->assertSee('isSafeRawOverride', false)
            ->assertSee('ftb-managed-theme', false)
            ->assertSee('rawOverrideRules', false)
            ->assertSee('url\\s*\\(', false);
    }

    public function test_preview_bridge_validates_and_retries_unique_element_id_assignments(): void
    {
        $this->get('/demo/admin/login')
            ->assertOk()
            ->assertSee('uniqueElementIds', false)
            ->assertSee('isSafeUniqueAssignments', false)
            ->assertSee('uniqueSelectorId', false)
            ->assertSee('applyUniqueElementIds', false)
            ->assertSee('hasApplicationOwnedIdCollision', false)
            ->assertSee('node !== target', false)
            ->assertSee('bridgeAssignedTargets', false)
            ->assertSee('document.querySelectorAll(assignment.sourceSelector)[assignment.matchIndex]', false)
            ->assertSee('(?::(?:hover|focus))?', false)
            ->assertSee('data-ftb-unique-id', false);
    }

    public function test_preview_bridge_keeps_raw_allowlist_and_duplicate_rejection_in_sync_with_builder_contract(): void
    {
        $response = $this->get('/demo/admin/login')->assertOk();

        foreach ([
            'color', 'background-color', 'border-color', 'border-width', 'border-radius',
            'box-shadow', 'opacity', 'padding', 'margin', 'font-family', 'font-size',
            'font-weight', 'line-height', 'letter-spacing', 'text-decoration',
            'border-style', 'text-align', 'white-space',
        ] as $property) {
            $response->assertSee("'{$property}'", false);
        }

        $response
            ->assertSee('new Set(message.theme.rawOverrides.map((override) => override.selector)).size === message.theme.rawOverrides.length', false)
            ->assertSee('rawSelectorPattern', false)
            ->assertSee('isSafeRawPropertyValue', false)
            ->assertSee('rawOverrideRules', false);
    }

    public function test_preview_bridge_projects_all_supported_semantic_override_mappings(): void
    {
        $this->get('/demo/admin/login')
            ->assertOk()
            ->assertSee("['button.primary\\u0000background'", false)
            ->assertSee("['button.secondary\\u0000background'", false)
            ->assertSee("['form.product-name\\u0000background'", false)
            ->assertSee("['global.primary\\u0000primary'", false)
            ->assertSee('semanticOverrideMappings', false)
            ->assertSee("['hover', 'focus']", false)
            ->assertSee("states: ['default', 'hover']", false)
            ->assertSee("states: ['focus']", false)
            ->assertSee('semanticVariantTargets.get(override.targetId)?.stateSelectors?.[override.stateId]', false)
            ->assertSee('if (typeof stateSuffix !== \'string\') return false', false)
            ->assertSee('const selector = `${baseSelector}${stateSuffix}`', false)
            ->assertSee('"stateSelectors":{"default":"","hover":":hover"}', false)
            ->assertSee('"stateSelectors":{"focus":":focus"}', false)
            ->assertSee('supportedPseudoStates.includes(override.stateId)', false)
            ->assertDontSee("override.stateId === 'hover' ? 'hover' : 'focus'", false);
    }

    public function test_preview_bridge_validates_and_applies_catalog_owned_padding_projection(): void
    {
        $this->get('/demo/admin/login')
            ->assertOk()
            ->assertSee('paddingProjection', false)
            ->assertSee('isAcceptedPaddingProjection', false)
            ->assertSee("rule.targetId === 'tables.cell.generic'", false)
            ->assertDontSee("rule.selector.includes('.fi-ta-cell')", false)
            ->assertSee('paddingTargets', false)
            ->assertSee('isSafePaddingValue', false)
            ->assertSee('padding-${edge}', false);
    }

    public function test_preview_bridge_requires_v5_padding_messages(): void
    {
        $this->get('/demo/admin/login')
            ->assertOk()
            ->assertSee('includes(message.theme.schemaVersion)', false)
            ->assertSee('message.theme.padding', false)
            ->assertSee('paddingCatalog', false);
    }

    public function test_preview_bridge_validates_padding_context_ownership_and_explicit_sources(): void
    {
        $this->get('/demo/admin/login')
            ->assertOk()
            ->assertSee('target.variants.includes(rule.variantId)', false)
            ->assertSee('target.states.includes(rule.stateId)', false)
            ->assertSee('isValidPaddingContext', false)
            ->assertSee('sourceContext', false)
            ->assertSee('hasExplicitPaddingEdge', false);
    }

    public function test_preview_bridge_rejects_forged_sources_and_duplicate_padding_contexts(): void
    {
        $this->get('/demo/admin/login')
            ->assertOk()
            ->assertSee('isPaddingContextApplicable', false)
            ->assertSee('target.targetKind === \'leaf\'', false)
            ->assertSee('context.targetId !== target.id', false)
            ->assertSee('new Set(message.theme.padding.map(paddingIdentity)).size === message.theme.padding.length', false)
            ->assertSee('isSafePaddingRecord', false);
    }

    public function test_preview_bridge_validates_and_applies_chart_renderer_projection(): void
    {
        $this->get('/demo/admin/login')
            ->assertOk()
            ->assertSee('previewChartFixtures', false)
            ->assertSee('previewChartVariants', false)
            ->assertSee('ftb-demo-chart-fixtures@1', false)
            ->assertSee('createPreviewChartRenderer', false)
            ->assertSee('chartProjection', false)
            ->assertSee('chartRenderer.isAcceptedProjection', false)
            ->assertSee('chartRenderer.validCharts', false)
            ->assertSee('chartRenderer.setProjection', false)
            ->assertSee('if (chartRenderer.isManaged(root)) return;', false)
            ->assertSee("'ftb:preview:charts'", false)
            ->assertSee('postChartInventory', false)
            ->assertSee('chartRenderer.sync()', false)
            ->assertSee('chartRenderer.targetsFor(target)', false)
            ->assertSee('[5, 6, 7, 8, 9, 10, 11]', false)
            ->assertSee("'uniqueElementIds', 'locks', 'charts'", false);
    }

    public function test_preview_bridge_emits_bounded_structured_chart_targets_for_canvas_surfaces(): void
    {
        $this->get('/demo/admin/login')
            ->assertOk()
            ->assertSee("target.closest('.fi-wi-chart-canvas-ctn')", false)
            ->assertSee("return { kind: 'chart-surface' }", false)
            ->assertSee('chartTargets', false)
            ->assertSee('targetScope?.kind === \'chart-surface\'', false)
            ->assertDontSee('querySelectorAll(\'.ftb-chart-point', false);
    }
}
