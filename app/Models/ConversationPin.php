<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Model;

class ConversationPin extends Model
{
    use BelongsToOrganization;

    protected $fillable = ['conversation_id', 'user_id'];
}
