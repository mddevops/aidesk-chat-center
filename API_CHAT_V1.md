# Chat API v1 — реализованный контракт

Все ошибки JSON: `error.code`, русское `error.message`, `request_id`; validation также `errors`. X-Request-Id возвращается в заголовке. Ответы не содержат credential hash, storage path, секретов или stacktrace. Успех: `data`, для списков также `meta`.

## Создание канала

Cookie auth оператора + CSRF + directory.manage: `POST /api/v1/channels` с `{name, site_id}`. Только сайт текущей организации, только website, один канал на сайт. Возвращает public_id. `GET /api/v1/channels` доступен с chat.view. Эта операция не означает, что виджет опубликован или установлен.

## Visitor API

Базовый путь: `/widget/v1/channels/{public_id}`. Bootstrap `POST /sessions` с JSON `{}` и Origin, равным origin сайта. Ответ 201: `credential`, `session_id`, `expires_at`. Credential необходимо хранить только в защищённой области браузерного SDK; не включать в URL, аналитику или логи. Полноценный SDK пока не реализован.

Остальные запросы требуют `Authorization: Bearer <credential>`. Cookies оператора не авторизуют посетителя. Разрешён CORS origin сайта и origin приложения (для будущего iframe); bootstrap разрешён только origin сайта. Origin является защитой браузерного доступа, не удостоверением личности и не заменяет credential.

| Метод и путь | Данные / поведение |
|---|---|
| POST /identify | name, phone, consent=true, consent_version=contact-v1; техверсия текста согласия, юридический текст требует согласования |
| GET /conversations/current | Собственный диалог или null |
| GET /messages?after_sequence=0 | Только собственные публичные сообщения, максимум 100; meta: last_sequence (head), next_after_sequence (cursor), has_more |
| POST /messages | client_message_id (UUID), body (до 10000 символов), attachment_ids (до 5); текст или файлы обязательны, kind запрещён. Посетитель может передать `card`: `{name, price?, image?, url?}` вместе с `body` или вместо него. Сервер сохраняет нормализованную карточку; пустой `body` заменяется подписью из названия и цены. Ссылки только http(s) без логина. Оператор `card` отправлять не может |
| POST /read | last_read_sequence, не убывает и не превышает public head |
| POST /attachments | multipart file, JPEG/PNG/WebP/PDF, до 10 MiB, только после идентификации |
| GET /attachments/{id} | Только собственный upload или публичный файл своего диалога; attachment/nosniff |
| POST /revoke | Отзывает текущую browser session, не удаляет данные |

При POST message: 201 новая запись, 200 повтор той же записи, 409 idempotency_conflict при другом payload. identity_required=403 до идентификации. invalid_credential=401 для отсутствующего/истёкшего/отозванного/чужого credential. Повтор identify с другой identity — 409. Номер телефона никогда не восстанавливает историю.

## Operator API

Cookie auth + CSRF для POST + active tenant context. chat.view/reply проверяются сервером. Права Phase 3 расширены в Phase 4 правилами отдела и назначения; см. Inbox workflows ниже.

| Метод и путь | Поведение |
|---|---|
| GET /api/v1/conversations | q (имя/цифры телефона), view=all/mine/incoming, status=pending/open/closed, cursor; 30 диалогов |
| GET /api/v1/conversations/{id} | Карточка, контакт, канал, version/sequence |
| GET /api/v1/conversations/{id}/messages | after_sequence, 100 сообщений, включая заметки; явный cursor как у visitor |
| POST /api/v1/conversations/{id}/messages | client_message_id/body/attachment_ids, kind=message или note; chat.reply |
| POST /api/v1/conversations/{id}/read | last_read_sequence; явное изменение прочтения |
| POST /api/v1/attachments | Приватный upload оператора, chat.reply |
| GET /api/v1/attachments/{id} | Связанный файл разрешённого диалога или собственный несвязанный upload |

Назначение и статусы добавлены в Phase 4 ниже; visitor realtime auth ещё не предоставлен. Начальный статус pending. Новые сообщения в closed отклоняются, но повтор уже сохранённого сообщения остаётся идемпотентным после повторной проверки прав.

## Reverb event

Оператор подписывается на `private-organizations.{organizationId}.operators.{userId}` через `/broadcasting/auth`. Event: `chat.message_available.v1`. Envelope: event_id, schema_version=1, type=message.created, aggregate_id (conversation UUID), aggregate_version (sequence), occurred_at, data (conversation_id/message_id/sequence). Текст, телефон, credential и содержимое вложений не передаются. Event — сигнал догрузить данные с проверкой прав, а не источник истории. Возможны повторы event_id; fallback — HTTPS history by sequence.

## Inbox workflows (Phase 4)

Операторская страница `/inbox` использует эти же защищённые API. Все POST-команды требуют CSRF и актуальный `version` диалога. 409 version_conflict означает необходимость перечитать состояние, а не слепо повторить изменение.

| Метод и путь | Контракт |
|---|---|
| POST /api/v1/conversations/{id}/accept | `{version}`; только pending без assignee; один победитель при конкурентном принятии, присваивает текущего оператора и open |
| POST /api/v1/conversations/{id}/assign | `{version, assigned_user_id: id или null, department_id: id или null, reason?}`; chat.manage, только свой tenant, активный chat.reply оператор и допустимый отдел |
| POST /api/v1/conversations/{id}/transition | `{version, status, reason?}`; open→closed/pending, pending→closed (руководитель), closed→pending; pending снимает assignee |
| GET /api/v1/conversations/{id}/activities | Последние 20 изменений с actor/type/safe changes/reason/version; только view policy |
| GET /api/v1/quick-replies | Сохранённые ответы текущей организации, chat.view |
| POST /api/v1/quick-replies | `{title, body}`, chat.manage |
| PATCH /api/v1/quick-replies/{id} | Изменение своего tenant-шаблона, chat.manage |

Роли Owner/Admin/Supervisor имеют chat.manage и видят все диалоги своей организации. Operator видит общую очередь и свой отдел; отвечает/оставляет заметки/меняет read marker только в собственном принятом диалоге. Остальные видимые диалоги — наблюдение. Между отделами/операторами передаёт руководитель. Analyst не имеет доступа к Inbox. Изменение отдела/отключение сотрудника не выполняет автоматическое переназначение — это следующая фаза routing.

Список также принимает channel_id/department_id, отдаёт preview/preview_kind, assigned_user, department, unread_count (только visitor messages), last_read_sequence и серверные permissions. Поиск нормализует полный российский телефон с 8/+7. Счётчик в UI относится к загруженному отфильтрованному списку, не ко всей организации.

Operator history: `latest=1` — последние 100 сообщений, `before_sequence=N` — предыдущая страница; meta.has_older/next_before_sequence. `after_sequence=N` сохраняет прежнюю семантику восстановления с meta.has_more/next_after_sequence. GET не меняет прочтение. UI отправляет read только при реальном видимом просмотре конца переписки и разрешении read.

Новый приватный event `chat.conversation_changed.v1` содержит тот же минимальный envelope с data.conversation_id и aggregate_version. Новые message events добавляют data.sender_type для уведомлений. Publisher проверяет актуальную view policy каждого получателя, включая отдел. Body/phone/files не попадают в broadcast. Aggregate version новых events — версия диалога; sequence сообщения находится отдельно в data.sequence.

Лимиты operator API разделены: 600 GET/мин и 120 mutations/мин на пользователя, upload дополнительно ограничен отдельным лимитом. Чтение и polling не расходуют квоту записи. 429 сохраняет Retry-After.

## Widget configuration / Phase 5

Управление: cookie + CSRF + active tenant + WidgetPolicy (`directory.manage`). `POST /api/v1/widgets/sites/{site}` — идемпотентное создание/получение отдельного виджета сайта. `GET /api/v1/widgets/{widget}` — draft, revision, channel_public_id, published_version и последние 100 публикаций. `PUT /api/v1/widgets/{widget}` — `{revision, configuration}`; `POST /api/v1/widgets/{widget}/publish` — `{revision}`. Устаревшая revision возвращает `409 version_conflict`. Save меняет только draft/revision; publish создаёт immutable snapshot и атомарно меняет active version. Для восстановления старой версии отправить её configuration как новый draft, затем publish. HTML/CSS/JS в configuration не исполняются; URLs только HTTPS, dimensions/color/enum ограничены.

Публичные `GET /widget/v1/channels/{public_id}/configuration` и `/frame` доступны только для активного website channel с опубликованным Widget. Возвращается published configuration, не draft; список departments содержит только разрешённые tenant departments. CORS Origin сайта/канонического APP_URL; session bootstrap по-прежнему требует Origin самого сайта. Frame имеет CSP frame-ancestors точного сайта. Публичная конфигурация не даёт прав на историю.

`GET .../conversations/current` дополнительно возвращает верхнеуровневый `identified: boolean`, чтобы восстановить состояние формы без передачи PII. `POST .../identify` принимает nullable `department_id`: при настроенном published department_ids выбор обязателен и должен входить в список своего tenant. Выбранный отдел фиксируется в VisitorSession и первом Conversation; повтор identify с другим отделом запрещён. Контакт не создаётся при неправильном выборе. Обязательные имя/телефон/согласие сохраняются.

SDK: `/sdk/aidesk.js`, атрибут `data-channel`. Browser credential только в localStorage сайта/памяти iframe, передача через origin/source-checked postMessage; token отсутствует в URL. Preview не вызывает visitor API. Кнопка сайта с `chat-car-name` / `data-chat-car-name` (плюс img/price/`chat-car-url`) открывает чат и передаёт карточку через проверенный postMessage; iframe не читает DOM сайта. Ссылка http(s) сохраняется в карточке, чтобы оператор мог открыть страницу автомобиля. Первый текст карточки задаётся в `design.texts.car_hello` настроек канала. Runtime пока использует HTTP sequence recovery/polling (4 с), а не visitor WebSocket. Ответ «Сохранено» означает запись MySQL, не provider delivery/read receipt.

## Phase 6 / visitor realtime, receipts, routing

Visitor `GET .../realtime` возвращает private channel (без префикса private-) и expires_at. `POST .../broadcasting/auth` принимает socket_id + точное channel_name с private-; требует текущий bearer той же session, active channel, allowed Origin. Pusher/Reverb подпись не даёт доступа к operator/foreign/presence каналам. Событие `.chat.visitor_changed.v1` — hint без текста/телефона/attachments/operator metadata; read history остаётся HTTP.

Visitor `POST .../delivered {last_delivered_sequence}` и прежний `POST .../read {last_read_sequence}` монотонны, bounded public head, read подразумевает delivered. Operator history meta содержит visitor_last_delivered_sequence/visitor_last_read_sequence. Visitor history meta.operator_read_sequence ограничен публичными сообщениями. `delivery_status` в history DTO: outbound stored/delivered/read (для visitor outbound stored/read), notes stored. Published outbox не является ACK. Повтор ACK не меняет lifecycle version и не создаёт новое событие; изменённый marker создаёт conversation.receipt_updated в durable outbox.

Operator cookie/CSRF API: `GET /api/v1/availability`, `POST /api/v1/availability {status: available|away|offline, revision}`. Истёкший heartbeat выглядит offline, stale revision=409; heartbeat поддерживается каждые 30 с при открытой вкладке, lease 90 с. Logout выключает статус и повышает revision.

Chat managers: `GET /api/v1/routing` (rules/states), `PUT /api/v1/routing/channels/{channel}` с `{revision, department_id?, strategy: round_robin|least_load, operator_ids: [], fallback_user_id?, is_active}`. Новое правило revision=0; сохранённое возвращает +1. Empty operator_ids — все eligible кроме reserve. Global правило только для department=null, department rule отдельно. Cross-tenant/department/disabled/non-chat targets запрещены. `PUT /api/v1/routing/operators/{userId} {capacity:1..100, schedule:null|[{day:1..7,start:HH:mm,end:HH:mm}]}`; один интервал/день, start<end, timezone организации, [] без смен. Этот API не включает статус оператора и не меняет роли.

## Настройки канала (Phase 7a)

Configuration (`PUT /api/v1/widgets/{widget}`, поле `configuration`) — вложенный объект: `department_ids`, `name`, `options{language,sounds,hide_when_offline,deferred_load}`, `rating{enabled,scale 2|3|5,logic messages|resolved,after_messages,text_*}`, `operators{user_ids}`, `buttons{enabled,items≤3}`, `notifications{log_emails,offline_emails,timezone,send_logs,min_online,offline_plain}`, `design{desktop,mobile,font,color,client_message,pattern,texts}`, `auto_actions{rules}`, `contact_form{when before|during,fields[name,phone,email]}`, `consents{personal{type standard|custom,company,address,url},mailing{enabled,url}}`, `captcha{enabled,site_key,secret_key(write-only),threshold}`. Ответы редактора содержат `captcha.secret_set` вместо секрета. Публикация со стандартным согласием требует `company` и `address`. Старые плоские снимки читаются через `WidgetConfiguration::normalize()`.

Публичные `/configuration` и `/frame` теперь дополнительно содержат `online` (есть ли доступные операторы канала, heartbeat ≤ 90 с) и `consent_url`; `notifications`, `operators`, `options.language`, секрет и порог captcha, выключенные правила не публикуются. `GET /widget/v1/channels/{id}/consent` — страница стандартного согласия (только данные организации, CSP `default-src 'none'`).

`POST /widget/v1/channels/{id}/identify` дополнительно принимает `email` (по форме: required/optional/prohibited), `marketing_consent` (учитывается только если рассылка включена) и `captcha_token` (проверяется для первого контакта при включённой captcha; `422 captcha_token`, `503 captcha_unavailable`). Повтор с другим email — `409 identity_locked`.

`POST /widget/v1/channels/{id}/rating` — bearer, `{score 1..5, comment?}`: `201` создана, `200` идемпотентный повтор, `409 rating_disabled|conversation_required|rating_not_available|rating_exists`, `422` если score выше шкалы. `GET .../conversations/current` возвращает `data.rating` (score или null). Operator payload диалога содержит `contact.email` и `rating`.
### Личные быстрые ответы оператора

Группы и кнопки принадлежат конкретному пользователю (user_id + organization_id), доступ — chat.reply; чужие или из другого tenant — 404. Лимиты: 30 групп, 200 кнопок.

| Endpoint | Назначение |
|---|---|
| GET /api/v1/quick-reply-groups | Группы с кнопками `{id,name,buttons:[{id,group_id,title,body}]}` |
| POST /api/v1/quick-reply-groups | `{name}` (уникально у пользователя) |
| PUT /api/v1/quick-reply-groups/order | `{ids}` — порядок групп |
| PATCH/DELETE /api/v1/quick-reply-groups/{id} | Переименование / удаление вместе с кнопками |
| POST /api/v1/quick-reply-buttons | `{group_id,title,body}` |
| PUT /api/v1/quick-reply-buttons/order | `{group_id,ids}` — порядок; кнопка из другой группы переносится |
| PATCH/DELETE /api/v1/quick-reply-buttons/{id} | Изменение (в т.ч. `group_id`) / удаление |
### Контекст визита и счётчики (Inbox, 19.12.2026)

- `POST /widget/v1/channels/{id}/sessions` принимает необязательные `landing_url`, `referrer` (http/https; сохраняются только origin+path) и `utm_*` из landing_url (≤100 символов); неверные значения игнорируются без ошибки. Origin сайта по-прежнему обязателен.
- `GET /api/v1/conversations/{id}` (operator) возвращает `data.visit = {landing_url, referrer, utm, browser, os, device, started_at}`; в списках `visit = null`. Payload диалога дополнен `last_sender` (visitor|operator|system|null) и `created_at`. Visitor API `visit` не отдаёт.
- `GET /api/v1/conversations/counts` — счётчики вкладок `{incoming, mine}` по visibleTo(user); чужой tenant не учитывается.
### Посетители сайта и источник перехода (19.12.2026)

- Отслеживание **opt-in**: `options.track_visitors` в опубликованной версии виджета (по умолчанию `false`). Сайт обязан сообщить о нём в политике cookie/конфиденциальности.
- `POST /widget/v1/channels/{id}/visits` — маяк SDK. Тело: `visitor_key` (`^[A-Za-z0-9-]{16,64}$`, случайный ключ из localStorage сайта), `url`, `title`, а при первом вызове `landing_url`, `referrer`. Только Origin сайта (как `/sessions`); 204; 403 `tracking_disabled`, если отслеживание выключено; 422 при неверном ключе. Лимит `widget-visits` (120/мин на IP+канал, 12/мин на ключ). В БД хранится только SHA-256 ключа; ключ не даёт доступа к истории чата.
- Новый визит — после паузы `chat.visit_gap_minutes` (30). Источник определяется `App\Chat\TrafficSource`: `direct|yandex|google|telegram|max|vk|avito|referral|other` + `paid` (utm_medium cpc/ppc/paid…, yclid/gclid/vkclid, рекламные хосты). Значения click-id не сохраняются.
- `POST /sessions` принимает необязательный `visitor_key`: сессия чата связывается с посетителем; `identify` привязывает контакт. Телефон по-прежнему не авторизует.
- `GET /api/v1/visitors` (cookie, `visitors.view`, только свой tenant; оператор доступа не имеет): `scope=online|recent`, `q`, `channel_ids[]`, `segments[]` (`priority|returning|long|paid|no_dialog`). Ответ `data[]` (`id`, `online`, `source{key,paid,label,text}`, `geo`, `interest high|medium|low`, `dialogs`, `conversation`, `visits_count`, `pages_in_visit`, `duration_seconds`, `device`, `utm`, `ip` — только для `chat.manage`) и `meta{total,limit:300,online_total}`. Интерес — прозрачная эвристика (платный клик, повторный визит, ≥3 страниц, ≥3 мин, контакт, диалог), не ML.
- Payload диалога содержит `avatar_seed`; в `GET /conversations/{id}` `visit` дополнен `source`, `geo`, `visits_count`, `pages_in_visit`, `current_url`, `current_title`, `online`, `ip` (только `chat.manage`).
- Хранение: IP и гео — `visitors`, срок `chat.visitor_retention_days` (90) через `aidesk:prune-visitors` (ежедневно). Гео — локальный файл DB-IP Lite (`aidesk:geoip-update`, ежемесячно); при отсутствии файла гео пусто.
### Управление, профиль и каналы (19.12.2026)

- `GET /settings/channels` (Inertia, `directory.manage`): список сайтов-каналов с опубликованной версией, назначенными операторами (из `operators.user_ids` опубликованной версии; пусто = все активные операторы), активностью за 7 дней (`activity`, `week_total`) и числом диалогов в очереди (`pending`, только `Conversation::visibleTo`). Чужой tenant не попадает в выдачу.
- `PATCH /settings/profile` `{name, avatar_seed|null}` — только свои имя и аватар (`avatar_seed` `[A-Za-z0-9_-]{1,40}`); e-mail и роль через этот запрос не меняются. `PUT /settings/profile/password` `{current_password, password, password_confirmation}` — минимум 12 символов, буквы и цифры, текущий пароль обязателен (422 `current_password`).
- `auth.user.avatar_seed` передаётся в Inertia; личные настройки приложения (тема, звуки, горячие клавиши, браузерные уведомления) хранятся только в `localStorage` браузера (`aidesk-preferences-v1`), сервер их не получает.