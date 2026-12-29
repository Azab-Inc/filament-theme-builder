<?php

namespace App\Filament\Pages\Showcase\Forms;

use App\Filament\Pages\Showcase\Tables\InventoryTableSelectConfiguration;
use Filament\Forms\Components as Fields;
use Filament\Schemas\Components\Section;
use Filament\Support\Enums\Alignment;

final class VariantFixtures
{
    /** @return list<Section> */
    public static function components(): array
    {
        $options = ['draft' => 'Draft', 'published' => 'Published'];

        return [Section::make('Native form variants')
            ->extraAttributes(['data-form-variants' => 'true'])
            ->schema([
                Fields\TextInput::make('secret')->password()->revealable()->prefix('Key')->suffix('ID')->inlinePrefix()->inlineSuffix()->hint('Fixture hint')->helperText('Fixture help')->required(),
                Fields\Textarea::make('notes')->autosize()->inlineLabel()->required(),
                Fields\Select::make('stage')->inlineLabel()->options($options)->prefix('From')->suffix('To')->inlinePrefix()->inlineSuffix()->required(),
                Fields\Checkbox::make('disabled_check')->disabled()->default(true),
                Fields\Checkbox::make('consent')->accepted()->required(),
                Fields\Radio::make('status')->inline()->options($options)->default('draft'),
                Fields\Radio::make('required_status')->options($options)->required(),
                Fields\TextInput::make('locked_text')->disabled(),
                Fields\Textarea::make('locked_notes')->disabled(),
                Fields\Select::make('locked_stage')->options($options)->disabled(),
                Fields\Radio::make('locked_radio')->options($options)->disabled(),
                Fields\Toggle::make('enabled')->default(true),
                Fields\Toggle::make('inactive')->default(false)->disabled(),
                Fields\ToggleButtons::make('layout')->options($options)->grouped()->default('draft'),
                Fields\ToggleButtons::make('wide')->options($options)->inline()->fullWidth()->disabled(),
                Fields\CheckboxList::make('filters')->options($options)->columns(2)->gridDirection('row')->searchable()->default(['draft'])->disableOptionWhen(fn (string $value): bool => $value === 'published'),
                Fields\Slider::make('rating')->vertical()->pips()->tooltips()->default(40),
                Fields\ColorPicker::make('accent'),
                Fields\DateTimePicker::make('starts')->native(false)->default('2026-10-10 12:00:00'),
                Fields\FileUpload::make('avatar')->avatar()->imageEditor()->storeFiles(false)->disabled(),
                Fields\FileUpload::make('gallery')->multiple()->reorderable()->imageEditor()->storeFiles(false)->disabled(),
                Fields\KeyValue::make('labels')->inlineLabel()->default(['Theme' => 'Demo']),
                Fields\Repeater::make('lines')->table([Fields\Repeater\TableColumn::make('Item')])->schema([Fields\TextInput::make('item')])->compact()->reorderable()->addActionAlignment(Alignment::Start)->default([['item' => 'Chair'], ['item' => 'Lamp']]),
                Fields\Repeater::make('groups')->schema([Fields\TextInput::make('name')])->collapsed()->default([['name' => 'Group']]),
                Fields\Builder::make('blocks')
                    ->blocks([Fields\Builder\Block::make('note')
                        ->preview('filament.pages.showcase.note-preview')
                        ->schema([Fields\TextInput::make('body')])])
                    ->blockPreviews()->collapsible()->addActionAlignment(Alignment::Start)
                    ->default([
                        ['type' => 'note', 'data' => ['body' => 'Preview note']],
                        ['type' => 'note', 'data' => ['body' => 'Second note']],
                    ]),
                Fields\TagsInput::make('tags')->reorderable()->default(['demo', 'field']),
                Fields\CodeEditor::make('code')->language(Fields\CodeEditor\Enums\Language::Json)->default("{\n  \"name\": \"Sample\"\n}"),
                Fields\MarkdownEditor::make('markdown')->default('**Sample**'),
                Fields\RichEditor::make('rich')->default('<p>Sample</p>'),
                Fields\ModalTableSelect::make('stock')->multiple()->tableConfiguration(InventoryTableSelectConfiguration::class)->getOptionLabelsUsing(fn (array $values): array => array_fill_keys($values, 'Demo stock'))->default([1]),
                Fields\OneTimeCodeInput::make('passcode')->length(6)->required(),
            ])];
    }
}
