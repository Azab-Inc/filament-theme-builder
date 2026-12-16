<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $public_id
 * @property string $theme
 * @property Carbon|null $expires_at
 */
#[Fillable(['public_id', 'theme', 'expires_at'])]
class Share extends Model
{
    protected $table = 'shares';

    public $timestamps = false;

    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
        ];
    }
}
