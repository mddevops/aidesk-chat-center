<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Enums\Gender;
use App\Enums\Role;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\URL;

class User extends Authenticatable
{
    protected $attributes = ['is_active' => true, 'role' => 'operator'];

    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    /** The platform account is the only user without an organization; it never acts inside a company. */
    public function isPlatformAdmin(): bool
    {
        return $this->is_active && $this->role === Role::SuperAdmin && $this->organization_id === null;
    }

    public function hasPermission(string $permission): bool
    {
        return $this->is_active && $this->organization_id !== null && $this->role !== Role::SuperAdmin && in_array($permission, $this->role->permissions(), true);
    }

    /** Template photos shipped with the app: public/images/avatars/operators/{female|male}/{gender}_NN.webp. */
    public const PRESET_DIRECTORY = 'images/avatars/operators';

    /** @return list<string> ids such as female_01 and male_12 */
    public static function presetAvatars(?Gender $gender = null): array
    {
        $files = glob(public_path(self::PRESET_DIRECTORY.'/'.($gender?->value ?? '*').'/*.webp')) ?: [];
        sort($files);

        return array_values(array_filter(
            array_map(fn (string $file) => pathinfo($file, PATHINFO_FILENAME), $files),
            fn (string $id) => preg_match('/^(female|male)_\d+$/', $id) === 1,
        ));
    }

    public static function presetUrl(string $id): ?string
    {
        if (! preg_match('/^(female|male)_\d+$/', $id, $match)) {
            return null;
        }
        $path = self::PRESET_DIRECTORY.'/'.$match[1].'/'.$id.'.webp';

        return is_file(public_path($path)) ? '/'.$path : null;
    }

    /** Random template photo of the given gender as an avatar_seed value, or null when the gallery is empty. */
    public static function randomPresetSeed(Gender $gender): ?string
    {
        $ids = self::presetAvatars($gender);

        return $ids === [] ? null : 'photo:'.$ids[array_rand($ids)];
    }

    /** Photo URL: own upload first, then a template photo; null means the interface shows initials. */
    public function avatarUrl(): ?string
    {
        if ($this->avatar_path) {
            return route('avatars.show', ['user' => $this->id, 'v' => substr(md5($this->avatar_path), 0, 10)], false);
        }
        if ($this->avatar_seed && preg_match('/^photo:([a-z0-9_-]+)$/i', $this->avatar_seed, $match)) {
            return self::presetUrl($match[1]);
        }

        return null;
    }

    /** Photo for website visitors: a template photo, or a short-lived signed link to an uploaded one. */
    public function publicAvatarUrl(): ?string
    {
        if ($this->avatar_path) {
            return URL::temporarySignedRoute('avatars.public', now()->startOfHour()->addHours(2), ['user' => $this->id, 'v' => substr(md5($this->avatar_path), 0, 10)], false);
        }

        return $this->avatarUrl();
    }

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'role' => Role::class,
            'gender' => Gender::class,
            'is_active' => 'boolean',
            'password' => 'hashed',
        ];
    }
}
