<?php

namespace App\Filament\Pages\Showcase;

use App\Filament\Pages\Showcase\Forms\CustomerContactForm;
use App\Filament\Pages\Showcase\Forms\OrderStatusForm;
use App\Filament\Pages\Showcase\Forms\ProductEditorForm;
use App\Filament\Pages\Showcase\Forms\VariantFixtures;
use Filament\Pages\Page;
use Filament\Panel;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Illuminate\Validation\ValidationException;
use Livewire\Attributes\Locked;
use LogicException;
use UnitEnum;

class FormsShowcase extends Page
{
    protected static ?string $title = 'Forms & Schemas';

    protected static ?string $navigationLabel = 'Forms & Schemas';

    protected static string|UnitEnum|null $navigationGroup = 'Operations';

    protected static ?int $navigationSort = 20;

    protected string $view = 'filament.pages.showcase.forms-showcase';

    /** @var array<string, mixed> */
    public array $data = [];

    #[Locked]
    public bool $showVariants = false;

    public static function getSlug(?Panel $panel = null): string
    {
        return 'forms-showcase';
    }

    public function mount(): void
    {
        $this->showVariants = request()->query('coverage') === 'variants';
        if ($this->showVariants) {
            $this->showcaseForm()->fill();

            return;
        }

        $this->showcaseForm()->fill([
            'product_name' => 'Considered Field Notebook',
            'product_reference' => 'FIXTURE-PRODUCT-001',
            'product_price' => '24.00',
            'product_category' => 'stationery',
            'product_available' => true,
            'product_launch_date' => '2026-10-10',
            'product_image' => null,
            'product_sku' => 'NOTEBOOK-001',
            'product_description' => 'A considered notebook for field notes and small observations.',
            'product_long_text' => 'A long deterministic fixture paragraph keeps the showcase readable while exercising long-form text treatment without relying on persisted content.',
            'product_compare_price' => '28.00',
            'product_tags' => ['demo', 'featured'],
            'builder_content' => [
                ['type' => 'paragraph', 'data' => ['text' => 'Builder content']],
            ],
            'product_variants' => [
                ['name' => 'Natural', 'sku' => 'NOTEBOOK-NATURAL'],
            ],
            'product_notes' => null,
            'product_metadata' => [
                'material' => 'paper',
                'edition' => 'standard',
            ],
            'additional_contacts' => [
                ['label' => 'Studio', 'value' => 'studio@example.test'],
            ],
            'preferred_contact_method' => 'email',
            'status_presentation' => 'pending',
            'street_address' => '14 Market Street',
            'city' => 'Brighton',
            'region' => 'East Sussex',
            'postal_code' => 'BN1 1AA',
            'contact_email' => 'hello@example.test',
            'contact_phone' => '+44 20 7946 0958',
            'contact_tags' => ['customer', 'priority'],
            'order_status' => 'pending',
            'order_status_note' => 'Awaiting payment confirmation.',
            'product_accent_color' => '#2563eb',
            'product_secondary_color' => '#16a34a',
        ]);
    }

    public function form(Schema $schema): Schema
    {
        if ($this->showVariants) {
            return $schema->components(VariantFixtures::components())->statePath('data');
        }

        return $schema
            ->components([
                Section::make('ProductEditorForm')
                    ->schema(ProductEditorForm::components()),
                ...CustomerContactForm::components(),
                ...OrderStatusForm::components(),
            ])
            ->statePath('data');
    }

    public function save(): void
    {
        if ($this->showVariants) {
            $this->showcaseForm()->validate();

            return;
        }

        $this->showcaseForm()->validate();

        try {
            $this->showcaseForm()->getState();
        } catch (ValidationException $exception) {
            $message = $exception->errors()['product_image'][0] ?? 'The upload could not be saved.';
            $this->addError('data.product_image', $message);
        }
    }

    protected function showcaseForm(): Schema
    {
        return $this->getSchema('form') ?? throw new LogicException('The forms showcase schema is not configured.');
    }

    public function getView(): string
    {
        return $this->view;
    }
}
