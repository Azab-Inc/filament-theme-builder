<?php

namespace App\Filament\Pages\Showcase\Forms;

use Filament\Forms\Components\CheckboxList;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\ToggleButtons;
use Filament\Schemas\Components\Section;
use Illuminate\Contracts\Support\Htmlable;

final class OrderStatusForm
{
    /** @return list<Htmlable|string> */
    public static function components(): array
    {
        return [
            Section::make('OrderStatusForm')
                ->description('A non-persisting status update with server-side validation.')
                ->schema([
                    Select::make('order_status')
                        ->label('Order status')
                        ->extraInputAttributes(['class' => 'fi-ftb-order-status-select'])
                        ->options([
                            'pending' => 'Pending',
                            'paid' => 'Paid',
                            'shipped' => 'Shipped',
                            'refunded' => 'Refunded',
                        ])
                        ->required(),
                    Textarea::make('order_status_note')
                        ->label('Status note')
                        ->extraInputAttributes(['class' => 'fi-ftb-order-status-note'])
                        ->default('Awaiting payment confirmation.')
                        ->nullable(),
                    ToggleButtons::make('status_presentation')
                        ->label('Status presentation')
                        ->extraAttributes(['class' => 'fi-ftb-status-presentation'])
                        ->options([
                            'pending' => 'Pending',
                            'paid' => 'Paid',
                            'shipped' => 'Shipped',
                        ])
                        ->default('pending')
                        ->inline()
                        ->required(),
                    CheckboxList::make('fulfillment_flags')
                        ->label('Fulfillment flags')
                        ->options([
                            'gift_wrap' => 'Gift wrap',
                            'priority' => 'Priority handling',
                            'signature' => 'Signature required',
                        ])
                        ->descriptions([
                            'gift_wrap' => 'Use the reusable fabric wrap.',
                            'priority' => 'Move this order to the priority queue.',
                            'signature' => 'Require delivery confirmation.',
                        ])
                        ->default(['gift_wrap']),
                ])
                ->columns(2),
        ];
    }
}
