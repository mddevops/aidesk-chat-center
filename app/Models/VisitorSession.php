<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class VisitorSession extends Model
{
    use BelongsToOrganization;

    protected $fillable = ['department_id', 'channel_id', 'contact_id', 'visitor_id', 'token_hash', 'expires_at', 'consent_version', 'consented_at', 'landing_url', 'referrer', 'utm', 'user_agent', 'ip', 'country_code', 'country', 'region', 'city'];

    protected $hidden = ['token_hash', 'ip', 'consents'];

    protected function casts(): array
    {
        return ['utm' => 'array', 'consents' => 'array', 'expires_at' => 'datetime', 'revoked_at' => 'datetime', 'consented_at' => 'datetime', 'last_read_sequence' => 'integer', 'last_delivered_sequence' => 'integer'];
    }

    public function visitor(): BelongsTo
    {
        return $this->belongsTo(Visitor::class);
    }

    protected static function booted(): void
    {
        static::creating(fn ($model) => $model->public_id ??= (string) Str::uuid());
    }
}
