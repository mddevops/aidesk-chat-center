<?php

namespace App\Http\Controllers\Chat;

use App\Chat\Actions\NotifyReceipt;
use App\Chat\Actions\SendMessage;
use App\Chat\Actions\StoreAttachment;
use App\Chat\AnonymousContact;
use App\Chat\ChatException;
use App\Chat\ChatPayload;
use App\Chat\MessageData;
use App\Chat\PhoneNumber;
use App\Chat\VisitContext;
use App\Http\Controllers\Controller;
use App\Models\Attachment;
use App\Models\Contact;
use App\Models\Conversation;
use App\Models\ConversationRating;
use App\Models\ConversationRead;
use App\Models\Department;
use App\Models\Message;
use App\Models\Organization;
use App\Models\Visitor;
use App\Models\VisitorSession;
use App\Models\Widget;
use App\Models\WidgetVersion;
use App\Widgets\Captcha;
use App\Widgets\WidgetConfiguration;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class VisitorController extends Controller
{
    public function realtime(Request $request)
    {
        $session = $request->attributes->get('visitor_session');

        return response()->json(['data' => ['channel' => 'organizations.'.$session->organization_id.'.visitors.'.$session->public_id, 'expires_at' => $session->expires_at->toISOString()]]);
    }

    public function session(Request $request)
    {
        $token = bin2hex(random_bytes(32));
        $channel = $request->attributes->get('widget_channel');
        // Optional link to the anonymous presence record of the same browser (never grants access to anything).
        $key = $request->input('visitor_key');
        $visitor = is_string($key) && preg_match('/^[A-Za-z0-9-]{16,64}$/', $key) ? Visitor::where('channel_id', $channel->id)->where('key_hash', hash('sha256', $key))->first() : null;
        if ($visitor?->blocked_at) {
            throw new ChatException('blocked', 'Чат для этого посетителя недоступен.', 403);
        }
        $session = VisitorSession::create(['channel_id' => $channel->id, 'visitor_id' => $visitor?->id, 'token_hash' => hash('sha256', $token), 'expires_at' => now()->addDays(config('chat.visitor_session_days')), ...VisitContext::capture($request)]);

        return response()->json(['data' => ['credential' => $token, 'session_id' => $session->public_id, 'expires_at' => $session->expires_at->toISOString()]], 201);
    }

    public function identify(Request $request)
    {
        // Normalize before validation so malformed phones are reported together with consent errors.
        $phoneError = null;
        try {
            $phone = PhoneNumber::normalize(is_string($request->input('phone')) ? $request->input('phone') : '');
        } catch (ValidationException $error) {
            $phoneError = $error->errors()['phone'][0];
            $phone = '';
        }
        $widget = Widget::where('channel_id', $request->attributes->get('widget_channel')->id)->first();
        $published = $widget && $widget->published_version ? WidgetConfiguration::normalize(WidgetVersion::where('widget_id', $widget->id)->where('version', $widget->published_version)->firstOrFail()->configuration) : null;
        // The published checkboxes decide what must be accepted; without a published widget the single legacy consent applies.
        $consentItems = $published && $published['consents']['enabled'] ? $published['consents']['items'] : [];
        $validator = validator($request->all(), ['name' => ['required', 'string', 'max:150'], 'phone' => ['required', 'string', 'max:50'], 'consent_version' => ['required', Rule::in([config('chat.consent_version')])],
            ...($published ? ['consents_accepted' => ['nullable', 'array', 'max:10'], 'consents_accepted.*' => ['string', 'max:40']] : ['consent' => ['required', 'accepted']])]);
        if ($phoneError) {
            $validator->after(fn ($validator) => $validator->errors()->add('phone', $phoneError));
        }
        $emailField = collect($published['contact_form']['fields'] ?? [])->firstWhere('key', 'email');
        $emailRules = ['nullable', 'string', 'email:rfc', 'max:254'];
        if ($emailField && $emailField['enabled'] && $emailField['required']) {
            $emailRules[0] = 'required';
        }
        $validator->addRules(['department_id' => ['nullable', 'integer'], 'email' => $emailField && $emailField['enabled'] ? $emailRules : ['prohibited'], 'captcha_token' => ['nullable', 'string', 'max:4096']]);
        $data = $validator->validate();
        $data['email'] = isset($data['email']) ? mb_strtolower(trim($data['email'])) : null;
        $acceptedIds = array_values(array_unique($data['consents_accepted'] ?? []));
        $missing = array_diff(array_column(array_filter($consentItems, fn ($item) => $item['required']), 'id'), $acceptedIds);
        if ($missing !== []) {
            throw ValidationException::withMessages(['consents_accepted' => 'Подтвердите обязательные согласия, чтобы продолжить.']);
        }
        // What the visitor actually agreed to is stored as it was worded at that moment.
        $consentSnapshot = array_values(array_map(fn ($item) => ['id' => $item['id'], 'required' => $item['required'], 'text' => $item['text']], array_filter($consentItems, fn ($item) => in_array($item['id'], $acceptedIds, true))));
        if ($published && ! $request->attributes->get('visitor_session')->contact_id && $published['captcha']['enabled'] && ($secret = WidgetConfiguration::captchaSecret($published))) {
            if (! app(Captcha::class)->passes($secret, (string) ($data['captcha_token'] ?? ''), (float) $published['captcha']['threshold'], $request->ip())) {
                throw ValidationException::withMessages(['captcha_token' => 'Не удалось подтвердить, что вы не робот. Обновите страницу и повторите.']);
            }
        }
        if ($published) {
            $configuration = $published;
            $departments = $configuration['department_ids'] ?? [];
            if (($departments || ! empty($data['department_id'])) && ! in_array((int) ($data['department_id'] ?? 0), $departments, true)) {
                throw ValidationException::withMessages(['department_id' => 'Выберите доступный отдел.']);
            }
        } elseif (! empty($data['department_id'])) {
            throw ValidationException::withMessages(['department_id' => 'Выбор отдела недоступен.']);
        }
        if (! empty($data['department_id']) && ! Department::whereKey($data['department_id'])->exists()) {
            throw ValidationException::withMessages(['department_id' => 'Отдел недоступен.']);
        }
        $marketing = in_array('mailing', array_column($consentSnapshot, 'id'), true);
        $consented = ! $published || $consentSnapshot !== [];
        $session = DB::transaction(function () use ($request, $data, $phone, $marketing, $consentSnapshot, $consented) {
            $session = VisitorSession::whereKey($request->attributes->get('visitor_session')->id)->lockForUpdate()->firstOrFail();
            if ($session->revoked_at || $session->expires_at->isPast()) {
                throw new ChatException('invalid_credential', 'Сессия посетителя недействительна.', 401);
            }
            if ($session->contact_id) {
                $contact = Contact::findOrFail($session->contact_id);
                if ($contact->name !== trim($data['name']) || $contact->phone !== $phone || ($contact->email ?? null) !== $data['email'] || $session->consent_version !== $data['consent_version'] || (int) $session->department_id !== (int) ($data['department_id'] ?? 0)) {
                    throw new ChatException('identity_locked', 'Контакт этой сессии уже указан.');
                }
            } else {
                $contact = Contact::create(['name' => trim($data['name']), 'phone' => $phone, 'email' => $data['email']]);
                $session->department_id = $data['department_id'] ?? null;
                $session->contact_id = $contact->id;
                $session->consent_version = $data['consent_version'];
                $session->consented_at = $consented ? now() : null;
                $session->consents = $consentSnapshot ?: null;
                $session->marketing_consent_at = $marketing ? now() : null;
                $session->save();
                $session->visitor?->update(['contact_id' => $contact->id]);
            }

            return $session;
        }, 3);

        return response()->json(['data' => ['identified' => true, 'session_id' => $session->public_id]]);
    }

    private function conversation(Request $request): ?Conversation
    {
        // The newest dialog of this browser session; older closed ones are served by previous().
        return Conversation::where('visitor_session_id', $request->attributes->get('visitor_session')->id)->orderByDesc('id')->first();
    }

    /** Public messages of the closed dialogs that came before the current one, oldest first. */
    public function previous(Request $request)
    {
        $ids = Conversation::where('visitor_session_id', $request->attributes->get('visitor_session')->id)->orderByDesc('id')->pluck('public_id', 'id')->slice(1);
        $messages = $ids->isEmpty() ? collect() : Message::with(['attachments', 'operator:id,name,avatar_seed,avatar_path'])->whereIn('conversation_id', $ids->keys())->where('kind', 'message')->orderByDesc('id')->limit(100)->get()->reverse()->values();

        return response()->json(['data' => $messages->map(fn ($message) => [...ChatPayload::visitorMessage($message), 'dialog' => $ids[$message->conversation_id]])]);
    }

    public function current(Request $request)
    {
        $conversation = $this->conversation($request);
        $data = ChatPayload::visitorConversation($conversation);
        if ($data) {
            $data['rating'] = ConversationRating::where('conversation_id', $conversation->id)->value('score');
        }

        return response()->json(['data' => $data, 'identified' => (bool) $request->attributes->get('visitor_session')->contact_id]);
    }

    public function messages(Request $request)
    {
        $data = $request->validate(['after_sequence' => ['sometimes', 'integer', 'min:0']]);
        $conversation = $this->conversation($request);
        $messages = $conversation ? Message::with(['attachments', 'operator:id,name,avatar_seed,avatar_path'])->where('conversation_id', $conversation->id)->where('kind', 'message')->where('sequence', '>', $data['after_sequence'] ?? 0)->orderBy('sequence')->limit(101)->get() : collect();

        $readHead = $conversation ? (int) ConversationRead::where('conversation_id', $conversation->id)->max('last_read_sequence') : 0;
        $readHead = $conversation ? (int) Message::where('conversation_id', $conversation->id)->where('kind', 'message')->where('sequence', '<=', $readHead)->max('sequence') : 0;
        $hasMore = $messages->count() > 100;
        $messages = $messages->take(100);

        return response()->json(['data' => $messages->map(fn ($message) => [...ChatPayload::visitorMessage($message), 'delivery_status' => $message->sender_type === 'visitor' && $message->sequence <= $readHead ? 'read' : 'stored']), 'meta' => ['conversation_id' => $conversation?->public_id, 'operator_read_sequence' => $readHead, 'last_sequence' => $conversation?->last_public_sequence ?? 0, 'next_after_sequence' => $messages->last()?->sequence ?? (int) ($data['after_sequence'] ?? 0), 'has_more' => $hasMore]]);
    }

    public function send(Request $request, SendMessage $action)
    {
        [$message, $created] = $action->visitor($request->attributes->get('visitor_session'), MessageData::fromRequest($request));

        return response()->json(['data' => ChatPayload::visitorMessage($message)], $created ? 201 : 200);
    }

    public function rate(Request $request)
    {
        $data = $request->validate(['score' => ['required', 'integer', 'min:1', 'max:5'], 'comment' => ['nullable', 'string', 'max:1000']]);
        $visitor = $request->attributes->get('visitor_session');
        $widget = Widget::where('channel_id', $visitor->channel_id)->whereNotNull('published_version')->first();
        $rating = $widget ? WidgetConfiguration::normalize(WidgetVersion::where('widget_id', $widget->id)->where('version', $widget->published_version)->firstOrFail()->configuration)['rating'] : null;
        if (! $rating || ! $rating['enabled']) {
            throw new ChatException('rating_disabled', 'Оценка качества отключена.', 409);
        }
        if ($data['score'] > $rating['scale']) {
            throw ValidationException::withMessages(['score' => 'Недопустимая оценка.']);
        }
        $comment = isset($data['comment']) ? trim($data['comment']) : null;
        [$stored, $created] = DB::transaction(function () use ($visitor, $data, $comment, $rating) {
            $session = VisitorSession::whereKey($visitor->id)->lockForUpdate()->firstOrFail();
            if ($session->revoked_at || $session->expires_at->isPast()) {
                throw new ChatException('invalid_credential', 'Сессия посетителя недействительна.', 401);
            }
            Organization::whereKey($session->organization_id)->lockForUpdate()->firstOrFail();
            $conversation = Conversation::where('visitor_session_id', $session->id)->orderByDesc('id')->lockForUpdate()->first();
            if (! $conversation) {
                throw new ChatException('conversation_required', 'Оценить можно только начатый диалог.', 409);
            }
            $existing = ConversationRating::where('conversation_id', $conversation->id)->first();
            if ($existing) {
                if ($existing->score !== (int) $data['score'] || ($existing->comment ?? null) !== ($comment ?: null)) {
                    throw new ChatException('rating_exists', 'Оценка по этому диалогу уже отправлена.');
                }

                return [$existing, false];
            }
            $public = Message::where('conversation_id', $conversation->id)->where('kind', 'message')->count();
            if ($rating['logic'] === 'resolved' ? $conversation->status !== 'closed' : $public < $rating['after_messages']) {
                throw new ChatException('rating_not_available', 'Оценка пока недоступна.', 409);
            }

            return [ConversationRating::create(['conversation_id' => $conversation->id, 'scale' => $rating['scale'], 'score' => (int) $data['score'], 'comment' => $comment ?: null]), true];
        }, 3);

        return response()->json(['data' => ['score' => $stored->score, 'scale' => $stored->scale]], $created ? 201 : 200);
    }

    public function read(Request $request)
    {
        return $this->acknowledge($request, 'last_read_sequence');
    }

    public function delivered(Request $request)
    {
        return $this->acknowledge($request, 'last_delivered_sequence');
    }

    private function acknowledge(Request $request, string $key)
    {
        $data = $request->validate([$key => ['required', 'integer', 'min:0']]);
        $value = DB::transaction(function () use ($request, $data, $key) {
            $session = VisitorSession::whereKey($request->attributes->get('visitor_session')->id)->lockForUpdate()->firstOrFail();
            if ($session->revoked_at || $session->expires_at->isPast()) {
                throw new ChatException('invalid_credential', 'Сессия посетителя недействительна.', 401);
            }
            Organization::whereKey($session->organization_id)->lockForUpdate()->firstOrFail();
            // Markers belong to the newest dialog: sequences restart in every conversation.
            $conversation = Conversation::where('visitor_session_id', $session->id)->orderByDesc('id')->lockForUpdate()->first();
            if ($data[$key] > ($conversation?->last_public_sequence ?? 0)) {
                throw ValidationException::withMessages([$key => 'Сообщение ещё не сохранено.']);
            }
            if (! $conversation) {
                return 0;
            }
            $column = 'visitor_'.$key;
            $conversation->$column = max((int) $conversation->$column, $data[$key]);
            if ($key === 'last_read_sequence') {
                $conversation->visitor_last_delivered_sequence = max((int) $conversation->visitor_last_delivered_sequence, (int) $conversation->visitor_last_read_sequence);
            }
            $changed = $conversation->isDirty(['visitor_last_read_sequence', 'visitor_last_delivered_sequence']);
            $conversation->save();
            if ($changed) {
                NotifyReceipt::record($conversation);
            }

            return (int) $conversation->$column;
        }, 3);

        return response()->json(['data' => [$key => $value]]);
    }

    public function revoke(Request $request)
    {
        $session = $request->attributes->get('visitor_session');
        $session->revoked_at = now();
        $session->save();

        return response()->json(['data' => ['revoked' => true]]);
    }

    public function upload(Request $request, StoreAttachment $action)
    {
        if (! $request->attributes->get('visitor_session')->contact_id) {
            DB::transaction(fn () => AnonymousContact::ensure(VisitorSession::whereKey($request->attributes->get('visitor_session')->id)->lockForUpdate()->firstOrFail()), 3);
        }

        return response()->json(['data' => ChatPayload::attachment($action->handle($request, $request->attributes->get('visitor_session')->id, null))], 201);
    }

    public function download(Request $request, string $channelPublicId, string $attachment)
    {
        $file = Attachment::findOrFail($attachment);
        $session = $request->attributes->get('visitor_session');
        $message = $file->message_id ? Message::findOrFail($file->message_id) : null;
        if ($message) {
            // Files of earlier dialogs of the same browser session stay downloadable.
            abort_unless($message->kind === 'message' && Conversation::where('visitor_session_id', $session->id)->whereKey($message->conversation_id)->exists(), 404);
        } else {
            abort_unless((int) $file->visitor_session_id === $session->id, 404);
        }

        return Storage::disk('local')->download($file->path, $file->name, ['Content-Type' => $file->mime, 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store']);
    }
}
