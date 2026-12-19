<?php

use App\Enums\Role;
use App\Models\Organization;
use App\Models\QuickReplyButton;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('keeps personal quick-reply groups and buttons private, ordered and tenant-isolated', function () {
    [$org, $owner] = chatTenant();
    $operator = User::factory()->create(['organization_id' => $org->id, 'role' => Role::Operator]);

    $this->actingAs($operator);
    $group = $this->postJson('/api/v1/quick-reply-groups', ['name' => 'Р1'])->assertCreated()->json('data');
    $this->postJson('/api/v1/quick-reply-groups', ['name' => 'Р1'])->assertUnprocessable();
    $second = $this->postJson('/api/v1/quick-reply-groups', ['name' => 'Р2'])->assertCreated()->json('data');
    $a = $this->postJson('/api/v1/quick-reply-buttons', ['group_id' => $group['id'], 'title' => 'Адрес', 'body' => 'г. Ростов, улица Шолохова 27А'])->assertCreated()->json('data');
    $b = $this->postJson('/api/v1/quick-reply-buttons', ['group_id' => $group['id'], 'title' => 'Как добраться', 'body' => 'https://yandex.ru/maps/-/test'])->assertCreated()->json('data');
    $this->postJson('/api/v1/quick-reply-buttons', ['group_id' => $group['id'], 'title' => '', 'body' => 'x'])->assertUnprocessable();

    $this->putJson('/api/v1/quick-reply-buttons/order', ['group_id' => $group['id'], 'ids' => [$b['id'], $a['id']]])->assertOk()->assertJsonPath('data.0.buttons.0.title', 'Как добраться');
    // A button dragged into another group changes its group and position.
    $this->putJson('/api/v1/quick-reply-buttons/order', ['group_id' => $second['id'], 'ids' => [$a['id']]])->assertOk()->assertJsonPath('data.1.buttons.0.title', 'Адрес')->assertJsonCount(1, 'data.0.buttons');
    $this->putJson('/api/v1/quick-reply-groups/order', ['ids' => [$second['id'], $group['id']]])->assertOk()->assertJsonPath('data.0.name', 'Р2');
    $this->patchJson('/api/v1/quick-reply-buttons/'.$a['id'], ['title' => 'Адрес салона', 'body' => 'Новый адрес'])->assertOk()->assertJsonPath('data.title', 'Адрес салона');

    // Another operator of the same organization sees and edits nothing of it.
    $colleague = User::factory()->create(['organization_id' => $org->id, 'role' => Role::Supervisor]);
    $this->actingAs($colleague)->getJson('/api/v1/quick-reply-groups')->assertOk()->assertJsonCount(0, 'data');
    $this->patchJson('/api/v1/quick-reply-groups/'.$group['id'], ['name' => 'Чужая'])->assertNotFound();
    $this->patchJson('/api/v1/quick-reply-buttons/'.$a['id'], ['title' => 'Чужая', 'body' => 'x'])->assertNotFound();
    $this->deleteJson('/api/v1/quick-reply-buttons/'.$a['id'])->assertNotFound();
    $this->postJson('/api/v1/quick-reply-buttons', ['group_id' => $group['id'], 'title' => 'Вторжение', 'body' => 'x'])->assertNotFound();
    $this->putJson('/api/v1/quick-reply-buttons/order', ['group_id' => $group['id'], 'ids' => [$a['id']]])->assertNotFound();
    $this->putJson('/api/v1/quick-reply-groups/order', ['ids' => [$group['id']]])->assertNotFound();

    // Other tenants cannot reach them either, even as an owner.
    $foreignOrg = Organization::create(['name' => 'Чужая организация']);
    $foreign = User::factory()->create(['organization_id' => $foreignOrg->id, 'role' => Role::Owner]);
    $this->actingAs($foreign)->getJson('/api/v1/quick-reply-groups')->assertJsonCount(0, 'data');
    $this->deleteJson('/api/v1/quick-reply-groups/'.$group['id'])->assertNotFound();

    $this->actingAs($operator)->deleteJson('/api/v1/quick-reply-groups/'.$group['id'])->assertNoContent();
    $this->getJson('/api/v1/quick-reply-groups')->assertJsonCount(1, 'data');
    expect(QuickReplyButton::withoutGlobalScopes()->where('group_id', $group['id'])->count())->toBe(0);
});
