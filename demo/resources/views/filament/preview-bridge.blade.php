<script id="ftb-preview-bridge">
    (() => {
        if (window.__ftbPreviewContextBridgeInstalled) return;
        if (window.parent !== window) document.documentElement.setAttribute('data-clarity-mask', 'true');
        const configuredOrigins = @json(config('preview.allowed_origins'));
        const allowedOrigins = configuredOrigins.length > 0 ? configuredOrigins : [window.location.origin];
        const previewContextKey = 'ftb_branding';
        const previewContext = @json(\App\Support\Branding\PanelBrandingSettings::validatedQueryPayload(request()));
        const livewireUpdateUrl = @json(route('default-livewire.update'));
        const contextualUrl = (value, allowLivewire = false) => {
            if (!previewContext || typeof value !== 'string') return null;
            let url;
            try { url = new URL(value, window.location.href); } catch { return null; }
            const isPreviewRoute = url.origin === window.location.origin && (url.pathname === '/demo/admin' || url.pathname.startsWith('/demo/admin/'));
            const isLivewireUpdate = allowLivewire && url.href.split('?')[0] === livewireUpdateUrl;
            if (!isPreviewRoute && !isLivewireUpdate) return null;
            url.searchParams.set(previewContextKey, previewContext);
            return url.href;
        };
        const propagatePreviewContext = (value, allowLivewire = false) => contextualUrl(value, allowLivewire) ?? value;
        const patchFetch = window.fetch.bind(window);
        window.fetch = (input, init) => {
            if (input instanceof Request) {
                const request = init === undefined ? input : new Request(input, init);
                return patchFetch(new Request(propagatePreviewContext(request.url, true), request));
            }
            if (typeof input === 'string') return patchFetch(propagatePreviewContext(input, true), init);
            return patchFetch(input, init);
        };
        const patchOpen = XMLHttpRequest.prototype.open;
        XMLHttpRequest.prototype.open = function (method, url, ...rest) {
            return patchOpen.call(this, method, propagatePreviewContext(url, true), ...rest);
        };
        window.addEventListener('click', (event) => {
            if (event.defaultPrevented || document.documentElement.classList.contains('ftb-inspector-enabled') || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
            if (!anchor) return;
            const destination = contextualUrl(anchor.href);
            if (!destination || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
            event.preventDefault();
            window.location.assign(destination);
        }, true);
        document.addEventListener('livewire:navigated', () => {
            if (!previewContext || new URL(window.location.href).searchParams.get(previewContextKey) === previewContext) return;
            const url = new URL(window.location.href);
            url.searchParams.set(previewContextKey, previewContext);
            window.history.replaceState(window.history.state, '', url.href);
        });
        const paddingCatalog = @json(json_decode(file_get_contents(resource_path('theme-registry/filament-padding-targets.json')), true));
        const previewChartFixtures = @json(json_decode(file_get_contents(resource_path('theme-registry/filament-chart-fixtures.json')), true));
        const previewChartVariants = @json(json_decode(file_get_contents(resource_path('theme-registry/filament-chart-variants.json')), true));
        const componentVariantCatalog = @json(json_decode(file_get_contents(resource_path('theme-registry/filament-component-variants.json')), true));
        const semanticVariantTargets = new Map(componentVariantCatalog.targets.map((target) => [target.id, target]));
        const paddingTargets = new Map(paddingCatalog.targets.map((target) => [target.id, target]));
        const paletteShades = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
        const paletteNames = ['primary', 'success', 'warning', 'danger', 'info', 'gray'];
        // Mirrored from builder/src/registry/tailwind-color-catalog.ts; parity is tested in the builder.
        const tailwindColorFamilies = ['red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose', 'slate', 'gray', 'zinc', 'neutral', 'stone', 'mauve', 'olive', 'mist', 'taupe'];
        const tailwindColorShades = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
        const tailwindColorValues = {
            red: ['oklch(97.1% .013 17.38)', 'oklch(93.6% .032 17.717)', 'oklch(88.5% .062 18.334)', 'oklch(80.8% .114 19.571)', 'oklch(70.4% .191 22.216)', 'oklch(63.7% .237 25.331)', 'oklch(57.7% .245 27.325)', 'oklch(50.5% .213 27.518)', 'oklch(44.4% .177 26.899)', 'oklch(39.6% .141 25.723)', 'oklch(25.8% .092 26.042)'],
            orange: ['oklch(98% .016 73.684)', 'oklch(95.4% .038 75.164)', 'oklch(90.1% .076 70.697)', 'oklch(83.7% .128 66.29)', 'oklch(75% .183 55.934)', 'oklch(70.5% .213 47.604)', 'oklch(64.6% .222 41.116)', 'oklch(55.3% .195 38.402)', 'oklch(47% .157 37.304)', 'oklch(40.8% .123 38.172)', 'oklch(26.6% .079 36.259)'],
            amber: ['oklch(98.7% .022 95.277)', 'oklch(96.2% .059 95.617)', 'oklch(92.4% .12 95.746)', 'oklch(87.9% .169 91.605)', 'oklch(82.8% .189 84.429)', 'oklch(76.9% .188 70.08)', 'oklch(66.6% .179 58.318)', 'oklch(55.5% .163 48.998)', 'oklch(47.3% .137 46.201)', 'oklch(41.4% .112 45.904)', 'oklch(27.9% .077 45.635)'],
            yellow: ['oklch(98.7% .026 102.212)', 'oklch(97.3% .071 103.193)', 'oklch(94.5% .129 101.54)', 'oklch(90.5% .182 98.111)', 'oklch(85.2% .199 91.936)', 'oklch(79.5% .184 86.047)', 'oklch(68.1% .162 75.834)', 'oklch(55.4% .135 66.442)', 'oklch(47.6% .114 61.907)', 'oklch(42.1% .095 57.708)', 'oklch(28.6% .066 53.813)'],
            lime: ['oklch(98.6% .031 120.757)', 'oklch(96.7% .067 122.328)', 'oklch(93.8% .127 124.321)', 'oklch(89.7% .196 126.665)', 'oklch(84.1% .238 128.85)', 'oklch(76.8% .233 130.85)', 'oklch(64.8% .2 131.684)', 'oklch(53.2% .157 131.589)', 'oklch(45.3% .124 130.933)', 'oklch(40.5% .101 131.063)', 'oklch(27.4% .072 132.109)'],
            green: ['oklch(98.2% .018 155.826)', 'oklch(96.2% .044 156.743)', 'oklch(92.5% .084 155.995)', 'oklch(87.1% .15 154.449)', 'oklch(79.2% .209 151.711)', 'oklch(72.3% .219 149.579)', 'oklch(62.7% .194 149.214)', 'oklch(52.7% .154 150.069)', 'oklch(44.8% .119 151.328)', 'oklch(39.3% .095 152.535)', 'oklch(26.6% .065 152.934)'],
            emerald: ['oklch(97.9% .021 166.113)', 'oklch(95% .052 163.051)', 'oklch(90.5% .093 164.15)', 'oklch(84.5% .143 164.978)', 'oklch(76.5% .177 163.223)', 'oklch(69.6% .17 162.48)', 'oklch(59.6% .145 163.225)', 'oklch(50.8% .118 165.612)', 'oklch(43.2% .095 166.913)', 'oklch(37.8% .077 168.94)', 'oklch(26.2% .051 172.552)'],
            teal: ['oklch(98.4% .014 180.72)', 'oklch(95.3% .051 180.801)', 'oklch(91% .096 180.426)', 'oklch(85.5% .138 181.071)', 'oklch(77.7% .152 181.912)', 'oklch(70.4% .14 182.503)', 'oklch(60% .118 184.704)', 'oklch(51.1% .096 186.391)', 'oklch(43.7% .078 188.216)', 'oklch(38.6% .063 188.416)', 'oklch(27.7% .046 192.524)'],
            cyan: ['oklch(98.4% .019 200.873)', 'oklch(95.6% .045 203.388)', 'oklch(91.7% .08 205.041)', 'oklch(86.5% .127 207.078)', 'oklch(78.9% .154 211.53)', 'oklch(71.5% .143 215.221)', 'oklch(60.9% .126 221.723)', 'oklch(52% .105 223.128)', 'oklch(45% .085 224.283)', 'oklch(39.8% .07 227.392)', 'oklch(30.2% .056 229.695)'],
            sky: ['oklch(97.7% .013 236.62)', 'oklch(95.1% .026 236.824)', 'oklch(90.1% .058 230.902)', 'oklch(82.8% .111 230.318)', 'oklch(74.6% .16 232.661)', 'oklch(68.5% .169 237.323)', 'oklch(58.8% .158 241.966)', 'oklch(50% .134 242.749)', 'oklch(44.3% .11 240.79)', 'oklch(39.1% .09 240.876)', 'oklch(29.3% .066 243.157)'],
            blue: ['oklch(97% .014 254.604)', 'oklch(93.2% .032 255.585)', 'oklch(88.2% .059 254.128)', 'oklch(80.9% .105 251.813)', 'oklch(70.7% .165 254.624)', 'oklch(62.3% .214 259.815)', 'oklch(54.6% .245 262.881)', 'oklch(48.8% .243 264.376)', 'oklch(42.4% .199 265.638)', 'oklch(37.9% .146 265.522)', 'oklch(28.2% .091 267.935)'],
            indigo: ['oklch(96.2% .018 272.314)', 'oklch(93% .034 272.788)', 'oklch(87% .065 274.039)', 'oklch(78.5% .115 274.713)', 'oklch(67.3% .182 276.935)', 'oklch(58.5% .233 277.117)', 'oklch(51.1% .262 276.966)', 'oklch(45.7% .24 277.023)', 'oklch(39.8% .195 277.366)', 'oklch(35.9% .144 278.697)', 'oklch(25.7% .09 281.288)'],
            violet: ['oklch(96.9% .016 293.756)', 'oklch(94.3% .029 294.588)', 'oklch(89.4% .057 293.283)', 'oklch(81.1% .111 293.571)', 'oklch(70.2% .183 293.541)', 'oklch(60.6% .25 292.717)', 'oklch(54.1% .281 293.009)', 'oklch(49.1% .27 292.581)', 'oklch(43.2% .232 292.759)', 'oklch(38% .189 293.745)', 'oklch(28.3% .141 291.089)'],
            purple: ['oklch(97.7% .014 308.299)', 'oklch(94.6% .033 307.174)', 'oklch(90.2% .063 306.703)', 'oklch(82.7% .119 306.383)', 'oklch(71.4% .203 305.504)', 'oklch(62.7% .265 303.9)', 'oklch(55.8% .288 302.321)', 'oklch(49.6% .265 301.924)', 'oklch(43.8% .218 303.724)', 'oklch(38.1% .176 304.987)', 'oklch(29.1% .149 302.717)'],
            fuchsia: ['oklch(97.7% .017 320.058)', 'oklch(95.2% .037 318.852)', 'oklch(90.3% .076 319.62)', 'oklch(83.3% .145 321.434)', 'oklch(74% .238 322.16)', 'oklch(66.7% .295 322.15)', 'oklch(59.1% .293 322.896)', 'oklch(51.8% .253 323.949)', 'oklch(45.2% .211 324.591)', 'oklch(40.1% .17 325.612)', 'oklch(29.3% .136 325.661)'],
            pink: ['oklch(97.1% .014 343.198)', 'oklch(94.8% .028 342.258)', 'oklch(89.9% .061 343.231)', 'oklch(82.3% .12 346.018)', 'oklch(71.8% .202 349.761)', 'oklch(65.6% .241 354.308)', 'oklch(59.2% .249 0.584)', 'oklch(52.5% .223 3.958)', 'oklch(45.9% .187 3.815)', 'oklch(40.8% .153 2.432)', 'oklch(28.4% .109 3.907)'],
            rose: ['oklch(96.9% .015 12.422)', 'oklch(94.1% .03 12.58)', 'oklch(89.2% .058 10.001)', 'oklch(81% .117 11.638)', 'oklch(71.2% .194 13.428)', 'oklch(64.5% .246 16.439)', 'oklch(58.6% .253 17.585)', 'oklch(51.4% .222 16.935)', 'oklch(45.5% .188 13.697)', 'oklch(41% .159 10.272)', 'oklch(27.1% .105 12.094)'],
            slate: ['oklch(98.4% .003 247.858)', 'oklch(96.8% .007 247.896)', 'oklch(92.9% .013 255.508)', 'oklch(86.9% .022 252.894)', 'oklch(70.4% .04 256.788)', 'oklch(55.4% .046 257.417)', 'oklch(44.6% .043 257.281)', 'oklch(37.2% .044 257.287)', 'oklch(27.9% .041 260.031)', 'oklch(20.8% .042 265.755)', 'oklch(12.9% .042 264.695)'],
            gray: ['oklch(98.5% .002 247.839)', 'oklch(96.7% .003 264.542)', 'oklch(92.8% .006 264.531)', 'oklch(87.2% .01 258.338)', 'oklch(70.7% .022 261.325)', 'oklch(55.1% .027 264.364)', 'oklch(44.6% .03 256.802)', 'oklch(37.3% .034 259.733)', 'oklch(27.8% .033 256.848)', 'oklch(21% .034 264.665)', 'oklch(13% .028 261.692)'],
            zinc: ['oklch(98.5% 0 0)', 'oklch(96.7% .001 286.375)', 'oklch(92% .004 286.32)', 'oklch(87.1% .006 286.286)', 'oklch(70.5% .015 286.067)', 'oklch(55.2% .016 285.938)', 'oklch(44.2% .017 285.786)', 'oklch(37% .013 285.805)', 'oklch(27.4% .006 286.033)', 'oklch(21% .006 285.885)', 'oklch(14.1% .005 285.823)'],
            neutral: ['oklch(98.5% 0 0)', 'oklch(97% 0 0)', 'oklch(92.2% 0 0)', 'oklch(87% 0 0)', 'oklch(70.8% 0 0)', 'oklch(55.6% 0 0)', 'oklch(43.9% 0 0)', 'oklch(37.1% 0 0)', 'oklch(26.9% 0 0)', 'oklch(20.5% 0 0)', 'oklch(14.5% 0 0)'],
            stone: ['oklch(98.5% .001 106.423)', 'oklch(97% .001 106.424)', 'oklch(92.3% .003 48.717)', 'oklch(86.9% .005 56.366)', 'oklch(70.9% .01 56.259)', 'oklch(55.3% .013 58.071)', 'oklch(44.4% .011 73.639)', 'oklch(37.4% .01 67.558)', 'oklch(26.8% .007 34.298)', 'oklch(21.6% .006 56.043)', 'oklch(14.7% .004 49.25)'],
            mauve: ['oklch(98.5% 0 0)', 'oklch(96% .003 325.6)', 'oklch(92.2% .005 325.62)', 'oklch(86.5% .012 325.68)', 'oklch(71.1% .019 323.02)', 'oklch(54.2% .034 322.5)', 'oklch(43.5% .029 321.78)', 'oklch(36.4% .029 323.89)', 'oklch(26.3% .024 320.12)', 'oklch(21.2% .019 322.12)', 'oklch(14.5% .008 326)'],
            olive: ['oklch(98.8% .003 106.5)', 'oklch(96.6% .005 106.5)', 'oklch(93% .007 106.5)', 'oklch(88% .011 106.6)', 'oklch(73.7% .021 106.9)', 'oklch(58% .031 107.3)', 'oklch(46.6% .025 107.3)', 'oklch(39.4% .023 107.4)', 'oklch(28.6% .016 107.4)', 'oklch(22.8% .013 107.4)', 'oklch(15.3% .006 107.1)'],
            mist: ['oklch(98.7% .002 197.1)', 'oklch(96.3% .002 197.1)', 'oklch(92.5% .005 214.3)', 'oklch(87.2% .007 219.6)', 'oklch(72.3% .014 214.4)', 'oklch(56% .021 213.5)', 'oklch(45% .017 213.2)', 'oklch(37.8% .015 216)', 'oklch(27.5% .011 216.9)', 'oklch(21.8% .008 223.9)', 'oklch(14.8% .004 228.8)'],
            taupe: ['oklch(98.6% .002 67.8)', 'oklch(96% .002 17.2)', 'oklch(92.2% .005 34.3)', 'oklch(86.8% .007 39.5)', 'oklch(71.4% .014 41.2)', 'oklch(54.7% .021 43.1)', 'oklch(43.8% .017 39.3)', 'oklch(36.7% .016 35.7)', 'oklch(26.8% .011 36.5)', 'oklch(21.4% .009 43.1)', 'oklch(14.7% .004 49.3)'],
        };
        const surfaceSelectors = {
            page: ['html', 'body'], sidebar: ['.fi-sidebar'], topbar: ['.fi-topbar'],
            card: ['.fi-section', '.fi-ta-ctn', '.fi-wi-stats-overview-stat'],
            elevated: ['.fi-modal-window', '.fi-dropdown'],
            input: ['.fi-input', '.fi-select-input', '.fi-fo-textarea'],
        };
        const borderSelectors = {
            default: ['.fi-section', '.fi-ta-ctn', '.fi-input', '.fi-select-input', '.fi-fo-textarea'],
            strong: ['.fi-btn.fi-outlined', '.fi-section', '.fi-ta-header'],
        };
        const textSelectors = {
            primary: ['body', '.fi-body', '.fi-in-text', '.fi-fo-field-label'],
            muted: ['.fi-section-header-description', '.fi-fo-field-label-help', '.fi-in-text-description'],
            disabled: [':disabled', '[disabled]', '.fi-disabled'],
        };
        const typographySelectors = {
            body: ['body', '.fi-body', '.fi-btn', '.fi-input', '.fi-select-input', '.fi-fo-textarea'],
            heading: ['h1', 'h2', 'h3', 'h4', '.fi-header-heading', '.fi-section-header-heading', '.fi-ta-header-heading'],
            mono: ['code', 'pre', '.fi-in-key-value'],
        };
        const spacingSelectors = {
            '0': ['.fi-sidebar'], px: ['.fi-topbar'], '0.5': ['.fi-btn'], '1': ['.fi-input', '.fi-select-input'],
            '1.5': ['.fi-section'], '2': ['.fi-section > div'], '3': ['.fi-ta-header'], '4': ['.fi-ta-ctn'],
            '6': ['.fi-modal'], '8': ['.fi-page'],
        };
        const componentSelectors = ['.fi-section', '.fi-ta', '.fi-ta-ctn', '.fi-btn', '.fi-input', '.fi-select-input', '.fi-fo-textarea', '.fi-modal'];
        const iconPackNames = ['default', 'solid', 'mini'];
        const iconKeys = ['products', 'orders', 'customers', 'inventory'];
        const iconPresets = {
            default: ['heroicon-o-shopping-bag', 'heroicon-o-shopping-cart', 'heroicon-o-users', 'heroicon-o-archive-box'],
            solid: ['heroicon-s-shopping-bag', 'heroicon-s-shopping-cart', 'heroicon-s-users', 'heroicon-s-archive-box'],
            mini: ['heroicon-m-shopping-bag', 'heroicon-m-shopping-cart', 'heroicon-m-users', 'heroicon-m-archive-box'],
        };
        const safeIcon = (value) => typeof value === 'string' && /^heroicon-(?:o|s|m)-(?:shopping-bag|shopping-cart|users|archive-box|cube|star|bolt|heart|check-circle)$/.test(value);
        const isSafeIconConfiguration = (icons) => isRecord(icons) && iconPackNames.includes(icons.pack) && isRecord(icons.overrides) && Object.keys(icons.overrides).every((key) => iconKeys.includes(key) && safeIcon(icons.overrides[key]));
        const iconPath = (icon, fallback) => icon.endsWith('-cube') ? 'M21 7.5l-9-5.25L3 7.5m18 0v9l-9 5.25m9-14.25l-9 5.25m0 9.25v-9.25m0 0L3 7.5m9 5.25l9-5.25' : fallback;
        const styleId = 'ftb-managed-theme';
        const safeToken = /^[a-z\d_.-]{1,100}$/i;
        const fontAllowlist = new Map([['Inter', 'Inter'], ['Roboto', 'Roboto']]);
        const supportedPseudoStates = ['hover', 'focus'];
        const controlDefinitions = new Map([
             ['button.primary\u0000background', { type: 'color', component: 'button', variants: ['primary', 'secondary'], states: ['default', 'hover'] }],
             ['button.secondary\u0000background', { type: 'color', component: 'button', variants: ['primary', 'secondary'], states: ['default', 'hover'] }],
             ['button.primary\u0000color', { type: 'color', component: 'button', variants: ['primary', 'secondary'], states: ['default', 'hover'] }],
             ['button.secondary\u0000color', { type: 'color', component: 'button', variants: ['primary', 'secondary'], states: ['default', 'hover'] }],
             ['form.product-name\u0000background', { type: 'color', component: 'form', variants: ['default'], states: ['focus'] }],
             ['form.product-name\u0000color', { type: 'color', component: 'form', variants: ['default'], states: ['focus'] }],
              ['form.product-name-label\u0000color', { type: 'color', component: 'form', variants: ['default'], states: [] }],
              ['form.product-reference\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
               ['form.contact-phone-placeholder\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
               ['form.control.select\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
               ['form.control.radio\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
               ['form.control.date\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
               ['form.control.file-upload\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                ['form.control.key-value\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                ['form.control.builder\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                ['form.control.checkbox-list\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                ['form.control.code-editor\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                ['form.control.checkbox\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                ['form.control.markdown-editor\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                ['form.control.rich-editor\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                 ['form.control.one-time-code\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                 ['form.control.modal-table-select\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                 ['form.control.slider\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                  ['form.control.tags-input\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                  ['form.control.color-picker\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                 ['form.layout.repeater\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                 ['form.layout.tabs\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                  ['form.layout.text\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                  ['form.layout.unordered-list\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                  ['form.layout.wizard\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                  ['form.section\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                ['form.control.text\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
               ['form.field\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                ['form.layout.actions\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                ['form.layout.callout\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                ['form.layout.empty-state\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                ['form.layout.fieldset\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                ['form.layout.form\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                ['form.layout.fused-group\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
                ['form.layout.grid\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
               ['form.control.textarea\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
               ['form.control.toggle-buttons\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
               ['form.control.toggle\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
               ['form.field.help\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
              ['form.validation.error\u0000color', { type: 'color', component: 'form', variants: [], states: [] }],
              ['modal.content\u0000color', { type: 'color', component: 'modal', variants: [], states: ['open'] }],
              ['modal.footer\u0000color', { type: 'color', component: 'modal', variants: [], states: ['open'] }],
              ['modal.heading\u0000color', { type: 'color', component: 'modal', variants: [], states: ['open'] }],
              ['action.button\u0000color', { type: 'color', component: 'action', variants: [], states: [] }],
              ['notification.item\u0000color', { type: 'color', component: 'notification', variants: ['success', 'danger', 'warning', 'info'], states: ['persistent', 'transient'] }],
              ['notification.success.item\u0000color', { type: 'color', component: 'notification', variants: [], states: [] }],
               ['dashboard.table\u0000color', { type: 'color', component: 'dashboard', variants: [], states: ['default'] }],
               ['dashboard.stats\u0000color', { type: 'color', component: 'dashboard', variants: [], states: ['default'] }],
              ['dashboard.chart\u0000color', { type: 'color', component: 'dashboard', variants: [], states: ['default'] }],
             ['infolist.entry.text\u0000color', { type: 'color', component: 'infolist', variants: [], states: [] }],
             ['infolist.entry.key-value\u0000color', { type: 'color', component: 'infolist', variants: [], states: [] }],
              ['infolist.entry.repeatable\u0000color', { type: 'color', component: 'infolist', variants: [], states: [] }],
              ['infolist.layout.flex\u0000color', { type: 'color', component: 'infolist', variants: [], states: [] }],
             ['table.header\u0000color', { type: 'color', component: 'table', variants: [], states: ['default'] }],
             ['table.header-cell\u0000color', { type: 'color', component: 'table', variants: [], states: ['default'] }],
             ['table.cell.text\u0000color', { type: 'color', component: 'table', variants: [], states: ['default'] }],
             ['table.cell.image\u0000color', { type: 'color', component: 'table', variants: [], states: ['default'] }],
              ['navigation.sidebar-badge\u0000color', { type: 'color', component: 'navigation', variants: [], states: ['default'] }],
                 ['navigation.sidebar-label\u0000color', { type: 'color', component: 'navigation', variants: [], states: [] }],
                 ['navigation.sidebar.group-label\u0000color', { type: 'color', component: 'navigation', variants: [], states: ['default', 'collapsed'] }],
                 ['navigation.global-search\u0000color', { type: 'color', component: 'navigation', variants: [], states: ['open'] }],
                 ['navigation.global-search.result-heading\u0000color', { type: 'color', component: 'navigation', variants: [], states: ['open'] }],
                 ['navigation.global-search.result-details\u0000color', { type: 'color', component: 'navigation', variants: [], states: ['open'] }],
                 ['navigation.global-search.result-detail-label\u0000color', { type: 'color', component: 'navigation', variants: [], states: ['open'] }],
                 ['navigation.global-search.result-detail-value\u0000color', { type: 'color', component: 'navigation', variants: [], states: ['open'] }],
                ['navigation.login\u0000color', { type: 'color', component: 'navigation', variants: [], states: ['default', 'validation'] }],
                 ['navigation.profile-menu\u0000color', { type: 'color', component: 'navigation', variants: [], states: ['default', 'open'] }],
                 ['navigation.topbar.navigation-text\u0000color', { type: 'color', component: 'navigation', variants: [], states: ['default'] }],
                 ['support.badge\u0000color', { type: 'color', component: 'support', variants: [], states: [] }],
                 ['support.breadcrumbs\u0000color', { type: 'color', component: 'support', variants: [], states: [] }],
                 ['support.input\u0000color', { type: 'color', component: 'support', variants: [], states: [] }],
                 ['support.link\u0000color', { type: 'color', component: 'support', variants: [], states: [] }],
                 ['support.pagination\u0000color', { type: 'color', component: 'support', variants: [], states: [] }],
                 ['support.tooltip\u0000background', { type: 'color', component: 'support', variants: [], states: [] }],
                 ['support.tooltip\u0000color', { type: 'color', component: 'support', variants: [], states: [] }],
            ['global.primary\u0000primary', { type: 'color', component: undefined, variants: [], states: [] }],
        ]);
        const semanticOverrideMappings = new Map([
             ['button.primary\u0000background', { selector: '.fi-btn.fi-color-primary', globalSelector: '.fi-btn', componentSelector: '.fi-btn', property: 'background-color' }],
             ['button.secondary\u0000background', { selector: '.fi-btn.fi-outlined', globalSelector: '.fi-btn', componentSelector: '.fi-btn', property: 'background-color' }],
             ['button.primary\u0000color', { selector: '.fi-btn.fi-color-primary', globalSelector: '.fi-btn', componentSelector: '.fi-btn', property: 'color' }],
             ['button.secondary\u0000color', { selector: '.fi-btn.fi-outlined', globalSelector: '.fi-btn', componentSelector: '.fi-btn', property: 'color' }],
             ['form.product-name\u0000background', { selector: '.fi-fo-text-input .fi-input', globalSelector: '.fi-input', componentSelector: '.fi-fo-text-input .fi-input', property: 'background-color' }],
             ['form.product-name\u0000color', { selector: '.fi-fo-text-input .fi-input', globalSelector: '.fi-input', componentSelector: '.fi-fo-text-input .fi-input', property: 'color' }],
              ['form.product-name-label\u0000color', { selector: '.fi-fo-field-label[for="form.product_name"]', componentSelector: '.fi-fo-field-label[for="form.product_name"]', property: 'color' }],
              ['form.product-reference\u0000color', { selector: '.fi-ftb-product-reference', property: 'color' }],
              ['form.contact-phone-placeholder\u0000color', { selector: '.fi-ftb-contact-phone::placeholder', property: 'color' }],
                ['form.control.select\u0000color', { selector: '.fi-fo-select.fi-fo-select-native .fi-select-input', property: 'color' }],
                ['form.control.radio\u0000color', { selector: '.fi-fo-radio', property: 'color' }],
                ['form.control.date\u0000color', { selector: '.fi-fo-date-time-picker', property: 'color' }],
                ['form.control.file-upload\u0000color', { selector: '.fi-fo-file-upload', property: 'color' }],
                 ['form.control.key-value\u0000color', { selector: '.fi-fo-key-value', property: 'color' }],
                 ['form.control.builder\u0000color', { selector: '.fi-fo-builder .fi-fo-builder-item-header-label, .fi-fo-builder .fi-fo-field-label-content', property: 'color' }],
                 ['form.control.checkbox-list\u0000color', { selector: '.fi-fo-checkbox-list-option-label, .fi-fo-checkbox-list-option-description', property: 'color' }],
                 ['form.control.code-editor\u0000color', { selector: '.fi-fo-code-editor .cm-content', property: 'color' }],
                 ['form.control.checkbox\u0000color', { selector: '.fi-checkbox-input + .fi-fo-field-label-content', property: 'color' }],
                 ['form.control.markdown-editor\u0000color', { selector: '.fi-fo-markdown-editor .CodeMirror-code', property: 'color' }],
                 ['form.control.rich-editor\u0000color', { selector: '.fi-fo-rich-editor-content', property: 'color' }],
                  ['form.control.one-time-code\u0000color', { selector: '.fi-one-time-code-input-digit', property: 'color' }],
                  ['form.control.modal-table-select\u0000color', { selector: '.fi-fo-modal-table-select-placeholder', property: 'color' }],
                  ['form.control.slider\u0000color', { selector: '.fi-fo-slider .noUi-value, .fi-fo-slider .noUi-tooltip', property: 'color' }],
                   ['form.control.tags-input\u0000color', { selector: '.fi-fo-tags-input .fi-badge-label', property: 'color' }],
                   ['form.control.color-picker\u0000color', { selector: '.fi-fo-color-picker .fi-input', property: 'color' }],
                  ['form.layout.repeater\u0000color', { selector: '.fi-fo-repeater-item-header-label', property: 'color' }],
                   ['form.layout.tabs\u0000color', { selector: '.fi-tabs-item-label', property: 'color' }],
                   ['form.layout.text\u0000color', { selector: '.fi-sc-text:not(.fi-fo-field-content-col .fi-sc-text)', property: 'color' }],
                   ['form.layout.unordered-list\u0000color', { selector: '.fi-sc-unordered-list > li > .fi-sc-text', property: 'color' }],
                   ['form.layout.wizard\u0000color', { selector: '.fi-sc-wizard-header-step-label, .fi-sc-wizard-header-step-description', property: 'color' }],
                   ['form.section\u0000color', { selector: '.fi-section-header-heading, .fi-section-header-description', property: 'color' }],
                 ['form.control.text\u0000color', { selector: '.fi-fo-text-input .fi-input:not([id="form.product_name"])', property: 'color' }],
                ['form.field\u0000color', { selector: '.fi-fo-field', property: 'color' }],
                ['form.layout.actions\u0000color', { selector: '.fi-sc-actions', property: 'color' }],
                ['form.layout.callout\u0000color', { selector: '.fi-callout', property: 'color' }],
                ['form.layout.empty-state\u0000color', { selector: '.fi-empty-state', property: 'color' }],
                ['form.layout.fieldset\u0000color', { selector: '.fi-fieldset', property: 'color' }],
                ['form.layout.form\u0000color', { selector: '.fi-sc.fi-grid', property: 'color' }],
                ['form.layout.fused-group\u0000color', { selector: '.fi-sc-fused-group', property: 'color' }],
                ['form.layout.grid\u0000color', { selector: 'div > .fi-grid.fi-sc', property: 'color' }],
                ['form.control.textarea\u0000color', { selector: '.fi-fo-textarea', property: 'color' }],
                ['form.control.toggle-buttons\u0000color', { selector: '.fi-fo-toggle-buttons', property: 'color' }],
                ['form.control.toggle\u0000color', { selector: '.fi-fo-toggle', property: 'color' }],
              ['form.field.help\u0000color', { selector: '.fi-fo-field-content-col .fi-sc-text', property: 'color' }],
              ['form.validation.error\u0000color', { selector: '.fi-fo-field-wrp-error-message', property: 'color' }],
              ['modal.content\u0000color', { selector: '.fi-modal-content', property: 'color' }],
              ['modal.footer\u0000color', { selector: '.fi-modal-footer > :not(.fi-modal-footer-actions)', property: 'color' }],
              ['modal.heading\u0000color', { selector: '.fi-modal-heading', property: 'color' }],
              ['action.button\u0000color', { selector: '.fi-btn, .fi-dropdown-list-item', property: 'color' }],
              ['table.header\u0000color', { selector: '.fi-ta-header', property: 'color' }],
              ['table.header-cell\u0000color', { selector: '.fi-ta-header-cell', property: 'color' }],
             ['table.cell.text\u0000color', { selector: '.fi-ta-text', property: 'color' }],
             ['table.cell.image\u0000color', { selector: '.fi-ta-image-limited-remaining-text', property: 'color' }],
              ['navigation.sidebar-badge\u0000color', { selector: '.fi-sidebar-item-badge-ctn .fi-badge', property: 'color' }],
                ['navigation.sidebar-label\u0000color', { selector: '.fi-sidebar-item-label', property: 'color' }],
                ['navigation.sidebar.group-label\u0000color', { selector: '.fi-sidebar-group-label', property: 'color' }],
               ['navigation.global-search\u0000color', { selector: '.fi-global-search-field .fi-input', property: 'color' }],
                ['navigation.global-search.result-heading\u0000color', { selector: '.fi-global-search-result-heading', property: 'color' }],
                ['navigation.global-search.result-details\u0000color', { selector: '.fi-global-search-result-details', property: 'color' }],
                ['navigation.global-search.result-detail-label\u0000color', { selector: '.fi-global-search-result-detail-label', property: 'color' }],
                ['navigation.global-search.result-detail-value\u0000color', { selector: '.fi-global-search-result-detail-value', property: 'color' }],
               ['navigation.login\u0000color', { selector: '.fi-simple-header-heading, .fi-simple-header-subheading', property: 'color' }],
                ['navigation.profile-menu\u0000color', { selector: '.fi-user-menu-trigger-text, .fi-user-menu .fi-dropdown-list-item-label', property: 'color' }],
                ['navigation.topbar.navigation-text\u0000color', { selector: '.fi-topbar-item-label', property: 'color' }],
              ['notification.item\u0000color', { selector: '.fi-no-notification .fi-no-notification-text', property: 'color' }],
              ['notification.success.item\u0000color', { selector: '.fi-no-notification.fi-status-success .fi-no-notification-text', property: 'color' }],
               ['dashboard.table\u0000color', { selector: '.fi-wi-table .fi-ta-text', property: 'color' }],
               ['dashboard.stats\u0000color', { selector: '.fi-wi-stats-overview-stat-value', property: 'color' }],
              ['dashboard.chart\u0000color', { selector: '.fi-wi-chart-text-color', property: 'color' }],
             ['infolist.entry.text\u0000color', { selector: '.fi-in-text', property: 'color' }],
             ['infolist.entry.key-value\u0000color', { selector: '.fi-in-key-value th, .fi-in-key-value td', property: 'color' }],
             ['infolist.entry.repeatable\u0000color', { selector: '.fi-in-repeatable .fi-in-text, .fi-in-table-repeatable .fi-in-text', property: 'color' }],
             ['infolist.layout.flex\u0000color', { selector: '.fi-sc-flex > .fi-growable:not(:has(.fi-in-text)) > span', property: 'color' }],
             ['support.badge\u0000color', { selector: '.fi-badge', property: 'color' }],
             ['support.breadcrumbs\u0000color', { selector: '.fi-breadcrumbs', property: 'color' }],
             ['support.input\u0000color', { selector: '.fi-input', property: 'color' }],
             ['support.link\u0000color', { selector: '.fi-link', property: 'color' }],
             ['support.pagination\u0000color', { selector: '.fi-pagination', property: 'color' }],
             ['support.tooltip\u0000background', { selector: '.tippy-box', property: '--tippy-background-color' }],
             ['support.tooltip\u0000color', { selector: '.tippy-box', property: 'color' }],
            ['global.primary\u0000primary', { selector: '.fi-color-primary', property: 'color' }],
        ]);
        @include('filament.preview-chart-controls')
        const overrideIdentities = new Set(controlDefinitions.keys());
        const resolveColorReference = (value) => {
            if (typeof value !== 'string') return null;
            if (/^var\(--(?:ftb-palette-)?(?:primary|success|warning|danger|info|gray)-(?:50|100|200|300|400|500|600|700|800|900|950)\)$/.test(value)) return value;
            const match = /^var\(--(?:color-)?([a-z]+)-(50|100|200|300|400|500|600|700|800|900|950)\)$/.exec(value);
            if (!match || !tailwindColorFamilies.includes(match[1]) || !tailwindColorShades.includes(Number(match[2]))) return null;
            const literal = tailwindColorValues[match[1]]?.[tailwindColorShades.indexOf(Number(match[2]))] ?? getComputedStyle(document.documentElement).getPropertyValue(`--color-${match[1]}-${match[2]}`).trim();
            return literal || null;
        };
        @include('filament.preview-user-tokens')
        const safeColor = (value, tokens) => typeof value === 'string' && (value.toLowerCase() === 'transparent' || /^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(value) || resolveColorReference(value) !== null || (value.startsWith('user.') && resolveUserToken(value, tokens, 'light') !== null));
        const systemMonoFamily = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
        const safeFont = (value) => isRecord(value) && ['system', 'curated', 'custom'].includes(value.kind) && typeof value.name === 'string' && /^[A-Za-z0-9][A-Za-z0-9 .,_-]{0,99}$/.test(value.name) && typeof value.family === 'string' && (value.family === systemMonoFamily || /^[A-Za-z0-9][A-Za-z0-9 .,_-]*$/.test(value.family)) && (value.kind === 'curated' ? exactKeys(value, ['kind', 'name', 'family', 'provider']) && value.provider === 'google-fonts' && fontAllowlist.get(value.name) === value.family : exactKeys(value, ['kind', 'name', 'family']) && (value.kind !== 'custom' || value.name === value.family));
        const mapping = (id, property, selectors, variable) => ({ id, mapping: property === 'color' || property === 'fontFamily' ? 'preview-emulatable' : 'live-emulation', property, selectors, ...(variable ? { variable } : {}) });
        const canonicalFoundationMappings = new Map();
        for (const palette of paletteNames) {
            canonicalFoundationMappings.set(`palette.${palette}.base`, mapping(`palette.${palette}.base`, 'color', [`.fi-color-${palette}`, `.fi-btn.fi-color-${palette}`], `--ftb-${palette}`));
            for (const shade of paletteShades) canonicalFoundationMappings.set(`palette.${palette}.shades.${shade}`, mapping(`palette.${palette}.shades.${shade}`, 'color', [`.fi-color-${palette}`, `.fi-btn.fi-color-${palette}`], `--${palette}-${shade}`));
        }
        for (const [name, selectors] of Object.entries(surfaceSelectors)) canonicalFoundationMappings.set(`surface.${name}`, mapping(`surface.${name}`, 'color', selectors));
        for (const [name, selectors] of Object.entries(borderSelectors)) canonicalFoundationMappings.set(`border.${name}`, mapping(`border.${name}`, 'color', selectors));
        for (const [name, selectors] of Object.entries(textSelectors)) canonicalFoundationMappings.set(`text.${name}`, mapping(`text.${name}`, 'color', selectors));
        for (const [name, selectors] of Object.entries(typographySelectors)) canonicalFoundationMappings.set(`typography.${name}`, mapping(`typography.${name}`, 'fontFamily', selectors));
        for (const [name, selectors] of Object.entries(spacingSelectors)) canonicalFoundationMappings.set(`spacing.${name}`, mapping(`spacing.${name}`, 'spacing', selectors));
        for (const id of ['density', 'radius', 'borderWidth', 'shadow']) canonicalFoundationMappings.set(id, mapping(id, id === 'density' ? 'density' : id, componentSelectors));

        const foundationKeys = ['palettes', 'surfaces', 'borders', 'text', 'typography', 'spacing', 'density', 'radius', 'borderWidth', 'shadow', 'explicitPaths', 'provenanceVersion'];
        const exactKeys = (value, keys, optional = []) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length >= keys.length && Object.keys(value).length <= keys.length + optional.length && keys.every((key) => Object.prototype.hasOwnProperty.call(value, key)) && Object.keys(value).every((key) => keys.includes(key) || optional.includes(key));
        const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
        const isFoundationRecord = (foundations) => {
            if (!exactKeys(foundations, foundationKeys, ['userTokens']) || !exactKeys(foundations.palettes, paletteNames) || !exactKeys(foundations.surfaces, Object.keys(surfaceSelectors)) || !exactKeys(foundations.borders, Object.keys(borderSelectors)) || !exactKeys(foundations.text, Object.keys(textSelectors)) || !exactKeys(foundations.typography, Object.keys(typographySelectors)) || !exactKeys(foundations.spacing, Object.keys(spacingSelectors))) return false;
            if (foundations.userTokens !== undefined && !validUserTokens(foundations.userTokens)) return false;
            if (!Array.isArray(foundations.explicitPaths) || new Set(foundations.explicitPaths).size !== foundations.explicitPaths.length || foundations.explicitPaths.some((path) => typeof path !== 'string' || !isSafeExplicitPath(path))) return false;
            if (foundations.provenanceVersion !== 1 || !['compact', 'default', 'spacious'].includes(foundations.density) || !['none', 'sm', 'md', 'lg', 'xl', 'full'].includes(foundations.radius) || !['none', 'sm', 'md', 'lg', 'xl'].includes(foundations.shadow) || typeof foundations.borderWidth !== 'number' || !Number.isFinite(foundations.borderWidth) || foundations.borderWidth < 0 || foundations.borderWidth > 8) return false;
            for (const name of paletteNames) {
                const value = foundations.palettes[name];
                if (!exactKeys(value, ['base', 'shades', 'overrides'], ['dark']) || !isHexColor(value.base) || !exactKeys(value.shades, paletteShades.map(String)) || !isRecord(value.overrides)) return false;
                if (!paletteShades.every((shade) => isHexColor(value.shades[shade]) && (value.overrides[shade] === undefined || isHexColor(value.overrides[shade])))) return false;
                if (Object.keys(value.overrides).some((shade) => String(Number(shade)) !== shade || !paletteShades.includes(Number(shade)) || !isHexColor(value.overrides[shade]))) return false;
                if (value.dark && [value.dark.shades, value.dark.overrides].some((collection) => isRecord(collection) && Object.keys(collection).some((shade) => String(Number(shade)) !== shade))) return false;
                if (value.dark !== undefined && (!isRecord(value.dark) || Object.keys(value.dark).some((key) => !['base', 'shades', 'overrides'].includes(key)) || (value.dark.base !== undefined && !isHexColor(value.dark.base)) || (value.dark.shades !== undefined && (!isRecord(value.dark.shades) || Object.keys(value.dark.shades).some((shade) => !paletteShades.includes(Number(shade)) || !isHexColor(value.dark.shades[shade])))) || (value.dark.overrides !== undefined && (!isRecord(value.dark.overrides) || Object.keys(value.dark.overrides).some((shade) => !paletteShades.includes(Number(shade)) || !isHexColor(value.dark.overrides[shade])))))) return false;
            }
            if (foundations.explicitPaths.some((path) => {
                const match = /^palettes\.([^.]+)\.overrides\.(\d+)$/.exec(path);
                return match && !Object.prototype.hasOwnProperty.call(foundations.palettes[match[1]].overrides, match[2]);
            })) return false;
            for (const collection of [foundations.surfaces, foundations.borders, foundations.text]) for (const value of Object.values(collection)) if (!exactKeys(value, ['light', 'dark']) || !safeColor(value.light, foundations.userTokens) || !safeColor(value.dark, foundations.userTokens)) return false;
            if (!Object.values(foundations.typography).every(safeFont)) return false;
            return Object.values(foundations.spacing).every((value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 256);
        };
         const isSafeExplicitPath = (path) => /^(?:palettes\.(?:primary|success|warning|danger|info|gray)\.(?:base|overrides\.(?:50|100|200|300|400|500|600|700|800|900|950)|dark\.(?:base|overrides\.(?:50|100|200|300|400|500|600|700|800|900|950)))|(?:surfaces\.(?:page|sidebar|topbar|card|elevated|input)|borders\.(?:default|strong)|text\.(?:primary|muted|disabled))\.(?:light|dark)|typography\.(?:body|heading|mono)|spacing\.(?:0|px|0\.5|1|1\.5|2|3|4|6|8)|density|radius|borderWidth|shadow)$/.test(path);
        const sameArray = (left, right) => Array.isArray(left) && left.length === right.length && left.every((value, index) => value === right[index]);
        const isHexColor = (value) => typeof value === 'string' && /^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(value);
        const isSafeToken = (value) => typeof value === 'string' && safeToken.test(value);
        const validateOverrideScope = (override, definition) => {
            const hasComponent = Object.prototype.hasOwnProperty.call(override, 'componentId');
            const hasVariant = Object.prototype.hasOwnProperty.call(override, 'variantId');
            const hasState = Object.prototype.hasOwnProperty.call(override, 'stateId');
            if (override.scope === 'global') return !hasComponent && !hasVariant && !hasState;
            if (override.scope === 'component') return hasComponent && !hasVariant && !hasState && override.componentId === definition.component;
            if (override.scope === 'variant') return hasComponent && hasVariant && !hasState && override.componentId === definition.component && definition.variants.includes(override.variantId);
            if (override.scope === 'state') return hasComponent && hasVariant && hasState && override.componentId === definition.component && definition.variants.includes(override.variantId) && definition.states.includes(override.stateId);
            return false;
        };
        const isValidOverrideValue = (value, definition, tokens) => definition.chartControl && definition.type !== 'color' ? validChartControlValue(value, definition.chartControl) : definition.type === 'color' && typeof value === 'string' && (value.toLowerCase() === 'transparent' || isHexColor(value) || /^var\(--(?:ftb-palette-)?(?:primary|success|warning|danger|info|gray)-(?:50|100|200|300|400|500|600|700|800|900|950)\)$/.test(value) || (value.startsWith('user.') && resolveUserToken(value, tokens, 'light') !== null));
        const isSafeOverride = (override, tokens) => {
             if (!isRecord(override) || !isSafeToken(override.targetId) || !isSafeToken(override.controlId) || !['global', 'component', 'variant', 'state'].includes(override.scope) || Object.keys(override).some((key) => !['targetId', 'controlId', 'scope', 'componentId', 'variantId', 'stateId', 'value', 'darkValue', 'mode'].includes(key))) return false;
            const identity = `${override.targetId}\u0000${override.controlId}`;
            const definition = controlDefinitions.get(identity);
              return overrideIdentities.has(identity) && definition && validateOverrideScope(override, definition) && (override.value === undefined || isValidOverrideValue(override.value, definition, tokens)) && (override.darkValue === undefined || isValidOverrideValue(override.darkValue, definition, tokens)) && (override.value !== undefined || override.darkValue !== undefined) && (override.mode === undefined || ['light', 'dark'].includes(override.mode)) && ['componentId', 'variantId', 'stateId'].every((key) => override[key] === undefined || isSafeToken(override[key]));
        };
        const isAcceptedProjection = (projection, foundations) => {
            if (!isRecord(projection) || projection.schemaVersion !== 1 || projection.compatibility !== 'filament-5.9' || !['light', 'dark'].includes(projection.mode) || !Array.isArray(projection.mappings)) return false;
            const ids = new Set();
            const validMappings = projection.mappings.every((candidate) => {
                const expected = canonicalFoundationMappings.get(candidate?.id);
                if (!expected || ids.has(candidate.id) || !isRecord(candidate) || candidate.mapping !== expected.mapping || candidate.property !== expected.property || !sameArray(candidate.selectors, expected.selectors) || candidate.variable !== expected.variable || Object.keys(candidate).some((key) => !['id', 'mapping', 'property', 'selectors', 'variable', 'value'].includes(key))) return false;
                if (candidate.property === 'color' && !safeColor(candidate.value)) return false;
                if (candidate.property === 'fontFamily' && (typeof candidate.value !== 'string' || (candidate.value !== systemMonoFamily && !/^[A-Za-z0-9][A-Za-z0-9 .,_-]*$/.test(candidate.value)))) return false;
                if (candidate.property === 'spacing' && (typeof candidate.value !== 'number' || !Number.isFinite(candidate.value) || candidate.value < 0 || candidate.value > 256)) return false;
                if (candidate.property === 'density' && !['compact', 'default', 'spacious'].includes(candidate.value)) return false;
                if (candidate.property === 'radius' && !['none', 'sm', 'md', 'lg', 'xl', 'full'].includes(candidate.value)) return false;
                if (candidate.property === 'shadow' && !['none', 'sm', 'md', 'lg', 'xl'].includes(candidate.value)) return false;
                if (candidate.property === 'borderWidth' && (typeof candidate.value !== 'number' || !Number.isFinite(candidate.value) || candidate.value < 0 || candidate.value > 8)) return false;
                ids.add(candidate.id);
                return true;
            });
            if (!validMappings) return false;
            for (const palette of paletteNames) {
                const paletteIds = [...canonicalFoundationMappings.keys()].filter((id) => id.startsWith(`palette.${palette}.`));
                const included = paletteIds.filter((id) => ids.has(id)).length;
                if (included !== 0 && included !== paletteIds.length) return false;
            }
            return projectionMatchesCanonicalFoundation(projection, foundations);
        };
        const isSafeBrandingAsset = (value) => value === null || (typeof value === 'string' && /^[a-f0-9]{64}\/[a-f0-9]{40}\.(?:jpg|jpeg|png|webp)$/i.test(value));
        const isSafeBranding = (branding) => isRecord(branding)
            && Object.keys(branding).every((key) => ['appName', 'lightLogo', 'darkLogo', 'favicon', 'contentWidth', 'sidebar', 'topNavigation', 'topbar', 'explicitSettings', 'logoHeight', 'brandTypography'].includes(key))
            && typeof branding.appName === 'string' && /^[\p{L}\p{N} .,_&'’()\-]{1,100}$/u.test(branding.appName)
            && isSafeBrandingAsset(branding.lightLogo) && isSafeBrandingAsset(branding.darkLogo) && isSafeBrandingAsset(branding.favicon)
            && typeof branding.logoHeight === 'string' && /^(?:0|[1-9]\d?)(?:\.\d+)?(?:px|rem|em|vh|vw|%)$/.test(branding.logoHeight)
            && isRecord(branding.brandTypography) && ['system', 'curated', 'custom'].includes(branding.brandTypography.kind)
            && typeof branding.brandTypography.name === 'string' && typeof branding.brandTypography.family === 'string'
            && /^[A-Za-z0-9][A-Za-z0-9 .,_-]{0,99}$/.test(branding.brandTypography.family)
            && (branding.brandTypography.kind !== 'curated' || (branding.brandTypography.provider === 'google-fonts' && ['Inter', 'Roboto'].includes(branding.brandTypography.name) && branding.brandTypography.name === branding.brandTypography.family))
            && (branding.brandTypography.kind !== 'custom' || branding.brandTypography.name === branding.brandTypography.family)
            && ['sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl', 'full'].includes(branding.contentWidth)
            && ['collapsible', 'fully-collapsible', 'top-navigation'].includes(branding.sidebar)
            && Array.isArray(branding.explicitSettings)
            && new Set(branding.explicitSettings).size === branding.explicitSettings.length
            && branding.explicitSettings.every((setting) => ['appName', 'lightLogo', 'darkLogo', 'favicon', 'logoHeight', 'brandTypography', 'contentWidth', 'sidebar', 'topNavigation', 'topbar'].includes(setting))
            && (branding.topNavigation === null || typeof branding.topNavigation === 'boolean')
            && (branding.topbar === null || typeof branding.topbar === 'boolean');
        const rawVisualProperties = ['color', 'background-color', 'border-color', 'border-width', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style', 'border-radius', 'box-shadow', 'opacity', 'padding', 'margin', 'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'text-decoration', 'border-style', 'text-align', 'white-space'];
        const rawSelectorPattern = /^(?:\.fi-[A-Za-z0-9_-]+)(?:\.[A-Za-z0-9_-]+)*(?::(?:hover|focus))?(?:\s+\.fi-[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*(?::(?:hover|focus))?)*$/;
        const uniqueIdPattern = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
        const uniqueSelectorId = (selector) => /^#([A-Za-z][A-Za-z0-9_-]{0,63})(?::(?:hover|focus))?$/.exec(selector)?.[1] ?? null;
        const reservedUniqueIds = new Set(['ftb-preview-bridge', 'ftb-managed-theme', 'ftb-inspector-style']);
        const rawValuePattern = /[;{}<>]|\/\*|\*\/|url\s*\(|@(?:import|supports|media|layer|font-face)|expression\s*\(|javascript\s*:/i;
        const columnSelectorPattern = /^\.fi-ta :is\(\.fi-ta-header-cell, \.fi-ta-cell\):nth-child\(([1-9]|[12]\d|3[0-2])\)$/;
        const isSafeCustomCss = (value) => {
            if (typeof value !== 'string') return false;
            const css = value.trim();
            if (css.length > 65536 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(css)) return false;
            if (css === '') return true;
            const closingQuote = (text, start) => {
                const quote = text[start];
                for (let index = start + 1; index < text.length; index += 1) {
                    if (text[index] === '\\') return -1;
                    if (text[index] === quote) return index;
                }
                return -1;
            };
            let cleaned = '';
            let index = 0;
            while (index < css.length) {
                if (css[index] === '/' && css[index + 1] === '*') {
                    const end = css.indexOf('*/', index + 2);
                    if (end < 0) return false;
                    cleaned += ' ';
                    index = end + 2;
                    continue;
                }
                if (css[index] === '"' || css[index] === "'") {
                    const end = closingQuote(css, index);
                    if (end < 0) return false;
                    cleaned += css.slice(index, end + 1);
                    index = end + 1;
                    continue;
                }
                cleaned += css[index];
                index += 1;
            }
            const rawCompact = css.replace(/\s+/g, '').toLowerCase();
            const compact = cleaned.replace(/\s+/g, '').toLowerCase();
            if (compact.includes('@') || ['<', '\\', 'url(', 'expression(', 'javascript:', '-moz-binding', 'behavior:'].some((token) => rawCompact.includes(token) || compact.includes(token))) return false;
            const stack = [];
            for (let cursor = 0; cursor < cleaned.length; cursor += 1) {
                const character = cleaned[cursor];
                if (character === '"' || character === "'") {
                    const end = closingQuote(cleaned, cursor);
                    if (end < 0) return false;
                    cursor = end;
                    continue;
                }
                if (character === '(' || character === '[' || character === '{') { stack.push(character); continue; }
                if (character === ')' || character === ']' || character === '}') {
                    const expected = character === ')' ? '(' : character === ']' ? '[' : '{';
                    if (stack.pop() !== expected) return false;
                }
            }
            if (stack.length) return false;
            const skipWhitespace = (start) => { while (start < cleaned.length && /\s/.test(cleaned[start])) start += 1; return start; };
            const scanUntil = (start, stops) => {
                let depth = 0;
                for (let cursor = start; cursor < cleaned.length; cursor += 1) {
                    const character = cleaned[cursor];
                    if (character === '"' || character === "'") {
                        const end = closingQuote(cleaned, cursor);
                        if (end < 0) return -1;
                        cursor = end;
                        continue;
                    }
                    if (character === '(' || character === '[') { depth += 1; continue; }
                    if (character === ')' || character === ']') { depth -= 1; if (depth < 0) return -1; continue; }
                    if (depth === 0 && stops.includes(character)) return cursor;
                }
                return -1;
            };
            const scanValue = (start) => {
                let depth = 0;
                for (let cursor = start; cursor < cleaned.length; cursor += 1) {
                    const character = cleaned[cursor];
                    if (character === '"' || character === "'") {
                        const end = closingQuote(cleaned, cursor);
                        if (end < 0) return -1;
                        cursor = end;
                        continue;
                    }
                    if (character === '(' || character === '[') { depth += 1; continue; }
                    if (character === ')' || character === ']') { depth -= 1; if (depth < 0) return -1; continue; }
                    if (depth === 0 && (character === ';' || character === '}')) return cursor;
                    if (depth === 0 && character === '{') return -1;
                }
                return -1;
            };
            let cursor = 0;
            while (true) {
                cursor = skipWhitespace(cursor);
                if (cursor >= cleaned.length) return true;
                if (cleaned[cursor] === '}') return false;
                const selectorEnd = scanUntil(cursor, '{;}');
                if (selectorEnd < 0 || cleaned[selectorEnd] !== '{') return false;
                if (!cleaned.slice(cursor, selectorEnd).trim()) return false;
                cursor = selectorEnd + 1;
                while (true) {
                    cursor = skipWhitespace(cursor);
                    if (cursor >= cleaned.length) return false;
                    if (cleaned[cursor] === '}') { cursor += 1; break; }
                    if (cleaned[cursor] === ';') { cursor += 1; continue; }
                    const colon = scanUntil(cursor, ':;{}');
                    if (colon < 0 || cleaned[colon] !== ':') return false;
                    if (!/^(?:--[A-Za-z0-9_-]+|-?[A-Za-z][A-Za-z0-9-]*)$/.test(cleaned.slice(cursor, colon).trim())) return false;
                    const valueEnd = scanValue(colon + 1);
                    if (valueEnd < 0 || !cleaned.slice(colon + 1, valueEnd).trim()) return false;
                    if (cleaned[valueEnd] === '}') { cursor = valueEnd + 1; break; }
                    cursor = valueEnd + 1;
                }
            }
        };
        const isSafeRawSelector = (value) => typeof value === 'string' && (rawSelectorPattern.test(value) || columnSelectorPattern.test(value) || (value.startsWith('#') && /^#[A-Za-z][A-Za-z0-9_-]{0,63}(?::(?:hover|focus))?$/.test(value))) && !/\.fi-ta-(?:header-cell|cell)-[^\s]+\.(?!fi-)/.test(value);
        const isSafeUniqueAssignment = (value) => isRecord(value) && Object.keys(value).length === 3 && uniqueIdPattern.test(value.id) && !reservedUniqueIds.has(value.id) && isSafeRawSelector(value.sourceSelector) && value.sourceSelector.startsWith('.') && Number.isSafeInteger(value.matchIndex) && value.matchIndex >= 0 && value.matchIndex <= 999;
        const isSafeUniqueAssignments = (value) => Array.isArray(value) && value.length <= 100 && value.every(isSafeUniqueAssignment) && new Set(value.map((item) => item.id)).size === value.length && new Set(value.map((item) => `${item.sourceSelector}\u0000${item.matchIndex}`)).size === value.length;
        const isSafeLockValue = (value, depth = 0) => depth <= 8 && (value === null || typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value)) || (Array.isArray(value) && value.length <= 256 && value.every((item) => isSafeLockValue(item, depth + 1))) || (isRecord(value) && Object.keys(value).length <= 256 && Object.values(value).every((item) => isSafeLockValue(item, depth + 1))));
        const isSafeLockMetadata = (value) => isRecord(value) && value.version === 1 && Array.isArray(value.entries) && value.entries.length <= 4096 && exactKeys(value, ['version', 'entries']) && value.entries.every((entry) => isRecord(entry) && exactKeys(entry, ['identity', 'mode', 'value', 'valueType', 'compatibility', 'source', 'integrity']) && typeof entry.identity === 'string' && /^(foundation|theme)\.[a-zA-Z0-9_.%:~\-]{1,200}:(light|dark|shared)$/.test(entry.identity) && ['light', 'dark', 'shared'].includes(entry.mode) && ['color', 'string', 'number', 'boolean', 'composite'].includes(entry.valueType) && entry.compatibility === 'filament-5.9' && isSafeLockValue(entry.value) && isRecord(entry.source) && exactKeys(entry.source, ['kind', 'path']) && ['explicit', 'inherited', 'generated', 'native', 'runtime'].includes(entry.source.kind) && typeof entry.source.path === 'string' && entry.source.path.length <= 200 && isRecord(entry.integrity) && exactKeys(entry.integrity, ['algorithm', 'digest']) && entry.integrity.algorithm === 'SHA-256' && typeof entry.integrity.digest === 'string' && /^[a-f0-9]{64}$/.test(entry.integrity.digest));
        const isSafeRawPropertyValue = (property, value, tokens) => {
            if (typeof value !== 'string' || value.length === 0 || value.length > 300 || rawValuePattern.test(value)) return false;
            if (['color', 'background-color', 'border-color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color'].includes(property) && /^var\(--ftb-palette-(?:primary|success|warning|danger|info|gray)-(?:50|100|200|300|400|500|600|700|800|900|950)\)$/.test(value)) return true;
            if (['color', 'background-color', 'border-color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color'].includes(property) && value.startsWith('user.')) return resolveUserToken(value, tokens, 'light') !== null;
            if (['color', 'background-color', 'border-color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color'].includes(property)) return /^(?:#[\da-f]{3,8}|(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\([^;{}()]+\)|transparent|var\(--(?:color-)?(?:primary|success|warning|danger|info|gray)(?:-(?:50|100|200|300|400|500|600|700|800|900|950))?\))$/i.test(value);
            if (['border-width', 'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-radius', 'font-size', 'letter-spacing'].includes(property)) return /^(?:0|(?:0|[1-9]\d{0,3})(?:\.\d+)?(?:px|rem|em|ex|ch|lh|rlh|vw|vh|vmin|vmax|%)?)$/i.test(value);
            if (['padding', 'margin'].includes(property)) return /^(?:0|(?:0|[1-9]\d{0,3})(?:\.\d+)?(?:px|rem|em|ex|ch|lh|rlh|vw|vh|vmin|vmax|%)?)(?:\s+(?:0|(?:0|[1-9]\d{0,3})(?:\.\d+)?(?:px|rem|em|ex|ch|lh|rlh|vw|vh|vmin|vmax|%)?)){0,3}$/i.test(value);
            if (property === 'opacity') return /^\d+(?:\.\d+)?$/.test(value) && Number(value) >= 0 && Number(value) <= 1;
            if (property === 'font-family') return /^(?:[A-Za-z][A-Za-z0-9 _.-]{0,63})(?:\s*,\s*(?:[A-Za-z][A-Za-z0-9 _.-]{0,63}))*$/.test(value);
            if (property === 'font-weight') return /^(?:normal|bold|100|200|300|400|500|600|700|800|900)$/.test(value);
            if (property === 'line-height') return /^(?:normal|(?:0|\d+(?:\.\d+)?)(?:px|rem|em|%)?)$/.test(value);
            if (property === 'box-shadow') return /^(?:none|(?:inset\s+)?(?:0|-?\d+(?:\.\d+)?(?:px|rem|em))(?:\s+(?:0|-?\d+(?:\.\d+)?(?:px|rem|em))){1,3}(?:\s+(?:#[\da-f]{3,8}|rgba?\([^;{}()]+\)|transparent))?)$/i.test(value);
            if (property === 'text-decoration') return /^(?:none|underline|overline|line-through)$/.test(value);
            if (['border-style', 'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style'].includes(property)) return /^(?:none|solid|dashed|dotted|double)$/.test(value);
            if (property === 'text-align') return /^(?:left|right|center|justify|start|end)$/.test(value);
            if (property === 'white-space') return /^(?:normal|nowrap|pre|pre-wrap|pre-line|break-spaces)$/.test(value);
            return false;
        };
        const isSafeRawOverride = (override, tokens) => isRecord(override)
             && Object.keys(override).every((key) => ['selector', 'properties', 'darkProperties'].includes(key))
             && isSafeRawSelector(override.selector)
             && isRecord(override.properties)
             && (override.darkProperties === undefined || isRecord(override.darkProperties))
             && (Object.keys(override.properties).length > 0 || Object.keys(override.darkProperties ?? {}).length > 0)
              && [...Object.entries(override.properties), ...Object.entries(override.darkProperties ?? {})].every(([property, value]) => rawVisualProperties.includes(property) && isSafeRawPropertyValue(property, value, tokens));
        const isSafePaddingValue = (value) => value === '0' || (typeof value === 'string' && /^(?:0|[1-9]\d{0,3})(?:\.\d+)?(?:px|rem|em|ex|ch|lh|rlh|vw|vh|vmin|vmax|%)$/.test(value));
        const isAcceptedPaddingProjection = (projection, theme) => {
            if (!isRecord(projection) || projection.schemaVersion !== 1 || !Array.isArray(projection.rules)) return false;
            return projection.rules.every((rule) => {
                const target = paddingTargets.get(rule?.targetId);
                if (!target || target.status !== 'supported' || !isRecord(rule) || typeof rule.selector !== 'string' || rule.targetId === 'tables.cell.generic' || rule.selector === '.fi-ta-cell' || !isValidPaddingContext(target, rule)) return false;
                const selectors = rule.stateId ? (target.stateSelectors[rule.stateId] ?? []) : rule.variantId ? (target.variantSelectors[rule.variantId] ?? []) : target.selectors;
                if (!selectors.includes(rule.selector) || Object.keys(rule).some((key) => !['targetId', 'selector', 'declarations', 'sourceContext', 'variantId', 'stateId'].includes(key)) || !isRecord(rule.declarations) || !isRecord(rule.sourceContext) || Object.keys(rule.declarations).length === 0) return false;
                return Object.entries(rule.declarations).every(([edge, value]) => ['top', 'right', 'bottom', 'left'].includes(edge) && isSafePaddingValue(value) && hasExplicitPaddingEdge(theme, target, rule, edge));
            });
        };
        const borderTargetSelectors = new Map([
            ['table.header', ['.fi-ta-header']],
            ['table.container', ['.fi-ta-ctn']],
            ['form.product-name', ['.fi-input-wrp']],
            ['surface.section', ['.fi-section']],
            ['surface.card', ['.fi-ta-ctn']],
        ]);
        const ringBackedRawSelectors = new Set(['.fi-input-wrp', '.fi-section', '.fi-ta-ctn']);
        const physicalRawBorderProperties = new Set(['border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style']);
        const borderProperties = new Set(['border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style', '--tw-ring-shadow']);
        const isSafeBorderValue = (property, value) => typeof value === 'string' && value.length <= 300 && !/[;{}<>]/.test(value) && (property === '--tw-ring-shadow' ? value === '0 0 #0000' : /^(?:0(?:px)?|[1-9]\d{0,3}(?:\.\d+)?px|#[\da-f]{3,8}|transparent|none|solid|dashed|dotted|double|var\(--[a-z\d-]+\)|color-mix\(in oklab, .+\))$/i.test(value));
        const isAcceptedBorderSelector = (selectors, selector) => selectors.includes(selector) || selectors.some((base) => selector === `${base}:hover` || (base === '.fi-input-wrp' && selector === `${base}:focus-within`));
        const isAcceptedBorderProjection = (projection, activeMode) => {
            if (!isRecord(projection) || projection.schemaVersion !== 1 || projection.mode !== activeMode || !Array.isArray(projection.rules)) return false;
            return projection.rules.every((rule) => {
                const selectors = borderTargetSelectors.get(rule?.targetId);
                if (!selectors || !isRecord(rule) || typeof rule.selector !== 'string' || !isRecord(rule.declarations) || Object.keys(rule).some((key) => !['targetId', 'selector', 'declarations'].includes(key))) return false;
                const base = rule.selector.replace(/:not\(:focus\):not\(:focus-within\):not\(:focus-visible\)$/, '').replace(/^:where\(html(?:\.dark|:not\(\.dark\))\) /, '');
                return isAcceptedBorderSelector(selectors, base) && Object.keys(rule.declarations).every((property) => borderProperties.has(property)) && Object.entries(rule.declarations).every(([property, value]) => isSafeBorderValue(property, value));
            });
        };
        const isValidPaddingContext = (target, rule) => {
            if (rule.variantId !== undefined && (!target.variants.includes(rule.variantId) || !(target.variantSelectors[rule.variantId] ?? []).length)) return false;
            if (rule.stateId !== undefined && (!target.states.includes(rule.stateId) || !(target.stateSelectors[rule.stateId] ?? []).length)) return false;
            return rule.stateId === undefined || rule.variantId === undefined || (target.variants.includes(rule.variantId) && target.states.includes(rule.stateId));
        };
        const isExactPaddingContext = (context) => {
            if (!isRecord(context) || !['global', 'section', 'component', 'variant', 'state'].includes(context.scope)) return false;
            const keys = context.scope === 'global' ? ['scope'] : context.scope === 'section' ? ['scope', 'sectionId'] : context.scope === 'component' ? ['scope', 'targetId'] : context.scope === 'variant' ? ['scope', 'targetId', 'variantId'] : ['scope', 'targetId', ...(context.variantId === undefined ? [] : ['variantId']), 'stateId'];
            return Object.keys(context).length === keys.length && keys.every((key) => Object.prototype.hasOwnProperty.call(context, key)) && keys.filter((key) => key !== 'scope').every((key) => typeof context[key] === 'string' && context[key].length > 0);
        };
        const isPaddingContextApplicable = (target, context) => {
            if (!isExactPaddingContext(context)) return false;
            if (context.scope === 'global') return target.targetKind === 'leaf';
            if (context.scope === 'section') return target.targetKind === 'leaf' && context.sectionId === target.sectionId;
            if (context.targetId !== target.id) return false;
            if (context.scope === 'component') return true;
            if (context.scope === 'variant') return target.variants.includes(context.variantId) && (target.variantSelectors[context.variantId] ?? []).length > 0;
            return target.states.includes(context.stateId) && (target.stateSelectors[context.stateId] ?? []).length > 0 && (context.variantId === undefined || (target.variants.includes(context.variantId) && (target.variantSelectors[context.variantId] ?? []).length > 0));
        };
        const samePaddingContext = (left, right) => left.scope === right.scope && left.sectionId === right.sectionId && left.targetId === right.targetId && left.variantId === right.variantId && left.stateId === right.stateId;
        const hasExplicitPaddingEdge = (theme, target, rule, edge) => {
            const context = rule.sourceContext[edge];
            return isPaddingContextApplicable(target, context) && theme.padding.some((record) => isRecord(record) && samePaddingContext(record, context) && isRecord(record.edges) && Object.prototype.hasOwnProperty.call(record.edges, edge));
        };
        const paddingIdentity = (record) => [record.scope, record.sectionId ?? '', record.targetId ?? '', record.variantId ?? '', record.stateId ?? ''].join('\u0000');
        const isSafePaddingRecord = (record) => {
            if (!isRecord(record) || !isRecord(record.edges) || Object.keys(record.edges).some((edge) => !['top', 'right', 'bottom', 'left'].includes(edge) || !isSafePaddingValue(record.edges[edge]))) return false;
            const keys = record.scope === 'global' ? ['scope', 'edges'] : record.scope === 'section' ? ['scope', 'sectionId', 'edges'] : record.scope === 'component' ? ['scope', 'targetId', 'edges'] : record.scope === 'variant' ? ['scope', 'targetId', 'variantId', 'edges'] : record.scope === 'state' ? ['scope', 'targetId', ...(record.variantId === undefined ? [] : ['variantId']), 'stateId', 'edges'] : [];
            const context = Object.fromEntries(Object.entries(record).filter(([key]) => key !== 'edges'));
            return keys.length > 0 && Object.keys(record).length === keys.length && keys.every((key) => Object.prototype.hasOwnProperty.call(record, key)) && isPaddingContextApplicable(paddingTargets.get(record.targetId) ?? { targetKind: 'leaf', sectionId: record.sectionId }, context);
        };
        const isAcceptedTheme = (message) => {
             if (!isRecord(message) || message.type !== 'ftb:theme:update' || message.protocolVersion !== 1 || typeof message.nonce !== 'string' || !/^[a-f0-9]{64}$/.test(message.nonce) || message.schemaVersion !== 1 || !['light', 'dark'].includes(message.activeMode) || !isRecord(message.projection) || message.activeMode !== message.projection.mode || !isRecord(message.theme) || ![5, 6, 7, 8, 9, 10, 11].includes(message.theme.schemaVersion) || !isAcceptedPaddingProjection(message.paddingProjection, message.theme) || !isAcceptedBorderProjection(message.borderProjection, message.activeMode)) return false;
              const hasSupportedKeys = exactKeys(message.theme, ['schemaVersion', 'colors', 'foundations', 'overrides', 'rawOverrides', 'customCss', 'padding'], ['icons', 'branding', 'modeLinks', 'borderEdges', 'uniqueElementIds', 'locks', 'charts']);
             const chartsValid = message.theme.schemaVersion === 11 ? isRecord(message.theme.charts) && chartRenderer.validCharts(message.theme.charts) : message.theme.charts === undefined;
             const chartProjectionValid = message.theme.schemaVersion === 11 ? chartRenderer.isAcceptedProjection(message.chartProjection, message.activeMode, message.theme.charts) : message.chartProjection === undefined;
              if ((message.theme.schemaVersion === 7 || message.theme.schemaVersion === 8) && (!isRecord(message.theme.modeLinks) || !message.theme.foundations?.userTokens)) return false;
               if ((message.theme.schemaVersion === 8 || message.theme.schemaVersion === 9) && (!Array.isArray(message.theme.borderEdges) || new Set(message.theme.borderEdges.map((edge) => [edge.targetId, edge.edge, edge.property, edge.scope, edge.componentId ?? '', edge.variantId ?? '', edge.stateId ?? ''].join('\u0000'))).size !== message.theme.borderEdges.length)) return false;
               if (message.theme.uniqueElementIds !== undefined && !isSafeUniqueAssignments(message.theme.uniqueElementIds)) return false;
               if (message.theme.locks !== undefined && !isSafeLockMetadata(message.theme.locks)) return false;
             const paddingValid = Array.isArray(message.theme.padding) && message.theme.padding.every(isSafePaddingRecord) && new Set(message.theme.padding.map(paddingIdentity)).size === message.theme.padding.length;
             const foundationValid = isFoundationRecord(message.theme.foundations);
             const projectionValid = foundationValid && isAcceptedProjection(message.projection, message.theme.foundations);
                const assignedIds = new Set((message.theme.uniqueElementIds ?? []).map((assignment) => `#${assignment.id}`));
                 const accepted = hasSupportedKeys && chartsValid && chartProjectionValid && paddingValid && exactKeys(message.theme.colors, ['primary']) && /^[#\da-f]{7,9}$/i.test(message.theme.colors.primary) && message.theme.colors.primary === message.theme.foundations?.palettes?.primary?.base && foundationValid && Array.isArray(message.theme.overrides) && message.theme.overrides.every((override) => isSafeOverride(override, message.theme.foundations.userTokens)) && message.theme.overrides.every((override) => semanticOverrideMappings.has(`${override.targetId}\u0000${override.controlId}`)) && new Set(message.theme.overrides.map((override) => [override.targetId, override.controlId, override.scope, override.componentId ?? '', override.variantId ?? '', override.stateId ?? ''].join('\u0000'))).size === message.theme.overrides.length && Array.isArray(message.theme.rawOverrides) && message.theme.rawOverrides.every((override) => isSafeRawOverride(override, message.theme.foundations.userTokens)) && message.theme.rawOverrides.every((override) => !override.selector.startsWith('#') || assignedIds.has(`#${uniqueSelectorId(override.selector)}`)) && new Set(message.theme.rawOverrides.map((override) => override.selector)).size === message.theme.rawOverrides.length && isSafeCustomCss(message.theme.customCss) && (message.theme.branding === undefined || isSafeBranding(message.theme.branding)) && (message.theme.icons === undefined || isSafeIconConfiguration(message.theme.icons)) && projectionValid && !uniqueAssignmentCollision(message.theme.uniqueElementIds ?? []);
             return accepted && (message.theme.modeLinks === undefined || validModeLinks(message.theme.modeLinks, message.theme));
        };
         const projectionMatchesCanonicalFoundation = (projection, foundations) => {
             const expectedMappings = [...canonicalFoundationMappings.values()].filter((entry) => {
                 const palette = /^palette\.([^.]+)\./.exec(entry.id)?.[1];
                  if (palette) return foundations.explicitPaths.some((path) => path === `palettes.${palette}.base` || path.startsWith(`palettes.${palette}.overrides.`) || (projection.mode === 'dark' && (path === `palettes.${palette}.dark.base` || path.startsWith(`palettes.${palette}.dark.overrides.`))));
                 const modePath = /^(surface|border|text)\.(.+)$/.exec(entry.id);
                 if (modePath) {
                     const collection = modePath[1] === 'surface' ? 'surfaces' : modePath[1] === 'border' ? 'borders' : 'text';
                     const darkInheritsLight = projection.mode === 'dark'
                         && foundations.explicitPaths.includes(`${collection}.${modePath[2]}.light`)
                         && !foundations.explicitPaths.includes(`${collection}.${modePath[2]}.dark`);
                     return foundations.explicitPaths.includes(`${collection}.${modePath[2]}.${projection.mode}`) || darkInheritsLight;
                 }
                 return foundations.explicitPaths.includes(entry.id);
             }).map((entry) => ({ ...entry, value: foundationValue(foundations, entry.id, projection.mode) }));
            if (projection.mappings.length !== expectedMappings.length || expectedMappings.length > canonicalFoundationMappings.size) return false;
            return expectedMappings.every((expected) => projection.mappings.some((candidate) =>
                candidate.id === expected.id && candidate.mapping === expected.mapping && candidate.property === expected.property && sameArray(candidate.selectors, expected.selectors) && candidate.variable === expected.variable && candidate.value === expected.value,
            ));
        };
        // Match the canonical encoded-sRGB generator; derived shade caches are not authority.
        const generatedPaletteShade = (base, shade) => {
            if (shade === 500) return base.toLowerCase();
            const fraction = shade < 500 ? shade / 1000 : (shade - 500) / 500;
            const target = shade < 500 ? 255 : 0;
            const channels = base.slice(1, 7).match(/.{2}/g).map((part) => {
                const channel = parseInt(part, 16);
                return Math.round(channel + (target - channel) * fraction).toString(16).padStart(2, '0');
            });
            return `#${channels.join('')}${base.slice(7).toLowerCase()}`;
        };
        const foundationValue = (foundations, id, mode) => {
            if (id === 'density' || id === 'radius' || id === 'borderWidth' || id === 'shadow') return foundations[id];
            const paletteBase = /^palette\.([^.]+)\.base$/.exec(id);
             if (paletteBase) return mode === 'dark' ? foundations.palettes[paletteBase[1]].dark?.base ?? foundations.palettes[paletteBase[1]].base : foundations.palettes[paletteBase[1]].base;
            const paletteShade = /^palette\.([^.]+)\.shades\.(\d+)$/.exec(id);
            if (paletteShade) {
                const palette = foundations.palettes[paletteShade[1]];
                 const shade = Number(paletteShade[2]);
                 if (mode === 'dark') {
                     if (palette.dark?.overrides?.[shade] !== undefined) return palette.dark.overrides[shade].toLowerCase();
                     if (palette.dark?.base !== undefined) return generatedPaletteShade(palette.dark.base, shade);
                 }
                 return palette.overrides[shade]?.toLowerCase() ?? generatedPaletteShade(palette.base, shade);
            }
            const modeValue = /^(surface|border|text)\.(.+)$/.exec(id);
             if (modeValue) {
                 const collection = modeValue[1] === 'surface' ? 'surfaces' : modeValue[1] === 'border' ? 'borders' : 'text';
                 const values = foundations[collection][modeValue[2]];
                 const darkInheritsLight = mode === 'dark'
                     && foundations.explicitPaths.includes(`${collection}.${modeValue[2]}.light`)
                     && !foundations.explicitPaths.includes(`${collection}.${modeValue[2]}.dark`);
                 return resolveUserToken(darkInheritsLight ? values.light : values[mode], foundations.userTokens, mode);
             }
            const typography = /^typography\.(body|heading|mono)$/.exec(id);
            if (typography) return foundations.typography[typography[1]].family;
            const spacing = /^spacing\.(.+)$/.exec(id);
            if (spacing) return foundations.spacing[spacing[1]];
            return undefined;
        };
        const radiusValues = { none: '0px', sm: '0.125rem', md: '0.375rem', lg: '0.5rem', xl: '0.75rem', full: '9999px' };
        const radiusVariableRule = (value) => `:root { --radius-xs: ${value}; --radius-sm: ${value}; --radius-md: ${value}; --radius-lg: ${value}; --radius-xl: ${value}; --radius-2xl: ${value}; --radius-3xl: ${value}; --radius-4xl: ${value}; }`;
        const shadowValues = { none: 'none', sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)', md: '0 4px 6px -1px rgb(0 0 0 / 0.1)', lg: '0 10px 15px -3px rgb(0 0 0 / 0.1)', xl: '0 20px 25px -5px rgb(0 0 0 / 0.1)' };
        const cssValue = (value) => typeof value === 'number' ? `${value}px` : value;
         {{-- Inline the trusted factory so the classic bridge installs synchronously. --}}
         const createPreviewOwnership = {!! \Illuminate\Support\Str::after(file_get_contents(resource_path('js/preview-ownership.mjs')), 'export default ') !!};
         const ownership = createPreviewOwnership(document, CSS);
         const { apply: applyUniqueElementIds, reconcile: ensureUniqueIdsAfterMorph, selector: uniquePreviewSelector, hasApplicationOwnedIdCollision } = ownership;
         new MutationObserver(ensureUniqueIdsAfterMorph).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['id'] });
         setInterval(ensureUniqueIdsAfterMorph, 500);
         const updateTheme = (message) => {
            if (!isAcceptedTheme(message)) return false;
              const root = document.documentElement;
              applyUniqueElementIds(message.theme.uniqueElementIds ?? []);
             root.classList.toggle('dark', message.projection.mode === 'dark');
             const branding = message.theme.branding ?? { appName: 'Filament Theme Builder', lightLogo: null, darkLogo: null, favicon: null, logoHeight: '2.5rem', brandTypography: { kind: 'system', name: 'System', family: 'ui-sans-serif, system-ui, sans-serif' }, contentWidth: '7xl', sidebar: 'collapsible', topNavigation: null, topbar: null, explicitSettings: [] };
             const brandingStyle = document.getElementById('ftb-branding-theme') ?? document.createElement('style');
             brandingStyle.id = 'ftb-branding-theme';
             brandingStyle.textContent = `:root { --ftb-brand-logo-height: ${branding.logoHeight}; } .fi-logo { height: var(--ftb-brand-logo-height) !important; }`;
             document.head.append(brandingStyle);
             if (branding.brandTypography.kind !== 'system') {
                 const fontLinkId = 'ftb-brand-google-font';
                 const fontLink = document.getElementById(fontLinkId) ?? document.createElement('link');
                 fontLink.id = fontLinkId;
                 fontLink.rel = 'stylesheet';
                 fontLink.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(branding.brandTypography.family).replaceAll('%20', '+')}&display=swap`;
                 document.head.append(fontLink);
                 document.documentElement.style.setProperty('--ftb-brand-font-family', `"${branding.brandTypography.family.replaceAll('"', '')}"`);
                 document.body.style.fontFamily = `var(--ftb-brand-font-family)`;
             }
             const rules = [`:root { color-scheme: ${message.projection.mode}; }`];
             for (const name of paletteNames) for (const shade of paletteShades) rules.push(`:root { --ftb-palette-${name}-${shade}: ${foundationValue(message.theme.foundations, `palette.${name}.shades.${shade}`, message.activeMode)}; }`);
             const tokens = message.theme.foundations.userTokens;
             for (const [name, pair] of Object.entries(tokens?.colors ?? {})) rules.push(`:root { --ftb-user-color-${name}: ${pair[message.activeMode] ?? pair.light}; }`);
             for (const [name, palette] of Object.entries(tokens?.palettes ?? {})) for (const [shade, pair] of Object.entries(palette.shades)) rules.push(`:root { --ftb-user-palette-${name}-${shade}: ${pair[message.activeMode] ?? pair.light}; }`);
              for (const rule of message.paddingProjection.rules) rules.push(`${rule.selector} { ${Object.entries(rule.declarations).map(([edge, value]) => `padding-${edge}: ${value} !important;`).join(' ')} }`);
              for (const rule of message.borderProjection.rules) rules.push(`${rule.selector} { ${Object.entries(rule.declarations).map(([property, value]) => `${property}: ${value} !important;`).join(' ')} }`);
            for (const candidate of message.projection.mappings) {
                const selectors = candidate.selectors.join(',');
                const runtimeValue = candidate.property === 'color' ? (resolveColorReference(candidate.value) ?? candidate.value) : candidate.value;
                if (candidate.variable) rules.push(`:root { ${candidate.variable}: ${runtimeValue}; }`);
                if (!candidate.id.startsWith('palette.')) rules.push(`:root { --ftb-foundation-${candidate.id.replaceAll('.', '-')}: ${runtimeValue}; }`);
                if (candidate.id.startsWith('palette.') && candidate.id.includes('.shades.')) rules.push(`${selectors} { ${candidate.variable}: ${runtimeValue}; --ftb-${candidate.id.replaceAll('.', '-')}: var(${candidate.variable}); }`);
                else if (candidate.id.startsWith('palette.') && candidate.id.endsWith('.base')) rules.push(`${selectors} { --ftb-palette: var(${candidate.variable}); }`);
                else if (candidate.property === 'color') {
                    const property = candidate.id.startsWith('surface.') ? 'background-color' : candidate.id.startsWith('border.') ? 'border-color' : 'color';
                    rules.push(`${selectors} { ${property}: ${runtimeValue}; }`);
                } else if (candidate.property === 'fontFamily') {
                    const family = candidate.value.includes(',') ? candidate.value : `"${candidate.value.replaceAll('"', '\\"')}"`;
                    rules.push(`${selectors} { font-family: ${family}; }`);
                }
                else if (candidate.property === 'spacing') rules.push(`${selectors} { padding-block: ${cssValue(candidate.value)} !important; }`);
                else if (candidate.property === 'density') {
                    const density = { compact: ['32px', '0.5rem'], default: ['40px', '0.75rem'], spacious: ['48px', '1rem'] }[candidate.value];
                    const table = '.fi-ta';
                    const row = { compact: '12px', default: '16px', spacious: '20px' }[candidate.value];
                    const headerCell = { compact: '10px', default: '14px', spacious: '18px' }[candidate.value];
                    rules.push(`${table} .fi-ta-header { padding-block: ${density[1]} !important; } ${table} .fi-ta-header-cell { padding-block: ${headerCell} !important; } ${table} .fi-ta-text, ${table} .fi-ta-icon, ${table} .fi-ta-image, ${table} .fi-ta-cell.fi-ta-selection-cell { padding-block: ${row} !important; }`);
                } else if (candidate.property === 'radius') { rules.push(`${selectors} { border-radius: ${radiusValues[candidate.value]}; }`); rules.push(radiusVariableRule(radiusValues[candidate.value])); }
                else if (candidate.property === 'borderWidth') rules.push(`${selectors} { border-width: ${candidate.value}px; }`);
                else if (candidate.property === 'shadow') rules.push(`${selectors} { box-shadow: ${shadowValues[candidate.value]}; }`);
            }
              const semanticScopeOrder = { global: 0, component: 1, variant: 2, state: 3 };
              const semanticOverrides = [...message.theme.overrides].sort((left, right) => [left.targetId, left.controlId, semanticScopeOrder[left.scope], left.componentId ?? '', left.variantId ?? '', left.stateId ?? ''].join('\u0000').localeCompare([right.targetId, right.controlId, semanticScopeOrder[right.scope], right.componentId ?? '', right.variantId ?? '', right.stateId ?? ''].join('\u0000')));
               for (const override of semanticOverrides) {
                   if ((override.mode ?? 'light') !== message.activeMode && !(message.activeMode === 'dark' && override.mode === undefined)) continue;
                   const mapping = semanticOverrideMappings.get(`${override.targetId}\u0000${override.controlId}`);
                   if (!mapping) return false;
                    let baseSelector = override.scope === 'global' ? (mapping.globalSelector ?? mapping.selector) : override.scope === 'component' ? (mapping.componentSelector ?? mapping.selector) : mapping.selector;
                    if (override.scope === 'variant' || override.scope === 'state') {
                        const variantTarget = semanticVariantTargets.get(override.targetId);
                        if (!variantTarget || !Object.prototype.hasOwnProperty.call(variantTarget.variantSelectors, override.variantId)) return false;
                        baseSelector = variantTarget.variantSelectors[override.variantId];
                    }
                    const definition = controlDefinitions.get(`${override.targetId}\u0000${override.controlId}`);
                    if (override.scope === 'state' && (!definition?.states.includes(override.stateId) || (override.stateId !== 'default' && !supportedPseudoStates.includes(override.stateId)))) return false;
                     const stateSuffix = override.scope === 'state' ? semanticVariantTargets.get(override.targetId)?.stateSelectors?.[override.stateId] : '';
                     if (typeof stateSuffix !== 'string') return false;
                     const selector = `${baseSelector}${stateSuffix}`;
                      const rawValue = message.activeMode === 'dark' ? (override.darkValue ?? override.value) : override.value;
                      const value = definition.type === 'color' ? resolveUserToken(rawValue, tokens, message.activeMode) : rawValue;
                     if (typeof value !== 'string' && typeof value !== 'number') continue;
                   rules.push(`${selector} { ${mapping.property}: ${value} !important; }`);
               }
              const expandRawSelector = (selector) => {
                  const match = /^(?:(\.fi-sidebar-item-btn:(?:hover|focus)|\.fi-sidebar-item\.fi-active) )?\.fi-sidebar-item-label$/.exec(selector);
                  if (!match) return [selector];
                  return [selector, `${match[1] ? `${match[1]} ` : ''}.fi-sidebar-item-icon`];
              };
                 const appliedUniqueIds = ownership.ids();
                const rawOverrideRules = [...message.theme.rawOverrides].filter((override) => !override.selector.startsWith('#') || appliedUniqueIds.has(uniqueSelectorId(override.selector))).sort((left, right) => {
                   const leftUnique = left.selector.startsWith('#');
                   const rightUnique = right.selector.startsWith('#');
                   if (leftUnique !== rightUnique) return Number(leftUnique) - Number(rightUnique);
                  const leftIcon = /(?:^| )\.fi-sidebar-item-icon$/.test(left.selector);
                  const rightIcon = /(?:^| )\.fi-sidebar-item-icon$/.test(right.selector);
                  return Number(leftIcon) - Number(rightIcon) || left.selector.localeCompare(right.selector);
              }).flatMap((override) => {
                   const properties = message.activeMode === 'dark' ? { ...override.properties, ...(override.darkProperties ?? {}) } : override.properties;
                      return Object.keys(properties).length ? expandRawSelector(override.selector).map((selector, index) => {
                          const projectedProperties = index === 0 ? properties : Object.fromEntries(Object.entries(properties).filter(([property]) => property === 'color'));
                          if (!Object.keys(projectedProperties).length) return '';
                          const ringBacked = ringBackedRawSelectors.has(selector) && Object.keys(projectedProperties).some((property) => physicalRawBorderProperties.has(property));
                           // Keep generated ID rules off application-owned collisions;
                           // :where() preserves the portable selector's specificity.
                           const ownedSelector = uniquePreviewSelector(selector);
                           const projectedSelector = ringBacked ? `${ownedSelector}:not(:focus):not(:focus-within):not(:focus-visible)` : ownedSelector;
                          const declarations = Object.entries(projectedProperties).sort(([left], [right]) => left.localeCompare(right)).map(([property, value]) => `${property}: ${resolveUserToken(value, tokens, message.activeMode)};`).join(' ');
                          return `${projectedSelector} { ${declarations}${ringBacked ? ' --tw-ring-shadow: 0 0 #0000;' : ''} }`;
                      }).filter(Boolean) : [];
              });
             rules.push(...rawOverrideRules);
             if (message.theme.customCss.trim()) rules.push(message.theme.customCss.trim());
            const iconConfiguration = message.theme.icons ?? { pack: 'default', overrides: {} };
            const preset = iconPresets[iconConfiguration.pack];
            const iconValues = iconKeys.map((key, index) => iconConfiguration.overrides[key] ?? preset[index]);
            document.querySelectorAll('svg').forEach((icon, index) => {
                const iconValue = iconValues[index % iconValues.length];
                const path = icon.querySelector('path');
                if (path) {
                    const fallback = path.getAttribute('data-ftb-default-path') ?? path.getAttribute('d') ?? '';
                    path.setAttribute('data-ftb-default-path', fallback);
                    path.setAttribute('d', iconPath(iconValue, fallback));
                }
                icon.setAttribute('data-ftb-icon-pack', iconConfiguration.pack);
                icon.setAttribute('data-ftb-icon', iconValue);
                icon.setAttribute('aria-label', icon.getAttribute('aria-label') ?? iconValue);
                if (iconConfiguration.pack === 'solid') {
                    icon.setAttribute('fill', 'currentColor');
                    icon.setAttribute('stroke', 'none');
                } else {
                    icon.setAttribute('fill', 'none');
                    icon.setAttribute('stroke', 'currentColor');
                }
            });
            const style = document.getElementById(styleId) ?? document.createElement('style');
             style.id = styleId;
             style.textContent = rules.join('\n');
             document.head.append(style);
             if (message.theme.schemaVersion === 11 && message.chartProjection) chartRenderer.setProjection(message.chartProjection);
             document.querySelectorAll('.fi-wi-chart-canvas-ctn[x-data], .fi-wi-chart-canvas-ctn [x-data], .fi-wi-stats-overview-stat-chart[x-data]').forEach((root) => {
                 if (chartRenderer.isManaged(root)) return;
                 try {
                     const chartComponent = window.Alpine?.$data(root);
                     if (chartComponent && typeof chartComponent.updateChartTheme === 'function') chartComponent.updateChartTheme();
                 } catch {
                     // A chart can be between Alpine initialization and Chart.js construction.
                 }
             });
              window.dispatchEvent(new CustomEvent('ftb:theme:updated', { detail: message.theme }));
             return true;
         };
         const uniqueAssignmentCollision = (assignments) => assignments.some((assignment) => {
             if (!isSafeUniqueAssignments(assignments)) return false;
             const target = document.querySelectorAll(assignment.sourceSelector)[assignment.matchIndex];
             const existing = document.getElementById(assignment.id);
             return target !== undefined && ((existing && existing !== target && existing.getAttribute('data-ftb-unique-id') !== 'true') || hasApplicationOwnedIdCollision(assignment.id, target) || (target.id && target.id !== assignment.id && target.getAttribute('data-ftb-unique-id') !== 'true') || (target.id === assignment.id && target.getAttribute('data-ftb-unique-id') !== 'true'));
         });
         const themeRejectionReason = (message) => {
             if (!isRecord(message) || message.type !== 'ftb:theme:update') return null;
             if (isAcceptedTheme(message)) return null;
             if (isRecord(message.theme) && !isSafeCustomCss(message.theme.customCss)) return 'invalid_theme';
             if (isRecord(message.theme) && isSafeUniqueAssignments(message.theme.uniqueElementIds ?? []) && uniqueAssignmentCollision(message.theme.uniqueElementIds ?? [])) return 'Unique element ID collision with an application-owned element.';
             return null;
         };
         const INSPECTOR_PROTOCOL_VERSION = 1;
        const inspectorStyleId = 'ftb-inspector-style';
        let inspectorEnabled = false;
        let inspectorParentOrigin = null;
        let hoveredTarget = null;
        let selectedTarget = null;
        let scopedTargets = [];
        const clearScope = () => { scopedTargets.forEach((target) => target.classList.remove('ftb-inspector-selected')); scopedTargets = []; };

         const postInspectorEvent = (message) => {
             if (inspectorParentOrigin && window.parent !== window) {
                 window.parent.postMessage({ protocolVersion: INSPECTOR_PROTOCOL_VERSION, ...message }, inspectorParentOrigin);
             }
         };
          const postThemeRejection = (message, reason) => {
              if (!inspectorParentOrigin || window.parent === window) return;
              const safeReason = ['invalid_theme', 'invalid_target', 'stale_revision', 'unsupported_custom_css', 'preview_unavailable'].includes(reason) ? reason : 'preview_rejected';
              window.parent.postMessage({ type: 'ftb:theme:rejected', protocolVersion: INSPECTOR_PROTOCOL_VERSION, reason }, inspectorParentOrigin);
              if (typeof message?.nonce === 'string' && /^[a-f0-9]{64}$/.test(message.nonce) && ['light', 'dark'].includes(message.activeMode)) window.parent.postMessage({ type: 'ftb:preview:rejected', protocolVersion: INSPECTOR_PROTOCOL_VERSION, nonce: message.nonce, activeMode: message.activeMode, reason: safeReason }, inspectorParentOrigin);
          };
        const chartRendererModule = {!! \Illuminate\Support\Str::after(file_get_contents(resource_path('js/preview-chart-renderer.mjs')), 'export default ') !!};
        function postChartInventory(charts) {
            if (inspectorParentOrigin && window.parent !== window) {
                window.parent.postMessage({ type: 'ftb:preview:charts', protocolVersion: INSPECTOR_PROTOCOL_VERSION, charts }, inspectorParentOrigin);
            }
        }
        const chartRenderer = chartRendererModule({ document, window, fixtures: previewChartFixtures, variants: previewChartVariants, notify: postChartInventory, warn: (...args) => console.warn(...args) });
        chartRenderer.sync();
        setInterval(() => { try { chartRenderer.sync(); } catch { /* DOM can be between Livewire morphs */ } }, 500);
        document.addEventListener('livewire:navigated', () => chartRenderer.sync());
        const inspectorTarget = (node) => {
            if (!(node instanceof Element)) return null;
            if (node.closest('script, style, link, meta, head, #ftb-preview-bridge, #ftb-inspector-style')) return null;
            const badge = node.closest('.fi-badge');
            if (badge) return badge;
            const tableCell = node.closest('.fi-ta-header-cell, .fi-ta-cell');
            if (tableCell) return tableCell;
            const interactiveAncestor = node.closest('button, a, [role="button"]');
            if (node instanceof HTMLCanvasElement) return node.closest('.fi-wi-chart-canvas-ctn, .fi-wi-chart, .fi-section');
            if (node instanceof SVGElement || node.closest('svg')) {
                const sidebarIcon = node.closest('.fi-sidebar-item-icon');
                if (sidebarIcon) return sidebarIcon;
                return interactiveAncestor ?? node.closest('[class*="fi-"]');
            }
            if (node === document.documentElement || node === document.body) return null;
            if (interactiveAncestor && ![...node.classList].some((name) => /^fi-[A-Za-z0-9_-]+$/.test(name))) return interactiveAncestor;
            return node;
        };
        const inspectorTargetSelector = (target) => {
            if (target.classList.contains('fi-ta-header-cell')) return '.fi-ta-header-cell';
            if (target.classList.contains('fi-ta-cell')) return '.fi-ta-cell';
            if (target.classList.contains('fi-wi-chart-canvas-ctn')) return '.fi-wi-chart-canvas-ctn';
            if (target.classList.contains('fi-sidebar-item-icon')) return '.fi-sidebar-item-icon';
            const classes = [...target.classList].filter((name) => /^fi-[A-Za-z0-9_-]+$/.test(name) && !/^fi-ta-(header-cell|cell)-.+$/.test(name));
            return classes.length ? `.${classes.join('.')}` : undefined;
        };
        const inspectorTargetScope = (target) => {
            if (target.closest('.fi-wi-chart-canvas-ctn')) return { kind: 'chart-surface' };
            const table = target.closest('.fi-ta');
            if (!table) return undefined;
            const headerCell = target.closest('.fi-ta-header-cell');
            const bodyCell = target.closest('.fi-ta-cell');
            if (headerCell || bodyCell) {
                const cell = headerCell || bodyCell;
                const row = cell.parentElement;
                const columnIndex = row ? [...row.children].indexOf(cell) + 1 : 0;
                if (columnIndex < 1 || columnIndex > 32) return undefined;
                return { kind: 'table-column', columnIndex, parts: [...new Set([...(headerCell ? ['header'] : []), ...(bodyCell ? ['body'] : [])])] };
            }
            if (target.closest('.fi-ta-header')) return { kind: 'table-header' };
            if (target.closest('.fi-ta-row')) return { kind: 'table-row' };
            if (target.closest('.fi-ta-table, .fi-ta-content')) return { kind: 'table-body' };
            return { kind: 'table-container' };
        };
        const inspectorEvidence = (target) => {
            const classNames = [];
            const candidateSelectors = [];
            const compoundSelectors = [];
            const targetScopedSelectors = [];
            const selectorPath = [];
            const targetFilamentClasses = [...target.classList].filter((name) => /^fi-[A-Za-z0-9_-]+$/.test(name) && !/^fi-ta-(header-cell|cell)-.+$/.test(name)).slice(0, 30);
            let current = target;
            for (let depth = 0; current && depth < 5; depth++, current = current.parentElement) {
                const filamentClasses = [...current.classList].filter((name) => /^fi-[A-Za-z0-9_-]+$/.test(name) && !/^fi-ta-(header-cell|cell)-.+$/.test(name));
                for (const name of filamentClasses) {
                    classNames.push(name);
                    candidateSelectors.push(`.${name}`);
                }
                if (filamentClasses[0]) {
                    selectorPath.unshift(`.${filamentClasses[0]}`);
                    if (selectorPath.length > 1) compoundSelectors.push(selectorPath.join(' '));
                }
                if (current !== target) {
                    for (const ancestorClass of filamentClasses) {
                        for (const targetClass of targetFilamentClasses) {
                            const selector = `.${ancestorClass} .${targetClass}`;
                            if (targetScopedSelectors.length < 20 && target.matches(selector)) targetScopedSelectors.push(selector);
                        }
                    }
                }
                if (classNames.length >= 30) break;
            }
            const targetSelector = inspectorTargetSelector(target);
            const uniqueSelectors = [...new Set([targetSelector, ...targetScopedSelectors, ...compoundSelectors, ...candidateSelectors].filter(Boolean))].slice(0, 20);
            const uniqueClasses = [...new Set(classNames)].slice(0, 30);
            const label = target.getAttribute('aria-label') || target.getAttribute('title');
            const semanticBreadcrumb = label ? label.slice(0, 200) : [...target.classList].filter((name) => name.startsWith('fi-')).slice(0, 3).join(' / ');
            const targetScope = inspectorTargetScope(target);
            const surfaces = [];
            for (let current = target; current && surfaces.length < 8; current = current.parentElement) {
                const classes = [...current.classList].filter((name) => /^fi-[A-Za-z0-9_-]+$/.test(name) && !/^fi-(?:color|active|clickable)(?:-|$)/.test(name) && !/^fi-ta-(header-cell|cell)-.+$/.test(name));
                if (!classes.length) continue;
                const selector = `.${classes[classes.length - 1]}`;
                if (!surfaces.some((surface) => surface.selector === selector)) surfaces.push({ label: `Surface: ${selector}`, selector });
            }
             const chartTargets = targetScope?.kind === 'chart-surface' && typeof chartRenderer.targetsFor === 'function' ? chartRenderer.targetsFor(target) : undefined;
             const identity = typeof target.id === 'string' && /^[A-Za-z][A-Za-z0-9_.-]{0,199}$/.test(target.id) ? target.id : null;
             const matchIndex = targetSelector ? [...document.querySelectorAll(targetSelector)].indexOf(target) : -1;
             return { candidateSelectors: uniqueSelectors, classNames: uniqueClasses, targetSelector: targetSelector ?? null, ...(matchIndex >= 0 ? { matchIndex } : {}), surfaces, ...(chartTargets ? { chartTargets } : {}), ...(identity ? { targetId: identity } : {}), ...(targetScope ? { targetScope } : {}), ...(semanticBreadcrumb ? { semanticBreadcrumb } : {}) };
        };
        const ensureInspectorStyle = () => {
            let style = document.getElementById(inspectorStyleId);
            if (!style) {
                style = document.createElement('style');
                style.id = inspectorStyleId;
                style.textContent = '.ftb-inspector-hover { outline: 2px solid #f59e0b !important; outline-offset: 2px !important; } .ftb-inspector-selected { outline: 2px solid #2563eb !important; outline-offset: 2px !important; }';
                document.head.append(style);
            }
        };
        const setInspectorTarget = (target, className) => {
            if (target === selectedTarget && className === 'ftb-inspector-hover') return;
            target.classList.add(className);
            if (className === 'ftb-inspector-hover') hoveredTarget = target;
            else selectedTarget = target;
        };
        const clearInspector = () => {
            clearScope();
            if (hoveredTarget) hoveredTarget.classList.remove('ftb-inspector-hover');
            if (selectedTarget) selectedTarget.classList.remove('ftb-inspector-selected');
            hoveredTarget = null;
            selectedTarget = null;
            document.documentElement.classList.remove('ftb-inspector-enabled');
            document.getElementById(inspectorStyleId)?.remove();
        };
        const enableInspector = (origin) => {
            inspectorEnabled = true;
            inspectorParentOrigin = origin;
            document.documentElement.classList.add('ftb-inspector-enabled');
            ensureInspectorStyle();
            postInspectorEvent({ type: 'ftb:inspector:ready' });
        };
        const disableInspector = () => {
            inspectorEnabled = false;
            clearInspector();
            postInspectorEvent({ type: 'ftb:inspector:clear' });
            inspectorParentOrigin = null;
        };
        document.addEventListener('mouseover', (event) => {
            if (!inspectorEnabled) return;
            const target = inspectorTarget(event.target);
            if (!target || target === hoveredTarget || target === selectedTarget) return;
            if (hoveredTarget) hoveredTarget.classList.remove('ftb-inspector-hover');
            ensureInspectorStyle();
            setInspectorTarget(target, 'ftb-inspector-hover');
            postInspectorEvent({ type: 'ftb:inspector:hover', target: inspectorEvidence(target) });
        });
        document.addEventListener('mouseout', (event) => {
            if (!inspectorEnabled || !hoveredTarget || !(event.target instanceof Node) || !hoveredTarget.contains(event.target)) return;
            if (event.relatedTarget instanceof Node && hoveredTarget.contains(event.relatedTarget)) return;
            hoveredTarget.classList.remove('ftb-inspector-hover');
            hoveredTarget = null;
        });
        document.addEventListener('mousedown', (event) => {
            if (!inspectorEnabled || !inspectorTarget(event.target)) return;
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();
        }, true);
        document.addEventListener('click', (event) => {
            if (!inspectorEnabled) return;
            const target = inspectorTarget(event.target);
            if (!target) return;
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();
            ensureInspectorStyle();
            clearScope();
            if (selectedTarget) selectedTarget.classList.remove('ftb-inspector-selected');
            if (hoveredTarget) hoveredTarget.classList.remove('ftb-inspector-hover');
            hoveredTarget = null;
            setInspectorTarget(target, 'ftb-inspector-selected');
            postInspectorEvent({ type: 'ftb:inspector:select', target: inspectorEvidence(target) });
        }, true);
        window.addEventListener('message', (event) => {
            if (!allowedOrigins.includes(event.origin) || event.source !== window.parent) return;
            const message = event.data;
            if (message && message.type === 'ftb:preview:handshake' && message.protocolVersion === INSPECTOR_PROTOCOL_VERSION && Object.keys(message).length === 2 && window.parent !== window) {
                 inspectorParentOrigin = event.origin;
                 window.parent.postMessage({ type: 'ftb:preview:ready', protocolVersion: INSPECTOR_PROTOCOL_VERSION }, event.origin);
                 chartRenderer.sync();
                 postChartInventory(chartRenderer.inventory());
                return;
            }
            if (inspectorEnabled && message?.type === 'ftb:inspector:scope' && message.protocolVersion === INSPECTOR_PROTOCOL_VERSION && Object.keys(message).length === 3 && isSafeRawSelector(message.selector)) {
                clearScope();
                if (selectedTarget) selectedTarget.classList.remove('ftb-inspector-selected');
                scopedTargets = [...document.querySelectorAll(message.selector)].slice(0, 1000);
                scopedTargets.forEach((target) => target.classList.add('ftb-inspector-selected'));
            }
            if (message && message.protocolVersion === INSPECTOR_PROTOCOL_VERSION && Object.keys(message).length === 2) {
                if (message.type === 'ftb:inspector:enable') enableInspector(event.origin);
                else if (message.type === 'ftb:inspector:disable' && inspectorEnabled) disableInspector();
            }
             const rejectionReason = themeRejectionReason(event.data);
             if (rejectionReason) {
                  postThemeRejection(event.data, rejectionReason);
                  return;
              }
              if (updateTheme(event.data)) {
                  window.dispatchEvent(new CustomEvent('ftb:preview-message-accepted'));
                  if (inspectorParentOrigin && window.parent !== window) window.parent.postMessage({ type: 'ftb:preview:ack', protocolVersion: INSPECTOR_PROTOCOL_VERSION, nonce: event.data.nonce, activeMode: event.data.activeMode, applied: true }, inspectorParentOrigin);
              }
        });
        window.__ftbPreviewContextBridgeInstalled = true;
    })();
</script>
