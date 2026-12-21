<?php

use App\Enums\Role;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

function platformAdmin(): User
{
    return User::factory()->create(['organization_id' => null, 'role' => Role::SuperAdmin, 'email' => 'root@example.test', 'password' => 'PlatformPass123']);
}

const COMPANY = ['name' => 'Автосалон Север', 'timezone' => 'Europe/Moscow', 'admin_name' => 'Анна Админ', 'admin_email' => 'Anna@Example.test', 'admin_gender' => 'female', 'password' => 'CompanyAdmin123', 'password_confirmation' => 'CompanyAdmin123'];

it('signs the super administrator in to the platform area and keeps them out of company data', function () {
    $root = platformAdmin();
    $this->post('/login', ['email' => $root->email, 'password' => 'PlatformPass123'])->assertRedirect('/platform');
    $this->get('/platform')->assertOk()->assertInertia(fn ($page) => $page->component('Platform/Index')->where('auth.permissions', ['platform.manage']));
    $this->get('/')->assertRedirect('/platform');
    // No organization, so every company screen and API stays closed.
    foreach (['/inbox', '/visitors', '/settings/organization', '/settings/profile'] as $url) {
        $this->get($url)->assertForbidden();
    }
    $this->getJson('/api/v1/conversations')->assertForbidden();
    expect($root->fresh()->hasPermission('chat.manage'))->toBeFalse();
});

it('creates a company together with its administrator in one step', function () {
    $this->actingAs(platformAdmin());
    $this->post('/platform/organizations', COMPANY)->assertRedirect();

    $organization = Organization::where('name', 'Автосалон Север')->firstOrFail();
    $admin = User::where('email', 'anna@example.test')->firstOrFail();
    expect($admin->organization_id)->toBe($organization->id)->and($admin->role)->toBe(Role::Owner)->and($admin->is_active)->toBeTrue()
        ->and($admin->avatar_seed)->not->toBeNull()->and(password_verify('CompanyAdmin123', $admin->password))->toBeTrue();
    $this->get('/platform')->assertInertia(fn ($page) => $page->has('organizations', 1)->where('organizations.0.admin.email', 'anna@example.test')->where('organizations.0.users', 1));

    // Duplicates, weak passwords and missing fields create nothing.
    $before = [Organization::count(), User::count()];
    $this->postJson('/platform/organizations', [...COMPANY, 'name' => 'Автосалон Север', 'admin_email' => 'other@example.test'])->assertUnprocessable()->assertJsonValidationErrors(['name']);
    $this->postJson('/platform/organizations', [...COMPANY, 'name' => 'Другая', 'admin_email' => 'ANNA@example.test'])->assertUnprocessable()->assertJsonValidationErrors(['admin_email']);
    $this->postJson('/platform/organizations', [...COMPANY, 'name' => 'Слабая', 'admin_email' => 'weak@example.test', 'password' => 'short', 'password_confirmation' => 'short'])->assertUnprocessable()->assertJsonValidationErrors(['password']);
    $this->postJson('/platform/organizations', [...COMPANY, 'name' => 'Без пола', 'admin_email' => 'nogender@example.test', 'admin_gender' => ''])->assertUnprocessable();
    expect([Organization::count(), User::count()])->toBe($before);
});

it('lets the company administrator sign in and create staff only for their own company', function () {
    $this->actingAs(platformAdmin());
    $this->post('/platform/organizations', COMPANY);
    $this->post('/platform/organizations', [...COMPANY, 'name' => 'Чужая компания', 'admin_email' => 'stranger@example.test']);
    auth()->logout();

    $this->post('/login', ['email' => 'anna@example.test', 'password' => 'CompanyAdmin123'])->assertRedirect('/settings/organization');
    $this->get('/platform')->assertForbidden();
    $this->post('/platform/organizations', [...COMPANY, 'name' => 'Взлом', 'admin_email' => 'hack@example.test'])->assertForbidden();
    expect(Organization::where('name', 'Взлом')->exists())->toBeFalse();

    $this->post('/settings/members', ['name' => 'Олег', 'email' => 'oleg@example.test', 'password' => 'OperatorPass123', 'password_confirmation' => 'OperatorPass123', 'gender' => 'male', 'role' => 'operator'])->assertRedirect();
    $oleg = User::where('email', 'oleg@example.test')->firstOrFail();
    expect($oleg->organization_id)->toBe(User::where('email', 'anna@example.test')->value('organization_id'))->and($oleg->role)->toBe(Role::Operator);
    // The platform role can never be handed out from inside a company.
    $this->postJson('/settings/members', ['name' => 'Хакер', 'email' => 'root2@example.test', 'password' => 'OperatorPass123', 'password_confirmation' => 'OperatorPass123', 'gender' => 'male', 'role' => 'super_admin'])->assertUnprocessable();
    $this->patchJson('/settings/members/'.$oleg->id, ['role' => 'super_admin', 'is_active' => true])->assertUnprocessable();
    expect(User::where('role', 'super_admin')->whereNotNull('organization_id')->count())->toBe(0);
    $this->get('/settings/organization')->assertInertia(fn ($page) => $page->where('roles', fn ($roles) => collect($roles)->pluck('value')->doesntContain('super_admin')));
});

it('creates and updates the super administrator from the console without touching company accounts', function () {
    $company = Organization::create(['name' => 'Компания']);
    User::factory()->create(['organization_id' => $company->id, 'role' => Role::Operator, 'email' => 'staff@example.test']);

    $this->artisan('aidesk:super-admin', ['email' => 'staff@example.test'])->expectsOutput('Эта почта принадлежит сотруднику компании.')->assertFailed();
    $this->artisan('aidesk:super-admin', ['email' => 'Root@Example.test'])->expectsQuestion('Пароль (минимум 12 символов, буквы и цифры)', 'RootPassword123')->assertSuccessful();
    $root = User::where('email', 'root@example.test')->firstOrFail();
    expect($root->role)->toBe(Role::SuperAdmin)->and($root->organization_id)->toBeNull()->and($root->isPlatformAdmin())->toBeTrue();
    $this->artisan('aidesk:super-admin', ['email' => 'root@example.test'])->expectsQuestion('Пароль (минимум 12 символов, буквы и цифры)', 'NewRootPass123')->assertSuccessful();
    expect(User::where('role', 'super_admin')->count())->toBe(1)->and(password_verify('NewRootPass123', $root->fresh()->password))->toBeTrue();
    $this->post('/login', ['email' => 'root@example.test', 'password' => 'NewRootPass123'])->assertRedirect('/platform');
});

it('keeps a deactivated or company-bound super administrator out of the platform', function () {
    $company = Organization::create(['name' => 'Компания']);
    $bound = User::factory()->create(['organization_id' => $company->id, 'role' => Role::SuperAdmin]);
    $this->actingAs($bound)->get('/platform')->assertForbidden();
    auth()->logout();
    $off = User::factory()->create(['organization_id' => null, 'role' => Role::SuperAdmin, 'is_active' => false, 'email' => 'off@example.test', 'password' => 'PlatformPass123']);
    $this->post('/login', ['email' => 'off@example.test', 'password' => 'PlatformPass123'])->assertSessionHasErrors('email');
    $this->actingAs($off)->get('/platform')->assertForbidden();
});
