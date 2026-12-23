<?php

use App\Enums\Role;
use App\Models\Conversation;
use App\Models\Organization;
use App\Models\User;
use App\Models\Visitor;
use App\Models\Widget;
use App\Models\WidgetVersion;
use App\Tenancy\TenantContext;
use App\Widgets\WidgetConfiguration;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;

uses(RefreshDatabase::class);

/** Publishes a minimal widget snapshot for the channel; tracking is opt-in. */
function trackedChannel(bool $tracking = true): array
{
    [$org, $owner, $channel] = chatTenant();
    app(TenantContext::class)->set($org->id);
    try {
        $widget = Widget::create(['site_id' => $channel->site_id, 'channel_id' => $channel->id, 'draft' => WidgetConfiguration::defaults(), 'revision' => 1, 'published_version' => 1]);
        WidgetVersion::create(['widget_id' => $widget->id, 'published_by' => $owner->id, 'version' => 1, 'configuration' => WidgetConfiguration::defaults()]);
        $tracked = WidgetConfiguration::defaults();
        $tracked['options']['track_visitors'] = $tracking;
        WidgetVersion::where('widget_id', $widget->id)->update(['configuration' => json_encode($tracked)]);
    } finally {
        app(TenantContext::class)->clear();
    }

    return [$org, $owner, $channel, '/widget/v1/channels/'.$channel->public_id];
}

const KEY = 'a1b2c3d4-e5f6-4789-a1b2-c3d4e5f6a7b8';

it('records anonymous presence, counts pages and visits, and names the source', function () {
    [, $owner, , $base] = trackedChannel();
    $headers = ['Origin' => 'https://dealer.example', 'Accept' => 'application/json', 'User-Agent' => 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'];
    $this->withHeaders($headers)->postJson($base.'/visits', ['key' => KEY, 'url' => 'https://dealer.example/cars?token=secret#x', 'title' => 'Автомобили', 'landing_url' => 'https://dealer.example/cars?utm_source=yandex&utm_medium=cpc&utm_campaign=winter&yclid=123', 'referrer' => 'https://yandex.ru/search/'])->assertNoContent();
    $this->postJson($base.'/visits', ['key' => KEY, 'url' => 'https://dealer.example/cars/kia', 'title' => 'Kia Rio'])->assertNoContent();
    $this->postJson($base.'/visits', ['key' => KEY, 'url' => 'https://dealer.example/cars/kia', 'title' => 'Kia Rio'])->assertNoContent();

    $rows = $this->actingAs($owner)->withHeaders(['Origin' => ''])->getJson('/api/v1/visitors')->assertOk()->assertJsonCount(1, 'data')->json('data');
    expect($rows[0])->toMatchArray(['online' => true, 'current_url' => 'https://dealer.example/cars/kia', 'current_title' => 'Kia Rio', 'visits_count' => 1, 'pages_in_visit' => 2])
        ->and($rows[0]['source'])->toMatchArray(['key' => 'yandex', 'paid' => true, 'label' => 'Яндекс'])
        ->and($rows[0]['device'])->toMatchArray(['device' => 'mobile', 'os' => 'iOS', 'browser' => 'Safari'])
        ->and($rows[0]['ip'])->toBe('127.0.0.1')
        ->and(json_encode($rows))->not->toContain('secret')->not->toContain('123');
    expect(Visitor::withoutGlobalScopes()->first()->key_hash)->toBe(hash('sha256', KEY));

    // A pause longer than the visit gap starts a new visit and re-reads the source.
    $this->travel(40)->minutes();
    $this->withHeaders($headers)->postJson($base.'/visits', ['key' => KEY, 'url' => 'https://dealer.example/', 'landing_url' => 'https://dealer.example/', 'referrer' => 'https://t.me/dealer'])->assertNoContent();
    $row = $this->actingAs($owner)->getJson('/api/v1/visitors')->assertOk()->json('data.0');
    expect($row)->toMatchArray(['visits_count' => 2, 'pages_in_visit' => 1])->and($row['source'])->toMatchArray(['key' => 'telegram', 'paid' => false]);
});

it('rejects wrong origins, disabled tracking and malformed keys', function () {
    [, , , $base] = trackedChannel();
    $this->withHeaders(['Accept' => 'application/json']);
    $this->postJson($base.'/visits', ['key' => KEY, 'url' => 'https://evil.example/'], ['Origin' => 'https://evil.example'])->assertForbidden();
    $this->postJson($base.'/visits', ['key' => KEY, 'url' => 'https://dealer.example/'])->assertForbidden()->assertJsonPath('error.code', 'origin_required');
    $this->postJson($base.'/visits', ['key' => KEY, 'url' => 'https://dealer.example/'], ['Origin' => 'https://dealer.example'])->assertNoContent();
    $this->postJson($base.'/visits', ['key' => 'short', 'url' => 'https://dealer.example/'], ['Origin' => 'https://dealer.example'])->assertUnprocessable();
    expect(Visitor::withoutGlobalScopes()->count())->toBe(1);

    [, , , $offBase] = trackedChannel(false);
    $this->postJson($offBase.'/visits', ['key' => KEY, 'url' => 'https://dealer.example/'], ['Origin' => 'https://dealer.example'])->assertForbidden()->assertJsonPath('error.code', 'tracking_disabled');
});

it('isolates tenants, filters segments and denies visitors to operators', function () {
    Queue::fake();
    [$org, $owner, , $base] = trackedChannel();
    $this->withHeaders(['Origin' => 'https://dealer.example', 'Accept' => 'application/json']);
    $this->postJson($base.'/visits', ['key' => KEY, 'url' => 'https://dealer.example/a', 'landing_url' => 'https://dealer.example/a', 'referrer' => ''])->assertNoContent();
    $this->postJson($base.'/visits', ['key' => 'b1b2c3d4-e5f6-4789-a1b2-c3d4e5f6a7b8', 'url' => 'https://dealer.example/b', 'landing_url' => 'https://dealer.example/b?yclid=1'])->assertNoContent();

    $this->actingAs($owner)->getJson('/api/v1/visitors')->assertOk()->assertJsonCount(2, 'data');
    $this->getJson('/api/v1/visitors?segments[]=paid')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.current_url', 'https://dealer.example/b');
    $this->getJson('/api/v1/visitors?segments[]=returning')->assertOk()->assertJsonCount(0, 'data');
    $this->getJson('/api/v1/visitors?segments[]=bogus')->assertUnprocessable();

    $operator = User::factory()->create(['organization_id' => $org->id, 'role' => Role::Operator]);
    $this->actingAs($operator)->getJson('/api/v1/visitors')->assertForbidden();
    $this->get('/visitors')->assertForbidden();
    $analyst = User::factory()->create(['organization_id' => $org->id, 'role' => Role::Analyst]);
    $this->actingAs($analyst)->getJson('/api/v1/visitors')->assertForbidden();
    $foreign = User::factory()->create(['organization_id' => Organization::create(['name' => 'Чужая'])->id, 'role' => Role::Owner]);
    $this->actingAs($foreign)->getJson('/api/v1/visitors')->assertOk()->assertJsonCount(0, 'data');
});

it('links a chat session to the visitor and shows the source on the conversation card', function () {
    Queue::fake();
    [, $owner, , $base] = trackedChannel();
    $this->withHeaders(['Origin' => 'https://dealer.example', 'Accept' => 'application/json']);
    $this->postJson($base.'/visits', ['key' => KEY, 'url' => 'https://dealer.example/', 'landing_url' => 'https://dealer.example/?utm_source=avito', 'referrer' => ''])->assertNoContent();
    $token = $this->postJson($base.'/sessions', ['visitor_key' => KEY, 'landing_url' => 'https://dealer.example/'])->assertCreated()->json('data.credential');
    $this->withHeader('Authorization', 'Bearer '.$token);
    $this->postJson($base.'/identify', ['name' => 'Иван', 'phone' => '8 (999) 123-45-67', 'consent' => true, 'consents_accepted' => ['personal'], 'consent_version' => 'contact-v1'])->assertOk();
    chatSend($this, $base)->assertCreated();
    $conversation = Conversation::withoutGlobalScopes()->firstOrFail();

    $card = $this->actingAs($owner)->withHeaders(['Authorization' => ''])->getJson('/api/v1/conversations/'.$conversation->id)->assertOk();
    $card->assertJsonPath('data.visit.source.key', 'avito')->assertJsonPath('data.visit.visits_count', 1);
    expect($card->json('data.avatar_seed'))->toBe(Visitor::withoutGlobalScopes()->first()->public_id);
    $row = $this->getJson('/api/v1/visitors')->assertOk()->json('data.0');
    expect($row)->toMatchArray(['dialogs' => 1, 'name' => 'Иван'])->and($row['conversation']['id'])->toBe($conversation->id);
    $this->getJson('/api/v1/visitors?segments[]=no_dialog')->assertOk()->assertJsonCount(0, 'data');
});

it('prunes visitors that were not seen within the retention period', function () {
    [, , , $base] = trackedChannel();
    $this->withHeaders(['Origin' => 'https://dealer.example', 'Accept' => 'application/json']);
    $this->postJson($base.'/visits', ['key' => KEY, 'url' => 'https://dealer.example/'])->assertNoContent();
    $this->travel(91)->days();
    $this->artisan('aidesk:prune-visitors')->assertSuccessful();
    expect(Visitor::withoutGlobalScopes()->count())->toBe(0);
});
