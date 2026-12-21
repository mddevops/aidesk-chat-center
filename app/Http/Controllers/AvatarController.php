<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class AvatarController extends Controller
{
    private const DISK = 'local';

    /** Colleague photos are private: only signed-in staff of the same organization can open them. */
    public function show(Request $request, int $user)
    {
        $member = User::where('organization_id', $request->user()->organization_id)->findOrFail($user);
        abort_unless($member->avatar_path && Storage::disk(self::DISK)->exists($member->avatar_path), 404);

        return Storage::disk(self::DISK)->response($member->avatar_path, null, [
            'Cache-Control' => 'private, max-age=86400',
            'Content-Type' => 'image/jpeg',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /** Photo of the consultant shown in the website widget: reachable only through a short-lived signed link. */
    public function publicShow(int $user)
    {
        $member = User::where('is_active', true)->findOrFail($user);
        abort_unless($member->avatar_path && Storage::disk(self::DISK)->exists($member->avatar_path), 404);

        return Storage::disk(self::DISK)->response($member->avatar_path, null, [
            'Cache-Control' => 'public, max-age=3600',
            'Content-Type' => 'image/jpeg',
            'X-Content-Type-Options' => 'nosniff',
            'Cross-Origin-Resource-Policy' => 'cross-origin',
        ]);
    }

    /** Upload: validated, centre-cropped to a square and re-encoded, so no original bytes or metadata are stored. */
    public function store(Request $request)
    {
        $request->validate(['photo' => ['required', 'file', 'max:5120', 'mimes:jpg,jpeg,png,webp']], [
            'photo.required' => 'Выберите файл с фотографией.',
            'photo.max' => 'Файл больше 5 МБ.',
            'photo.mimes' => 'Подойдёт фото в формате JPG, PNG или WebP.',
            'photo.uploaded' => 'Не удалось загрузить файл.',
        ]);
        $file = $request->file('photo');
        $size = @getimagesize($file->getRealPath());
        if (! $size || $size[0] < 64 || $size[1] < 64 || $size[0] > 8000 || $size[1] > 8000) {
            throw ValidationException::withMessages(['photo' => 'Размер фото — от 64×64 до 8000×8000 пикселей.']);
        }
        $source = @imagecreatefromstring((string) file_get_contents($file->getRealPath()));
        if (! $source) {
            throw ValidationException::withMessages(['photo' => 'Не удалось прочитать изображение.']);
        }
        $side = min($size[0], $size[1]);
        $square = imagecreatetruecolor(256, 256);
        imagefill($square, 0, 0, imagecolorallocate($square, 255, 255, 255));
        imagecopyresampled($square, $source, 0, 0, intdiv($size[0] - $side, 2), intdiv($size[1] - $side, 2), 256, 256, $side, $side);
        ob_start();
        imagejpeg($square, null, 86);
        $bytes = (string) ob_get_clean();

        $user = $request->user();
        $path = 'avatars/'.$user->organization_id.'/'.$user->id.'-'.bin2hex(random_bytes(8)).'.jpg';
        Storage::disk(self::DISK)->put($path, $bytes);
        $this->forget($user);
        $user->forceFill(['avatar_path' => $path, 'avatar_seed' => null])->save();

        return back()->with('success', 'Фото обновлено.');
    }

    /** Preset photo from the gallery, or no photo at all (initials). */
    public function update(Request $request)
    {
        $data = $request->validate(['preset' => ['nullable', 'string', 'max:60', 'regex:/^[a-z0-9_-]+$/i']]);
        $user = $request->user();
        if (($data['preset'] ?? null) !== null && ! in_array($data['preset'], User::presetAvatars(), true)) {
            throw ValidationException::withMessages(['preset' => 'Такого фото нет в галерее.']);
        }
        $this->forget($user);
        $user->forceFill(['avatar_path' => null, 'avatar_seed' => isset($data['preset']) ? 'photo:'.$data['preset'] : null])->save();

        return back()->with('success', 'Фото обновлено.');
    }

    public function destroy(Request $request)
    {
        $this->forget($request->user());
        $request->user()->forceFill(['avatar_path' => null, 'avatar_seed' => null])->save();

        return back()->with('success', 'Фото удалено.');
    }

    private function forget(User $user): void
    {
        if ($user->avatar_path) {
            Storage::disk(self::DISK)->delete($user->avatar_path);
        }
    }
}
