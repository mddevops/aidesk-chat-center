<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Model;

class ConversationParticipant extends Model
{
    use BelongsToOrganization;

    protected $fillable = ['conversation_id', 'user_id', 'invited_by', 'message'];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
