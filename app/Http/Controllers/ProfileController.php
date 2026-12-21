<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class ProfileController extends Controller
{
    public function show(Request $request)
    {
        return Inertia::render('Settings/Profile', ['role_label' => $request->user()->role->label(), 'gender' => $request->user()->gender?->value, 'presets' => collect(User::presetAvatars())->map(fn (string $id) => ['id' => $id, 'gender' => str_starts_with($id, 'male') ? 'male' : 'female', 'url' => User::presetUrl($id)])->all()]);
    }

    /** Own name only (photo has its own endpoints): e-mail is the login and is changed by the account owner in the staff directory. */
    public function update(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
        ]);
        $request->user()->forceFill(['name' => trim($data['name'])])->save();

        return back()->with('success', 'Профиль сохранён.');
    }

    public function password(Request $request)
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::min(12)->letters()->numbers()],
        ]);
        if (! Hash::check($data['current_password'], $request->user()->password)) {
            throw ValidationException::withMessages(['current_password' => 'Текущий пароль указан неверно.']);
        }
        $request->user()->forceFill(['password' => $data['password']])->save();

        return back()->with('success', 'Пароль изменён.');
    }
}
