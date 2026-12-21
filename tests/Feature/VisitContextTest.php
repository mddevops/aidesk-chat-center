<?php

use App\Enums\Role;
use App\Models\Conversation;
use App\Models\Organization;
use App\Models\User;
use App\Models\VisitorSession;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;

uses(RefreshDatabase::class);

it('stores only a sanitized visit context and shows it to authorized operators only on the conversation card', function () {
    Queue::fake();
    [, $owner, $channel] = chatTenant();
    $base = '/widget/v1/channels/'.$channel->public_id;
    $agent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
    $this->withHeaders(['Origin' => 'https://dealer.example', 'Accept' => 'application/json', 'User-Agent' => $agent]);
    $token = $this->postJson($base.'/sessions', [
        'landing_url' => 'https://Dealer.example/cars/kia-rio?utm_source=yandex&utm_medium=cpc&utm_campaign=winter%202026&email=a%40b.ru&token=secret#contacts',
        'referrer' => 'https://yandex.ru/search/?text=kia&secret=1',
    ])->assertCreated()->json('data.credential');
    $this->withHeader('Authorization', 'Bearer '.$token);
    $this->postJson($base.'/identify', ['name' => 'Иван', 'phone' => '8 (999) 123-45-67', 'consent' => true, 'consents_accepted' => ['personal'], 'consent_version' => 'contact-v1'])->assertOk();
    chatSend($this, $base)->assertCreated();
    $conversation = Conversation::withoutGlobalScopes()->firstOrFail();

    $card = $this->actingAs($owner)->withHeaders(['Authorization' => ''])->getJson('/api/v1/conversations/'.$conversation->id)->assertOk();
    $card->assertJsonPath('data.visit.landing_url', 'https://dealer.example/cars/kia-rio')
        ->assertJsonPath('data.visit.referrer', 'https://yandex.ru/search/')
        ->assertJsonPath('data.visit.utm', ['source' => 'yandex', 'medium' => 'cpc', 'campaign' => 'winter 2026'])
        ->assertJsonPath('data.visit.browser', 'Chrome')->assertJsonPath('data.visit.os', 'Windows')->assertJsonPath('data.visit.device', 'desktop')
        ->assertJsonPath('data.last_sender', 'visitor');
    expect(json_encode($card->json()))->not->toContain('secret')->not->toContain('a@b.ru');
    // The list does not carry visit details, only the card does.
    $this->getJson('/api/v1/conversations')->assertOk()->assertJsonPath('data.0.visit', null);
    $this->getJson('/api/v1/conversations/counts')->assertOk()->assertJsonPath('data.incoming', 1)->assertJsonPath('data.mine', 0);

    $foreignOrg = Organization::create(['name' => 'Чужая организация']);
    $foreign = User::factory()->create(['organization_id' => $foreignOrg->id]);
    $this->actingAs($foreign)->getJson('/api/v1/conversations/'.$conversation->id)->assertNotFound();
    $this->getJson('/api/v1/conversations/counts')->assertOk()->assertJsonPath('data.incoming', 0);
});

it('ignores malformed or dangerous visit context instead of failing the session bootstrap', function () {
    [, , $channel] = chatTenant();
    $base = '/widget/v1/channels/'.$channel->public_id;
    $this->withHeaders(['Origin' => 'https://dealer.example', 'Accept' => 'application/json']);
    $this->postJson($base.'/sessions', ['landing_url' => 'javascript:alert(1)', 'referrer' => ['x'], 'utm' => 'x'])->assertCreated();
    $this->postJson($base.'/sessions', ['landing_url' => str_repeat('a', 5000)])->assertCreated();
    $session = VisitorSession::withoutGlobalScopes()->first();
    expect($session->landing_url)->toBeNull()->and($session->referrer)->toBeNull()->and($session->utm)->toBeNull();
});

it('shows where the visitor writes from even when visitor tracking is off, and the address only to managers', function () {
    Queue::fake();
    [$organization, $owner, $channel] = chatTenant();
    $base = '/widget/v1/channels/'.$channel->public_id;
    $this->withServerVariables(['REMOTE_ADDR' => '178.34.0.1'])->withHeaders(['Origin' => 'https://dealer.example', 'Accept' => 'application/json']);
    $token = $this->postJson($base.'/sessions', ['landing_url' => 'https://dealer.example/'])->assertCreated()->json('data.credential');
    $this->withHeader('Authorization', 'Bearer '.$token);
    $this->postJson($base.'/identify', ['name' => 'Иван', 'phone' => '8 (999) 123-45-67', 'consent' => true, 'consents_accepted' => ['personal'], 'consent_version' => 'contact-v1'])->assertOk();
    chatSend($this, $base)->assertCreated();
    $conversation = Conversation::withoutGlobalScopes()->firstOrFail();
    expect(VisitorSession::withoutGlobalScopes()->firstOrFail()->visitor_id)->toBeNull();

    $this->withHeaders(['Authorization' => '']);
    $card = $this->actingAs($owner)->getJson('/api/v1/conversations/'.$conversation->id)->assertOk()->assertJsonPath('data.visit.ip', '178.34.0.1');
    if (is_file((string) config('chat.geoip_path'))) {
        $card->assertJsonPath('data.visit.geo.country', 'Россия')->assertJsonPath('data.visit.geo.region', 'Краснодарский край')->assertJsonPath('data.visit.geo.city', 'Краснодар');
    }

    $operator = User::factory()->create(['organization_id' => $organization->id, 'role' => Role::Operator]);
    $this->actingAs($operator)->postJson('/api/v1/conversations/'.$conversation->id.'/accept', ['version' => $conversation->version]);
    $this->actingAs($operator)->getJson('/api/v1/conversations/'.$conversation->id)->assertOk()->assertJsonPath('data.visit.ip', null);
});
