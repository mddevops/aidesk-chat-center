<?php

namespace App\Widgets;

use App\Models\Widget;
use App\Models\WidgetVersion;
use App\Tenancy\TenantContext;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

/**
 * Settings of one website channel. The same JSON is stored in the editable draft and in immutable published versions.
 * Server-only groups (notifications, operators, captcha secret) never reach the public configuration.
 */
class WidgetConfiguration
{
    public const POSITIONS = ['bottom_left', 'bottom_center', 'bottom_right', 'side_bottom_right', 'side_center_right', 'side_bottom_left', 'side_center_left'];

    public const HOVER_ANIMATIONS = ['none', 'dialog', 'shadow', 'scale', 'fade'];

    public const IDLE_ANIMATIONS = ['none', 'waves', 'pulse', 'scale', 'wobble', 'shake', 'jelly', 'spin', 'bounce'];

    public const RECT_IDLE_ANIMATIONS = ['none', 'scale', 'pulse', 'shake'];

    public const DIALOG_ANIMATIONS = ['none', 'fade', 'slide_up', 'slide_down', 'slide_side', 'zoom', 'bounce'];

    public const FONTS = ['Helvetica', 'Arial', 'Georgia', 'Trebuchet MS', 'Verdana', 'Tahoma'];

    public const CONDITIONS = [
        'once' => [], 'operators_online' => ['eq'], 'hour' => ['eq', 'gt', 'lt'], 'weekday' => ['eq', 'gt', 'lt'],
        'page_title' => ['contains', 'not_contains', 'eq'], 'page_url' => ['contains', 'not_contains', 'eq'],
        'pages_viewed' => ['eq', 'gt', 'lt'], 'time_on_page' => ['gt', 'lt'], 'time_on_site' => ['gt', 'lt'],
        'since_close' => ['gt', 'lt'], 'since_first_message' => ['gt', 'lt'], 'since_last_invite' => ['gt', 'lt'],
        'visits' => ['eq', 'gt', 'lt'], 'scroll' => ['gt', 'lt'], 'mouse_top' => [], 'ab_group' => ['eq'],
    ];

    public const ACTIONS = ['invite_message', 'offline_invite', 'hide_label', 'system_message'];

    /** Launcher icons offered in the design editor; the SVG markup lives in resources/js/widgets/theme.ts. */
    public const ICONS = ['chat', 'bubble', 'dots', 'square', 'double', 'headset', 'plane', 'heart', 'sparkles', 'smile'];

    public static function defaults(): array
    {
        return [
            'department_ids' => [],
            'name' => 'Чат для сайта',
            'options' => ['language' => 'ru', 'sounds' => true, 'hide_when_offline' => false, 'deferred_load' => false, 'track_visitors' => false, 'show_agent' => true, 'auto_close_hours' => 24],
            'rating' => [
                'enabled' => true, 'scale' => 2, 'logic' => 'messages', 'after_messages' => 5,
                'text_before' => 'Насколько вы удовлетворены ответами оператора?',
                'text_positive' => 'Рады, что вам понравилось',
                'text_negative' => 'Мы стремимся делать лучший сервис для вас. Нам есть над чем работать.',
            ],
            'operators' => ['user_ids' => []],
            'buttons' => ['enabled' => true, 'items' => ['Здравствуйте!', 'Мне нужна помощь', 'Вы можете мне помочь?']],
            'notifications' => ['log_emails' => [], 'offline_emails' => [], 'timezone' => 'Europe/Moscow', 'send_logs' => false, 'min_online' => 0, 'offline_plain' => false],
            'design' => [
                'desktop' => ['shape' => 'rect', 'position' => 'bottom_right', 'round_offset' => 'default', 'animation' => ['hover' => 'dialog', 'idle' => 'none', 'rect_idle' => 'none', 'interval_seconds' => 0, 'dialog_animation' => 'zoom', 'dialog_ms' => 300]],
                'mobile' => ['shape' => 'round', 'position' => 'right', 'round_offset' => 'default', 'use_desktop_color' => true, 'color' => '#2f324a', 'animation' => ['idle' => 'none', 'interval_seconds' => 0, 'dialog_animation' => 'slide_up', 'dialog_ms' => 300]],
                'font' => ['family' => 'Arial', 'size' => 15, 'weight' => 'normal', 'theme' => 'light'],
                'color' => ['mode' => 'gradient', 'from' => '#2f324a', 'to' => '#424867'],
                'client_message' => '#18c139',
                'pattern' => 'none',
                'icon' => 'chat',
                'texts' => [
                    'online_title' => 'Напишите нам, мы онлайн!', 'offline_title' => 'Отправьте нам сообщение',
                    'offline_message' => "Здравствуйте.\nУ вас возникли вопросы? Мы с удовольствием ответим!",
                    'header_title' => 'Напишите ваше сообщение', 'header_subtitle' => 'Операторы онлайн!', 'agent_title' => 'Консультант',
                    'greeting' => 'Здравствуйте! Чем мы можем вам помочь?',
                    'car_hello' => 'Здравствуйте, интересует этот автомобиль.',
                ],
            ],
            'auto_actions' => ['rules' => self::defaultRules()],
            'contact_form' => ['when' => 'never', 'fields' => [
                ['key' => 'name', 'label' => 'Ваше имя', 'enabled' => true, 'required' => true],
                ['key' => 'phone', 'label' => 'Ваш телефон', 'enabled' => true, 'required' => true],
                ['key' => 'email', 'label' => 'Ваш e-mail', 'enabled' => false, 'required' => false],
            ]],
            // Checkboxes under the contact form. Text may hold links written as [words](https://address); (standard) is the company page generated by the service.
            'consents' => [
                'enabled' => true,
                'items' => [['id' => 'personal', 'required' => true, 'text' => 'Я даю [согласие](standard) на обработку персональных данных']],
                'personal' => ['company' => '', 'address' => ''],
            ],
            'captcha' => ['enabled' => false, 'site_key' => '', 'threshold' => 0.5, 'secret_enc' => null],
        ];
    }

    public static function defaultRules(): array
    {
        return [
            ['id' => 'invite', 'name' => 'Активное приглашение в диалог', 'enabled' => true, 'match' => 'all', 'conditions' => [
                ['type' => 'operators_online', 'op' => 'eq', 'value' => 'yes'], ['type' => 'time_on_page', 'op' => 'gt', 'value' => 10],
                ['type' => 'since_close', 'op' => 'gt', 'value' => 120], ['type' => 'since_last_invite', 'op' => 'gt', 'value' => 60],
            ], 'action' => ['type' => 'invite_message', 'title' => '', 'text' => 'Здравствуйте! Я могу вам чем-то помочь?']],
            ['id' => 'offline', 'name' => 'Сбор контактов в режиме офлайн', 'enabled' => true, 'match' => 'all', 'conditions' => [
                ['type' => 'operators_online', 'op' => 'eq', 'value' => 'no'], ['type' => 'time_on_page', 'op' => 'gt', 'value' => 10],
                ['type' => 'since_close', 'op' => 'gt', 'value' => 120], ['type' => 'since_last_invite', 'op' => 'gt', 'value' => 60],
            ], 'action' => ['type' => 'offline_invite', 'title' => 'Отправьте нам сообщение', 'text' => "Здравствуйте.\nУ вас возникли вопросы? Мы с удовольствием ответим"]],
            ['id' => 'hold', 'name' => 'Удерживающая фраза', 'enabled' => true, 'match' => 'all', 'conditions' => [
                ['type' => 'operators_online', 'op' => 'eq', 'value' => 'yes'], ['type' => 'since_first_message', 'op' => 'gt', 'value' => 60],
            ], 'action' => ['type' => 'system_message', 'title' => '', 'text' => 'Пожалуйста, подождите. Сейчас операторы заняты, но скоро кто-нибудь освободится и ответит вам!']],
        ];
    }

    /** Upgrades stored (possibly legacy) JSON and fills every missing key with defaults. Does not validate. */
    public static function normalize(array $stored): array
    {
        $stored = self::upgradeLegacy($stored);
        $result = self::merge(self::defaults(), $stored);
        $result['department_ids'] = array_values(array_map('intval', $result['department_ids']));

        return $result;
    }

    private static function upgradeLegacy(array $stored): array
    {
        if (isset($stored['buttons']) && is_array($stored['buttons']) && array_is_list($stored['buttons'])) {
            $items = array_slice(array_values(array_filter(array_map(fn ($text) => is_string($text) ? mb_substr(trim($text), 0, 31) : '', $stored['buttons']))), 0, 3);
            $stored['buttons'] = ['enabled' => $items !== [], 'items' => $items];
        }
        if (isset($stored['greeting']) && is_string($stored['greeting'])) {
            $stored['design']['texts']['greeting'] = mb_substr($stored['greeting'], 0, 300);
        }
        if (isset($stored['offline_message']) && is_string($stored['offline_message'])) {
            $stored['design']['texts']['offline_message'] = mb_substr($stored['offline_message'], 0, 300);
        }
        if (isset($stored['color']) && is_string($stored['color']) && preg_match('/^#[0-9a-fA-F]{6}$/', $stored['color'])) {
            $stored['design']['color'] = ['mode' => 'solid', 'from' => strtolower($stored['color']), 'to' => strtolower($stored['color'])];
        }
        if (! empty($stored['privacy_url']) && is_string($stored['privacy_url'])) {
            $stored['consents']['personal'] = ['type' => 'custom', 'company' => '', 'address' => '', 'url' => $stored['privacy_url']];
        }
        if (! isset($stored['consents']['items']) && isset($stored['consents']) && is_array($stored['consents'])) {
            // Earlier versions had one personal-data consent and an optional mailing consent.
            $legacy = $stored['consents'];
            $target = fn ($url) => is_string($url) && $url !== '' ? str_replace(['(', ')', ' '], ['%28', '%29', '%20'], $url) : null;
            $personal = is_array($legacy['personal'] ?? null) ? $legacy['personal'] : [];
            $link = ($personal['type'] ?? 'standard') === 'custom' ? ($target($personal['url'] ?? null) ?? 'standard') : 'standard';
            $items = [['id' => 'personal', 'required' => true, 'text' => "Я даю [согласие]($link) на обработку персональных данных"]];
            $mailing = is_array($legacy['mailing'] ?? null) ? $legacy['mailing'] : [];
            if (! empty($mailing['enabled']) && $target($mailing['url'] ?? null)) {
                $items[] = ['id' => 'mailing', 'required' => false, 'text' => 'Я даю [согласие]('.$target($mailing['url']).') на получение рекламных и информационных рассылок'];
            }
            $stored['consents']['items'] = $items;
        }

        return $stored;
    }

    private static function merge(array $defaults, array $stored): array
    {
        $result = [];
        foreach ($defaults as $key => $default) {
            if (! array_key_exists($key, $stored)) {
                $result[$key] = $default;
            } elseif (is_array($default) && $default !== [] && ! array_is_list($default) && is_array($stored[$key])) {
                $result[$key] = self::merge($default, $stored[$key]);
            } else {
                $result[$key] = $stored[$key];
            }
        }

        return $result;
    }

    public static function validate(array $input, ?array $existing = null, bool $publishing = false): array
    {
        $plainSecret = is_array($input['captcha'] ?? null) && is_string($input['captcha']['secret_key'] ?? null) ? $input['captcha']['secret_key'] : null;
        $input = self::normalize($input);
        $input['captcha']['secret_enc'] = null;
        $input['captcha']['secret_key'] = $plainSecret;
        if (! filter_var($input['captcha']['enabled'], FILTER_VALIDATE_BOOLEAN)) {
            // Disabled CAPTCHA must never block saving: browsers may autofill these fields with an e-mail or password.
            foreach (['site_key', 'secret_key'] as $field) {
                if (! is_string($input['captcha'][$field] ?? null) || ! preg_match('/^[A-Za-z0-9_-]*$/', $input['captcha'][$field])) {
                    $input['captcha'][$field] = '';
                }
            }
        }
        $tenant = app(TenantContext::class)->id();
        $hex = ['required', 'regex:/^#[0-9a-fA-F]{6}$/'];
        $result = Validator::make($input, [
            'department_ids' => ['array', 'max:30'],
            'department_ids.*' => ['integer', 'distinct', Rule::exists('departments', 'id')->where('organization_id', $tenant)],
            'name' => ['required', 'string', 'max:100'],
            'options.language' => ['required', Rule::in(['ru'])],
            'options.sounds' => ['required', 'boolean'], 'options.hide_when_offline' => ['required', 'boolean'], 'options.deferred_load' => ['required', 'boolean'], 'options.track_visitors' => ['sometimes', 'boolean'], 'options.show_agent' => ['sometimes', 'boolean'], 'options.auto_close_hours' => ['sometimes', 'integer', 'between:0,720'],
            'rating.enabled' => ['required', 'boolean'], 'rating.scale' => ['required', Rule::in([2, 3, 5])],
            'rating.logic' => ['required', Rule::in(['messages', 'resolved'])], 'rating.after_messages' => ['required', 'integer', 'between:1,100'],
            'rating.text_before' => ['required', 'string', 'max:160'], 'rating.text_positive' => ['required', 'string', 'max:160'], 'rating.text_negative' => ['required', 'string', 'max:160'],
            'operators.user_ids' => ['array', 'max:200'],
            'operators.user_ids.*' => ['integer', 'distinct', Rule::exists('users', 'id')->where('organization_id', $tenant)->where('is_active', true)->whereIn('role', ['owner', 'admin', 'supervisor', 'operator'])],
            'buttons.enabled' => ['required', 'boolean'], 'buttons.items' => ['present', 'array', 'max:3'], 'buttons.items.*' => ['required', 'string', 'max:31'],
            'notifications.log_emails' => ['array', 'max:5'], 'notifications.log_emails.*' => ['email:rfc', 'max:254', 'distinct:ignore_case'],
            'notifications.offline_emails' => ['array', 'max:5'], 'notifications.offline_emails.*' => ['email:rfc', 'max:254', 'distinct:ignore_case'],
            'notifications.timezone' => ['required', 'timezone:all'], 'notifications.send_logs' => ['required', 'boolean'],
            'notifications.min_online' => ['required', 'integer', 'between:0,50'], 'notifications.offline_plain' => ['required', 'boolean'],
            'design.desktop.shape' => ['required', Rule::in(['rect', 'round'])], 'design.desktop.position' => ['required', Rule::in(self::POSITIONS)],
            'design.desktop.round_offset' => ['required', Rule::in(['default', 'small', 'large'])],
            'design.mobile.shape' => ['required', Rule::in(['rect', 'round'])], 'design.mobile.position' => ['required', Rule::in(['left', 'right'])],
            'design.mobile.round_offset' => ['required', Rule::in(['default', 'small', 'large'])],
            'design.mobile.use_desktop_color' => ['required', 'boolean'], 'design.mobile.color' => $hex,
            'design.desktop.animation.hover' => ['required', Rule::in(self::HOVER_ANIMATIONS)], 'design.desktop.animation.idle' => ['required', Rule::in(self::IDLE_ANIMATIONS)],
            'design.desktop.animation.rect_idle' => ['required', Rule::in(self::RECT_IDLE_ANIMATIONS)], 'design.desktop.animation.interval_seconds' => ['required', 'integer', 'between:0,60'],
            'design.desktop.animation.dialog_animation' => ['required', Rule::in(self::DIALOG_ANIMATIONS)], 'design.desktop.animation.dialog_ms' => ['required', 'integer', 'between:100,2000'],
            'design.mobile.animation.idle' => ['required', Rule::in(self::IDLE_ANIMATIONS)], 'design.mobile.animation.interval_seconds' => ['required', 'integer', 'between:0,60'],
            'design.mobile.animation.dialog_animation' => ['required', Rule::in(array_diff(self::DIALOG_ANIMATIONS, ['bounce']))], 'design.mobile.animation.dialog_ms' => ['required', 'integer', 'between:100,2000'],
            'design.icon' => ['required', Rule::in(self::ICONS)],
            'design.font.family' => ['required', Rule::in(self::FONTS)], 'design.font.size' => ['required', 'integer', 'between:11,16'],
            'design.font.weight' => ['required', Rule::in(['normal', 'bold', 'italic', 'bold_italic'])], 'design.font.theme' => ['required', Rule::in(['auto', 'light', 'dark'])],
            'design.color.mode' => ['required', Rule::in(['solid', 'gradient'])], 'design.color.from' => $hex, 'design.color.to' => $hex,
            'design.client_message' => $hex, 'design.pattern' => ['required', Rule::in(['none', ...array_map(fn ($i) => 'p'.$i, range(1, 20))])],
            'design.texts.online_title' => ['required', 'string', 'max:60'], 'design.texts.offline_title' => ['required', 'string', 'max:60'],
            'design.texts.offline_message' => ['required', 'string', 'max:300'], 'design.texts.header_title' => ['required', 'string', 'max:60'],
            'design.texts.header_subtitle' => ['required', 'string', 'max:60'], 'design.texts.agent_title' => ['sometimes', 'required', 'string', 'max:40'], 'design.texts.greeting' => ['required', 'string', 'max:300'],
            'design.texts.car_hello' => ['sometimes', 'nullable', 'string', 'max:300'],
            'auto_actions.rules' => ['present', 'array', 'max:20'],
            'auto_actions.rules.*.id' => ['required', 'string', 'regex:/^[a-z0-9_-]{1,40}$/i', 'distinct'],
            'auto_actions.rules.*.name' => ['required', 'string', 'max:100'], 'auto_actions.rules.*.enabled' => ['required', 'boolean'],
            'auto_actions.rules.*.match' => ['required', Rule::in(['all', 'any'])],
            'auto_actions.rules.*.conditions' => ['present', 'array', 'max:12'],
            'auto_actions.rules.*.conditions.*.type' => ['required', Rule::in(array_keys(self::CONDITIONS))],
            'auto_actions.rules.*.action.type' => ['required', Rule::in(self::ACTIONS)],
            'auto_actions.rules.*.action.title' => ['nullable', 'string', 'max:60'], 'auto_actions.rules.*.action.text' => ['nullable', 'string', 'max:500'],
            'contact_form.when' => ['required', Rule::in(['never', 'before', 'during'])],
            'contact_form.fields' => ['required', 'array', 'size:3'], 'contact_form.fields.*.key' => ['required', Rule::in(['name', 'phone', 'email']), 'distinct'],
            'contact_form.fields.*.label' => ['required', 'string', 'max:60'], 'contact_form.fields.*.enabled' => ['required', 'boolean'], 'contact_form.fields.*.required' => ['required', 'boolean'],
            'consents.enabled' => ['required', 'boolean'], 'consents.items' => ['present', 'array', 'max:'.self::MAX_CONSENTS],
            'consents.items.*.id' => ['required', 'string', 'regex:/^[a-z0-9_-]{1,40}$/i', 'distinct'], 'consents.items.*.required' => ['required', 'boolean'],
            'consents.items.*.text' => ['required', 'string', 'max:400'],
            'consents.personal.company' => ['nullable', 'string', 'max:200'], 'consents.personal.address' => ['nullable', 'string', 'max:500'],
            'captcha.enabled' => ['required', 'boolean'], 'captcha.site_key' => ['nullable', 'string', 'max:200', 'regex:/^[A-Za-z0-9_-]*$/'],
            'captcha.threshold' => ['required', 'numeric', 'between:0.1,0.9'], 'captcha.secret_key' => ['nullable', 'string', 'max:200', 'regex:/^[A-Za-z0-9_-]*$/'],
        ], [
            'consents.items.*.text.required' => 'Введите текст согласия.', 'consents.items.*.text.max' => 'Текст согласия — не больше 400 символов.',
            'consents.items.max' => 'Можно добавить не больше 5 согласий.',
            'captcha.site_key.regex' => 'Ключ сайта reCAPTCHA может содержать только латинские буквы, цифры, «-» и «_».',
            'captcha.secret_key.regex' => 'Секретный ключ reCAPTCHA может содержать только латинские буквы, цифры, «-» и «_».',
        ])->after(function ($validator) use ($input, $existing, $publishing) {
            self::validateStructure($validator, $input, $existing, $publishing);
        })->validate();

        return self::sanitize($input, self::secret($input, $existing));
    }

    private static function sanitize(array $c, ?string $secret): array
    {
        $bool = fn ($v) => filter_var($v, FILTER_VALIDATE_BOOLEAN);
        $rules = [];
        foreach ($c['auto_actions']['rules'] as $rule) {
            $conditions = [];
            foreach ($rule['conditions'] as $condition) {
                $conditions[] = ['type' => $condition['type'], 'op' => in_array($condition['type'], ['once', 'mouse_top'], true) ? 'eq' : (string) ($condition['op'] ?? 'eq'), 'value' => $condition['value'] ?? null];
            }
            $rules[] = ['id' => (string) $rule['id'], 'name' => trim($rule['name']), 'enabled' => $bool($rule['enabled']), 'match' => $rule['match'], 'conditions' => $conditions,
                'action' => ['type' => $rule['action']['type'], 'title' => trim((string) ($rule['action']['title'] ?? '')), 'text' => trim((string) ($rule['action']['text'] ?? ''))]];
        }
        $color = $c['design']['color'];
        $fields = array_map(fn ($f) => ['key' => $f['key'], 'label' => trim($f['label']), 'enabled' => $bool($f['enabled']), 'required' => $bool($f['required'])], array_values($c['contact_form']['fields']));

        return [
            'department_ids' => array_map('intval', $c['department_ids']),
            'name' => trim($c['name']),
            'options' => ['language' => 'ru', 'sounds' => $bool($c['options']['sounds']), 'hide_when_offline' => $bool($c['options']['hide_when_offline']), 'deferred_load' => $bool($c['options']['deferred_load']), 'track_visitors' => $bool($c['options']['track_visitors'] ?? false), 'show_agent' => $bool($c['options']['show_agent'] ?? true), 'auto_close_hours' => (int) ($c['options']['auto_close_hours'] ?? 24)],
            'rating' => ['enabled' => $bool($c['rating']['enabled']), 'scale' => (int) $c['rating']['scale'], 'logic' => $c['rating']['logic'], 'after_messages' => (int) $c['rating']['after_messages'],
                'text_before' => trim($c['rating']['text_before']), 'text_positive' => trim($c['rating']['text_positive']), 'text_negative' => trim($c['rating']['text_negative'])],
            'operators' => ['user_ids' => array_map('intval', $c['operators']['user_ids'])],
            'buttons' => ['enabled' => $bool($c['buttons']['enabled']), 'items' => array_values(array_map('trim', $c['buttons']['items']))],
            'notifications' => ['log_emails' => array_values(array_map('strtolower', $c['notifications']['log_emails'])), 'offline_emails' => array_values(array_map('strtolower', $c['notifications']['offline_emails'])),
                'timezone' => $c['notifications']['timezone'], 'send_logs' => $bool($c['notifications']['send_logs']), 'min_online' => (int) $c['notifications']['min_online'], 'offline_plain' => $bool($c['notifications']['offline_plain'])],
            'design' => [
                'desktop' => ['shape' => $c['design']['desktop']['shape'], 'position' => $c['design']['desktop']['position'], 'round_offset' => $c['design']['desktop']['round_offset'], 'animation' => self::animation($c['design']['desktop']['animation'], true)],
                'mobile' => ['shape' => $c['design']['mobile']['shape'], 'position' => $c['design']['mobile']['position'], 'round_offset' => $c['design']['mobile']['round_offset'], 'use_desktop_color' => $bool($c['design']['mobile']['use_desktop_color']), 'color' => strtolower($c['design']['mobile']['color']), 'animation' => self::animation($c['design']['mobile']['animation'], false)],
                'font' => ['family' => $c['design']['font']['family'], 'size' => (int) $c['design']['font']['size'], 'weight' => $c['design']['font']['weight'], 'theme' => $c['design']['font']['theme']],
                'color' => ['mode' => $color['mode'], 'from' => strtolower($color['from']), 'to' => strtolower($color['mode'] === 'solid' ? $color['from'] : $color['to'])],
                'client_message' => strtolower($c['design']['client_message']), 'pattern' => $c['design']['pattern'], 'icon' => $c['design']['icon'],
                'texts' => array_map(fn ($value) => trim((string) $value), array_intersect_key(['car_hello' => self::defaults()['design']['texts']['car_hello'], ...$c['design']['texts'], 'car_hello' => $c['design']['texts']['car_hello'] ?? self::defaults()['design']['texts']['car_hello']], array_flip(['online_title', 'offline_title', 'offline_message', 'header_title', 'header_subtitle', 'agent_title', 'greeting', 'car_hello']))),
            ],
            'auto_actions' => ['rules' => $rules],
            'contact_form' => ['when' => $c['contact_form']['when'], 'fields' => $fields],
            'consents' => [
                'enabled' => $bool($c['consents']['enabled']),
                'items' => array_map(fn ($item) => ['id' => $item['id'], 'required' => $bool($item['required']), 'text' => trim($item['text'])], array_values($c['consents']['items'])),
                'personal' => ['company' => trim((string) $c['consents']['personal']['company']), 'address' => trim((string) $c['consents']['personal']['address'])],
            ],
            'captcha' => ['enabled' => $bool($c['captcha']['enabled']), 'site_key' => (string) ($c['captcha']['site_key'] ?? ''), 'threshold' => round((float) $c['captcha']['threshold'], 1), 'secret_enc' => $secret],
        ];
    }

    private static function animation(array $a, bool $desktop): array
    {
        $common = ['idle' => (string) $a['idle'], 'interval_seconds' => (int) $a['interval_seconds'], 'dialog_animation' => (string) $a['dialog_animation'], 'dialog_ms' => (int) $a['dialog_ms']];

        return $desktop ? ['hover' => (string) $a['hover'], 'rect_idle' => (string) $a['rect_idle']] + $common : $common;
    }

    private static function secret(array $input, ?array $existing): ?string
    {
        $plain = trim((string) ($input['captcha']['secret_key'] ?? ''));
        if ($plain !== '') {
            return Crypt::encryptString($plain);
        }

        return $existing['captcha']['secret_enc'] ?? null;
    }

    public const MAX_CONSENTS = 5;

    /**
     * Addresses of the links written in a consent text as [words](address). Only these are ever rendered as links.
     *
     * @return list<string>
     */
    public static function consentLinks(string $text): array
    {
        preg_match_all('/\[[^\[\]]{1,120}\]\(([^()\s]{1,2048})\)/u', $text, $matches);

        return $matches[1];
    }

    private static function validateStructure($validator, array $input, ?array $existing, bool $publishing): void
    {
        foreach ($input['auto_actions']['rules'] ?? [] as $index => $rule) {
            foreach ($rule['conditions'] ?? [] as $position => $condition) {
                $type = $condition['type'] ?? null;
                if (! isset(self::CONDITIONS[$type])) {
                    continue;
                }
                $path = "auto_actions.rules.$index.conditions.$position";
                $operators = self::CONDITIONS[$type];
                if ($operators && ! in_array($condition['op'] ?? null, $operators, true)) {
                    $validator->errors()->add($path.'.op', 'Недопустимое условие сравнения.');
                }
                $value = $condition['value'] ?? null;
                $invalid = match (true) {
                    $type === 'operators_online' => ! in_array($value, ['yes', 'no'], true),
                    $type === 'ab_group' => ! in_array($value, ['A', 'B'], true),
                    $type === 'hour' => ! is_int($value) || $value < 0 || $value > 23,
                    $type === 'weekday' => ! is_int($value) || $value < 1 || $value > 7,
                    $type === 'scroll' => ! is_int($value) || $value < 0 || $value > 100,
                    in_array($type, ['page_title', 'page_url'], true) => ! is_string($value) || $value === '' || mb_strlen($value) > 255,
                    in_array($type, ['once', 'mouse_top'], true) => false,
                    default => ! is_int($value) || $value < 0 || $value > 604800,
                };
                if ($invalid) {
                    $validator->errors()->add($path.'.value', 'Недопустимое значение условия.');
                }
            }
            $action = $rule['action'] ?? [];
            if (in_array($action['type'] ?? null, ['invite_message', 'system_message', 'offline_invite'], true) && trim((string) ($action['text'] ?? '')) === '') {
                $validator->errors()->add("auto_actions.rules.$index.action.text", 'Введите текст действия.');
            }
        }
        $fields = collect($input['contact_form']['fields'] ?? [])->keyBy('key');
        foreach (($input['contact_form']['when'] ?? '') === 'never' ? [] : ['name', 'phone'] as $key) {
            if (! ($fields[$key]['enabled'] ?? false) || ! ($fields[$key]['required'] ?? false)) {
                $validator->errors()->add('contact_form.fields', 'Имя и телефон обязательны: без них сервер не принимает обращение.');
            }
        }
        if (($fields['email']['required'] ?? false) && ! ($fields['email']['enabled'] ?? false)) {
            $validator->errors()->add('contact_form.fields', 'Обязательное поле должно быть включено.');
        }
        if (! empty($input['consents']['enabled']) && empty($input['consents']['items'])) {
            $validator->errors()->add('consents.items', 'Добавьте хотя бы одно согласие или отключите подтверждение.');
        }
        foreach ($input['consents']['items'] ?? [] as $index => $item) {
            foreach (self::consentLinks((string) ($item['text'] ?? '')) as $url) {
                $parts = $url === 'standard' ? null : parse_url($url);
                if ($url !== 'standard' && (! $parts || ($parts['scheme'] ?? '') !== 'https' || empty($parts['host']) || isset($parts['user']) || isset($parts['pass']) || ! filter_var($url, FILTER_VALIDATE_URL))) {
                    $validator->errors()->add("consents.items.$index.text", 'Ссылка должна начинаться с https://. Проверьте адрес: '.mb_substr($url, 0, 60));
                }
            }
        }
        if (! empty($input['captcha']['enabled'])) {
            if (trim((string) ($input['captcha']['site_key'] ?? '')) === '') {
                $validator->errors()->add('captcha.site_key', 'Укажите ключ сайта reCAPTCHA v3.');
            }
            if (self::secret($input, $existing) === null) {
                $validator->errors()->add('captcha.secret_key', 'Укажите секретный ключ reCAPTCHA v3.');
            }
        }
    }

    /** Editor payload: the secret is replaced by a flag. */
    public static function forEditor(array $stored): array
    {
        $configuration = self::normalize($stored);
        $configuration['captcha']['secret_set'] = $configuration['captcha']['secret_enc'] !== null;
        unset($configuration['captcha']['secret_enc']);

        return $configuration;
    }

    /** Public payload: server-only groups, notification recipients and the captcha secret are removed. */
    public static function forVisitor(array $stored): array
    {
        $configuration = self::normalize($stored);
        unset($configuration['notifications'], $configuration['operators'], $configuration['options']['language']);
        $configuration['captcha'] = ['enabled' => $configuration['captcha']['enabled'] && $configuration['captcha']['secret_enc'] !== null, 'site_key' => $configuration['captcha']['site_key']];
        foreach ($configuration['auto_actions']['rules'] as $index => $rule) {
            if (! $rule['enabled']) {
                unset($configuration['auto_actions']['rules'][$index]);
            }
        }
        $configuration['auto_actions']['rules'] = array_values($configuration['auto_actions']['rules']);

        return $configuration;
    }

    /** Published configuration of the channel, or null while nothing is published. */
    public static function published(int $channelId): ?array
    {
        $widget = Widget::where('channel_id', $channelId)->whereNotNull('published_version')->first();

        return $widget ? self::normalize(WidgetVersion::where('widget_id', $widget->id)->where('version', $widget->published_version)->firstOrFail()->configuration) : null;
    }

    public static function captchaSecret(array $stored): ?string
    {
        $encrypted = self::normalize($stored)['captcha']['secret_enc'];
        try {
            return $encrypted ? Crypt::decryptString($encrypted) : null;
        } catch (DecryptException) {
            return null;
        }
    }
}
