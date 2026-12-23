<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Model;

class Message extends Model
{
    use BelongsToOrganization;

    protected $fillable = ['conversation_id', 'sequence', 'sender_key', 'sender_type', 'operator_id', 'kind', 'client_message_id', 'payload_hash', 'body', 'card'];

    protected $hidden = ['payload_hash', 'sender_key'];

    protected function casts(): array
    {
        return ['sequence' => 'integer', 'card' => 'array'];
    }

    public function operator()
    {
        return $this->belongsTo(User::class, 'operator_id');
    }

    public function attachments()
    {
        return $this->hasMany(Attachment::class);
    }
}
