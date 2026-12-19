<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/** A browser seen on a channel site. Anonymous: identified only by a hashed browser key; never authorizes chat history. */
class Visitor extends Model
{
    use BelongsToOrganization;

    protected $guarded = ['id', 'organization_id', 'public_id'];

    protected $hidden = ['key_hash', 'ip'];

    protected function casts(): array
    {
        return ['utm' => 'array', 'is_paid' => 'boolean', 'first_seen_at' => 'datetime', 'last_seen_at' => 'datetime', 'visit_started_at' => 'datetime', 'visits_count' => 'integer', 'pages_in_visit' => 'integer'];
    }

    protected static function booted(): void
    {
        static::creating(fn ($model) => $model->public_id ??= (string) Str::uuid());
    }

    public function channel(): BelongsTo
    {
        return $this->belongsTo(Channel::class);
    }

    public function contact(): BelongsTo
    {
        return $this->belongsTo(Contact::class);
    }

    public function sessions(): HasMany
    {
        return $this->hasMany(VisitorSession::class);
    }
}
