<?php

namespace App\Filament\Pages\Showcase\Tables;

use App\Models\Inventory;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;

final class InventoryTableSelectConfiguration
{
    public static function configure(Table $table): Table
    {
        return $table
            ->query(Inventory::query()->whereHas('product', fn (Builder $query): Builder => $query->where('is_demo_fixture', true)))
            ->columns([
                TextColumn::make('product.name')->label('Product')->searchable(),
                TextColumn::make('variant.name')->label('Variant'),
                TextColumn::make('location')->label('Location'),
            ])
            ->paginated([5, 10])
            ->persistSearchInSession(false)
            ->persistSortInSession(false)
            ->persistFiltersInSession(false);
    }
}
