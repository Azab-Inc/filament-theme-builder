<?php

namespace App\Filament\Pages\Showcase\Forms;

use App\Filament\Pages\Showcase\Tables\InventoryTableSelectConfiguration;
use App\Models\Inventory;
use Filament\Forms\Components\Builder;
use Filament\Forms\Components\Builder\Block;
use Filament\Forms\Components\Checkbox;
use Filament\Forms\Components\CodeEditor;
use Filament\Forms\Components\MarkdownEditor;
use Filament\Forms\Components\ModalTableSelect;
use Filament\Forms\Components\OneTimeCodeInput;
use Filament\Forms\Components\Radio;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\RichEditor;
use Filament\Forms\Components\Slider;
use Filament\Forms\Components\TagsInput;
use Filament\Forms\Components\TextInput;
use Filament\Schemas\Components\Fieldset;
use Filament\Schemas\Components\FusedGroup;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Tabs;
use Filament\Schemas\Components\Tabs\Tab;
use Filament\Schemas\Components\Text;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Support\HtmlString;

final class CustomerContactForm
{
    /** @return list<Htmlable|string> */
    public static function components(): array
    {
        return [
            Section::make('CustomerContactForm')
                ->description('Address and contact fields for a customer-facing fixture.')
                ->schema([
                    TextInput::make('street_address')
                        ->label('Street address')
                        ->required(),
                    TextInput::make('city')
                        ->label('City')
                        ->required(),
                    TextInput::make('region')
                        ->label('State or region')
                        ->helperText('Use a regional format.'),
                    TextInput::make('postal_code')
                        ->label('Postal code')
                        ->required(),
                    TextInput::make('contact_email')
                        ->label('Contact email')
                        ->email()
                        ->required(),
                    TextInput::make('contact_phone')
                        ->label('Contact phone')
                        ->extraFieldWrapperAttributes(['class' => 'fi-ftb-contact-phone-field'])
                        ->placeholder('+44 20 7946 0958')
                        ->helperText(new HtmlString('<span class="fi-ftb-contact-phone-help">Use an international format.</span>'))
                        ->extraInputAttributes(['class' => 'fi-ftb-contact-phone'])
                        ->tel(),
                    Repeater::make('additional_contacts')
                        ->label('Additional contact methods')
                        ->itemLabel(fn (array $state): ?string => $state['label'] ?? null)
                        ->schema([
                            TextInput::make('label')
                                ->label('Contact method')
                                ->required(),
                            TextInput::make('value')
                                ->label('Contact value')
                                ->email()
                                ->required(),
                        ])
                        ->default([
                            ['label' => 'Studio', 'value' => 'studio@example.test'],
                        ])
                        ->columns(2),
                    Radio::make('preferred_contact_method')
                        ->label('Preferred contact method')
                        ->extraAttributes(['class' => 'fi-ftb-preferred-contact'])
                        ->options([
                            'email' => 'Email',
                            'phone' => 'Phone',
                            'sms' => 'SMS',
                        ])
                        ->default('email')
                        ->inline()
                        ->required(),
                    Checkbox::make('sms_updates')
                        ->label('SMS updates')
                        ->default(false),
                    CodeEditor::make('contact_script')
                        ->label('Contact script')
                        ->default("return { channel: 'email' };"),
                    MarkdownEditor::make('contact_notes')
                        ->label('Contact notes')
                        ->default("## Contact notes\n\nUse the preferred contact channel."),
                    RichEditor::make('contact_summary')
                        ->label('Contact summary')
                        ->default('<p>Contact summary for the customer.</p>'),
                    Builder::make('contact_content')
                        ->label('Contact content')
                        ->blocks([
                            Block::make('note')
                                ->label('Note')
                                ->schema([
                                    TextInput::make('text')->label('Contact note'),
                                ]),
                        ])
                        ->default([
                            ['type' => 'note', 'data' => ['text' => 'Customer contact content']],
                        ]),
                    OneTimeCodeInput::make('verification_code')
                        ->label('Verification code')
                        ->length(6)
                        ->default('246810'),
                    ModalTableSelect::make('contact_inventory')
                        ->label('Preferred inventory item')
                        ->tableConfiguration(InventoryTableSelectConfiguration::class)
                        ->getOptionLabelUsing(fn (mixed $value): ?string => $value === null ? null : Inventory::query()->whereKey($value)->first()?->product?->name)
                        ->placeholder('Choose a preferred inventory item'),
                    Slider::make('customer_satisfaction')
                        ->label('Customer satisfaction')
                        ->default(70)
                        ->minValue(0)
                        ->maxValue(100)
                        ->step(10)
                        ->pips()
                        ->tooltips(),
                    TagsInput::make('contact_tags')
                        ->label('Contact tags')
                        ->default(['customer', 'priority'])
                        ->suggestions(['customer', 'priority', 'follow-up']),
                    Text::make('Customer fixture note')
                        ->icon('heroicon-m-information-circle'),
                    Tabs::make('Contact tabs')
                        ->tabs([
                            Tab::make('Contact details')->schema([
                                TextInput::make('contact_tab_name')->label('Contact tab name')->default('Primary contact'),
                            ]),
                            Tab::make('Delivery')->schema([
                                TextInput::make('contact_tab_note')->label('Contact tab note')->default('Leave with reception.'),
                            ]),
                        ]),
                ])
                ->columns(2),
            Fieldset::make('Delivery details')
                ->schema([
                    TextInput::make('delivery_recipient')
                        ->label('Delivery recipient')
                        ->default('Studio team'),
                    TextInput::make('delivery_note')
                        ->label('Delivery note')
                        ->default('Leave with reception.'),
                ])
                ->columns(2),
            FusedGroup::make([
                TextInput::make('delivery_window')
                    ->label('Delivery window')
                    ->default('Weekday mornings'),
                TextInput::make('delivery_contact')
                    ->label('Delivery contact')
                    ->default('Reception desk'),
            ])
                ->label('Delivery summary'),
            Grid::make(2)
                ->schema([
                    TextInput::make('delivery_city')
                        ->label('Delivery city')
                        ->default('Brighton'),
                    TextInput::make('delivery_region')
                        ->label('Delivery region')
                        ->default('East Sussex'),
                ]),
        ];
    }
}
