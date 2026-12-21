<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Personal group of quick-reply buttons; visible only to its owner. */
class QuickReplyGroup extends Model
{
    use BelongsToOrganization;

    protected $fillable = ['name', 'position', 'shared'];

    protected function casts(): array
    {
        return ['shared' => 'boolean'];
    }

    public function buttons(): HasMany
    {
        return $this->hasMany(QuickReplyButton::class, 'group_id')->orderBy('position')->orderBy('id');
    }
}
