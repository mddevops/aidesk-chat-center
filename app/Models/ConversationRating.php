<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Model;

class ConversationRating extends Model
{
    use BelongsToOrganization;

    protected $fillable = ['conversation_id', 'scale', 'score', 'comment'];

    protected function casts(): array
    {
        return ['scale' => 'integer', 'score' => 'integer'];
    }
}
