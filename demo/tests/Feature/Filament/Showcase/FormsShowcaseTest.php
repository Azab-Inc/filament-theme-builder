<?php

namespace Tests\Feature\Filament\Showcase;

use App\Filament\Pages\Showcase\FormsShowcase;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

class FormsShowcaseTest extends TestCase
{
    use RefreshDatabase;

    public function test_variant_fixtures_are_opt_in_and_isolated(): void
    {
        $this->seed();
        $this->actingAs(User::query()->where('email', 'user')->firstOrFail());
        $this->get('/demo/admin/forms-showcase?coverage=variants')->assertOk()->assertSee('data-form-variants', false)->assertDontSee('ProductEditorForm');
        $this->get('/demo/admin/forms-showcase')->assertOk()->assertDontSee('data-form-variants', false);
    }

    public function test_forms_showcase_page_is_registered_and_renders_native_schema_fixtures(): void
    {
        $this->seed();
        $this->actingAs(User::query()->where('email', 'user')->firstOrFail());

        $this->get('/demo/admin/forms-showcase')
            ->assertOk()
            ->assertSee('Forms & Schemas')
            ->assertSee('ProductEditorForm')
            ->assertSee('CustomerContactForm')
            ->assertSee('OrderStatusForm')
            ->assertSee('Section / grid layout')
            ->assertSee('Wizard steps layout')
            ->assertSee('Tabbed form layout')
            ->assertSee('Flex layout primary note')
            ->assertSee('fi-sc-flex', false)
            ->assertSee('fi-sc-icon', false)
            ->assertSee('fi-sc-image', false)
            ->assertSee('Product image')
            ->assertSee('JPEG, PNG, WebP, or PDF up to 5 MB')
            ->assertSee('type="file"', false)
            ->assertSee('Street address')
            ->assertSee('Order status');
    }

    public function test_forms_showcase_renders_shared_input_wrapper_fixtures(): void
    {
        $this->seed();
        $this->actingAs(User::query()->where('email', 'user')->firstOrFail());

        $this->get('/demo/admin/forms-showcase')
            ->assertOk()
            ->assertSee('fi-input-wrp', false)
            ->assertSee('fi-input', false);
    }

    public function test_forms_showcase_uses_deterministic_prefilled_optional_and_contact_states(): void
    {
        $this->seed();
        $this->actingAs(User::query()->where('email', 'user')->firstOrFail());

        Livewire::test(FormsShowcase::class)
            ->assertFormSet([
                'product_name' => 'Considered Field Notebook',
                'product_reference' => 'FIXTURE-PRODUCT-001',
                'product_price' => '24.00',
                'product_category' => 'stationery',
                'product_available' => true,
                'product_launch_date' => '2026-10-10',
                'product_image' => null,
                'product_long_text' => 'A long deterministic fixture paragraph keeps the showcase readable while exercising long-form text treatment without relying on persisted content.',
                'street_address' => '14 Market Street',
                'contact_email' => 'hello@example.test',
                'order_status' => 'pending',
            ])
            ->assertSee('Product description');
    }

    public function test_forms_showcase_rejects_long_text_overflow(): void
    {
        $this->seed();
        $this->actingAs(User::query()->where('email', 'user')->firstOrFail());

        Livewire::test(FormsShowcase::class)
            ->fillForm(['product_long_text' => str_repeat('Overflow fixture text. ', 20)])
            ->call('save')
            ->assertHasFormErrors(['product_long_text' => 'max']);
    }

    public function test_forms_showcase_rejects_invalid_contact_email(): void
    {
        $this->seed();
        $this->actingAs(User::query()->where('email', 'user')->firstOrFail());

        Livewire::test(FormsShowcase::class)
            ->fillForm(['contact_email' => 'not-an-email'])
            ->call('save')
            ->assertHasFormErrors(['contact_email' => 'email']);
    }

    public function test_forms_showcase_server_validation_rejects_missing_required_order_status(): void
    {
        $this->seed();
        $this->actingAs(User::query()->where('email', 'user')->firstOrFail());

        Livewire::test(FormsShowcase::class)
            ->fillForm(['order_status' => ''])
            ->call('save')
            ->assertHasFormErrors(['order_status' => 'required']);
    }

    public function test_forms_showcase_exposes_named_product_customer_and_order_fixtures(): void
    {
        $this->seed();
        $this->actingAs(User::query()->where('email', 'user')->firstOrFail());

        $this->get('/demo/admin/forms-showcase')
            ->assertOk()
            ->assertSee('ProductEditorForm')
            ->assertSee('CustomerContactForm')
            ->assertSee('OrderStatusForm')
            ->assertSee('Section / grid layout')
            ->assertSee('Wizard steps layout')
            ->assertSee('Tabbed form layout')
            ->assertSee('Product price')
            ->assertSee('Product category')
            ->assertSee('Product availability')
            ->assertSee('Product launch date')
            ->assertSee('Product image')
            ->assertSee('JPEG, PNG, WebP, or PDF up to 5 MB')
            ->assertSee('Street address')
            ->assertSee('Contact email')
            ->assertSee('Order status');
    }

    public function test_forms_showcase_prefills_named_fixture_values_and_validates_order_status(): void
    {
        $this->seed();
        $this->actingAs(User::query()->where('email', 'user')->firstOrFail());

        Livewire::test(FormsShowcase::class)
            ->assertFormSet([
                'product_name' => 'Considered Field Notebook',
                'product_price' => '24.00',
                'product_category' => 'stationery',
                'product_available' => true,
                'product_launch_date' => '2026-10-10',
                'product_image' => null,
                'street_address' => '14 Market Street',
                'contact_email' => 'hello@example.test',
                'order_status' => 'pending',
            ])
            ->fillForm(['order_status' => ''])
            ->call('save')
            ->assertHasFormErrors(['order_status' => 'required']);
    }

    public function test_forms_showcase_contains_distinct_native_fieldset_repeater_radio_and_toggle_button_surfaces(): void
    {
        $this->seed();
        $this->actingAs(User::query()->where('email', 'user')->firstOrFail());

        Livewire::test(FormsShowcase::class)
            ->assertSee('Product metadata')
            ->assertSee('Additional contact methods')
            ->assertSee('Contact method')
            ->assertSee('Preferred contact method')
            ->assertSee('Status presentation')
            ->assertFormSet([
                'product_metadata' => [
                    'material' => 'paper',
                    'edition' => 'standard',
                ],
                'preferred_contact_method' => 'email',
                'status_presentation' => 'pending',
            ])
            ->assertSet('data.additional_contacts', function (array $contacts): bool {
                $contact = array_values($contacts)[0] ?? [];

                return count($contacts) === 1
                    && ($contact['label'] ?? null) === 'Studio'
                    && ($contact['value'] ?? null) === 'studio@example.test';
            });
    }

    public function test_forms_showcase_validates_nested_contact_rows_without_persisting_them(): void
    {
        $this->seed();
        $this->actingAs(User::query()->where('email', 'user')->firstOrFail());

        Livewire::test(FormsShowcase::class)
            ->fillForm([
                'additional_contacts' => [
                    ['label' => 'Studio', 'value' => 'not-an-email'],
                ],
            ])
            ->call('save')
            ->assertHasFormErrors(['additional_contacts.0.value' => 'email']);
    }
}
