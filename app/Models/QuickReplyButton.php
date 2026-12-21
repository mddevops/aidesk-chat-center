<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Model;

/** Personal quick-reply button: a short title that inserts a prepared text. */
class QuickReplyButton extends Model
{
    use BelongsToOrganization;

    protected $fillable = ['title', 'body', 'position', 'shared'];

    protected function casts(): array
    {
        return ['shared' => 'boolean'];
    }
}
