<?php

use App\Enums\Role;
use App\Jobs\SendChannelNotification;
use App\Models\Channel;
use App\Models\ChatEvent;
use App\Models\Contact;
use App\Models\Conversation;
use App\Models\ConversationRating;
use App\Models\Department;
use App\Models\OperatorState;
use App\Models\Organization;
use App\Models\RoutingRule;
use App\Models\Showroom;
use App\Models\Site;
use App\Models\User;
use App\Models\VisitorSession;
use App\Models\Widget;
use App\Models\WidgetVersion;
use App\Tenancy\TenantContext;
use App\Widgets\WidgetConfiguration;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

function widgetOwner(): array
{
    $organization = Organization::create(['name' => 'Widgets']);
    $owner = User::factory()->create(['organization_id' => $organization->id, 'role' => Role::Owner]);
    app(TenantContext::class)->set($organization->id);
    $salon = Showroom::create(['name' => 'Салон']);
    $site = Site::create(['name' => 'Сайт', 'origin' => 'https://widget.example', 'showroom_id' => $salon->id]);
    app(TenantContext::class)->clear();

    return [$owner, $site];
}

/** A publishable configuration; the company data of the standard consent is optional. */
function widgetConfig(array $patch = []): array
{
    return array_replace_recursive(WidgetConfiguration::defaults(), ['consents' => ['personal' => ['company' => 'ООО «Автосалон»', 'address' => 'г. Москва, ул. Тестовая, 1']]], $patch);
}

function widgetRevision($test, int $id): int
{
    return (int) $test->getJson('/api/v1/widgets/'.$id)->json('data.revision');
}

/** Saves the draft and publishes it through the API, returning [widget, public base path]. */
function widgetPublished($test, User $owner, Site $site, array $patch = []): array
{
    $widget = $test->actingAs($owner)->postJson('/api/v1/widgets/sites/'.$site->id)->assertOk()->json('data');
    $test->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => widgetRevision($test, $widget['id']), 'configuration' => widgetConfig($patch)])->assertOk();
    $test->postJson('/api/v1/widgets/'.$widget['id'].'/publish', ['revision' => widgetRevision($test, $widget['id'])])->assertOk();

    return [$widget, '/widget/v1/channels/'.$widget['channel_public_id']];
}

function widgetVisitor($test, string $base, string $origin, array $extra = []): array
{
    $token = $test->postJson($base.'/sessions', [], ['Origin' => $origin])->assertCreated()->json('data.credential');
    $headers = ['Authorization' => 'Bearer '.$token, 'Origin' => $origin];
    $test->postJson($base.'/identify', ['name' => 'Иван', 'phone' => '89991234567', 'consent' => true, 'consents_accepted' => ['personal'], 'consent_version' => 'contact-v1', ...$extra], $headers);

    return $headers;
}

it('publishes immutable snapshots and keeps draft changes off the public website', function () {
    [$owner, $site] = widgetOwner();
    $this->actingAs($owner);
    $widget = $this->postJson('/api/v1/widgets/sites/'.$site->id)->assertOk()->assertJsonPath('data.revision', 1)->json('data');
    $this->postJson('/api/v1/widgets/sites/'.$site->id)->assertOk()->assertJsonPath('data.id', $widget['id']);
    $public = '/widget/v1/channels/'.$widget['channel_public_id'];
    $this->getJson($public.'/configuration')->assertNotFound();
    $this->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => 1, 'configuration' => widgetConfig()])->assertOk()->assertJsonPath('data.revision', 2);
    $this->postJson('/api/v1/widgets/'.$widget['id'].'/publish', ['revision' => 2])->assertOk()->assertJsonPath('data.published_version', 1);
    $revision = widgetRevision($this, $widget['id']);
    $config = widgetConfig(['name' => 'Новый черновик']);
    $this->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => $revision, 'configuration' => $config])->assertOk()->assertJsonPath('data.revision', $revision + 1);
    $this->getJson($public.'/configuration', ['Origin' => $site->origin])->assertOk()->assertHeader('Access-Control-Allow-Origin', $site->origin)->assertJsonPath('data.configuration.name', 'Чат для сайта');
    $this->postJson('/api/v1/widgets/'.$widget['id'].'/publish', ['revision' => $revision])->assertStatus(409)->assertJsonPath('error.code', 'version_conflict');
    $this->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => $revision, 'configuration' => $config])->assertStatus(409);
    $this->postJson('/api/v1/widgets/'.$widget['id'].'/publish', ['revision' => $revision + 1])->assertOk()->assertJsonCount(2, 'data.versions');
    $this->getJson($public.'/configuration')->assertJsonPath('data.configuration.name', 'Новый черновик')->assertJsonMissingPath('data.configuration.notifications')->assertJsonMissingPath('data.configuration.operators');
    expect(WidgetVersion::withoutGlobalScopes()->count())->toBe(2);
});

it('isolates widget management and public origins and prevents unsafe configuration', function () {
    [$owner, $site] = widgetOwner();
    $widget = $this->actingAs($owner)->postJson('/api/v1/widgets/sites/'.$site->id)->json('data');
    $otherOrg = Organization::create(['name' => 'Другой tenant']);
    $foreign = User::factory()->create(['organization_id' => $otherOrg->id, 'role' => Role::Owner]);
    $this->actingAs($foreign)->getJson('/api/v1/widgets/'.$widget['id'])->assertNotFound();
    $this->postJson('/api/v1/widgets/sites/'.$site->id)->assertNotFound();
    $operator = User::factory()->create(['organization_id' => $owner->organization_id, 'role' => Role::Operator]);
    $this->actingAs($operator)->get('/settings/messenger')->assertForbidden();
    $this->getJson('/api/v1/widgets/'.$widget['id'])->assertForbidden();
    $config = widgetConfig([
        'design' => ['color' => ['from' => 'red;position:fixed'], 'font' => ['family' => 'Comic Sans']],
        'consents' => ['items' => [['id' => 'personal', 'required' => true, 'text' => 'Я даю [согласие](http://insecure.example) на обработку']]],
        'buttons' => ['items' => [Str::repeat('я', 32)]],
        'captcha' => ['enabled' => true, 'site_key' => '"><script>', 'secret_key' => 'secret-key_456'],
        'notifications' => ['log_emails' => ['not-an-email']],
        'operators' => ['user_ids' => [$foreign->id]],
        'department_ids' => [999999],
    ]);
    $this->actingAs($owner)->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => 1, 'configuration' => $config])->assertUnprocessable()
        ->assertJsonValidationErrors(['design.color.from', 'design.font.family', 'consents.items.0.text', 'buttons.items.0', 'captcha.site_key', 'notifications.log_emails.0', 'operators.user_ids.0', 'department_ids.0']);
    $this->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => 1, 'configuration' => widgetConfig()])->assertOk();
    $this->postJson('/api/v1/widgets/'.$widget['id'].'/publish', ['revision' => 2])->assertOk();
    $url = '/widget/v1/channels/'.$widget['channel_public_id'];
    $this->getJson($url.'/configuration', ['Origin' => 'https://attacker.example'])->assertForbidden();
    $this->get($url.'/frame')->assertOk()->assertHeader('Content-Security-Policy', "frame-ancestors https://widget.example; object-src 'none'; base-uri 'none'")->assertHeader('Referrer-Policy', 'no-referrer');
    expect(Contact::withoutGlobalScopes()->count())->toBe(0)->and(VisitorSession::withoutGlobalScopes()->count())->toBe(0);
});

it('validates department choices against the published tenant configuration before contact creation', function () {
    [$owner, $site] = widgetOwner();
    app(TenantContext::class)->set($owner->organization_id);
    $department = Department::create(['name' => 'Продажи']);
    $otherDepartment = Department::create(['name' => 'Сервис']);
    app(TenantContext::class)->clear();
    [, $base] = widgetPublished($this, $owner, $site, ['department_ids' => [$department->id]]);
    $this->getJson($base.'/configuration')->assertJsonPath('data.configuration.departments.0.name', 'Продажи');
    $token = $this->postJson($base.'/sessions', [], ['Origin' => $site->origin])->json('data.credential');
    $headers = ['Authorization' => 'Bearer '.$token, 'Origin' => $site->origin];
    $identity = ['name' => 'Иван', 'phone' => '89991234567', 'consent' => true, 'consents_accepted' => ['personal'], 'consent_version' => 'contact-v1'];
    $this->postJson($base.'/identify', $identity, $headers)->assertUnprocessable();
    $this->postJson($base.'/identify', [...$identity, 'department_id' => $otherDepartment->id], $headers)->assertUnprocessable();
    expect(Contact::withoutGlobalScopes()->count())->toBe(0);
    $this->postJson($base.'/identify', [...$identity, 'department_id' => $department->id], $headers)->assertOk();
    Queue::fake();
    $this->postJson($base.'/messages', ['body' => 'Вопрос в продажи', 'client_message_id' => (string) Str::uuid()], $headers)->assertCreated();
    expect(Conversation::withoutGlobalScopes()->first()->department_id)->toBe($department->id);
    app(TenantContext::class)->set($owner->organization_id);
    $snapshot = WidgetVersion::firstOrFail();
    expect(fn () => $snapshot->update(['configuration' => []]))->toThrow(LogicException::class);
    app(TenantContext::class)->clear();
});

it('upgrades legacy flat configurations and keeps defaults for missing groups', function () {
    $config = WidgetConfiguration::normalize(['name' => 'Старый', 'color' => '#112233', 'greeting' => 'Привет!', 'buttons' => ['Цена', 'Тест-драйв'], 'privacy_url' => 'https://legacy.example/privacy']);
    expect($config['design']['color'])->toBe(['mode' => 'solid', 'from' => '#112233', 'to' => '#112233'])
        ->and($config['design']['texts']['greeting'])->toBe('Привет!')
        ->and($config['buttons'])->toBe(['enabled' => true, 'items' => ['Цена', 'Тест-драйв']])
        ->and($config['consents']['items'])->toBe([['id' => 'personal', 'required' => true, 'text' => 'Я даю [согласие](https://legacy.example/privacy) на обработку персональных данных']])
        ->and($config['rating']['scale'])->toBe(2)
        ->and($config['auto_actions']['rules'])->toHaveCount(3)
        ->and($config['contact_form']['fields'][1]['label'])->toBe('Ваш телефон')
        ->and($config['design']['texts']['car_hello'])->toBe('Здравствуйте, интересует этот автомобиль.');
});

it('stores a per-site car greeting and returns it in the published configuration', function () {
    [$owner, $site] = widgetOwner();
    $this->actingAs($owner);
    $widget = $this->postJson('/api/v1/widgets/sites/'.$site->id)->json('data');
    $this->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => 1, 'configuration' => widgetConfig(['design' => ['texts' => ['car_hello' => 'Добрый день, хочу узнать про этот автомобиль.']]])])->assertOk()
        ->assertJsonPath('data.draft.design.texts.car_hello', 'Добрый день, хочу узнать про этот автомобиль.');
    $this->postJson('/api/v1/widgets/'.$widget['id'].'/publish', ['revision' => 2])->assertOk();
    $this->getJson('/widget/v1/channels/'.$widget['channel_public_id'].'/configuration', ['Origin' => $site->origin])->assertOk()
        ->assertJsonPath('data.configuration.design.texts.car_hello', 'Добрый день, хочу узнать про этот автомобиль.');
    $this->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => widgetRevision($this, $widget['id']), 'configuration' => widgetConfig(['design' => ['texts' => ['car_hello' => str_repeat('а', 301)]]])])->assertUnprocessable()->assertJsonValidationErrors(['design.texts.car_hello']);
});

it('ignores browser-autofilled captcha fields while captcha is disabled', function () {
    [$owner, $site] = widgetOwner();
    $this->actingAs($owner);
    $widget = $this->postJson('/api/v1/widgets/sites/'.$site->id)->json('data');
    $config = widgetConfig(['captcha' => ['enabled' => false, 'site_key' => 'owner@example.com', 'secret_key' => 'saved pass@word!']]);
    $this->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => 1, 'configuration' => $config])->assertOk()
        ->assertJsonPath('data.draft.captcha.site_key', '')->assertJsonPath('data.draft.captcha.secret_set', false);
    // The same value is still refused when captcha is enabled, with a Russian message.
    $config['captcha']['enabled'] = true;
    $this->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => 2, 'configuration' => $config])->assertUnprocessable()->assertJsonValidationErrors(['captcha.site_key']);
});

it('stores button and dialog animations, validates their ranges and defaults older configurations', function () {
    [$owner, $site] = widgetOwner();
    $this->actingAs($owner);
    $widget = $this->postJson('/api/v1/widgets/sites/'.$site->id)->json('data');
    $animation = ['hover' => 'shadow', 'idle' => 'waves', 'rect_idle' => 'shake', 'interval_seconds' => 5, 'dialog_animation' => 'bounce', 'dialog_ms' => 450];
    $config = widgetConfig(['design' => ['desktop' => ['shape' => 'round', 'animation' => $animation], 'mobile' => ['animation' => ['idle' => 'spin', 'interval_seconds' => 0, 'dialog_animation' => 'slide_side', 'dialog_ms' => 600]]]]);
    $this->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => 1, 'configuration' => $config])->assertOk()
        ->assertJsonPath('data.draft.design.desktop.animation', $animation)
        ->assertJsonPath('data.draft.design.mobile.animation', ['idle' => 'spin', 'interval_seconds' => 0, 'dialog_animation' => 'slide_side', 'dialog_ms' => 600]);

    $bad = widgetConfig(['design' => ['desktop' => ['animation' => ['hover' => 'spin', 'idle' => 'rotate', 'rect_idle' => 'waves', 'interval_seconds' => 61, 'dialog_animation' => 'flip', 'dialog_ms' => 50]], 'mobile' => ['animation' => ['dialog_animation' => 'bounce', 'dialog_ms' => 2001]]]]);
    $this->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => 2, 'configuration' => $bad])->assertUnprocessable()->assertJsonValidationErrors([
        'design.desktop.animation.hover', 'design.desktop.animation.idle', 'design.desktop.animation.rect_idle', 'design.desktop.animation.interval_seconds',
        'design.desktop.animation.dialog_animation', 'design.desktop.animation.dialog_ms', 'design.mobile.animation.dialog_animation', 'design.mobile.animation.dialog_ms',
    ]);

    $legacy = WidgetConfiguration::defaults();
    unset($legacy['design']['desktop']['animation'], $legacy['design']['mobile']['animation']);
    $normalized = WidgetConfiguration::normalize($legacy);
    expect($normalized['design']['desktop']['animation'])->toBe(['hover' => 'dialog', 'idle' => 'none', 'rect_idle' => 'none', 'interval_seconds' => 0, 'dialog_animation' => 'zoom', 'dialog_ms' => 300])
        ->and($normalized['design']['mobile']['animation'])->toBe(['idle' => 'none', 'interval_seconds' => 0, 'dialog_animation' => 'slide_up', 'dialog_ms' => 300]);
});

it('never exposes the captcha secret and keeps it across saves', function () {
    [$owner, $site] = widgetOwner();
    $patch = ['captcha' => ['enabled' => true, 'site_key' => 'site-key_123', 'secret_key' => 'secret-key_456', 'threshold' => 0.7]];
    $this->actingAs($owner);
    $widget = $this->postJson('/api/v1/widgets/sites/'.$site->id)->json('data');
    // Enabling captcha without any secret is refused.
    $this->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => 1, 'configuration' => widgetConfig(['captcha' => [...$patch['captcha'], 'secret_key' => '']])])->assertUnprocessable()->assertJsonValidationErrors(['captcha.secret_key']);
    $saved = $this->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => 1, 'configuration' => widgetConfig($patch)])->assertOk();
    $saved->assertJsonPath('data.draft.captcha.secret_set', true)->assertJsonMissingPath('data.draft.captcha.secret_enc')->assertJsonMissingPath('data.draft.captcha.secret_key');
    expect($saved->getContent())->not->toContain('secret-key_456');
    $stored = Widget::withoutGlobalScopes()->findOrFail($widget['id'])->draft['captcha']['secret_enc'];
    expect($stored)->not->toContain('secret-key_456')->and(Crypt::decryptString($stored))->toBe('secret-key_456');
    // A user cannot inject a prepared ciphertext.
    $injected = widgetConfig(['captcha' => [...$patch['captcha'], 'secret_key' => '', 'secret_enc' => Crypt::encryptString('attacker')]]);
    $this->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => 2, 'configuration' => $injected])->assertOk();
    expect(Crypt::decryptString(Widget::withoutGlobalScopes()->findOrFail($widget['id'])->draft['captcha']['secret_enc']))->toBe('secret-key_456');
    $this->postJson('/api/v1/widgets/'.$widget['id'].'/publish', ['revision' => 3])->assertOk();
    $base = '/widget/v1/channels/'.$widget['channel_public_id'];
    $public = $this->getJson($base.'/configuration');
    $public->assertJsonPath('data.configuration.captcha', ['enabled' => true, 'site_key' => 'site-key_123']);
    expect($public->getContent())->not->toContain('secret')->and($this->get($base.'/frame')->getContent())->not->toContain('secret-key_456');
});

it('requires a passing captcha score before the first contact is created', function () {
    [$owner, $site] = widgetOwner();
    [, $base] = widgetPublished($this, $owner, $site, ['captcha' => ['enabled' => true, 'site_key' => 'site-key', 'secret_key' => 'server-secret', 'threshold' => 0.6]]);
    $token = $this->postJson($base.'/sessions', [], ['Origin' => $site->origin])->json('data.credential');
    $headers = ['Authorization' => 'Bearer '.$token, 'Origin' => $site->origin];
    $identity = ['name' => 'Иван', 'phone' => '89991234567', 'consent' => true, 'consents_accepted' => ['personal'], 'consent_version' => 'contact-v1'];
    Http::fake(['www.google.com/recaptcha/api/siteverify' => Http::sequence()
        ->push(['success' => true, 'score' => 0.2, 'action' => 'identify'])
        ->push(['success' => true, 'score' => 0.9, 'action' => 'other'])
        ->push(['success' => true, 'score' => 0.9, 'action' => 'identify'])]);
    $this->postJson($base.'/identify', $identity, $headers)->assertUnprocessable()->assertJsonValidationErrors(['captcha_token']);
    $this->postJson($base.'/identify', [...$identity, 'captcha_token' => 'low'], $headers)->assertUnprocessable()->assertJsonValidationErrors(['captcha_token']);
    $this->postJson($base.'/identify', [...$identity, 'captcha_token' => 'wrong-action'], $headers)->assertUnprocessable();
    expect(Contact::withoutGlobalScopes()->count())->toBe(0);
    $this->postJson($base.'/identify', [...$identity, 'captcha_token' => 'good'], $headers)->assertOk();
    expect(Contact::withoutGlobalScopes()->count())->toBe(1);
    Http::assertSent(fn ($request) => $request['secret'] === 'server-secret' && $request['response'] === 'good');
});

it('stores the optional email and the mailing consent according to the published contact form', function () {
    [$owner, $site] = widgetOwner();
    [, $base] = widgetPublished($this, $owner, $site, ['consents' => ['items' => [1 => ['id' => 'mailing', 'required' => false, 'text' => 'Хочу получать [рассылку](https://dealer.example/mailing)']]]]);
    // The email field is disabled in the defaults: the server rejects it.
    $token = $this->postJson($base.'/sessions', [], ['Origin' => $site->origin])->json('data.credential');
    $headers = ['Authorization' => 'Bearer '.$token, 'Origin' => $site->origin];
    $identity = ['name' => 'Иван', 'phone' => '89991234567', 'consent' => true, 'consents_accepted' => ['personal'], 'consent_version' => 'contact-v1'];
    $this->postJson($base.'/identify', [...$identity, 'email' => 'ivan@example.com'], $headers)->assertUnprocessable()->assertJsonValidationErrors(['email']);
    $email = ['key' => 'email', 'label' => 'Ваш e-mail', 'enabled' => true, 'required' => true];
    $fields = WidgetConfiguration::defaults()['contact_form']['fields'];
    $fields[2] = $email;
    [, $base] = widgetPublished($this, $owner, $site, ['contact_form' => ['fields' => $fields], ...['consents' => ['items' => [1 => ['id' => 'mailing', 'required' => false, 'text' => 'Хочу получать [рассылку](https://dealer.example/mailing)']]]]]);
    $token = $this->postJson($base.'/sessions', [], ['Origin' => $site->origin])->json('data.credential');
    $headers = ['Authorization' => 'Bearer '.$token, 'Origin' => $site->origin];
    $this->postJson($base.'/identify', $identity, $headers)->assertUnprocessable()->assertJsonValidationErrors(['email']);
    $this->postJson($base.'/identify', [...$identity, 'email' => 'Ivan@Example.com', 'consents_accepted' => ['personal', 'mailing']], $headers)->assertOk();
    $contact = Contact::withoutGlobalScopes()->firstOrFail();
    expect($contact->email)->toBe('ivan@example.com')->and(VisitorSession::withoutGlobalScopes()->whereNotNull('contact_id')->firstOrFail()->marketing_consent_at)->not->toBeNull();
    // An identical retry is idempotent; a different email is locked out.
    $this->postJson($base.'/identify', [...$identity, 'email' => 'ivan@example.com'], $headers)->assertOk();
    $this->postJson($base.'/identify', [...$identity, 'email' => 'other@example.com'], $headers)->assertStatus(409)->assertJsonPath('error.code', 'identity_locked');
});

it('rates a conversation once according to the published scale and logic', function () {
    [$owner, $site] = widgetOwner();
    [, $base] = widgetPublished($this, $owner, $site, ['rating' => ['scale' => 5, 'after_messages' => 2]]);
    $headers = widgetVisitor($this, $base, $site->origin);
    $this->postJson($base.'/rating', ['score' => 5], $headers)->assertStatus(409)->assertJsonPath('error.code', 'conversation_required');
    $this->postJson($base.'/messages', ['body' => 'Раз', 'client_message_id' => (string) Str::uuid()], $headers)->assertCreated();
    $this->postJson($base.'/rating', ['score' => 5], $headers)->assertStatus(409)->assertJsonPath('error.code', 'rating_not_available');
    $this->postJson($base.'/messages', ['body' => 'Два', 'client_message_id' => (string) Str::uuid()], $headers)->assertCreated();
    $this->postJson($base.'/rating', ['score' => 6], $headers)->assertUnprocessable();
    $this->postJson($base.'/rating', ['score' => 4, 'comment' => '  Спасибо  '], $headers)->assertCreated()->assertJsonPath('data.score', 4)->assertJsonPath('data.scale', 5);
    $this->postJson($base.'/rating', ['score' => 4, 'comment' => 'Спасибо'], $headers)->assertOk();
    $this->postJson($base.'/rating', ['score' => 1], $headers)->assertStatus(409)->assertJsonPath('error.code', 'rating_exists');
    $this->getJson($base.'/conversations/current', $headers)->assertJsonPath('data.rating', 4);
    expect(ConversationRating::withoutGlobalScopes()->count())->toBe(1)->and(ConversationRating::withoutGlobalScopes()->first()->comment)->toBe('Спасибо');
    // Another visitor cannot rate somebody else's dialog: ratings are bound to the credential's own conversation.
    $stranger = widgetVisitor($this, $base, $site->origin);
    $this->postJson($base.'/rating', ['score' => 1], $stranger)->assertStatus(409)->assertJsonPath('error.code', 'conversation_required');
});

it('offers the rating only after the dialog is closed when the logic is resolved and refuses it when disabled', function () {
    [$owner, $site] = widgetOwner();
    [, $base] = widgetPublished($this, $owner, $site, ['rating' => ['logic' => 'resolved']]);
    $headers = widgetVisitor($this, $base, $site->origin);
    $this->postJson($base.'/messages', ['body' => 'Вопрос', 'client_message_id' => (string) Str::uuid()], $headers)->assertCreated();
    $this->postJson($base.'/rating', ['score' => 2], $headers)->assertStatus(409)->assertJsonPath('error.code', 'rating_not_available');
    Conversation::withoutGlobalScopes()->update(['status' => 'closed']);
    $this->postJson($base.'/rating', ['score' => 2], $headers)->assertCreated();

    [$other, $otherSite] = widgetOwner();
    [, $disabled] = widgetPublished($this, $other, $otherSite, ['rating' => ['enabled' => false]]);
    $visitor = widgetVisitor($this, $disabled, $otherSite->origin);
    $this->postJson($disabled.'/rating', ['score' => 2], $visitor)->assertStatus(409)->assertJsonPath('error.code', 'rating_disabled');
});

it('reports operator presence in the public configuration and serves the standard consent page', function () {
    [$owner, $site] = widgetOwner();
    [, $base] = widgetPublished($this, $owner, $site, ['consents' => ['personal' => ['company' => 'ООО <b>Салон</b>', 'address' => 'Москва']]]);
    $this->getJson($base.'/configuration')->assertJsonPath('data.configuration.online', false);
    $operator = User::factory()->create(['organization_id' => $owner->organization_id, 'role' => Role::Operator]);
    app(TenantContext::class)->set($owner->organization_id);
    $state = OperatorState::create(['user_id' => $operator->id, 'status' => 'available', 'heartbeat_at' => now(), 'capacity' => 2]);
    app(TenantContext::class)->clear();
    $response = $this->getJson($base.'/configuration')->assertJsonPath('data.configuration.online', true);
    expect($response->json('data.configuration.consent_url'))->toEndWith($base.'/consent');
    app(TenantContext::class)->set($owner->organization_id);
    $state->update(['heartbeat_at' => now()->subSeconds(120)]);
    app(TenantContext::class)->clear();
    $this->getJson($base.'/configuration')->assertJsonPath('data.configuration.online', false);
    $page = $this->get($base.'/consent')->assertOk()->assertHeader('Content-Security-Policy');
    expect($page->getContent())->toContain('ООО &lt;b&gt;Салон&lt;/b&gt;')->not->toContain('<b>Салон</b>');
});

it('restricts automatic routing to the operators selected in the published channel settings', function () {
    Queue::fake();
    [$owner, $site] = widgetOwner();
    $operators = User::factory()->count(2)->create(['organization_id' => $owner->organization_id, 'role' => Role::Operator]);
    app(TenantContext::class)->set($owner->organization_id);
    foreach ($operators as $operator) {
        OperatorState::create(['user_id' => $operator->id, 'status' => 'available', 'heartbeat_at' => now(), 'capacity' => 5]);
    }
    app(TenantContext::class)->clear();
    [$widget, $base] = widgetPublished($this, $owner, $site, ['operators' => ['user_ids' => [$operators[1]->id]]]);
    app(TenantContext::class)->set($owner->organization_id);
    RoutingRule::create(['channel_id' => Channel::where('public_id', $widget['channel_public_id'])->firstOrFail()->id, 'scope_key' => 'global', 'strategy' => 'round_robin', 'operator_ids' => [$operators[0]->id, $operators[1]->id]]);
    app(TenantContext::class)->clear();
    foreach (range(1, 3) as $i) {
        $headers = widgetVisitor($this, $base, $site->origin);
        $this->postJson($base.'/messages', ['body' => 'Вопрос '.$i, 'client_message_id' => (string) Str::uuid()], $headers)->assertCreated();
    }
    expect(Conversation::withoutGlobalScopes()->pluck('assigned_user_id')->unique()->all())->toBe([$operators[1]->id]);
});

it('sends offline message and dialog log emails only to the configured recipients', function () {
    [$owner, $site] = widgetOwner();
    [, $base] = widgetPublished($this, $owner, $site, ['notifications' => ['offline_emails' => ['Sales@Dealer.example'], 'log_emails' => ['log@dealer.example'], 'send_logs' => true]]);
    $transport = fn () => Mail::mailer()->getSymfonyTransport();
    $headers = widgetVisitor($this, $base, $site->origin);
    $this->postJson($base.'/messages', ['body' => 'Есть ли в наличии?', 'client_message_id' => (string) Str::uuid()], $headers)->assertCreated();
    $conversation = Conversation::withoutGlobalScopes()->firstOrFail();
    $messages = $transport()->messages();
    expect($messages)->toHaveCount(1)
        ->and($messages[0]->getOriginalMessage()->getTo()[0]->getAddress())->toBe('sales@dealer.example')
        ->and($messages[0]->getOriginalMessage()->getSubject())->toContain('офлайн')
        ->and($messages[0]->getOriginalMessage()->getHtmlBody())->toContain('Иван')->toContain('Есть ли в наличии?');
    // The log is sent only when the dialog is closed.
    (new SendChannelNotification($conversation->organization_id, $conversation->id, 'log'))->handle();
    expect($transport()->messages())->toHaveCount(1);
    Conversation::withoutGlobalScopes()->whereKey($conversation->id)->update(['status' => 'closed']);
    (new SendChannelNotification($conversation->organization_id, $conversation->id, 'log'))->handle();
    $messages = $transport()->messages();
    expect($messages)->toHaveCount(2)->and($messages[1]->getOriginalMessage()->getTo()[0]->getAddress())->toBe('log@dealer.example')
        ->and($messages[1]->getOriginalMessage()->getSubject())->toContain('Журнал диалога')
        ->and(app(TenantContext::class)->id())->toBeNull();
});

it('accepts the extended pattern and icon catalog and rejects unknown design assets', function () {
    [$owner, $site] = widgetOwner();
    $this->actingAs($owner);
    $widget = $this->postJson('/api/v1/widgets/sites/'.$site->id)->assertOk()->json('data');
    $revision = $widget['revision'];
    expect(WidgetConfiguration::ICONS)->toHaveCount(10);
    $good = widgetConfig(['design' => ['pattern' => 'p20', 'icon' => 'heart', 'mobile' => ['use_desktop_color' => false, 'color' => '#E5484D']]]);
    $saved = $this->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => $revision, 'configuration' => $good])->assertOk()->json('data');
    expect($saved['draft']['design']['icon'])->toBe('heart')->and($saved['draft']['design']['pattern'])->toBe('p20')
        ->and($saved['draft']['design']['mobile']['color'])->toBe('#e5484d')->and($saved['draft']['design']['mobile']['use_desktop_color'])->toBeFalse();
    foreach ([['pattern' => 'p21'], ['icon' => '<svg onload=alert(1)>'], ['mobile' => ['color' => 'red']]] as $bad) {
        $this->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => $saved['revision'], 'configuration' => widgetConfig(['design' => $bad])])->assertUnprocessable();
    }
});

it('publishes with defaults and names the organization in the standard consent when no company is entered', function () {
    [$owner, $site] = widgetOwner();
    $widget = $this->actingAs($owner)->postJson('/api/v1/widgets/sites/'.$site->id)->assertOk()->json('data');
    $this->postJson('/api/v1/widgets/'.$widget['id'].'/publish', ['revision' => 1])->assertOk()->assertJsonPath('data.published_version', 1);
    $page = $this->get('/widget/v1/channels/'.$widget['channel_public_id'].'/consent')->assertOk();
    expect($page->getContent())->toContain(e(Organization::findOrFail($owner->organization_id)->name))->not->toContain('адрес:');
});

it('shows one online operator in the widget with first name and photo only, and serves uploaded photos through signed links', function () {
    Storage::fake('local');
    [$owner, $site] = widgetOwner();
    [, $base] = widgetPublished($this, $owner, $site);
    $this->getJson($base.'/configuration')->assertJsonPath('data.configuration.agent', null);

    $operator = User::factory()->create(['organization_id' => $owner->organization_id, 'role' => Role::Operator, 'name' => 'Мария Иванова', 'email' => 'maria.private@example.test']);
    $operator->forceFill(['avatar_seed' => 'photo:female_01'])->save();
    app(TenantContext::class)->set($owner->organization_id);
    OperatorState::create(['user_id' => $operator->id, 'status' => 'available', 'heartbeat_at' => now(), 'capacity' => 2]);
    app(TenantContext::class)->clear();

    $response = $this->getJson($base.'/configuration')->assertJsonPath('data.configuration.agent', ['name' => 'Мария', 'avatar_url' => '/images/avatars/operators/female/female_01.webp']);
    expect($response->getContent())->not->toContain('Иванова')->not->toContain('maria.private');

    Storage::disk('local')->put('avatars/own.jpg', 'jpeg-bytes');
    $operator->forceFill(['avatar_seed' => null, 'avatar_path' => 'avatars/own.jpg'])->save();
    $url = $this->getJson($base.'/configuration')->json('data.configuration.agent.avatar_url');
    expect($url)->toStartWith('/avatars/'.$operator->id.'/public?');
    $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    $this->get('/avatars/'.$operator->id.'/public')->assertForbidden();
    $this->get($url.'0')->assertForbidden();

    [$other, $otherSite] = widgetOwner();
    [, $hidden] = widgetPublished($this, $other, $otherSite, ['options' => ['show_agent' => false]]);
    $this->getJson($hidden.'/configuration')->assertJsonPath('data.configuration.agent', null);
});

it('asks for as many consent checkboxes as configured, enforces the required ones and keeps the accepted wording', function () {
    [$owner, $site] = widgetOwner();
    $items = [
        ['id' => 'personal', 'required' => true, 'text' => 'Даю согласие на обработку [персональных данных](standard)'],
        ['id' => 'terms', 'required' => true, 'text' => 'Согласен с [политикой конфиденциальности](https://dealer.example/privacy) и [офертой](https://dealer.example/offer)'],
        ['id' => 'news', 'required' => false, 'text' => 'Хочу получать новости'],
    ];
    [, $base] = widgetPublished($this, $owner, $site, ['consents' => ['items' => $items]]);
    $public = $this->getJson($base.'/configuration')->assertOk()->json('data.configuration.consents');
    expect($public['enabled'])->toBeTrue()->and($public['items'])->toHaveCount(3)->and($public['items'][1]['text'])->toContain('https://dealer.example/offer');

    $token = $this->postJson($base.'/sessions', [], ['Origin' => $site->origin])->json('data.credential');
    $headers = ['Authorization' => 'Bearer '.$token, 'Origin' => $site->origin];
    $identity = ['name' => 'Иван', 'phone' => '89991234567', 'consent_version' => 'contact-v1'];
    $this->postJson($base.'/identify', $identity, $headers)->assertUnprocessable()->assertJsonValidationErrors(['consents_accepted']);
    $this->postJson($base.'/identify', [...$identity, 'consents_accepted' => ['personal', 'news']], $headers)->assertUnprocessable()->assertJsonValidationErrors(['consents_accepted']);
    $this->postJson($base.'/identify', [...$identity, 'consents_accepted' => ['personal', 'terms', 'unknown']], $headers)->assertOk();
    $session = VisitorSession::withoutGlobalScopes()->firstOrFail();
    expect(array_column($session->consents, 'id'))->toBe(['personal', 'terms'])->and($session->consented_at)->not->toBeNull()->and($session->marketing_consent_at)->toBeNull();
    $this->getJson($base.'/messages', $headers)->assertOk()->assertJsonMissingPath('data.consents');
});

it('lets the owner switch the confirmation off and rejects malformed consent links', function () {
    [$owner, $site] = widgetOwner();
    $widget = $this->actingAs($owner)->postJson('/api/v1/widgets/sites/'.$site->id)->assertOk()->json('data');
    $bad = fn (array $items) => $this->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => widgetRevision($this, $widget['id']), 'configuration' => widgetConfig(['consents' => ['items' => $items]])]);
    $bad([['id' => 'a', 'required' => true, 'text' => 'Согласен с [условиями](example.com/terms)']])->assertUnprocessable()->assertJsonValidationErrors(['consents.items.0.text']);
    $bad([['id' => 'a', 'required' => true, 'text' => 'Согласен с [условиями](javascript:alert)']])->assertUnprocessable()->assertJsonValidationErrors(['consents.items.0.text']);
    $bad([['id' => 'a', 'required' => true, 'text' => 'Ок'], ['id' => 'a', 'required' => false, 'text' => 'Дубль']])->assertUnprocessable()->assertJsonValidationErrors(['consents.items.1.id']);
    $bad(array_fill(0, 6, ['id' => 'x', 'required' => false, 'text' => 'Много']))->assertUnprocessable()->assertJsonValidationErrors(['consents.items']);

    $off = widgetConfig(['consents' => ['enabled' => false]]);
    $this->putJson('/api/v1/widgets/'.$widget['id'], ['revision' => widgetRevision($this, $widget['id']), 'configuration' => $off])->assertOk();
    $this->postJson('/api/v1/widgets/'.$widget['id'].'/publish', ['revision' => widgetRevision($this, $widget['id'])])->assertOk();
    $base = '/widget/v1/channels/'.$widget['channel_public_id'];
    $token = $this->postJson($base.'/sessions', [], ['Origin' => $site->origin])->json('data.credential');
    $this->postJson($base.'/identify', ['name' => 'Иван', 'phone' => '89991234567', 'consent_version' => 'contact-v1'], ['Authorization' => 'Bearer '.$token, 'Origin' => $site->origin])->assertOk();
    expect(VisitorSession::withoutGlobalScopes()->firstOrFail()->consented_at)->toBeNull();
});

it('lets the visitor write without a form by default, names them by number and lets an operator save the name and a phone from the chat', function () {
    [$owner, $site] = widgetOwner();
    [, $base] = widgetPublished($this, $owner, $site);
    expect(WidgetConfiguration::defaults()['contact_form']['when'])->toBe('never');
    $this->getJson($base.'/configuration')->assertOk()->assertJsonPath('data.configuration.contact_form.when', 'never');

    $token = $this->postJson($base.'/sessions', [], ['Origin' => $site->origin])->assertCreated()->json('data.credential');
    $headers = ['Authorization' => 'Bearer '.$token, 'Origin' => $site->origin];
    $this->getJson($base.'/conversations/current', $headers)->assertOk()->assertJsonPath('identified', false);
    $this->postJson($base.'/messages', ['body' => 'Здравствуйте, мой номер 8 (999) 123-45-67', 'client_message_id' => (string) Str::uuid()], $headers)->assertCreated();

    $conversation = Conversation::withoutGlobalScopes()->firstOrFail();
    $contact = Contact::withoutGlobalScopes()->findOrFail($conversation->contact_id);
    expect($contact->name)->toBe('Посетитель №'.$contact->id)->and($contact->phone)->toBeNull();
    $this->getJson($base.'/conversations/current', $headers)->assertOk()->assertJsonPath('identified', true);
    // The same anonymous contact is kept for the next messages.
    $this->postJson($base.'/messages', ['body' => 'И ещё вопрос', 'client_message_id' => (string) Str::uuid()], $headers)->assertCreated();
    expect(Contact::withoutGlobalScopes()->count())->toBe(1);

    $this->actingAs($owner);
    $this->getJson('/api/v1/conversations/'.$conversation->id)->assertOk()->assertJsonPath('data.contact.phone', null);
    $this->patchJson('/api/v1/conversations/'.$conversation->id.'/contact', [])->assertUnprocessable();
    $this->patchJson('/api/v1/conversations/'.$conversation->id.'/contact', ['phone' => 'не номер'])->assertUnprocessable()->assertJsonValidationErrors(['phone']);
    $this->patchJson('/api/v1/conversations/'.$conversation->id.'/contact', ['phone' => '8 (999) 123-45-67'])->assertOk()->assertJsonPath('data.contact.phone', '+79991234567');
    $this->patchJson('/api/v1/conversations/'.$conversation->id.'/contact', ['name' => '  Иван Петров '])->assertOk()->assertJsonPath('data.contact.name', 'Иван Петров')->assertJsonPath('data.contact.phone', '+79991234567');
    $this->getJson('/api/v1/conversations?q='.urlencode('999 123-45-67'))->assertOk()->assertJsonCount(1, 'data');

    // Another organization cannot touch this contact.
    [$stranger] = widgetOwner();
    $this->actingAs($stranger)->patchJson('/api/v1/conversations/'.$conversation->id.'/contact', ['name' => 'Чужой'])->assertNotFound();
    expect(Contact::withoutGlobalScopes()->findOrFail($contact->id)->name)->toBe('Иван Петров');
});

it('stores a visitor car card and rejects unsafe card links', function () {
    Queue::fake();
    [$owner, $site] = widgetOwner();
    [, $base] = widgetPublished($this, $owner, $site, ['contact_form' => ['when' => 'never']]);
    $token = $this->postJson($base.'/sessions', [], ['Origin' => $site->origin])->assertCreated()->json('data.credential');
    $headers = ['Authorization' => 'Bearer '.$token, 'Origin' => $site->origin];
    $card = ['name' => 'Kia K5, 2021', 'price' => '2 450 000 ₽', 'image' => 'https://cdn.example/k5.jpg', 'url' => 'https://widget.example/cars/k5'];
    $id = (string) Str::uuid();
    $this->postJson($base.'/messages', ['client_message_id' => $id, 'card' => $card], $headers)
        ->assertCreated()
        ->assertJsonPath('data.card.name', 'Kia K5, 2021')
        ->assertJsonPath('data.card.price', '2 450 000 ₽')
        ->assertJsonPath('data.card.image', 'https://cdn.example/k5.jpg')
        ->assertJsonPath('data.card.url', 'https://widget.example/cars/k5')
        ->assertJsonPath('data.body', "Kia K5, 2021\n2 450 000 ₽");
    $this->postJson($base.'/messages', ['client_message_id' => $id, 'card' => $card], $headers)->assertOk();
    $this->postJson($base.'/messages', ['client_message_id' => $id, 'card' => [...$card, 'price' => '1 ₽']], $headers)->assertStatus(409);
    $this->postJson($base.'/messages', ['client_message_id' => (string) Str::uuid(), 'body' => 'Здравствуйте, интересует этот автомобиль.', 'card' => $card], $headers)
        ->assertCreated()
        ->assertJsonPath('data.body', 'Здравствуйте, интересует этот автомобиль.')
        ->assertJsonPath('data.card.name', 'Kia K5, 2021');
    $this->getJson($base.'/messages', $headers)->assertOk()->assertJsonPath('data.0.card.name', 'Kia K5, 2021');
    $this->postJson($base.'/messages', ['client_message_id' => (string) Str::uuid(), 'card' => ['name' => 'X', 'image' => 'javascript:alert(1)']], $headers)->assertUnprocessable();
    $this->postJson($base.'/messages', ['client_message_id' => (string) Str::uuid(), 'card' => ['image' => 'https://cdn.example/k5.jpg']], $headers)->assertUnprocessable();
    $conversation = Conversation::withoutGlobalScopes()->firstOrFail();
    $this->actingAs($owner)->getJson('/api/v1/conversations/'.$conversation->id.'/messages')->assertOk()->assertJsonPath('data.0.card.name', 'Kia K5, 2021')->assertJsonPath('data.0.card.url', 'https://widget.example/cars/k5');
    $this->postJson('/api/v1/conversations/'.$conversation->id.'/messages', ['body' => 'Ответ', 'client_message_id' => (string) Str::uuid(), 'card' => $card])->assertUnprocessable();
});

it('keeps requiring identity before the first message when the widget asks for contacts', function () {
    [$owner, $site] = widgetOwner();
    [, $base] = widgetPublished($this, $owner, $site, ['contact_form' => ['when' => 'during']]);
    $token = $this->postJson($base.'/sessions', [], ['Origin' => $site->origin])->assertCreated()->json('data.credential');
    $headers = ['Authorization' => 'Bearer '.$token, 'Origin' => $site->origin];
    $this->postJson($base.'/messages', ['body' => 'Без формы', 'client_message_id' => (string) Str::uuid()], $headers)->assertForbidden()->assertJsonPath('error.code', 'identity_required');
    expect(Contact::withoutGlobalScopes()->count())->toBe(0);
});

it('opens a new dialog in the same browser session after the previous one is closed and keeps the earlier dialog as history', function () {
    [$owner, $site] = widgetOwner();
    [, $base] = widgetPublished($this, $owner, $site);
    $token = $this->postJson($base.'/sessions', [], ['Origin' => $site->origin])->assertCreated()->json('data.credential');
    $headers = ['Authorization' => 'Bearer '.$token, 'Origin' => $site->origin];
    $first = $this->postJson($base.'/messages', ['body' => 'Первый вопрос', 'client_message_id' => (string) Str::uuid()], $headers)->assertCreated()->json('data');
    $this->postJson($base.'/delivered', ['last_delivered_sequence' => 1], $headers)->assertOk();
    $this->getJson($base.'/conversations/previous', $headers)->assertOk()->assertJsonCount(0, 'data');

    $one = Conversation::withoutGlobalScopes()->firstOrFail();
    $this->actingAs($owner);
    $this->postJson('/api/v1/conversations/'.$one->id.'/accept', ['version' => $one->version])->assertOk();
    $this->postJson('/api/v1/conversations/'.$one->id.'/messages', ['body' => 'Ответ оператора', 'client_message_id' => (string) Str::uuid()])->assertCreated();
    $this->postJson('/api/v1/conversations/'.$one->id.'/transition', ['version' => $one->fresh()->version, 'status' => 'closed'])->assertOk();
    $this->getJson($base.'/conversations/current', $headers)->assertOk()->assertJsonPath('data.status', 'closed');

    $retry = (string) Str::uuid();
    $second = $this->postJson($base.'/messages', ['body' => 'Новый вопрос', 'client_message_id' => $retry], $headers)->assertCreated()->json('data');
    expect($second['sequence'])->toBe(1);
    $this->postJson($base.'/messages', ['body' => 'Новый вопрос', 'client_message_id' => $retry], $headers)->assertOk()->assertJsonPath('data.id', $second['id']);
    $this->postJson($base.'/messages', ['body' => 'Другой текст', 'client_message_id' => $retry], $headers)->assertStatus(409);
    expect(Conversation::withoutGlobalScopes()->count())->toBe(2);
    $two = Conversation::withoutGlobalScopes()->orderByDesc('id')->firstOrFail();
    expect($two->contact_id)->toBe($one->contact_id)->and($two->status)->toBe('pending')->and($two->visitor_session_id)->toBe($one->visitor_session_id);

    $this->getJson($base.'/conversations/current', $headers)->assertOk()->assertJsonPath('data.id', $two->public_id)->assertJsonPath('data.status', 'pending');
    $messages = $this->getJson($base.'/messages', $headers)->assertOk()->assertJsonPath('meta.conversation_id', $two->public_id)->json('data');
    expect($messages)->toHaveCount(1)->and($messages[0]['body'])->toBe('Новый вопрос');
    $history = $this->getJson($base.'/conversations/previous', $headers)->assertOk()->json('data');
    expect(array_column($history, 'body'))->toBe(['Первый вопрос', 'Ответ оператора'])->and(array_unique(array_column($history, 'dialog')))->toBe([$one->public_id]);

    // Read markers belong to the new dialog: the old read position does not mark its messages as read.
    $this->postJson($base.'/read', ['last_read_sequence' => 1], $headers)->assertOk()->assertJsonPath('data.last_read_sequence', 1);
    expect((int) $two->fresh()->visitor_last_read_sequence)->toBe(1)->and((int) $one->fresh()->visitor_last_read_sequence)->toBe(0);
});

it('closes accepted dialogs without messages after the configured time and leaves queued or recent ones alone', function () {
    [$owner, $site] = widgetOwner();
    [, $base] = widgetPublished($this, $owner, $site);
    $start = function () use ($base, $site) {
        $token = $this->postJson($base.'/sessions', [], ['Origin' => $site->origin])->json('data.credential');
        $this->postJson($base.'/messages', ['body' => 'Вопрос', 'client_message_id' => (string) Str::uuid()], ['Authorization' => 'Bearer '.$token, 'Origin' => $site->origin])->assertCreated();

        return Conversation::withoutGlobalScopes()->orderByDesc('id')->firstOrFail();
    };
    $idle = $start();
    $recent = $start();
    $queued = $start();
    $this->actingAs($owner);
    foreach ([$idle, $recent] as $conversation) {
        $this->postJson('/api/v1/conversations/'.$conversation->id.'/accept', ['version' => $conversation->version])->assertOk();
    }
    Conversation::withoutGlobalScopes()->whereIn('id', [$idle->id, $queued->id])->update(['last_message_at' => now()->subHours(30)]);
    Conversation::withoutGlobalScopes()->whereKey($recent->id)->update(['last_message_at' => now()->subHours(3)]);

    $this->artisan('aidesk:close-idle')->assertSuccessful();
    expect(Conversation::withoutGlobalScopes()->find($idle->id)->status)->toBe('closed')->and(Conversation::withoutGlobalScopes()->find($recent->id)->status)->toBe('open')->and(Conversation::withoutGlobalScopes()->find($queued->id)->status)->toBe('pending');
    $activity = $this->getJson('/api/v1/conversations/'.$idle->id.'/activities')->assertOk()->json('data.0');
    expect($activity['actor'])->toBe(['id' => null, 'name' => 'Система'])->and($activity['reason'])->toContain('24');
    expect(ChatEvent::withoutGlobalScopes()->where('conversation_id', $idle->id)->where('event_type', 'conversation.status_changed')->count())->toBe(1);

    // A channel with the option set to zero never closes dialogs by itself.
    [$other, $otherSite] = widgetOwner();
    [, $offBase] = widgetPublished($this, $other, $otherSite, ['options' => ['auto_close_hours' => 0]]);
    $token = $this->postJson($offBase.'/sessions', [], ['Origin' => $otherSite->origin])->json('data.credential');
    $this->postJson($offBase.'/messages', ['body' => 'Вопрос', 'client_message_id' => (string) Str::uuid()], ['Authorization' => 'Bearer '.$token, 'Origin' => $otherSite->origin])->assertCreated();
    $kept = Conversation::withoutGlobalScopes()->orderByDesc('id')->firstOrFail();
    $this->actingAs($other)->postJson('/api/v1/conversations/'.$kept->id.'/accept', ['version' => $kept->version])->assertOk();
    Conversation::withoutGlobalScopes()->whereKey($kept->id)->update(['last_message_at' => now()->subDays(10)]);
    $this->artisan('aidesk:close-idle')->assertSuccessful();
    expect(Conversation::withoutGlobalScopes()->find($kept->id)->status)->toBe('open');
});

it('pins personally, invites a colleague with access, lets them leave and blacklists a spamming browser', function () {
    [$owner, $site] = widgetOwner();
    [, $base] = widgetPublished($this, $owner, $site);
    $tenant = app(TenantContext::class);
    $tenant->set($owner->organization_id);
    $colleague = User::factory()->create(['organization_id' => $owner->organization_id, 'role' => Role::Operator]);
    $outsider = User::factory()->create(['organization_id' => $owner->organization_id, 'role' => Role::Operator]);
    $tenant->clear();

    $visitorKey = 'visitor-key-'.Str::random(20);
    $token = $this->postJson($base.'/sessions', ['visitor_key' => $visitorKey], ['Origin' => $site->origin])->assertCreated()->json('data.credential');
    $headers = ['Authorization' => 'Bearer '.$token, 'Origin' => $site->origin];
    $this->postJson($base.'/messages', ['body' => 'Купите рассылку', 'client_message_id' => (string) Str::uuid()], $headers)->assertCreated();
    $conversation = Conversation::withoutGlobalScopes()->firstOrFail();

    $this->actingAs($owner);
    $this->getJson('/api/v1/team')->assertOk()->assertJsonCount(3, 'data')->assertJsonPath('data.0.status', 'offline');
    $this->putJson('/api/v1/conversations/'.$conversation->id.'/pin')->assertOk()->assertJsonPath('data.pinned', true);
    $list = $this->getJson('/api/v1/conversations?view=all')->assertOk()->json('data');
    expect($list[0]['pinned'])->toBeTrue();
    $this->actingAs($colleague)->getJson('/api/v1/conversations/'.$conversation->id)->assertOk()->assertJsonPath('data.pinned', false);
    $this->actingAs($owner)->deleteJson('/api/v1/conversations/'.$conversation->id.'/pin')->assertOk()->assertJsonPath('data.pinned', false);

    // A department-restricted colleague sees nothing until invited.
    $tenant->set($owner->organization_id);
    $department = Department::create(['name' => 'Сервис']);
    $tenant->clear();
    Conversation::withoutGlobalScopes()->whereKey($conversation->id)->update(['department_id' => $department->id]);
    $this->actingAs($outsider)->getJson('/api/v1/conversations/'.$conversation->id)->assertForbidden();
    $this->actingAs($owner)->postJson('/api/v1/conversations/'.$conversation->id.'/invite', ['user_id' => $outsider->id, 'message' => 'Нужна ваша помощь'])->assertOk()->assertJsonPath('data.participants.0.id', $outsider->id);
    $this->postJson('/api/v1/conversations/'.$conversation->id.'/invite', ['user_id' => $outsider->id])->assertUnprocessable();
    $this->actingAs($outsider)->getJson('/api/v1/conversations/'.$conversation->id)->assertOk()->assertJsonPath('data.permissions.reply', true)->assertJsonPath('data.permissions.leave', true);
    expect(collect($this->getJson('/api/v1/conversations?view=all')->json('data'))->pluck('id')->all())->toContain($conversation->id);
    $this->getJson('/api/v1/conversations/'.$conversation->id.'/activities')->assertOk()->assertJsonPath('data.0.type', 'invite')->assertJsonPath('data.0.reason', 'Нужна ваша помощь');
    $this->postJson('/api/v1/conversations/'.$conversation->id.'/leave')->assertOk();
    $this->getJson('/api/v1/conversations/'.$conversation->id)->assertForbidden();
    $this->postJson('/api/v1/conversations/'.$conversation->id.'/leave')->assertForbidden();

    // Transfer to an employee without handing over the assignment queues the dialog and gives them access.
    $this->actingAs($owner)->postJson('/api/v1/conversations/'.$conversation->id.'/assign', ['version' => $conversation->fresh()->version, 'assigned_user_id' => $colleague->id, 'department_id' => null, 'responsible' => false])->assertOk()->assertJsonPath('data.status', 'pending')->assertJsonPath('data.assigned_user_id', null);
    $this->actingAs($colleague)->getJson('/api/v1/conversations/'.$conversation->id)->assertOk();

    $this->actingAs($owner)->postJson('/api/v1/conversations/'.$conversation->id.'/spam', ['spam' => true])->assertOk()->assertJsonPath('data.status', 'closed');
    $this->getJson($base.'/messages', $headers)->assertForbidden()->assertJsonPath('error.code', 'blocked');
    $this->postJson($base.'/messages', ['body' => 'Ещё', 'client_message_id' => (string) Str::uuid()], $headers)->assertForbidden();
    expect(VisitorSession::withoutGlobalScopes()->firstOrFail()->blocked_at)->not->toBeNull();
});

it('rate limits visitor traffic per browser session and per address so scripts cannot flood the chat', function () {
    config(['chat.limits' => array_merge(config('chat.limits'), [
        'sessions_per_minute' => 3, 'messages_per_minute' => 2, 'messages_per_ip_minute' => 3,
        'reads_per_minute' => 3, 'receipts_per_minute' => 2,
    ])]);
    [$owner, $site] = widgetOwner();
    [, $base] = widgetPublished($this, $owner, $site);
    $origin = ['Origin' => $site->origin];
    $open = fn () => ['Authorization' => 'Bearer '.$this->postJson($base.'/sessions', [], $origin)->assertCreated()->json('data.credential')] + $origin;
    $send = fn (array $headers) => $this->postJson($base.'/messages', ['body' => 'Привет', 'client_message_id' => (string) Str::uuid()], $headers);

    // One browser: two messages a minute, the third is refused with a retry hint.
    $first = $open();
    $send($first)->assertCreated();
    $send($first)->assertCreated();
    $send($first)->assertStatus(429)->assertHeader('Retry-After');
    // The address-wide ceiling also stops a script that rotates sessions (three sessions a minute, the fourth is refused).
    $second = $open();
    $send($second)->assertCreated();
    $open();
    $this->postJson($base.'/sessions', [], $origin)->assertStatus(429)->assertHeader('Retry-After');
    $send($second)->assertStatus(429);

    // Reads and receipts are capped as well, so polling cannot be used to hammer the database.
    foreach (range(1, 3) as $ignored) {
        $this->getJson($base.'/messages', $first)->assertOk();
    }
    $this->getJson($base.'/messages', $first)->assertStatus(429)->assertHeader('Retry-After');
    foreach (range(1, 2) as $ignored) {
        $this->postJson($base.'/read', ['sequence' => 1], $first)->assertStatus(422);
    }
    $this->postJson($base.'/read', ['sequence' => 1], $first)->assertStatus(429);
});
