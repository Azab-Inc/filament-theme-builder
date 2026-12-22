const chartControlCatalog = @json(json_decode(file_get_contents(resource_path('theme-registry/filament-chart-controls.json')), true));
for (const control of chartControlCatalog) {
    const identity = `${control.targetId}\u0000${control.id}`;
    controlDefinitions.set(identity, { type: control.type, component: 'dashboard', variants: [], states: ['default'], chartControl: control });
    semanticOverrideMappings.set(identity, { selector: control.selector, property: control.property });
}
const validChartControlValue = (value, control) => control.type === 'number'
    ? typeof value === 'number' && Number.isFinite(value) && value >= control.min && value <= control.max
    : typeof value === 'string' && control.keywords.includes(value);
