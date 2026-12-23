<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class AuthController extends Controller
{
    public function create()
    {
        return Inertia::render('Auth/Login');
    }

    public function store(Request $request)
    {
        $data = $request->validate(['email' => ['required', 'email'], 'password' => ['required', 'string'], 'remember' => ['sometimes', 'boolean']]);
        $remember = $request->boolean('remember');
        unset($data['remember']);
        $data['email'] = Str::lower(trim($data['email']));
        $key = 'login:'.hash('sha256', $data['email'].'|'.$request->ip());
        if (RateLimiter::tooManyAttempts($key, 5)) {
            throw ValidationException::withMessages(['email' => 'Слишком много попыток. Повторите через минуту.']);
        }
        if (! Auth::attempt([...$data, 'is_active' => true, fn ($query) => $query->where(fn ($scope) => $scope->whereNotNull('organization_id')->orWhere('role', Role::SuperAdmin->value))], $remember)) {
            RateLimiter::hit($key, 60);
            throw ValidationException::withMessages(['email' => 'Неверный адрес почты или пароль.']);
        }
        RateLimiter::clear($key);
        $request->session()->regenerate();

        if ($request->user()->isPlatformAdmin()) {
            return redirect('/platform');
        }
        if ($request->user()->hasPermission('directory.manage')) {
            return redirect()->intended('/settings/organization');
        }

        return redirect()->intended($request->user()->hasPermission('chat.view') ? '/inbox' : '/settings/app');
    }

    public function destroy(Request $request)
    {
        DB::table('operator_states')->where('organization_id', $request->user()->organization_id)->where('user_id', $request->user()->id)->update(['status' => 'offline', 'heartbeat_at' => now(), 'revision' => DB::raw('revision + 1')]);
        Inertia::clearHistory();
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/login');
    }
}
