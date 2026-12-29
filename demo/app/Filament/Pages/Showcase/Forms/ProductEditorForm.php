<?php

namespace App\Filament\Pages\Showcase\Forms;

use App\Filament\Pages\Showcase\Tables\InventoryTableSelectConfiguration;
use App\Models\Inventory;
use App\Support\Uploads\TemporaryUploadStorage;
use Filament\Actions\Action;
use Filament\Forms\Components\Builder;
use Filament\Forms\Components\Builder\Block;
use Filament\Forms\Components\Checkbox;
use Filament\Forms\Components\CheckboxList;
use Filament\Forms\Components\CodeEditor;
use Filament\Forms\Components\ColorPicker;
use Filament\Forms\Components\DatePicker;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\KeyValue;
use Filament\Forms\Components\MarkdownEditor;
use Filament\Forms\Components\ModalTableSelect;
use Filament\Forms\Components\OneTimeCodeInput;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\RichEditor;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Slider;
use Filament\Forms\Components\TagsInput;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\Callout;
use Filament\Schemas\Components\EmptyState;
use Filament\Schemas\Components\Fieldset;
use Filament\Schemas\Components\Flex;
use Filament\Schemas\Components\FusedGroup;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Icon;
use Filament\Schemas\Components\Image;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Tabs;
use Filament\Schemas\Components\Tabs\Tab;
use Filament\Schemas\Components\Text;
use Filament\Schemas\Components\UnorderedList;
use Filament\Schemas\Components\Wizard;
use Filament\Schemas\Components\Wizard\Step;
use Illuminate\Contracts\Support\Htmlable;
use Livewire\Features\SupportFileUploads\TemporaryUploadedFile;

final class ProductEditorForm
{
    /** @return list<Htmlable|string> */
    public static function components(): array
    {
        return [
            Section::make('Section / grid layout')
                ->description('A product editor arranged as a compact two-column grid.')
                ->schema([
                    TextInput::make('product_name')
                        ->label('Product name')
                        ->required()
                        ->maxLength(120),
                    TextInput::make('product_reference')
                        ->label('Product reference')
                        ->default('FIXTURE-PRODUCT-001')
                        ->extraInputAttributes(['class' => 'fi-ftb-product-reference'])
                        ->disabled(),
                    TextInput::make('product_price')
                        ->label('Product price')
                        ->extraInputAttributes(['class' => 'fi-ftb-product-price'])
                        ->prefix('$')
                        ->numeric()
                        ->required(),
                    ColorPicker::make('product_accent_color')
                        ->label('Product accent color')
                        ->default('#2563eb'),
                    ColorPicker::make('product_secondary_color')
                        ->label('Product secondary color')
                        ->default('#16a34a'),
                    Select::make('product_category')
                        ->label('Product category')
                        ->options([
                            'stationery' => 'Stationery',
                            'apparel' => 'Apparel',
                            'home' => 'Home goods',
                        ])
                        ->required(),
                    CheckboxList::make('product_features')
                        ->label('Product features')
                        ->options([
                            'durable' => 'Durable materials',
                            'repairable' => 'Repairable design',
                            'recyclable' => 'Recyclable packaging',
                        ])
                        ->default(['durable', 'repairable']),
                    Checkbox::make('marketing_consent')
                        ->label('Marketing consent')
                        ->default(true),
                    Toggle::make('product_available')
                        ->label('Product availability')
                        ->extraAttributes(['class' => 'fi-ftb-product-available']),
                    DatePicker::make('product_launch_date')
                        ->label('Product launch date')
                        ->extraInputAttributes(['class' => 'fi-ftb-product-launch-date'])
                        ->required(),
                    self::imageUpload(),
                    Textarea::make('product_long_text')
                        ->label('Long text fixture')
                        ->default('A long deterministic fixture paragraph keeps the showcase readable while exercising long-form text treatment without relying on persisted content.')
                        ->rows(4)
                        ->maxLength(240),
                    CodeEditor::make('product_payload')
                        ->label('Product payload')
                        ->default("{\n  \"sku\": \"FIXTURE-PRODUCT-001\"\n}"),
                    MarkdownEditor::make('product_notes')
                        ->label('Product notes')
                        ->default("### Product notes\n\nKeep this product available for the showcase."),
                    RichEditor::make('product_summary')
                        ->label('Product summary')
                        ->default('<p>Product summary for the showcase.</p>'),
                    OneTimeCodeInput::make('product_pin')
                        ->label('Product PIN')
                        ->length(4)
                        ->default('1357'),
                    ModalTableSelect::make('product_inventory')
                        ->label('Inventory item')
                        ->tableConfiguration(InventoryTableSelectConfiguration::class)
                        ->getOptionLabelUsing(fn (mixed $value): ?string => $value === null ? null : Inventory::query()->whereKey($value)->first()?->product?->name)
                        ->placeholder('Select inventory item'),
                    Slider::make('product_rating')
                        ->label('Product rating')
                        ->default(50)
                        ->minValue(0)
                        ->maxValue(100)
                        ->step(10)
                        ->pips()
                        ->tooltips(),
                    TagsInput::make('product_tags')
                        ->label('Product tags')
                        ->default(['demo', 'featured'])
                        ->suggestions(['demo', 'featured', 'limited']),
                    Text::make('Product fixture note')
                        ->icon('heroicon-m-information-circle'),
                    Repeater::make('product_variants')
                        ->label('Product variants')
                        ->itemLabel(fn (array $state): ?string => $state['name'] ?? null)
                        ->schema([
                            TextInput::make('name')->label('Variant name')->required(),
                            TextInput::make('sku')->label('Variant SKU')->required(),
                        ])
                        ->default([
                            ['name' => 'Natural', 'sku' => 'NOTEBOOK-NATURAL'],
                        ])
                        ->columns(2),
                    Builder::make('builder_content')
                        ->label('Builder content')
                        ->blocks([
                            Block::make('paragraph')
                                ->label('Paragraph')
                                ->schema([
                                    TextInput::make('text')
                                        ->label('Builder text'),
                                ]),
                        ])
                        ->default([
                            ['type' => 'paragraph', 'data' => ['text' => 'Builder content']],
                        ]),
                    KeyValue::make('product_attributes')
                        ->label('Product attributes')
                        ->default(['Finish' => 'Natural finish', 'Collection' => 'Demo collection'])
                        ->extraAttributes(['class' => 'fi-ftb-product-attributes']),
                    Actions::make([
                        Action::make('saveDraft')->label('Save draft'),
                        Action::make('preview')->label('Preview changes'),
                    ])
                        ->extraAttributes(['class' => 'fi-ftb-form-actions']),
                    Callout::make('Product callout')
                        ->description('This fixture-specific callout demonstrates inherited text color without changing nested action semantics.')
                        ->actions([
                            Action::make('readGuidance')->label('Read product guidance'),
                        ])
                        ->extraAttributes(['class' => 'fi-ftb-product-callout']),
                    EmptyState::make('No related products')
                        ->description('This fixture-specific empty state keeps the nested action native while exposing a deterministic text surface.')
                        ->footer([
                            Action::make('browseProducts')->label('Browse products'),
                        ])
                        ->extraAttributes(['class' => 'fi-ftb-product-empty-state']),
                    UnorderedList::make([
                        Text::make('Durable paper stock'),
                        Text::make('Recyclable packaging'),
                    ]),
                    Flex::make([
                        Text::make('Flex layout primary note'),
                        Text::make('Flex layout secondary note'),
                    ]),
                    Icon::make('heroicon-o-star')
                        ->size('lg')
                        ->color('primary'),
                    Image::make(config('app.url').'/demo-images/demo-oak-chair.svg', 'Fixture image layout')
                        ->imageHeight(48),
                ])
                ->columns(2),
            Fieldset::make('Product metadata')
                ->schema([
                    Grid::make(2)
                        ->extraAttributes(['class' => 'fi-ftb-product-grid'])
                        ->schema([
                            Select::make('product_metadata.material')
                                ->label('Material')
                                ->options([
                                    'paper' => 'Paper',
                                    'canvas' => 'Canvas',
                                    'leather' => 'Leather',
                                ])
                                ->required(),
                            Select::make('product_metadata.edition')
                                ->label('Edition')
                                ->options([
                                    'standard' => 'Standard',
                                    'limited' => 'Limited',
                                ])
                                ->required(),
                        ]),
                ])
                ->extraAttributes(['class' => 'fi-ftb-product-fieldset']),
            FusedGroup::make([
                TextInput::make('product_fused_code')
                    ->label('Fused code')
                    ->default('FUSED-001'),
                TextInput::make('product_fused_note')
                    ->label('Fused note')
                    ->default('Grouped fixture text'),
            ])
                ->label('Product fused group')
                ->extraAttributes(['class' => 'fi-ftb-product-fused-group']),
            UnorderedList::make([
                Text::make('Ships within two business days'),
                Text::make('Tracked delivery included'),
            ]),
            Section::make('Wizard steps layout')
                ->schema([
                    Wizard::make([
                        Step::make('Details')
                            ->description('Core product identifiers')
                            ->schema([
                                TextInput::make('product_sku')
                                    ->label('Product SKU')
                                    ->default('NOTEBOOK-001')
                                    ->required(),
                            ]),
                        Step::make('Description')
                            ->description('Merchandising copy')
                            ->schema([
                                Textarea::make('product_description')
                                    ->label('Product description')
                                    ->default('A considered notebook for field notes and small observations.')
                                    ->rows(3),
                            ]),
                    ])
                        ->label('Product wizard')
                        ->persistStepInQueryString('product-step'),
                ]),
            Section::make('Tabbed form layout')
                ->schema([
                    Tabs::make('Product tabs')
                        ->tabs([
                            Tab::make('Pricing')
                                ->schema([
                                    TextInput::make('product_compare_price')
                                        ->label('Compare-at price')
                                        ->prefix('$')
                                        ->numeric()
                                        ->default('28.00'),
                                ]),
                            Tab::make('Notes')
                                ->schema([
                                    Textarea::make('product_notes')
                                        ->label('Product notes')
                                        ->default('Optional merchandising notes.')
                                        ->nullable(),
                                ]),
                        ]),
                ]),
        ];
    }

    public static function imageUpload(): FileUpload
    {
        return FileUpload::make('product_image')
            ->label('Product image')
            ->extraAttributes(['class' => 'fi-ftb-product-image-upload'])
            ->helperText('JPEG, PNG, WebP, or PDF up to 5 MB')
            ->acceptedFileTypes(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
            ->maxSize((int) ceil((int) config('maintenance.temporary_upload_max_bytes') / 1024))
            ->disk('local')
            ->directory('demo-uploads')
            ->saveUploadedFileUsing(static function (TemporaryUploadedFile $file): string {
                return app(TemporaryUploadStorage::class)->store(
                    $file,
                    (string) (auth()->id() ?? session()->getId()),
                );
            });
    }
}
