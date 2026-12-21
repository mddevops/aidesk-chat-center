<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Conversation extends Model
{
    use BelongsToOrganization;

    public function scopeVisibleTo($query, User $user)
    {
        if (! $user->hasPermission('chat.manage')) {
            $query->where(function ($query) use ($user) {
                $query->whereNull('department_id');
                if ($user->department_id !== null) {
                    $query->orWhere('department_id', $user->department_id);
                }
                // Invited colleagues see the dialog wherever it sits.
                $query->orWhereIn('conversations.id', ConversationParticipant::select('conversation_id')->where('user_id', $user->id));
            });
        }

        return $query;
    }

    public function participants()
    {
        return $this->hasMany(ConversationParticipant::class);
    }

    public function assignedUser()
    {
        return $this->belongsTo(User::class, 'assigned_user_id');
    }

    public function department()
    {
        return $this->belongsTo(Department::class);
    }

    public function latestMessage()
    {
        return $this->hasOne(Message::class)->latestOfMany();
    }

    public function rating()
    {
        return $this->hasOne(ConversationRating::class);
    }

    public function contact()
    {
        return $this->belongsTo(Contact::class);
    }

    public function channel()
    {
        return $this->belongsTo(Channel::class);
    }

    public function visitorSession()
    {
        return $this->belongsTo(VisitorSession::class);
    }

    protected $fillable = ['channel_id', 'visitor_session_id', 'contact_id'];

    protected $attributes = ['status' => 'pending', 'last_sequence' => 0, 'last_public_sequence' => 0, 'version' => 1];

    protected function casts(): array
    {
        return ['last_sequence' => 'integer', 'last_public_sequence' => 'integer', 'version' => 'integer', 'last_message_at' => 'datetime'];
    }

    protected static function booted(): void
    {
        static::creating(fn ($model) => $model->public_id ??= (string) Str::uuid());
    }
}
