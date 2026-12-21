<?php

namespace App\Http\Controllers;

use App\Enums\Gender;
use App\Enums\Role;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;

/** Platform administration: companies and their first administrator. Company data stays unreachable from here. */
class PlatformController extends Controller
{
    public function index()
    {
        $counts = User::whereNotNull('organization_id')->selectRaw('organization_id, count(*) as total, sum(is_active) as active')->groupBy('organization_id')->get()->keyBy('organization_id');
        $admins = User::where('role', Role::Owner->value)->orderBy('id')->get(['id', 'organization_id', 'name', 'email', 'is_active'])->groupBy('organization_id');

        return Inertia::render('Platform/Index', [
            'organizations' => Organization::orderBy('name')->get(['id', 'name', 'timezone', 'created_at'])->map(fn (Organization $organization) => [
                'id' => $organization->id, 'name' => $organization->name, 'timezone' => $organization->timezone, 'created_at' => $organization->created_at?->toIso8601String(),
                'users' => (int) ($counts[$organization->id]->total ?? 0), 'active_users' => (int) ($counts[$organization->id]->active ?? 0),
                'admin' => ($admin = $admins[$organization->id][0] ?? null) ? ['name' => $admin->name, 'email' => $admin->email, 'is_active' => (bool) $admin->is_active] : null,
            ])->all(),
        ]);
    }

    /** One transaction: the company and its administrator exist together or not at all. */
    public function store(Request $request)
    {
        $request->merge(['admin_email' => strtolower(trim((string) $request->input('admin_email'))), 'name' => trim((string) $request->input('name'))]);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150', 'unique:organizations,name'],
            'timezone' => ['required', 'timezone'],
            'admin_name' => ['required', 'string', 'max:150'],
            'admin_email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'admin_gender' => ['required', Rule::enum(Gender::class)],
            'password' => ['required', 'confirmed', Password::min(12)->letters()->numbers()],
        ], ['name.unique' => 'Компания с таким названием уже есть.', 'admin_email.unique' => 'Эта почта уже используется.', 'admin_gender.required' => 'Укажите пол администратора.']);
        DB::transaction(function () use ($data) {
            $organization = Organization::create(['name' => $data['name'], 'timezone' => $data['timezone']]);
            // The company administrator is the organization owner: they add administrators, supervisors, operators and analysts.
            $admin = new User(['name' => trim($data['admin_name']), 'email' => $data['admin_email'], 'password' => $data['password']]);
            $admin->organization_id = $organization->id;
            $admin->role = Role::Owner;
            $admin->gender = Gender::from($data['admin_gender']);
            $admin->avatar_seed = User::randomPresetSeed($admin->gender);
            $admin->save();
        });

        return back()->with('success', 'Компания и администратор созданы.');
    }
}
