<?php

use App\Enums\Gender;
use App\Enums\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

it('lets a user change only their own name', function () {
    [$org, $owner] = chatTenant();
    $colleague = User::factory()->create(['organization_id' => $org->id, 'role' => Role::Operator, 'name' => 'Коллега']);

    $this->actingAs($owner)->patch('/settings/profile', ['name' => '  Новое имя ', 'avatar_seed' => 'abc123', 'avatar_path' => 'x', 'email' => 'hacker@example.test', 'role' => 'analyst'])->assertRedirect();
    $owner->refresh();
    expect($owner->name)->toBe('Новое имя')->and($owner->avatar_seed)->toBeNull()->and($owner->avatar_path)->toBeNull()->and($owner->email)->not->toBe('hacker@example.test')->and($owner->role)->toBe(Role::Owner)
        ->and($colleague->fresh()->name)->toBe('Коллега');
    $this->actingAs($owner)->get('/settings/profile')->assertOk();
    $this->actingAs($owner)->get('/settings/app')->assertOk();
});

it('stores an uploaded photo as a private square jpeg visible only inside the organization', function () {
    Storage::fake('local');
    [$org, $owner] = chatTenant();
    $colleague = User::factory()->create(['organization_id' => $org->id, 'role' => Role::Operator]);
    [, $stranger] = chatTenant();

    $this->actingAs($owner)->post('/settings/profile/avatar', ['photo' => UploadedFile::fake()->image('me.png', 600, 400)])->assertRedirect()->assertSessionHasNoErrors();
    $owner->refresh();
    expect($owner->avatar_path)->toStartWith('avatars/'.$org->id.'/'.$owner->id.'-')->and($owner->avatarUrl())->toStartWith('/avatars/'.$owner->id.'?v=');
    Storage::disk('local')->assertExists($owner->avatar_path);
    $size = getimagesizefromstring(Storage::disk('local')->get($owner->avatar_path));
    expect([$size[0], $size[1], $size['mime']])->toBe([256, 256, 'image/jpeg']);

    $this->actingAs($colleague)->get('/avatars/'.$owner->id)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    $this->actingAs($stranger)->get('/avatars/'.$owner->id)->assertNotFound();
    auth()->logout();
    $this->get('/avatars/'.$owner->id)->assertRedirect('/login');

    $old = $owner->avatar_path;
    $this->actingAs($owner)->post('/settings/profile/avatar', ['photo' => UploadedFile::fake()->image('again.jpg', 300, 300)])->assertSessionHasNoErrors();
    Storage::disk('local')->assertMissing($old);

    $this->actingAs($owner)->delete('/settings/profile/avatar')->assertRedirect();
    expect($owner->fresh()->avatar_path)->toBeNull();
    Storage::disk('local')->assertMissing($owner->fresh()->avatar_path ?? 'none');
    $this->actingAs($owner)->get('/avatars/'.$owner->id)->assertNotFound();
});

it('rejects photos that are not images, too small or too large', function () {
    Storage::fake('local');
    [, $owner] = chatTenant();

    $this->actingAs($owner)->post('/settings/profile/avatar', ['photo' => UploadedFile::fake()->createWithContent('notes.png', 'not an image')])->assertSessionHasErrors('photo');
    $this->actingAs($owner)->post('/settings/profile/avatar', ['photo' => UploadedFile::fake()->create('doc.pdf', 20, 'application/pdf')])->assertSessionHasErrors('photo');
    $this->actingAs($owner)->post('/settings/profile/avatar', ['photo' => UploadedFile::fake()->image('tiny.png', 32, 32)])->assertSessionHasErrors('photo');
    $this->actingAs($owner)->post('/settings/profile/avatar', ['photo' => UploadedFile::fake()->image('big.jpg', 600, 600)->size(6000)])->assertSessionHasErrors('photo');
    $this->actingAs($owner)->post('/settings/profile/avatar', [])->assertSessionHasErrors('photo');
    expect($owner->fresh()->avatar_path)->toBeNull();
});

it('selects a preset photo only from the shipped gallery', function () {
    [, $owner] = chatTenant();
    $presets = User::presetAvatars();

    $this->actingAs($owner)->patch('/settings/profile/avatar', ['preset' => '../../.env'])->assertSessionHasErrors('preset');
    $this->actingAs($owner)->patch('/settings/profile/avatar', ['preset' => 'no-such-photo'])->assertSessionHasErrors('preset');
    expect(User::presetAvatars(Gender::Female))->toHaveCount(30)->and(User::presetAvatars(Gender::Male))->toHaveCount(30);
    if ($presets !== []) {
        $this->actingAs($owner)->patch('/settings/profile/avatar', ['preset' => $presets[0]])->assertSessionHasNoErrors();
        expect($owner->fresh()->avatarUrl())->toBe(User::presetUrl($presets[0]))->and($owner->fresh()->avatarUrl())->toStartWith('/images/avatars/operators/');
    }
    $this->actingAs($owner)->patch('/settings/profile/avatar', ['preset' => null])->assertSessionHasNoErrors();
    expect($owner->fresh()->avatarUrl())->toBeNull();
});
it('changes the password only with the current one and a strong replacement', function () {
    [, $owner] = chatTenant();
    $owner->forceFill(['password' => 'OldPassword12345'])->save();

    $this->actingAs($owner)->put('/settings/profile/password', ['current_password' => 'wrong', 'password' => 'NewPassword12345', 'password_confirmation' => 'NewPassword12345'])->assertSessionHasErrors('current_password');
    $this->actingAs($owner)->put('/settings/profile/password', ['current_password' => 'OldPassword12345', 'password' => 'short1', 'password_confirmation' => 'short1'])->assertSessionHasErrors('password');
    $this->actingAs($owner)->put('/settings/profile/password', ['current_password' => 'OldPassword12345', 'password' => 'NewPassword12345', 'password_confirmation' => 'other'])->assertSessionHasErrors('password');
    expect(Hash::check('OldPassword12345', $owner->fresh()->password))->toBeTrue();

    $this->actingAs($owner)->put('/settings/profile/password', ['current_password' => 'OldPassword12345', 'password' => 'NewPassword12345', 'password_confirmation' => 'NewPassword12345'])->assertSessionHasNoErrors();
    expect(Hash::check('NewPassword12345', $owner->fresh()->password))->toBeTrue();
});

it('requires a signed-in user for the profile pages', function () {
    $this->get('/settings/profile')->assertRedirect('/login');
    $this->patch('/settings/profile', ['name' => 'X'])->assertRedirect('/login');
});

it('lists channels with weekly activity and queue only for the own tenant and only for managers', function () {
    [$org, $owner, $channel] = chatTenant();
    [, $stranger, $foreign] = chatTenant();
    $operator = User::factory()->create(['organization_id' => $org->id, 'role' => Role::Operator]);

    $this->actingAs($operator)->get('/settings/channels')->assertForbidden();

    $response = $this->actingAs($owner)->get('/settings/channels')->assertOk();
    $rows = $response->viewData('page')['props']['channels'];
    expect($rows)->toHaveCount(1)->and($rows[0]['channel']['id'])->toBe($channel->id)->and($rows[0]['published_version'])->toBeNull()
        ->and($rows[0]['activity'])->toHaveCount(7)->and($rows[0]['week_total'])->toBe(0)->and($rows[0]['pending'])->toBe(0)
        ->and(collect($rows[0]['operators'])->pluck('id')->all())->toContain($owner->id, $operator->id)->not->toContain($stranger->id);
    expect(json_encode($rows))->not->toContain((string) $foreign->public_id);

});
