export default function createPreviewChartRenderer({
    document,
    window,
    fixtures,
    variants,
    notify = () => undefined,
    warn = (...args) => console.warn(...args),
}) {
    const TYPES = variants.types
    const COLOR_FIELDS = variants.colorFields
    const LIMITS = variants.limits
    const KEY_PATTERN = new RegExp(variants.chartKeyPattern)
    const INDEX_PATTERN = new RegExp(variants.seriesIndexPattern)
    const COLOR_PATTERN = /^(?:#[\da-f]{6}(?:[\da-f]{2})?|rgba\(\s*(?:25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(?:25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(?:25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(?:0|1|0?\.\d+|1\.0+)\s*\))$/i
    const LABEL_PATTERN = /^[^<>\u0000-\u001f\u007f]{1,120}$/
    const DATASET_PROPERTIES = { background: 'backgroundColor', border: 'borderColor', pointBackground: 'pointBackgroundColor', pointBorder: 'pointBorderColor', hoverBackground: 'hoverBackgroundColor', hoverBorder: 'hoverBorderColor' }
    const FIXTURE_CONTRACT = 'ftb-demo-chart-fixtures@1'
    const FIXTURE_SCHEMA_VERSION = 1
    const FIXTURE_PATH_PATTERN = /^\/demo\/admin(?:\/[a-z0-9-]+)*$/
    const FIXTURE_CATALOG_KEYS = ['charts', 'contract', 'pages', 'schemaVersion']
    const FIXTURE_DEFINITION_KEYS = ['label', 'series', 'type']
    const BASE_TARGETS = [
        { id: 'chart.surface', label: 'Chart surface (background and border)' },
        { id: 'chart.axes.x', label: 'X axis (grid and text)' },
        { id: 'chart.axes.y', label: 'Y axis (grid and text)' },
        { id: 'chart.legend', label: 'Legend swatches' },
        { id: 'chart.tooltip', label: 'Tooltip (background, text, and border)' },
    ]
    const states = new Map()
    const wrapped = new WeakSet()
    const warned = new Set()
    const fixturesValid = validFixtureCatalog(fixtures)
    let activeProjection = null
    let lastInventory = []
    let lastInventorySignature = ''

    function isRecord(value) {
        return typeof value === 'object' && value !== null && !Array.isArray(value)
    }

    function exactKeys(value, keys) {
        const actual = Object.keys(value).sort()
        const expected = [...keys].sort()
        return actual.length === expected.length && actual.every((key, index) => key === expected[index])
    }

    function validFixtureCatalog(value) {
        if (!isRecord(value) || !exactKeys(value, FIXTURE_CATALOG_KEYS)) return false
        if (value.contract !== FIXTURE_CONTRACT || value.schemaVersion !== FIXTURE_SCHEMA_VERSION) return false
        if (!isRecord(value.pages) || !isRecord(value.charts)) return false
        const chartKeys = Object.keys(value.charts)
        if (chartKeys.length === 0 || chartKeys.length > LIMITS.maxCharts) return false
        for (const key of chartKeys) {
            const definition = value.charts[key]
            if (!isChartKey(key) || !isRecord(definition) || !exactKeys(definition, FIXTURE_DEFINITION_KEYS)) return false
            if (!validLabel(definition.label) || !isType(definition.type) || !Array.isArray(definition.series)) return false
            if (definition.series.length === 0 || definition.series.length > LIMITS.maxSeries) return false
            if (definition.series.some((label) => !validLabel(label))) return false
        }
        for (const [path, keys] of Object.entries(value.pages)) {
            if (!FIXTURE_PATH_PATTERN.test(path) || !Array.isArray(keys) || keys.length === 0 || keys.length > LIMITS.maxCharts) return false
            if (new Set(keys).size !== keys.length) return false
            if (keys.some((key) => !isChartKey(key) || !Object.prototype.hasOwnProperty.call(value.charts, key))) return false
        }
        return true
    }

    function isChartKey(value) {
        return typeof value === 'string' && KEY_PATTERN.test(value)
    }

    function isType(value) {
        return typeof value === 'string' && TYPES.includes(value)
    }

    function isColor(value) {
        return typeof value === 'string' && value.length <= 64 && COLOR_PATTERN.test(value)
    }

    function validLabel(value) {
        return typeof value === 'string' && value.trim() === value && LABEL_PATTERN.test(value)
    }

    function validCharts(charts) {
        if (!isRecord(charts)) return false
        const keys = Object.keys(charts)
        if (keys.length > LIMITS.maxCharts) return false
        for (const key of keys) {
            if (!isChartKey(key) || !validChart(charts[key])) return false
        }
        return true
    }

    function validChart(config) {
        if (!isRecord(config)) return false
        const keys = Object.keys(config)
        if (keys.some((key) => key !== 'type' && key !== 'series')) return false
        if (config.type !== undefined && !isType(config.type)) return false
        if (config.series !== undefined && !validSeries(config.series)) return false
        return config.type !== undefined || config.series !== undefined
    }

    function validSeries(series) {
        if (!isRecord(series)) return false
        const indexes = Object.keys(series)
        if (indexes.length < 1 || indexes.length > LIMITS.maxSeries) return false
        return indexes.every((index) => {
            if (!INDEX_PATTERN.test(index) || Number(index) >= LIMITS.maxSeries) return false
            const palette = series[index]
            if (!isRecord(palette)) return false
            if (Object.keys(palette).some((key) => !['label', 'light', 'dark'].includes(key))) return false
            if (palette.label !== undefined && !validLabel(palette.label)) return false
            if (palette.light === undefined && palette.dark === undefined) return false
            return ['light', 'dark'].every((mode) => palette[mode] === undefined || validColors(palette[mode]))
        })
    }

    function validColors(colors) {
        if (!isRecord(colors)) return false
        const fields = Object.keys(colors)
        if (fields.length === 0) return false
        return fields.every((field) => COLOR_FIELDS.includes(field) && isColor(colors[field]))
    }

    function deriveProjection(charts, mode) {
        const projected = {}
        for (const [key, config] of Object.entries(charts)) {
            const entry = {}
            if (config.type !== undefined) entry.type = config.type
            const series = {}
            for (const [index, palette] of Object.entries(config.series ?? {})) {
                const resolved = {}
                for (const field of COLOR_FIELDS) {
                    const value = mode === 'dark' ? palette.dark?.[field] ?? palette.light?.[field] : palette.light?.[field]
                    if (value !== undefined) resolved[field] = value
                }
                if (Object.keys(resolved).length > 0 && palette.label !== undefined) resolved.label = palette.label
                if (Object.keys(resolved).length > 0) series[index] = resolved
            }
            if (Object.keys(series).length > 0) entry.series = series
            if (entry.type !== undefined || entry.series !== undefined) projected[key] = entry
        }
        return { schemaVersion: 1, mode, charts: projected }
    }

    function isAcceptedProjection(projection, mode, charts) {
        if (!validCharts(charts) || !isRecord(projection)) return false
        const keys = Object.keys(projection)
        if (keys.length !== 3 || !['schemaVersion', 'mode', 'charts'].includes(keys[0]) || !['schemaVersion', 'mode', 'charts'].includes(keys[1]) || !['schemaVersion', 'mode', 'charts'].includes(keys[2])) return false
        if (projection.schemaVersion !== 1 || projection.mode !== mode || !isRecord(projection.charts)) return false
        const chartKeys = Object.keys(projection.charts)
        if (chartKeys.length > LIMITS.maxCharts || chartKeys.some((key) => !isChartKey(key) || !validProjectedChart(projection.charts[key], charts[key]))) return false
        return JSON.stringify(projection) === JSON.stringify(deriveProjection(charts, mode))
    }

    function validProjectedChart(entry, config) {
        if (!isRecord(entry) || !isRecord(config) || Object.keys(entry).some((key) => key !== 'type' && key !== 'series')) return false
        if (entry.type !== undefined && (!isType(entry.type) || config.type !== entry.type)) return false
        if (entry.type === undefined && entry.series === undefined) return false
        if (entry.series === undefined) return true
        if (!isRecord(entry.series) || Object.keys(entry.series).length < 1 || Object.keys(entry.series).length > LIMITS.maxSeries) return false
        return Object.entries(entry.series).every(([index, series]) => validProjectedSeries(series, config.series?.[index]))
    }

    function validProjectedSeries(value, palette) {
        if (!isRecord(value) || !isRecord(palette)) return false
        if (Object.keys(value).some((key) => key !== 'label' && !COLOR_FIELDS.includes(key))) return false
        if (value.label !== undefined && (!validLabel(value.label) || palette.label !== value.label)) return false
        const fields = COLOR_FIELDS.filter((field) => value[field] !== undefined)
        if (fields.length === 0) return false
        return fields.every((field) => isColor(value[field]) && (palette.light?.[field] !== undefined || palette.dark?.[field] !== undefined))
    }

    function warnOnce(key, message) {
        if (warned.has(key)) return
        warned.add(key)
        warn(`[filament-theme-builder] ${message}`)
    }

    function getComponent(root) {
        try {
            const Alpine = window.Alpine
            return Alpine && typeof Alpine.$data === 'function' ? Alpine.$data(root) : null
        } catch {
            return null
        }
    }

    function snapshotDatasetColors(chart) {
        const datasets = Array.isArray(chart.data?.datasets) ? chart.data.datasets : []
        return datasets.map((dataset) => {
            const snapshot = {}
            for (const field of COLOR_FIELDS) {
                const property = DATASET_PROPERTIES[field]
                const present = Object.prototype.hasOwnProperty.call(dataset ?? {}, property)
                snapshot[field] = present ? { present: true, value: dataset[property] } : { present: false }
            }
            return snapshot
        })
    }

    function captureNative(state, chart) {
        state.nativeType = chart.config?.type
        state.nativeColors = snapshotDatasetColors(chart)
        state.nativeOptions = cloneValue(chart.options)
        const labels = chart.options?.plugins?.legend?.labels
        state.hasNativeGenerateLabels = Boolean(labels && typeof labels.generateLabels === 'function')
        state.nativeGenerateLabels = state.hasNativeGenerateLabels ? labels.generateLabels : undefined
    }

    function refreshNativeColors(state, chart) {
        state.nativeColors = snapshotDatasetColors(chart)
    }

    function cloneValue(value, seen = new WeakMap(), depth = 0) {
        if (depth > 12 || value === null || typeof value !== 'object') return value
        if (seen.has(value)) return seen.get(value)
        if (Array.isArray(value)) {
            const copy = []
            seen.set(value, copy)
            for (const entry of value) copy.push(cloneValue(entry, seen, depth + 1))
            return copy
        }
        const tag = Object.prototype.toString.call(value)
        if (tag !== '[object Object]') return value
        const copy = {}
        seen.set(value, copy)
        for (const [key, entry] of Object.entries(value)) copy[key] = cloneValue(entry, seen, depth + 1)
        return copy
    }

    function datasetShape(data) {
        if (!Array.isArray(data) || data.length === 0) return 'unknown'
        if (data.every((entry) => typeof entry === 'number' && Number.isFinite(entry))) return 'number'
        const objects = data.filter((entry) => isRecord(entry) && typeof entry.x === 'number' && Number.isFinite(entry.x) && typeof entry.y === 'number' && Number.isFinite(entry.y))
        if (objects.length === 0) return data.some((entry) => typeof entry === 'number') ? 'mixed' : 'unknown'
        if (objects.length !== data.length) return 'mixed'
        return data.every((entry) => typeof entry.r === 'number' && Number.isFinite(entry.r)) ? 'bubble' : 'scatter'
    }

    function typeCompatible(type, datasets) {
        const shapes = (Array.isArray(datasets) ? datasets : []).map((dataset) => datasetShape(dataset?.data))
        if (shapes.length === 0 || shapes.length > LIMITS.maxSeries) return false
        if (type === 'scatter') return shapes.every((shape) => shape === 'scatter' || shape === 'bubble')
        if (type === 'bubble') return shapes.every((shape) => shape === 'bubble')
        return shapes.every((shape) => shape === 'number')
    }

    function safeLabel(label) {
        return typeof label === 'string' && validLabel(label) ? label : ''
    }

    function datasetDarken(value, amount) {
        const darken = (color) => {
            if (typeof color !== 'string') return color
            const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})([\da-f]{2})?$/i.exec(color)
            if (hex) {
                const channels = hex.slice(1, 4).map((part) => Math.max(0, Math.round(parseInt(part, 16) * (1 - amount))))
                return `rgb(${channels.join(', ')})`
            }
            const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(color)
            if (rgb) return `rgb(${rgb.slice(1, 4).map((part) => Math.max(0, Math.round(Number(part) * (1 - amount)))).join(', ')})`
            return color
        }
        return Array.isArray(value) ? value.map(darken) : darken(value)
    }

    function normalizeTypeOptions(state, component, options, type, previousType, Ctor) {
        options.animation ??= {}
        options.animation.duration ??= 0
        options.font ??= {}
        if (!options.font.family) options.font.family = window.getComputedStyle(component.$el).fontFamily
        options.responsive ??= false
        const canvas = component.$refs?.canvas
        options.maintainAspectRatio ??= Boolean(canvas?.style?.maxHeight && canvas.style.maxHeight !== '100%')
        options.pointHitRadius ??= 4
        options.scales ??= {}
        options.scales.x ??= {}
        options.scales.x.border ??= {}
        options.scales.x.border.display ??= false
        options.scales.x.grid ??= {}
        options.scales.x.grid.display ??= false
        options.scales.y ??= {}
        options.scales.y.border ??= {}
        options.scales.y.border.display ??= false
        options.scales.y.grid ??= {}
        const radial = ['doughnut', 'pie', 'polarArea'].includes(type)
        if (radial) {
            options.scales.x.display ??= false
            options.scales.y.display ??= false
            options.scales.y.grid.display ??= false
        } else if (['doughnut', 'pie', 'polarArea'].includes(previousType)) {
            if (options.scales.x.display === false) delete options.scales.x.display
            if (options.scales.y.display === false) delete options.scales.y.display
            if (options.scales.y.grid.display === false) delete options.scales.y.grid.display
        }
        if (type === 'polarArea') {
            options.scales.r ??= {}
            options.scales.r.grid ??= {}
            options.scales.r.ticks ??= {}
            options.scales.r.ticks.backdropColor ??= 'transparent'
        }
        options.plugins ??= {}
        options.plugins.legend ??= {}
        options.plugins.legend.labels ??= {}
        const labels = options.plugins.legend.labels
        if (state.hasNativeGenerateLabels) labels.generateLabels = state.nativeGenerateLabels
        else delete labels.generateLabels
        if (radial && !labels.generateLabels) {
            const defaults = Ctor.overrides?.[type]?.plugins?.legend?.labels?.generateLabels
            if (typeof defaults === 'function') {
                labels.generateLabels = (chart) => defaults(chart).map((label) => ({ ...label, strokeStyle: datasetDarken(label.fillStyle, 0.2) }))
            }
        }
    }

    function applyCssThemeOptions(component, options, type) {
        if (typeof component.getChartColors !== 'function' || typeof component.getChartCustomProperties !== 'function') return
        const {
            backgroundColor,
            borderColor,
            textColor,
            gridColor,
            tooltipBackgroundColor,
            tooltipTextColor,
            tooltipBorderColor,
        } = component.getChartColors()
        const resolvedBorderColor = component.userBorderColor ?? borderColor
        options.backgroundColor = component.userBackgroundColor ?? backgroundColor
        options.borderColor = resolvedBorderColor
        options.color = component.userTextColor ?? textColor
        options.pointBackgroundColor = component.userPointBackgroundColor ?? resolvedBorderColor
        options.elements ??= {}
        options.elements.bar ??= {}
        options.elements.bar.borderColor = resolvedBorderColor
        if (component.$refs?.tooltipBackgroundColorElement) {
            options.plugins ??= {}
            options.plugins.tooltip ??= {}
            options.plugins.tooltip.backgroundColor = component.userTooltipBackgroundColor ?? tooltipBackgroundColor
            options.plugins.tooltip.titleColor = component.userTooltipTitleColor ?? tooltipTextColor
            options.plugins.tooltip.bodyColor = component.userTooltipBodyColor ?? tooltipTextColor
            options.plugins.tooltip.borderColor = component.userTooltipBorderColor ?? tooltipBorderColor
        }
        if (['doughnut', 'pie', 'polarArea'].includes(type)) {
            options.elements.arc ??= {}
            options.elements.arc.borderColor = typeof component.getSurroundingBackgroundColor === 'function' ? component.getSurroundingBackgroundColor() : '#ffffff'
        }
        options.scales ??= {}
        options.scales.x ??= { grid: {} }
        options.scales.x.grid ??= {}
        options.scales.y ??= { grid: {} }
        options.scales.y.grid ??= {}
        options.scales.x.grid.color = component.userXGridColor ?? gridColor
        options.scales.y.grid.color = component.userYGridColor ?? gridColor
        if (type === 'polarArea') {
            options.scales.r ??= { grid: {}, ticks: {} }
            options.scales.r.grid ??= {}
            options.scales.r.ticks ??= {}
            options.scales.r.grid.color = component.userRadialGridColor ?? gridColor
            options.scales.r.ticks.color = component.userRadialTicksColor ?? textColor
        }
        const props = component.getChartCustomProperties()
        options.borderWidth = component.userBorderWidth ?? props.borderWidth
        options.tension = component.userLineTension ?? props.lineTension
        options.pointStyle = component.userPointStyle ?? props.pointStyle
        options.pointRadius = component.userPointRadius ?? props.pointRadius
        if (type === 'bar') options.borderRadius = component.userBarBorderRadius ?? props.barBorderRadius
        options.plugins ??= {}
        options.plugins.tooltip ??= {}
        options.plugins.tooltip.cornerRadius = component.userTooltipCornerRadius ?? props.tooltipCornerRadius
        options.plugins.tooltip.borderWidth = component.userTooltipBorderWidth ?? props.tooltipBorderWidth
        const resolvedLegendRadius = component.userLegendBorderRadius ?? props.legendBorderRadius
        options.plugins.legend ??= {}
        options.plugins.legend.labels ??= {}
        options.plugins.legend.labels.borderRadius = resolvedLegendRadius
        options.plugins.legend.labels.useBorderRadius = component.userLegendUseBorderRadius ?? resolvedLegendRadius > 0
        options.plugins.legend.labels.boxWidth = component.userLegendBoxWidth ?? props.legendBoxWidth
    }

    function restoreNativeColors(state, datasets) {
        if (!Array.isArray(datasets)) return
        datasets.forEach((dataset, index) => {
            const snapshot = state.nativeColors?.[index]
            if (!snapshot || !dataset) return
            for (const field of COLOR_FIELDS) {
                const property = DATASET_PROPERTIES[field]
                if (snapshot[field]?.present) dataset[property] = snapshot[field].value
                else delete dataset[property]
            }
        })
    }

    function applySeriesColors(state, chart, seriesProjection, key) {
        const datasets = Array.isArray(chart.data?.datasets) ? chart.data.datasets : []
        datasets.forEach((dataset, index) => {
            if (!isRecord(dataset)) return
            let palette = seriesProjection[String(index)]
            if (palette && palette.label !== undefined && dataset.label !== palette.label) {
                warnOnce(`label:${key}:${index}:${palette.label}:${String(dataset.label)}`, `Chart series ${key}[${index}] label guard mismatch; native colors remain.`)
                palette = undefined
            }
            const snapshot = state.nativeColors?.[index]
            const chartType = chart.config?.type
            const scatterBorder = chartType === 'scatter' && palette?.border !== undefined
            for (const field of COLOR_FIELDS) {
                const property = DATASET_PROPERTIES[field]
                if (palette && palette[field] !== undefined) {
                    dataset[property] = palette[field]
                    if (chartType === 'scatter' && field === 'border' && palette.pointBackground === undefined) dataset.pointBackgroundColor = palette[field]
                } else if (chartType === 'scatter' && field === 'pointBackground' && scatterBorder) {
                    dataset.pointBackgroundColor = palette.border
                } else if (snapshot?.[field]?.present) dataset[property] = snapshot[field].value
                else if (snapshot) delete dataset[property]
            }
        })
    }

    function recreateChart(state, chart, component, type, projectedSeries) {
        const Ctor = chart.constructor
        if (typeof Ctor !== 'function' || typeof Ctor.getChart !== 'function') {
            warnOnce(`constructor:${state.key}`, `Chart constructor unavailable for ${state.key}; chart type change was not applied.`)
            return false
        }
        const canvas = chart.canvas ?? component.$refs?.canvas ?? state.root.querySelector('canvas')
        if (!canvas) return false
        const options = cloneValue(state.nativeOptions ?? chart.options)
        const data = cloneValue(chart.data)
        restoreNativeColors(state, data?.datasets)
        const previousType = chart.config?.type
        normalizeTypeOptions(state, component, options, type, previousType, Ctor)
        applyCssThemeOptions(component, options, type)
        try {
            chart.destroy()
            const plugins = Array.isArray(window.filamentChartJsPlugins) ? window.filamentChartJsPlugins : []
            state.chart = new Ctor(canvas, { type, data, options, plugins })
        } catch (error) {
            warnOnce(`recreate:${state.key}:${type}`, `Chart recreation failed for ${state.key}: ${error instanceof Error ? error.message : String(error)}`)
            return false
        }
        applySeriesColors(state, state.chart, projectedSeries, state.key)
        return true
    }

    function applyState(state) {
        if (!state.component || !state.chart) return
        const projected = activeProjection?.charts?.[state.key]
        const desiredType = projected?.type ?? state.nativeType
        if (!isType(desiredType)) return
        let recreated = false
        if (state.chart.config?.type !== desiredType) {
            if (!typeCompatible(desiredType, state.chart.data?.datasets)) {
                warnOnce(`incompatible:${state.key}:${desiredType}`, `Chart type ${desiredType} is incompatible with ${state.key} datasets; not applied.`)
            } else {
                recreated = recreateChart(state, state.chart, state.component, desiredType, projected?.series ?? {})
            }
        }
        if (!state.chart) return
        if (!recreated) {
            applyCssThemeOptions(state.component, state.chart.options, state.chart.config?.type)
            applySeriesColors(state, state.chart, projected?.series ?? {}, state.key)
        }
        state.chart.update('resize')
    }

    function onDataUpdated(state) {
        if (!state.component || !state.chart) return
        try {
            const current = typeof state.component.getChart === 'function' ? state.component.getChart() : null
            if (current) state.chart = current
            refreshNativeColors(state, state.chart)
            if (activeProjection) applyState(state)
        } catch (error) {
            warnOnce(`data:${state.key}`, `Chart data update re-apply failed for ${state.key}: ${error instanceof Error ? error.message : String(error)}`)
        }
    }

    function wrapUpdate(component, state) {
        if (wrapped.has(component) || typeof component.updateChartData !== 'function') return
        wrapped.add(component)
        const original = component.updateChartData
        component.updateChartData = function (...args) {
            const result = original.apply(this, args)
            onDataUpdated(state)
            return result
        }
    }

    function baseTargets(chartKey) {
        return BASE_TARGETS.map((target) => chartKey ? { ...target, chartKey } : { ...target })
    }

    function seriesTargetLabel(index, rawLabel) {
        const label = safeLabel(rawLabel)
        if (!label) return `Series ${index}`
        const candidate = `Series ${index}: ${label}`
        return validLabel(candidate) ? candidate : `Series ${index}`
    }

    function targetsFor(node) {
        let matched = null
        if (node && typeof node === 'object') {
            for (const state of states.values()) {
                if (state.root === node || (typeof state.root.contains === 'function' && state.root.contains(node))) { matched = state; break }
            }
        }
        const chartKey = matched && isChartKey(matched.key) ? matched.key : undefined
        const targets = baseTargets(chartKey)
        if (!chartKey) return targets
        const datasets = Array.isArray(matched.chart?.data?.datasets) ? matched.chart.data.datasets.slice(0, LIMITS.maxSeries) : []
        for (const [index, dataset] of datasets.entries()) {
            if (targets.length >= BASE_TARGETS.length + LIMITS.maxSeries) break
            targets.push({ id: `chart.series.${index}`, label: seriesTargetLabel(index, dataset?.label), chartKey, seriesIndex: index })
        }
        return targets
    }

    function sync() {
        if (!fixturesValid) {
            warnOnce('fixtures', 'Invalid demo chart fixture contract; chart keys are unavailable.')
            updateInventory([])
            for (const root of [...states.keys()]) states.delete(root)
            return
        }
        const pathname = typeof window?.location?.pathname === 'string' ? window.location.pathname : ''
        const pageKeys = FIXTURE_PATH_PATTERN.test(pathname) && Array.isArray(fixtures.pages?.[pathname]) ? fixtures.pages[pathname].slice(0, LIMITS.maxCharts) : []
        const roots = [...document.querySelectorAll('.fi-wi-chart .fi-wi-chart-canvas-ctn[x-data]')].slice(0, pageKeys.length)
        const activeRoots = new Set()
        roots.forEach((root, index) => {
            const key = pageKeys[index]
            if (!isChartKey(key)) return
            activeRoots.add(root)
            let state = states.get(root)
            if (state && state.key !== key) { states.delete(root); state = undefined }
            if (!state) {
                state = {
                    key,
                    root,
                    component: null,
                    chart: null,
                    nativeType: null,
                    nativeColors: [],
                    nativeOptions: null,
                    hasNativeGenerateLabels: false,
                    nativeGenerateLabels: undefined,
                    dirty: true,
                    appliedSignature: null,
                }
                states.set(root, state)
            }
            const component = getComponent(root)
            if (!component) return
            if (state.component !== component) { state.component = component; wrapUpdate(component, state) }
            let chart = null
            try { chart = typeof component.getChart === 'function' ? component.getChart() : null } catch { chart = null }
            if (!chart) return
            if (state.chart !== chart) {
                captureNative(state, chart)
                state.chart = chart
                state.dirty = true
                state.appliedSignature = null
            }
            const signature = JSON.stringify([activeProjection?.mode ?? 'light', activeProjection?.charts?.[key] ?? null])
            if (state.appliedSignature !== signature) { state.dirty = true; state.appliedSignature = signature }
            if (state.dirty) {
                state.dirty = false
                try { applyState(state) } catch (error) {
                    warnOnce(`apply:${key}`, `Chart renderer projection failed for ${key}: ${error instanceof Error ? error.message : String(error)}`)
                }
            }
        })
        for (const root of [...states.keys()]) {
            if (!activeRoots.has(root)) states.delete(root)
        }
        updateInventory(roots)
    }

    function updateInventory(roots) {
        const charts = []
        for (const root of roots) {
            const state = states.get(root)
            if (!state?.chart || !isType(state.chart.config?.type) || !isType(state.nativeType)) continue
            const datasets = Array.isArray(state.chart.data?.datasets) ? state.chart.data.datasets.slice(0, LIMITS.maxSeries) : []
            charts.push({
                key: state.key,
                type: state.chart.config.type,
                nativeType: state.nativeType,
                series: datasets.map((dataset, index) => ({
                    index,
                    label: safeLabel(dataset?.label),
                    shape: datasetShape(dataset?.data),
                })),
            })
        }
        const signature = JSON.stringify(charts)
        if (signature === lastInventorySignature) return
        lastInventorySignature = signature
        lastInventory = charts
        notify(charts)
    }

    function setProjection(projection) {
        activeProjection = projection
        for (const state of states.values()) {
            state.dirty = true
            state.appliedSignature = null
        }
        sync()
    }

    return {
        sync,
        setProjection,
        targetsFor,
        isManaged: (root) => states.has(root),
        inventory: () => lastInventory,
        isAcceptedProjection,
        validCharts,
        datasetShape,
        typeCompatible,
        deriveProjection,
    }
}
