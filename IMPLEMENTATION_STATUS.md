# Фактический статус — 27.10.2026

## Phase 1 — Foundation: реализована и локально проверена

Код: Laravel 13.38.0 / PHP 8.3 (обновлено с начальной Foundation на Laravel 12), React 19/Inertia 2/strict TS, Tailwind 4, локальный shadcn button и бесплатный ReUI badge. Русская адаптивная стартовая страница с сохранением light/dark. Это не Inbox и не работающий чат.

Инфраструктура: воспроизводимый PHP Dockerfile, Compose app/MySQL 8/Redis/queue/Reverb, миграции Laravel, Redis session/cache/queue, Echo factory, allowlist Reverb origins, lock files и GitHub Actions. Локальные секреты только в игнорируемом .env.

Проверено:
- Сборка PHP 8.3, запуск всех пяти сервисов; миграции на MySQL 8.
- `npm run build`: TypeScript и Vite PASS.
- Pest feature: 2 PASS, 15 assertions.
- Pest infrastructure: 2 PASS, 8 assertions; MySQL persistence и реальная обработка Redis queue job с проверкой результата через cache.
- Playwright desktop/mobile: 4 PASS; русский UI, сохранение темы, ширина viewport и настоящий WebSocket handshake Reverb.
- Composer validate --strict PASS; composer audit без advisories; npm audit — 0 vulnerabilities.
- Pint --test PASS (32 файла на этапе Foundation).

Ограничения:
- Первый CI run 40383945611 остановился: tests/Unit был пуст и не попал в Git. Удалена ссылка на пустой suite; PHPUnit env/server overrides принудительно изолируют feature tests от Compose env. Исправлено в `d0cbf92`; повторный CI run 40385249255 SUCCESS (включая MySQL/Redis и Playwright). Laravel 13 и Phase 2 также прошли новый CI run 40386939941.
- На момент Foundation auth/tenant isolation ещё отсутствовали; они реализованы в Phase 2 ниже. Chat, Inbox, widget/SDK, routing и CRM пока отсутствуют. Handshake сам по себе не доказывает обмен сообщениями.
- BLOCKED повторная сверка JIVO_ANALOG_SPEC.md: исходное вложение исчезло после обновления среды. Требования ранее прочитаны и основные положения перенесены в PROJECT_SPEC.md; полная копия не восстановлена.
- Production deployment не выполнялся. Внешних интеграций нет.

## Phase 2 — Organizations & Access: реализована, локальные проверки и GitHub Actions PASS

Код:
- Организации/автосалоны/сайты/отделы и связи сотрудников; составные FK tenant.
- Login/logout с CSRF, rate limiting, session regeneration и отключением аккаунта. Публичной регистрации нет; CLI `aidesk:organization` создаёт владельца со скрытым вводом пароля.
- Фиксированные роли Owner/Admin/Supervisor/Operator/Analyst и permissions. Запрет повышения привилегий, изменения владельца/собственной роли.
- Scoped TenantContext, fail-closed query scope, проверка writes, tenant-aware route binding и policies.
- Рабочая русская админка: создание/редактирование салонов, отделов, сайтов; создание сотрудников, назначение роли/отдела, отключение доступа. Light/dark/mobile; безопасные сообщения validation/error pages.
- Авторизация приватного Reverb-канала конкретного оператора своей организации; Echo CSRF из актуального XSRF cookie.

Проверки после обновления на Laravel 13.38.0/Pest 4.7.8:
- 14 Pest feature PASS, 128 assertions: login, active/tenant restrictions, query/write/policy/IDOR, role escalation, связи, настройки, CLI, private channel auth.
- 3 Pest infrastructure PASS, 9 assertions: MySQL 8 persistence, реальная Redis queue processing, cross-tenant FK rejection.
- TypeScript/Vite build PASS, Pint --test PASS (49 файлов), Composer validate и PHP 8.3 platform requirements PASS. Composer audit без advisories; npm audit 0 vulnerabilities.
- Playwright после обновления Laravel 13: 8 desktop/mobile PASS (16.3 с), включая реальные CRUD/login, CSRF 419, private subscription success и foreign tenant 403.
- Первый удалённый CI Foundation падал из-за отсутствующего пустого tests/Unit; исправлен `d0cbf92`, run 40385249255 SUCCESS. CI итогового код-коммита `845f5e4` — run 40386939941 SUCCESS: установка lock files, audits, build, Pint, MySQL migrations, Pest, E2E fixtures и все Playwright tests.
  https://github.com/mddevops/aidesk-chat-center/actions/runs/40386939941

На конец Phase 2 не было реализовано: пользовательский редактор ролей, multi-org membership, password reset/invites/MFA, audit UI, чат/Inbox/SDK/виджеты/маршрутизация/CRM. Текущие роли и отделы не означают готовые права на будущие диалоги. Бизнес-события по WebSocket ещё не передаются; отзыв активных соединений и visitor subscriptions впереди. Данные через UI не удаляются, production deployment не выполнялся.

BLOCKED: повторная полная сверка исходного JIVO_ANALOG_SPEC.md — вложение недоступно после обновления среды. Требования пользователя и ранее прочитанный документ учтены; полная копия не выдумана. Реальные внешние каналы/CRM требуют отдельных тестовых доступов и контрактов.

## Phase 3 — Chat Core: backend реализован, локальные gates и GitHub Actions PASS

Реализовано:
- Tenant-scoped Channel/Contact/VisitorSession/Conversation/Message/Attachment/ConversationRead/ChatEvent и составные FK MySQL.
- Website channel provisioning API без имитации внешних подключений. Публичный UUID канала не авторизует историю.
- Stateless visitor API с 256-bit credential (только SHA-256 в БД), TTL/отзывом, CORS/origin, именем/нормализованным телефоном/согласием до отправки. Одинаковый телефон не объединяет историю разных сессий.
- Operator API v1: список/фильтры/поиск по имени и телефону, карточка, сообщения/заметки, явные read markers, uploads/downloads; серверные policies и tenant binding.
- Атомарное создание первого диалога, sequence/version, scoped client_message_id и payload conflict 409. GET не меняет прочтение; восстановление истории пакетами 100 с явным cursor.
- Приватные JPEG/PNG/WebP/PDF до 10 MiB, MIME по содержимому, upload ownership, одноразовая привязка, защищённое скачивание с nosniff. Note attachments не видны посетителю.
- Message + durable outbox в одной транзакции, best-effort enqueue после commit, scheduler recovery/backoff, scoped queue jobs, at-least-once private Reverb notifications с минимальным envelope без текста/телефона/секретов.
- Request IDs и стабильные JSON error codes без stacktrace; безопасный logging исключений Chat API.
- Scheduler в Compose, upload limits PHP/CI и исправление внутреннего PHP → Reverb HTTP-доступа через NO_PROXY для собственных сервисов.

Проверки:
- `npm run build` PASS; Vite 5.69 с, strict TS PASS, `git diff --check` PASS. Длительная задержка группового вызова не воспроизвелась в отдельной сборке; активных зависших процессов не найдено.
- Pest feature: 27 PASS, 256 assertions (включая 13 новых Chat Core tests).
- Pest infrastructure на MySQL 8/Redis: 5 PASS, 22 assertions. Проверены queue outage с сохранёнными message/outbox; 4 параллельных повтора дают одну запись, 4 разных параллельных отправки получают sequence 2–5.
- Полный Playwright: 10 PASS (desktop/mobile), включая реальные cross-origin HTTP, private Reverb уведомление через Redis worker, ответ оператора, недоступность заметки, восстановление history и изоляцию двух сайтов/сессий.
- Отдельный параллельный desktop/mobile прогон нового сценария: 2 PASS с двумя workers. Реальная загрузка PDF через PHP и скачивание visitor также проверены: финальный прогон 2 PASS с двумя workers (12.9 с).
- Pint --test PASS (78 файлов), Composer validate --strict PASS. Зависимости не менялись; lock files сохранены.
- GitHub Actions для код-коммита `8e7d751`: run 40406995045 SUCCESS, включая composer/npm audits, build, миграции, 32 Pest-теста и 10 Playwright-тестов.
  https://github.com/mddevops/aidesk-chat-center/actions/runs/40406995045

Ограничения: это backend/API, не готовый Inbox или установленный виджет. SDK/iframe builder/preview/publish отсутствуют; visitor realtime auth, presence, routing/accept/assignment/status transitions, scoped department visibility и provider delivery receipts ещё не реализованы. stored = подтверждение записи MySQL, не прочтение/доставка внешним провайдером. Повторы event_id допустимы; HTTPS history — источник истины. Антивирус и юридический текст согласия требуют отдельной эксплуатационной подготовки. Внешние каналы/CRM не подключены. Production deployment и удаление существующих данных не выполнялись.

BLOCKED: исходный JIVO_ANALOG_SPEC.md по-прежнему недоступен для повторной полной сверки. Реальные внешние API/CRM требуют отдельных контрактов и тестовых доступов; это не блокирует Inbox.

## Phase 4 — Inbox: реализован, локальные gates и GitHub Actions PASS

Реализовано:
- Защищённый `/inbox`: sidebar, входящие/мои/все, поиск по имени/телефону, status/channel/department filters, cursor pagination и серверные unread counts.
- Центральная переписка: последние 100 сообщений, загрузка ранних страниц, догрузка sequence, обычные ответы/внутренние заметки, файлы, авторы и truthful stored marker.
- Composer с Ctrl+Enter, private uploads, управляемыми быстрыми ответами и memory drafts по диалогу. После неопределённого HTTP исхода повторяет прежний client_message_id/payload.
- Карточка клиента с контактом, ответственным, отделом, поиском прошлых обращений, приёмом/передачей/закрытием/возвратом и журналом команд.
- Атомарные серверные accept/assign/transition с version/lock/policy, проверкой active/role/department назначения. Activity и control outbox фиксируются вместе с изменением.
- Operator visibility: общий пул и свой отдел; observer не отправляет и не меняет read marker. Managers работают по своему tenant. Realtime publisher фильтрует получателей актуальной policy.
- Echo private subscription, event_id dedup, version guard, reconnect/focus/online/polling recovery, in-app alerts и opt-in browser notifications без PII. Online label только после private subscription success.
- Light/dark и mobile: переключение списка/переписки, native dialog карточки с focus/Escape, safe area и повышенный контраст dark accent.
- Quotas чтения/записи разделены (600 GET/120 mutations в минуту), чтобы polling не блокировал команды; Retry-After сохранён в JSON errors.

Проверено:
- Миграция на существующей локальной MySQL 8 PASS; queue/scheduler/reverb перезапущены. Существующие данные не удалялись.
- `npm run build` PASS (strict TypeScript, Vite 5.59 с); `git diff --check` PASS; Composer validate --strict PASS. Новых зависимостей нет, lock files не менялись.
- Pest feature: 36 PASS, 326 assertions. Policies/tenant/department, unread и observers, версии/переходы/назначения, active/mismatched/foreign targets, tenant quick replies, history pagination, realtime recipients, page auth/metadata.
- Pest infrastructure: 6 PASS, 25 assertions на MySQL/Redis. Два параллельных оператора: один accepted, другой version_conflict, одна activity; прежние durability/idempotency/sequence tests PASS.
- Полный Playwright desktop/mobile: 12 PASS с 2 workers (1.0 мин). Новый Inbox сценарий проверяет реальный UI: live visitor message, приём, ответ с PDF, быстрый ответ, note privacy, потерю HTTP-ответа после commit и retry без дубля, передачу, ответ назначенного оператора, закрытие/возврат, темы/ширину viewport.
- Скриншоты desktop light/dark и mobile просмотрены. Исправлен найденный 429 при общем лимите чтения/записи; финальный полный прогон PASS. Native OS notification popup не автоматизирован; UI permission opt-in реализован.
- Pint --test PASS (87 файлов). GitHub Actions для `4595baf`: run 40413980846 SUCCESS (audits, build, migrations, 42 Pest и 12 Playwright).
  https://github.com/mddevops/aidesk-chat-center/actions/runs/40413980846

Что ещё не работает/не реализовано:
- Устанавливаемого iframe-виджета/SDK и Widget Builder пока нет. Тестовые visitor запросы не выдаются за установленный продуктовый виджет.
- Round-robin/least-load/fallback, графики/presence, авто-переназначение при отключении/смене отдела и visitor realtime — Phase 6. Ручное назначение работает, но не считается автоматической маршрутизацией.
- Memory drafts не переживают reload/logout; надёжно сохранённые сообщения восстанавливаются через API.
- Global audit UI, custom roles, MFA/reset/invites, антивирус, load/restore acceptance и реальные CRM/внешние каналы остаются впереди. Production deployment не выполнялся.
- BLOCKED повторная полная сверка JIVO_ANALOG_SPEC.md: исходное вложение недоступно. Это не блокирует следующий этап по зафиксированным требованиям.

Следующий конкретный шаг: Phase 5 — отдельная версия виджета для каждого сайта: draft/published/version history/optimistic publish, безопасный preview без session/chat/lead, iframe SDK с установкой одной строкой и реальным visitor → Inbox → visitor обменом на двух внешних сайтах. Начать с модели Widget/WidgetVersion и публичного published config; затем builder и изолированный runtime.

Последние код-коммиты: Foundation `9240b71`, Access `845f5e4`, Chat domain/outbox `93f103b`, Chat API `8e7d751`, Inbox workflows `a515633`. UI Inbox и E2E `4595baf`. Последний status-коммит содержит эту запись; точный SHA: `git log -1 --oneline`.

## Phase 5 — Widget Builder и устанавливаемый чат: локальные gates и CI PASS (27.10.2026)

Реализовано:
- `/settings/messenger`: отдельный Widget для каждого сайта, draft/revision, сохранение без изменения сайта, optimistic publish и immutable WidgetVersion; восстановление прежней публикации в черновик. Latest 100 versions в UI/API.
- Tenant query scope, WidgetPolicy, composite FK site/channel/author, Site/Widget row locks, 409 при конфликте ревизий. Публичные config/frame получают только published snapshot активного канала.
- Имя/HTTPS logo, цвет, light/dark/auto, системные font stacks, размеры/позиция/отступы/скругление/тень, анимация, avatar, greeting/start buttons, мобильный fullscreen, ручной online/offline mode, обязательные имя/телефон/consent, HTTPS privacy link и allowlist отделов.
- Department validation до Contact, выбранный отдел VisitorSession → первый Conversation; чужой/неопубликованный выбор отклоняется. Обязательные поля и server phone normalization сохраняются.
- Live preview shared runtime без visitor запросов/сессий/контактов/чатов; адаптивный редактор и код установки одним script.
- `/sdk/aidesk.js`: launcher Shadow DOM, переписка iframe, CSP frame-ancestors сайта, Origin/source/targetOrigin-checked postMessage, no token in URL. Credential хранится отдельно по origin приложения/каналу в localStorage сайта; bootstrap только после клика.
- Реальные identify/send/history/read/revoke/upload/download, stored marker, same-ID/payload retry при неопределённом HTTP исходе, восстановление после reload по credential. HTTP sequence polling каждые 4 с при открытом окне; не выдаётся за visitor Reverb.
- APP_URL примера/CI исправлен на канонический local origin http://127.0.0.1:8000: прежний localhost вызывал origin_forbidden для POST из iframe. Без ослабления origin policy.

Проверено:
- Обе миграции на существующей локальной MySQL PASS; процессы восстановлены/пересозданы без удаления данных.
- Strict TypeScript/Vite PASS (последняя сборка 5.05 с), node --check SDK PASS, git diff --check PASS. Новых зависимостей нет, lock files не менялись.
- Pest feature 39 PASS, 376 assertions; infrastructure 6 PASS, 25 assertions. Новые проверки publications/drafts/conflicts, safe configuration, tenant/role/origin, no session/contact side effects, department routing и immutable snapshots. После добавления WidgetPolicy отдельные 3 Widget tests PASS (50 assertions).
- Полный Playwright desktop/mobile 14 PASS с 2 workers (57.4 с). После усиления widget test — 2 PASS (20.0 с): реальный one-script SDK на внешних origin, builder save/publish, preview без visitor requests, обязательная identity, visitor → Inbox → visitor, PDF upload, abort HTTP после commit + retry без дубля, reload/history и изоляция двух сайтов с тем же телефоном. Проверено совпадение mobile iframe с viewport, dark mobile screenshot просмотрен.
- Pint --test PASS (96 файлов); Composer validate --strict PASS. GitHub Actions для `6a6360b`: run 40472249201 SUCCESS — audits, build, migrations, 45 Pest и 14 Playwright. https://github.com/mddevops/aidesk-chat-center/actions/runs/40472249201

Ограничения/что ещё не работает:
- Visitor Reverb/private subscriptions/presence и автоматические round-robin/least-load/fallback/расписания — Phase 6. Сейчас сообщения посетителю приходят polling, оператору — существующий Reverb.
- Несохранённый composer/retry payload хранится в памяти; reload может потерять неотправленный текст. Если storage сайта заблокирован, credential живёт до reload. Телефон по-прежнему не авторизует историю.
- Закрытый оператором диалог доступен для чтения; повторное обращение после закрытия требует новой сессии либо возврата диалога оператором. Автоматическое переоткрытие не заявлено.
- Согласие contact-v1 — техническая версия; юридический текст должен утвердить владелец организации. Антивирус, custom roles/MFA/reset/invites/global audit UI, load/restore acceptance, CRM и внешние каналы ещё впереди.
- BLOCKED повторная полная сверка исходного JIVO_ANALOG_SPEC.md: вложение недоступно; требования не выдуманы. Production deployment не выполнялся.

Последние код-коммиты: `61f1bd1` (Widget domain/publish/access/departments), `6a6360b` (builder/runtime/SDK/E2E/CI origin). Последний status-коммит: см. `git log -1 --oneline`.

Следующий конкретный шаг: Phase 6 — visitor private Reverb auth с browser credential, минимальные события без PII и sequence recovery; затем атомарные routing rules round-robin/least-load/fallback с tenant/department/active/availability checks и конкурентными MySQL tests. Сохранить HTTP recovery fallback, не заменять проверенный SDK макетом.

## Phase 6 — Realtime, receipts и routing MVP: локальные gates и CI PASS (27.10.2026)

Реализовано:
- Visitor private Reverb: отдельные bearer metadata/auth endpoints, точное имя своей session, socket validation и отсутствие operator cookie guard. Publisher исключает notes, revoked/expired session и inactive channel; envelope без body/phone/attachments.
- SDK Echo subscription success, event dedup, sequence recovery на reconnect, очередь refresh при входящем событии во время другого refresh, HTTP fallback/revalidation 15 с.
- Delivery/read ACK: server persisted monotonic markers, stored/delivered/read в history/meta и UI. GET/WS publication не означают доставку; read при видимом конце, включая явную прокрутку. Receipt outbox не повышает command version, повтор ACK не создаёт событие, visitor metadata не показывает private note sequence.
- `/settings/routing`: versioned channel/department rules, round-robin/least-load, основной pool/reserve, capacity, weekly day schedule в timezone организации. Own availability в Inbox: available/away/offline, heartbeat 30 с / TTL 90 с, revision против stale tab, logout сразу offline.
- Auto-selection при первом сообщении, повтор pending scheduler раз в минуту пакетами 100 в зафиксированном диапазоне; неподходящая команда оставляет сообщение/диалог в pending. Active/role/tenant/department/schedule/lease/capacity проверяются повторно, reserve проходит те же проверки.
- Organization coordination lock + единый порядок Conversation/Users/State для устранения гонок capacity/least-load. Assignment/system activity/outbox атомарны. Nullable system actor отображается «Система».
- Отдельные shared test fixtures для запуска выбранных Pest файлов без зависимости от загрузки ChatCoreTest.php.

Проверено к моменту записи:
- Миграции 000003/000004 на существующей локальной MySQL PASS; данные не удалялись, queue/scheduler/reverb перезапущены.
- Pest feature 47 PASS (493 assertions); infrastructure 7 PASS (29 assertions), включая 4 одновременных посетителя, 2 оператора capacity=1: два разных назначения и два pending. Отдельный финальный Routing/Receipt прогон 6 PASS (91 assertions).
- Build strict TS/Vite PASS (4.98 с после финальной правки scroll/read), Pint --test PASS (110 файлов), Composer validate --strict PASS, git diff --check PASS. Новых зависимостей нет.
- До receipts полный новый widget/routing прогон 4 PASS (43.3 с): реальные visitor private WS frames, reconnect c удержанием нового сокета и ответом в разрыве, UI routing/availability/capacity desktop/mobile.
- После receipts полный browser suite первоначально 15/16 PASS: desktop read test ожидал read у сообщения ниже видимой области. Исправлены layout scroll и explicit read при прокрутке, тест явно показывает ответ. Финальный полный Playwright: 16/16 PASS с 2 workers (1.6 мин), включая реальный private WS, ответ в разрыве соединения/reconnect recovery, read receipts, routing UI, capacity, старые access/core/Inbox scenarios. Gate закрыт.
- Первый GitHub Actions Phase 6 run 40481656610: build/migrations/audits/Pest PASS, Playwright 14/16. Артефакты подтвердили POST /login=429 в двух mobile tests: прежний общий 20/min IP quota блокировал разные аккаунты за одним NAT. Исправлен двухуровневый login limiter: 20/account+IP и 60/IP, существующий failed-password=5 сохраняется. Добавлены 3 regression tests, итоговый feature suite 50 PASS (741 assertions). Исправление `695e476`: GitHub Actions run 40490297394 SUCCESS — 50 feature PASS (741 assertions), 7 infrastructure PASS (29 assertions), 16 Playwright PASS (33.1 с), без flaky/retry; audits/build/Pint/migrations PASS. https://github.com/mddevops/aidesk-chat-center/actions/runs/40490297394. Локальный повтор браузера после перезапуска среды остановился до тестов из-за отсутствующего Chromium; браузер восстановлен, соответствующий полный gate подтверждён CI.

Ограничения:
- MVP сериализует chat writes одного tenant; высокую пропускную способность/нагрузочную готовность не заявляем до Phase 8 load tests.
- Manual accept/assign — явный override auto capacity. Уже открытые диалоги при offline/деактивации автоматически не передаются; менеджер использует ручную передачу. Расписание: один интервал в день, ночные смены не поддержаны.
- Browser receipts подтверждают состояние клиента приложения, не внешнего провайдера и не внимание человека. При отказе WS остаётся HTTP recovery, полный отказ Redis может временно блокировать новые HTTP запросы; сохранённая MySQL история остаётся источником истины.
- CRM V2/внешние каналы не подключены. BLOCKED реальная передача в CRM: нет согласованного endpoint/auth/test account. BLOCKED повторная полная сверка исходного JIVO_ANALOG_SPEC.md: вложение недоступно. Production deployment не выполнялся.

Код-коммиты: `2b2bb27` backend, `2ecd21c` UI/runtime/E2E, `695e476` login quota fix + regression tests. Последний status-коммит: `git log -1 --oneline`; эта запись сохраняется после подтверждённого CI.
Следующий конкретный шаг: Phase 7 — версионированный контракт интеграции/адаптеры и интеграционный outbox без изменения CRM и без имитации подключённого канала.

## Phase 7a — Настройки канала «Чат для сайта» по образцу Jivo: локальные gates PASS (18.12.2026)

Источник: аудит https://app.jivo.ru/settings/channels (канал «Чат для сайта») — см. docs/JIVO_CHANNEL_AUDIT.md. Ничего из кода/ресурсов Jivo не копировалось; воспроизведены только поведение и геометрия.

Реализовано:
- `/settings/messenger`: 11 разделов — Опции, Оценка качества обслуживания, Назначить операторов, Кнопки в чате, Уведомления, Установка, Дизайн, Автоматические действия, Форма контактов, Согласия пользователя, Интеграция CAPTCHA (+ «Версии»). Компоненты shadcn (Switch, RadioGroup, Tabs, Card, Alert и др.), light/dark, mobile. Раздел хранится в hash URL.
- Дизайн: живой Stage использует тот же runtime/CSS/launcher, что SDK и iframe; без сетевых запросов (preview). Форма (прямоугольная/круглая, боковые вкладки), 7 позиций, десктоп/мобильная версия, шрифт/размер/начертание/тема, цвет/градиент (17 пресетов), цвет клиента, 10 узоров, тексты.
- Конфигурация Widget перестроена в группы (`options/rating/operators/buttons/notifications/design/auto_actions/contact_form/consents/captcha`); `WidgetConfiguration::normalize()` обновляет старые плоские снимки без изменения immutable WidgetVersion. Валидация + sanitize на сервере, публикация со стандартным согласием требует company/address.
- Оценка качества: `conversation_ratings`, `POST /widget/v1/channels/{id}/rating` (идемпотентно, 409 при другом payload/недоступности), шкала 2/3/5, условия «после N сообщений»/«после закрытия». Оценка и e-mail видны в карточке клиента Inbox.
- Операторы канала фильтруют авто-маршрутизацию (пустой список = все). Presence (`online`) считается по OperatorState (available + heartbeat ≤ 90 с) и приходит в configuration/frame; «не показывать чат без операторов в сети», отложенная загрузка.
- Уведомления: очередь `SendChannelNotification` (офлайн-сообщение, мало операторов, журнал диалога при закрытии) — на настроенные адреса, tenant context восстанавливается.
- Автоматические действия: 3 правила Jivo по умолчанию, редактор условий/действий + JSON; движок правил в SDK, состояние страницы в localStorage сайта; приглашения/системные сообщения/офлайн-приглашение уходят в iframe exact-origin postMessage.
- Форма контактов: порядок/подписи, имя и телефон обязательны (требование сервера), e-mail опционально/обязательно, «до чата»/«во время»; согласия (стандартный 152-ФЗ шаблон `/widget/v1/channels/{id}/consent` или своя HTTPS-ссылка, согласие на рассылку); Google reCAPTCHA v3 — секрет шифруется (Crypt), write-only, проверка на сервере (action `identify`, порог).
- SDK теперь TypeScript (`resources/js/sdk/index.ts`) и собирается `npm run build` / `npm run build:sdk` в `public/sdk/aidesk.js` (tracked).

Проверено:
- Pest feature 59 PASS (882 assertions), включая 12 WidgetTest: publish/immutable, tenant/role/origin/unsafe config, отделы, legacy upgrade, секрет captcha (не в editor/public/frame, нельзя подменить ciphertext), captcha через Http::fake, email/marketing/identity_locked, rating (идемпотентность, 409, шкала, resolved, disabled), presence + consent page (экранирование), фильтр операторов, e-mail уведомления.
- `npm run build` (strict TS + app + SDK) PASS, Pint --test PASS, Composer validate --strict PASS.
- Playwright `widget.spec.ts` desktop + mobile PASS (по ~30 с, системный Chrome, отдельная SQLite БД/порт 8011, реальный Reverb): UI-редактор → publish → one-script SDK на внешнем origin → форма контактов → сообщение/файл/retry → Inbox → ответ → read receipts → reconnect → reload → изоляция второго сайта; preview не делает session/messages/identify/rating запросов.
- Визуальная проверка настроек и Stage в браузере; screenshots мобильного окна просмотрены.

Ограничения / BLOCKED:
- reCAPTCHA: реальная проверка Google без боевых ключей не выполнялась (покрыто Http::fake + e2e без captcha). Нужны ключи владельца домена.
- Отправка e-mail проверена array-транспортом; реальный SMTP не настраивался.
- Звук/уведомления вкладки только базовый beep; browser push не включён (правило AGENTS: только после клика).
- Языки окна — только русский (поле выбора есть, остальные не заявлены). Интеграции Jivo (Telegram/CRM/...) вне объёма.
- Полный Playwright suite (inbox/routing/access/…) и infrastructure на MySQL после этих изменений не перезапускались; `widget.spec.ts` обновлён под новый UI, остальные specs не менялись.
- `composer audit` (83 advisories в 14 пакетах, в т.ч. guzzle) и `npm audit` (vite 7.0–7.3.7 critical dev-server, semver moderate) — ранее существовавшие, зависимости не обновлялись; требуется отдельное решение об обновлении.
- Production deployment не выполнялся. Коммит не создавался.

Следующий конкретный шаг: полный Playwright + infrastructure gate на локальной MySQL, затем PR в develop; после — Phase 7 (контракт интеграции/outbox адаптеры).

Изменение виджета (18.12.2026): из окна посетителя убраны прикрепление файла и скачивание истории диалога; добавлен выбор из 20 эмодзи (кнопка «Эмодзи», вставка в позицию курсора). Убран декоративный «листик» у ярлыка и шапки; скругление шапки/окна/ярлыка 8px 8px 0 0. Файлы оператора, присланные посетителю, по-прежнему скачиваются; серверные upload endpoints не менялись. widget.spec.ts обновлён (нет attach/download/leaf, 20 эмодзи) — desktop и mobile PASS, 
pm run build PASS.

Изменение виджета (18.12.2026, 2): кнопка «×» («Закрыть чат») всегда внутри шапки окна (внешний круглый .aw-close убран). Шапка на десктопе с курсором move: удержание и перетаскивание растягивает окно вверх/в сторону до размера экрана (минимум 300×320; SDK владеет размером iframe, iframe шлёт только idesk:resize dx/dy по точному origin, двойной клик — сброс; mobile/preview/compact не затронуты). Телефон в форме контактов — строгая маска +7 (___) ___-__-__ (призрачная маска, вставка 8…/7…/+7…, pattern); сервер по-прежнему нормализует номер. widget.spec.ts: close/reopen, resize/max/reset, маска — desktop и mobile PASS (изолированный sqlite + Chrome), npm run build PASS.

Изменение виджета (19.12.2026): узоры 11–20 (шестиугольники, зигзаг, точки, круги, чешуя, кубы, ромбы, искры, шахматка, диалоги); каталог из 10 иконок кнопки (design.icon, Lucide ISC + прежнее облачко) — в круглой кнопке и справа в прямоугольной. Дизайн/ПК: предпросмотр без отдельного блока — виджет закреплён внизу страницы (LiveWidget, форма круглая/прямоугольная применяется сразу). Дизайн/Мобильная: только круглая кнопка, расположение Слева/Справа, отступ, иконка, цвет кнопки (design.mobile.use_desktop_color/color), предпросмотр в макете телефона (PhoneStage). Pest WidgetTest 13 PASS, widget.spec desktop+mobile PASS, npm run build PASS.

Изменение Inbox (19.12.2026): новый ввод оператора (по образцу 21st.dev ai-mascot-input без маскота; реестр 21st.dev отдал 403, компонент воссоздан вручную) — `components/inbox/Composer.tsx`. Слева закреплены кнопка настроек и выпадающий список «Шаблоны» (шаблоны активной группы, снизу полоса групп с прокруткой колесом), в центре слайдер личных быстрых ответов (колесо мыши над областью листает по горизонтали), справа закреплены Эмодзи (20 шт.) и круглая «Отправить». Модальное окно «Быстрые ответы» (`personal-quick-replies.tsx`): группы и кнопки с drag-and-drop (dnd-kit, MIT), перенос кнопки между группами. Backend: личные `quick_reply_groups`/`quick_reply_buttons` (миграция 2026_12_19_000001, tenant FK, лимиты 30/200), `/api/v1/quick-reply-groups|buttons` + `order`, только владелец (чужой — 404). Прикрепление файла в вводе оператора убрано (API сохранён), старый общий UI быстрых ответов удалён (таблица/API сохранены). Проверки: Pest 61 PASS (новый QuickReplyTest), Pint PASS, npm run build PASS, inbox.spec.ts и widget.spec.ts desktop+mobile PASS на изолированном sqlite + Chrome (inbox.spec теперь использует E2E_BASE_URL). Временный диалог и группы Р1/Р2 созданы в локальной БД для ручной проверки.
Изменение Inbox (19.12.2026, 2): popover «Эмодзи» исправлен (сетка 5×4 вместо узкой колонки); убрана подсказка «Ctrl + Enter…» под вводом и подзаголовок в модальном окне «Быстрые ответы». Все прокручиваемые области (история переписки, список диалогов, карточка клиента, рабочие зоны Виджеты/Распределение/Организация, список шаблонов, слайдер и группы, модальное окно) переведены на shadcn ScrollArea (components/ui/scroll-area.tsx, @radix-ui/react-scroll-area, MIT); для остальных нативных скроллов — тонкий скроллбар в app.css. inbox.spec + widget.spec desktop/mobile PASS, npm run build PASS.

Изменение Inbox (19.12.2026, 3) — редизайн страницы «Диалоги» по образцу Jivo/Авито: единая рамка без двойной шапки (действия и доступность оператора в шапке приложения), список 360px с иконкой канала (`inbox/channel.tsx`, справочник website/avito/autoru + запасной вариант), таймером ожидания (только если последним писал клиент; спокойно <5 мин, предупреждение ≥5, просрочка ≥15), вкладками со счётчиками (`GET /api/v1/conversations/counts`), фильтрами в Popover вместо нативных select, статусом доступности выпадающим меню. Лента: шапка диалога с действиями «Принять / Передать / Закрыть / Вернуть» (`ConversationActions.tsx`), разделители дней, группировка сообщений одного автора ≤5 мин, системные события (activity) в ленте, пустое состояние, кнопка «К последним сообщениям». Карточка клиента — аккордеон; блок «Контекст визита»: страница входа, источник, UTM, браузер/ОС/устройство. Backend: миграция 2026_12_19_000002 (visitor_sessions.landing_url/referrer/utm/user_agent), `App\Chat\VisitContext` сохраняет только origin+path и `utm_*` ≤100 символов, UA ≤255, некорректные значения молча игнорирует; `visit` отдаётся только в карточке одного диалога (не в списках), tenant-политики прежние; payload дополнен `last_sender`, `created_at`. SDK при создании сессии передаёт `landing_url`/`referrer` (запрос сайта, Origin сайта обязателен). Исправления: контейнер ленты (Radix Root задаёт inline `position: relative`, поэтому ScrollArea обёрнута в `absolute inset-0`); `Panel` в настройках теперь `<section>` с `<h2>`. Проверки: Pest 63 PASS (VisitContextTest), Pint PASS, `npm run build` (strict TS) PASS; e2e на изолированном sqlite + Chrome desktop+mobile PASS: inbox, widget, routing, access (routing.spec теперь использует E2E_BASE_URL). НЕ реализовано (нет источника данных/интеграций): контекст объявления/карточки товара Авито/Авто.ру, теги диалога, онлайн-присутствие посетителя, слияние контактов в UI, возможности композера по каналу. Коммиты не создавались; тестовые диалоги #1 и #2 остались в локальной БД.
Изменение настроек (19.12.2026, 4) — страницы «Организация и команда» и «Распределение» переработаны (общие блоки `components/settings/kit.tsx`: PageHeader, Section, EmptyState, Toast). Организация: вкладки «Организация / Структура / Сайты / Сотрудники» со счётчиками и якорем `#вкладка`, форма данных с выбором часового пояса из списка и кнопкой «Сохранить» только при изменениях, «Быстрый старт» (чек-лист и ссылки на виджет и распределение), автосалоны и отделы списками с пояснениями и счётчиками сайтов/сотрудников, сайты таблицей, сотрудники таблицей с поиском, ролью и пояснением прав роли; добавление/изменение в диалогах (пароль: генератор, показать, скопировать), уведомления вместо баннера. Распределение: вкладки «Правила» и «Операторы»; схема «как это работает»; по каждому каналу строки «Общая очередь» и отделы со статусом Включено/Выключено/Не настроено и сводкой; диалог правила (переключатель, способ назначения карточками, список операторов с живым статусом и поиском, «Выбрать всех», резерв); таблица операторов (статус сейчас, одновременные диалоги, сводка расписания) и диалог нагрузки/расписания (счётчик ±, пресеты «Будни 09–18» / «Каждый день»). Backend и API не менялись. Проверки: tsc/`npm run build` PASS, Pint и Pest 63 PASS (backend не менялся), e2e на изолированном sqlite + Chrome desktop+mobile PASS: access.spec и routing.spec (обновлены под диалоги и вкладки), визуально проверены desktop и mobile 390px. Не сделано: удаление автосалонов/отделов/сайтов/сотрудников и сброс пароля сотрудника (нет API), приглашение по e-mail, тёмная тема не просматривалась отдельно.
Изменение Inbox/Посетители (19.12.2026, 5) — источник перехода, раздел «Посетители» и аватары. Backend: `App\Chat\TrafficSource` (Прямой/Яндекс/Google/Telegram/Max/VK/Авито/реферал + признак «Платный клик»: utm_medium, yclid/gclid/vkclid, рекламные хосты; значения click-id не хранятся), `GeoLocator` (локальная DB-IP Lite через geoip2, при отсутствии файла гео пусто), `VisitorTracker`, модель `Visitor` (миграция 2026_12_19_000003, tenant FK, `visitor_sessions.visitor_id`), маяк `POST /widget/v1/channels/{id}/visits` (Origin сайта, throttle, 403 при выключенном отслеживании), `GET /api/v1/visitors` (chat.view, scope online/recent, поиск, каналы, сегменты, 300 записей, IP только chat.manage), эвристика интереса (не ML), `aidesk:prune-visitors` (90 дней, ежедневно) и `aidesk:geoip-update` (ежемесячно). SDK: opt-in `options.track_visitors` (по умолчанию выключено; переключатель в «Виджеты сайтов»), локальный случайный ключ, пинг 30 с и при смене URL. Frontend: страница `/visitors` (таблица desktop, карточки mobile, фильтры «Каналы»/«Сегменты», поиск, обновление каждые 10 с, карточка посетителя в Sheet), пункт «Посетители» в меню, `SourceChip` (буквенные метки + мегафон у платных), «Контекст визита» в карточке клиента дополнен источником/гео/визитами; аватары: эмодзи-зверь на пастельном градиенте + имя («Бодрый Пёс») детерминированно из seed (`lib/avatar.ts`, `VisitorAvatar`) — в списке, ленте, шапке и карточке. Проверки: Pest 87 PASS (+TrafficSourceTest, VisitorTrackingTest), Pint PASS, `npm run build` PASS (strict TS), e2e на изолированном sqlite + Chrome desktop+mobile PASS: новый `visitors.spec.ts` (настоящий SDK на внешнем origin, UTM+referrer Яндекс → строка «Платный клик · Яндекс», карточка, поиск, изоляция tenant) и access/routing/inbox/widget. composer audit показывает ранее существовавшие advisories (не связаны с изменением). НЕ реализовано: провайдер/ASN в гео (нужна отдельная ASN-база), контекст объявления Авито/Авто.ру, realtime Visitors (сейчас polling 10 с), флаги стран (Windows не рендерит emoji-флаги), приглашение написать посетителю первым. Коммиты не создавались. Для проверки в dev включите «Показывать посетителей сайта» в настройках виджета и опубликуйте; файл GeoIP загрузите `php artisan aidesk:geoip-update`.
Изменение навигации/Управление (19.12.2026, 6) — по аудиту Jivo. Главное меню: «Диалоги», «Посетители», «Управление» (`/settings/*`); второй уровень (`layouts/settings-layout.tsx`): СИСТЕМА — Каналы связи, Сотрудники, Организация, Маршрутизация чатов; МОИ — Настройки приложения, Мой профиль, «Выйти из учётной записи». Прежние пункты «Распределение» (теперь «Маршрутизация чатов») и «Виджеты сайтов» (теперь «Каналы связи» → «Настроить») убраны из главного меню; URL `/settings/organization|routing|messenger` сохранены. Новое: `/settings/channels` (список каналов, операторы с онлайн-точкой, график 7 дней, «Обращений / в очереди», каталог каналов — остальные помечены «Скоро» без подключения), `/settings/profile` (имя, emoji-аватар, смена пароля с проверкой текущего; миграция 2026_12_19_000004 `users.avatar_seed`), `/settings/app` (Общие: тема светлая/тёмная/как в системе и браузерные уведомления; Звуки: включатель + звук нового обращения/сообщения клиента/захода посетителя, синтез Web Audio без файлов; Горячие клавиши: принять, выше/ниже по списку, завершить, передать — по умолчанию Alt(+Shift)-сочетания, переназначаются, дубль и сочетание без Ctrl/Alt/Win отклоняются; работают в «Диалогах» через `ConversationActions`). Статус оператора («Принимаю чаты/Отошёл/Не в сети») теперь в шапке каждой страницы и в меню аккаунта (общий store, один heartbeat). Аватар сотрудника — тот же emoji-генератор. Проверки: Pest 91 PASS (+ProfileAndChannelsTest), Pint PASS, `npm run build` PASS, e2e на изолированном sqlite + Chrome desktop+mobile PASS: новый `management.spec.ts` (меню, каналы → «Настроить», профиль/аватар, неверный пароль, тема/звук/горячая клавиша после перезагрузки, статус из меню аккаунта) и access/routing/inbox/widget/visitors. Ограничения: звуки и горячие клавиши работают только пока открыты «Диалоги»/«Посетители» (realtime-подписка живёт на странице Диалогов); личные настройки не синхронизируются между устройствами; «подсказки при наборе», выбор языка, двухфакторная защита, Telegram-уведомления, свои статусы сотрудников (Lunch break и т. п.) и вкладки «Отделы/Статусы» в «Сотрудниках», табличный архив диалогов, темы обращений НЕ реализованы — следующий шаг. Страница «Организация и сотрудники» пока единая (вкладка «Сотрудники» открывается через `#team`).

Изменение UI-единообразия (19.12.2026, 7) — все нативные `<select>` приложения заменены на shadcn Select (`components/ui/select.tsx`, `@radix-ui/react-select`) через обёртки `Choice`/`SelectField` в `components/Field.tsx` (пустое значение кодируется служебным значением, т.к. Radix запрещает пустые); `NativeSelect` и `inputClass` удалены. Обычные `<button>`/`<textarea>`/`<input type=color>` вне `ui/` переведены на shadcn Button/Textarea/Input. Табы переведены на shadcn Tabs: разделы настроек канала (Виджеты), «Мои/Все/Входящие» в списке диалогов, переключатель «Ответ клиенту / Заметка». Не менялись: публичный виджет посетителя (`WidgetRuntime.tsx`, собственный бандл и CSS `aw-*`, нативный select отдела) и кнопки-превью виджета в `Stage.tsx`. E2E-селекторы обновлены (combobox → option, role tab/tablist). Проверки: tsc/`npm run build` PASS, Pint PASS, Pest 91 PASS, e2e на изолированном sqlite + Chrome desktop+mobile: access, management, routing, inbox, widget, visitors — 14/14 PASS. Коммиты не создавались.

Изменение (19.12.2026, 8) — упрощение виджета и фото профиля. Виджет: «Название компании» и «Юридический адрес» в стандартном согласии больше не обязательны для публикации (создал канал — опубликовал); страница `/widget/v1/channels/{id}/consent` подставляет название организации, если компания не указана, и не выводит пустой адрес. Профиль: аватары-животные у сотрудников заменены на фото — загрузка своего (JPG/PNG/WebP до 5 МБ, 64–8000 px, центрируется в квадрат 256×256 и пересохраняется JPEG без метаданных, приватный диск `local`, отдача `GET /avatars/{user}` только вошедшим сотрудникам той же организации) и выбор из галереи `public/images/avatars/people/*.jpg` (список подхватывается автоматически); без фото показываются инициалы. Миграция 2026_12_19_000005 (`users.avatar_path`). Эмодзи-аватары остаются только у посетителей/клиентов. Проверки: Pest — см. итог, Pint PASS, `npm run build` PASS, e2e management+widget+access desktop+mobile 8/8 PASS на изолированном sqlite. Галерея пока пустая: нужны фото с понятной лицензией (решение пользователя).

## Продакшн chat.dealershtab.ru: развёрнут (19.12.2026)

- Брендинг Dealershtab «Чат», фон входа, `/` → `/login`, фото профиля (ветка main, коммит развёртывания указан в `git log`).
- Сервер: Hestia, веб-пользователь `user`, каталог `/home/user/web/chat.dealershtab.ru/public_html` (docroot `public`), PHP 8.4-FPM, Let's Encrypt, принудительный HTTPS.
- БД MariaDB `user_chat` (создана через Hestia). Redis 8 (127.0.0.1, пароль, AOF, noeviction) установлен 21.12.2026: `SESSION_DRIVER/CACHE_STORE/QUEUE_CONNECTION=redis` (predis), воркер `queue:work redis`. Секреты только в `.env` на сервере (не в git).
- systemd (Restart=always, автозапуск): `dealershtab-chat-reverb` (127.0.0.1:8091, nginx проксирует `/app/` на WSS), `dealershtab-chat-queue`. Планировщик — cron пользователя `user` (`schedule:run` каждую минуту, с `-d disable_functions=exec,system,passthru,shell_exec,popen`, иначе pcntl отключён).
- Проверено: HTTP→HTTPS, `/login`, вход владельца, `/inbox`, `/settings/messenger`, `/sdk/aidesk.js`, WSS-handshake Reverb (101), валидный сертификат.
- НЕ проверено на проде: полный цикл виджет → Inbox → ответ (нужны виджет и сайт); handshake Reverb не равен работающему чату.
- Обновление: `git archive main` → `/tmp` → распаковка в каталог, `composer install --no-dev -o`, `npm ci && npm run build`, `php artisan migrate --force`, `optimize`, `systemctl restart dealershtab-chat-queue dealershtab-chat-reverb`.
- Следующий шаг: создать виджет для сайта, проверить цикл в реальном браузере, настроить резервное копирование БД и `aidesk:geoip-update`; решить вопрос Redis.

## Обновление 21.12.2026: CAPTCHA, GeoIP, Redis

- Выключенная CAPTCHA не блокирует сохранение виджета: автозаполненные браузером значения (email/пароль) в полях ключей очищаются; при включённой — понятная ошибка на русском. Поля ключей получили autocomplete=off/new-password.
- GeoIP (DB-IP Lite City) установлен на проде. Россия — страна, регион и город по-русски (`RussianGeo`; неизвестные населённые пункты остаются как в базе), другие страны — только страна. Миграция `visitors.region`. Ежемесячное обновление — scheduler. `GEOIP_DATABASE_PATH` пустой теперь означает путь по умолчанию.
- Проверки: Pest 99 passed, Pint, `npm run build`; прод: вход, /inbox, /visitors, /settings/messenger, WSS 101, кэш/очередь через Redis.
## Обновление 21.12.2026 (2): анимации кнопки, IP/гео в диалоге

- Анимации кнопки виджета: `design.{desktop,mobile}.animation` (наведение, анимация покоя + интервал, анимация окна диалога + длительность; для прямоугольной кнопки — масштаб/пульсация/вибрация), живой предпросмотр в конструкторе, уважает prefers-reduced-motion, демо `public/demo/widget-animations.html`. По умолчанию для круглой кнопки наведение открывает диалог.
- IP и «Откуда» в карточке диалога: причина отсутствия — данные брались только из `Visitor`, а он создаётся лишь при включённом «Показывать посетителей сайта». Теперь при создании сессии чата IP и гео сохраняются в `visitor_sessions` (миграция 2026_12_21_000002), карточка использует их, если нет `Visitor`. IP видят только пользователи с `chat.manage`; в visitor API/realtime не попадает; `aidesk:prune-visitors` обнуляет IP сессий старше 90 дней. Гео — только по публичным адресам (локальные/приватные дают пусто). Старые диалоги без сохранённого IP останутся без данных.
- Проверки: Pest 101 passed, Pint, `npm run build` PASS.

## Обновление 21.12.2026 (3): шаблонные фото сотрудников

- Фото-шаблоны: `public/images/avatars/operators/{female,male}/*_NN.webp` (по 30 шт., переданы заказчиком). Поле `users.gender` (enum `Gender`, миграция 2026_12_21_000003). При создании сотрудника пол обязателен, фото выбирается случайно из шаблонов этого пола (`avatar_seed = photo:<id>`). Сотрудник в «Мой профиль» может выбрать другой шаблон (переключатель «Женские/Мужские»), загрузить своё фото или удалить. Старые аккаунты без пола фото не получают автоматически. Список сотрудников показывает фото.
- Проверки: Pest 102 passed, Pint, `npm run build`. E2E не запускались (обновлены только данные создания сотрудника).

## Обновление 21.12.2026 (4): оператор в окне виджета (как в Jivo)

- Если операторы канала в сети, в окне чата под шапкой показывается один из них: фото, зелёная точка, только имя (первое слово имени) и подпись («Консультант», настраивается: «Дизайн → Текст → Подпись под именем оператора»). Включается переключателем «Показывать оператора в окне чата» (`options.show_agent`, по умолчанию включено). Офлайн — карточки нет. Предпросмотр в конструкторе показывает образец «Мария».
- Выбор: `Presence::agent` — случайный, но стабильный 10 минут и разный по каналам среди операторов, у которых статус «Принимаю чаты» и свежий heartbeat (учитывается список операторов канала). Это только витрина; реальное назначение диалога делает маршрутизация. Публичны только имя и фото: шаблонные фото — статические файлы; загруженные отдаются через подписанную ссылку `/avatars/{id}/public` (до 2 часов, `signed:relative`, throttle).
- SDK передаёт `agent` в iframe вместе с presence и обновляет при смене (опрос раз в минуту). Фото рядом с сообщениями оператора в ленте пока не показываются (там инициал) — следующий шаг.
- Проверки: Pest — полный прогон, Pint, `npm run build`. Визуально в браузере не проверялось.

## Обновление 21.12.2026 (5): оператор в шапке виджета

- Карточка оператора (фото, точка статуса, имя, подпись) теперь в шапке окна вместо текста «Напишите ваше сообщение / Операторы онлайн». Без оператора шапка прежняя. Когда в диалоге ответил оператор, шапка показывает того, кто ответил последним (точка серая, если он вышел из сети), а рядом с его сообщениями — его фото. Для посетителя имя оператора теперь только первое слово (`ChatPayload::visitorMessage`), фото — публичный шаблон или подписанная ссылка. Исправлено: список сообщений посетителя не загружал поля фото у оператора.
- Проверки: Pest 103 passed, Pint, `npm run build`. Визуально в браузере не проверялось.

## Обновление 21.12.2026 (6): мягкий запрос контактов и настраиваемые согласия

- Новые виджеты по умолчанию запрашивают контакты после первого сообщения (`contact_form.when = during`): сначала приветствие и быстрые ответы, после сообщения — карточка «Представьтесь, пожалуйста» («Ваше сообщение отправится сразу после этого шага»). У уже опубликованных виджетов значение не менялось — переключается в «Форма контактов».
- Согласия: `consents.enabled` + `consents.items` (до 5; `id`, `required`, `text`). Ссылка в тексте записывается как `[слова](https://адрес)` либо `[слова](standard)` (страница компании, создаётся автоматически по `consents.personal.company/address`). В конструкторе: список флажков, кнопка «Вставить ссылку» (выделенные слова → ссылка, выбор «Страница компании / свой документ»), предпросмотр флажка, обязательное/необязательное, порядок, шаблоны. Рендерятся только https-ссылки без логина/пароля; прочая разметка остаётся текстом. Старые настройки (`personal.type/url`, `mailing`) преобразуются при чтении в items.
- Сервер: `identify` проверяет, что все обязательные пункты опубликованной конфигурации есть в `consents_accepted`; формулировки принятых пунктов сохраняются в `visitor_sessions.consents` (миграция 2026_12_21_000004; не отдаётся посетителю). `consent` остаётся только для каналов без публикации. При выключенном подтверждении согласие не сохраняется (`consented_at = null`). Отметка «рассылка» = пункт с id `mailing`.
- Проверки: Pest 105 passed, Pint, `npm run build`. E2E не запускались (обновлены: widget.spec включает «Сразу при открытии чата», запросы identify дополнены `consents_accepted`). Визуально редактор и окно не проверялись в браузере.

## Обновление 21.12.2026 (7): статус отправки сообщения

- Виджет и Inbox: отправляемое сообщение сразу появляется в ленте (в виджете приглушённое, пока уходит). Кнопка «Повторить отправку» больше не мигает при каждой отправке. Если исход неизвестен (сеть), под сообщением красным: «Не доставлено», действия «Повторить» (иконка круговой стрелки, тот же `client_message_id` — дубля не будет) и «Отменить»/«Изменить текст» (возвращает текст в поле). Если сервер отказал окончательно (4xx), текст возвращается в поле и показывается причина.
- E2E-селекторы повтора обновлены (`Повторить`); e2e не запускались.

## Обновление 21.12.2026 (8): форма контактов — три режима

- `contact_form.when`: `never` (по умолчанию для новых виджетов), `during`, `before`. Опубликованные раньше виджеты сохраняют свой режим.
- `never`: форма и согласия не показываются, посетитель пишет сразу. Сервер при первом сообщении (или загрузке файла) создаёт анонимный Contact «Посетитель №{id}» с `phone=null` (`App\Chat\AnonymousContact`, миграция `2026_12_21_000005` делает `contacts.phone` nullable). В режимах `during`/`before` сервер по-прежнему отвечает 403 `identity_required` без идентификации.
- Оператор: `PATCH /api/v1/conversations/{id}/contact` (`name` и/или `phone`, policy `reply`, номер нормализуется как при идентификации, lock Organization → Conversation → Contact). В карточке клиента — карандаш для имени; номер в сообщении клиента кликабелен: «Сохранить в контакты» / «Скопировать».
- Согласия в режиме `never` не собираются (форма не показывается): нужно решить юридически, если клиент сам пишет номер в чат. Отдел в этом режиме не выбирается, капча на сообщения не применяется (только на identify).
- Проверки: pest 107 passed, build/tsc OK, pint OK. E2E не запускались (первый виджет в widget.spec выбирает «Сразу при открытии чата» — текст радио изменён, совпадение по подстроке сохраняется).

## Обновление 21.12.2026 (9): новый диалог в той же сессии и автозавершение

- `conversations.visitor_session_id` больше не unique (миграция `2026_12_21_000006`): после закрытия диалога первое же сообщение посетителя создаёт новый Conversation той же сессии и того же контакта (попадает в очередь, routing как обычно). Повтор сообщения с тем же `client_message_id` находит диалог, который уже создан, и не открывает третий (payload conflict = 409). Блокировки: VisitorSession → Organization → Conversation.
- Маркеры доставки/прочтения посетителя перенесены в `conversations.visitor_last_read_sequence/visitor_last_delivered_sequence` (последовательности начинаются заново в каждом диалоге); `visitor_sessions.last_*_sequence` больше не используются. ACK применяется к новейшему диалогу.
- API посетителя: `/conversations/current` и `/messages` относятся к новейшему диалогу (`meta.conversation_id`), новый `GET /conversations/previous` отдаёт публичные сообщения прежних диалогов (до 100, поле `dialog`); скачивание файлов доступно из любых диалогов своей сессии.
- Виджет: кнопка «Завершить сессию на этом устройстве» убрана; при закрытом диалоге показывается «Начать новый диалог», прежние диалоги остаются выше с разделителем «Диалог завершён».
- Автозавершение: опция канала `options.auto_close_hours` (0 = выкл., по умолчанию 24; редактор «Опции»), команда `aidesk:close-idle` каждые 10 минут закрывает только принятые (`open`) диалоги без сообщений дольше срока; activity actor=null («Система»), outbox `conversation.status_changed`, письмо с логом как при ручном закрытии. Диалоги в очереди не закрываются.
- Проверки: pest 109 passed, infrastructure (MySQL/Redis) 7 passed, build/tsc OK, pint OK. E2E не запускались, браузером не проверялось.

## Обновление 21.12.2026 (10): кнопки действий в шапке диалога

- Шапка диалога: закрепить (личный pin, значок под временем в списке, закреплённые сверху), пригласить коллегу (получает доступ к просмотру и ответу, диалог остаётся за ответственным), передать (сотруднику с флагом «ответственный» или отделу), чёрный список (+«Это спам»), выйти из диалога (для приглашённых), «Решён», кнопка правой панели.
- Backend: `ParticipationController`, `GET /api/v1/team`, миграция `2026_12_21_000007` (`conversation_pins`, `conversation_participants`, `visitors.blocked_at/is_spam`, `visitor_sessions.blocked_at`). Блокировка проверяется в `VisitorCredential` и при открытии сессии; виджет показывает «Чат для вас недоступен.».
- `ConversationPolicy::assign` теперь разрешает ответственному оператору передать свой диалог.
- Проверки: `npm run build`, pint, pest 110 passed, infrastructure 7 passed. E2E inbox не запускался: порт 8091 занят другим проектом (sindi-podpiska); шаги передачи в `inbox.spec.ts` обновлены, но не прогнаны. В браузере вручную не проверено.
- Ограничение: чёрный список привязан к браузеру/сессии; очистка localStorage даёт новую сессию. Интерфейса разблокировки нет.
- Не задеплоено на прод: ждёт миграции 000006 и 000007.

## Обновление 21.12.2026 (11): лимиты запросов виджета

- Лимиты в `config/chat.php` (`limits`), применяются в `AppServiceProvider`: сообщения 30/мин и 500/сутки на сессию, 120/мин и 1000/час на IP+канал; сессии 20/мин и 120/час на IP+канал; загрузки 5/мин на сессию и 20/мин на IP; чтение (`messages`, `current`, `previous`, `realtime`) 240/мин на сессию и 1200/мин на IP; квитанции delivered/read/revoke 120/мин; скачивание 60/мин. Ответ 429 с Retry-After, виджет повторяет запрос.
- Дисковая квота не вводилась (по решению владельца: загрузка фото не планируется).
- Тест `WidgetTest` «rate limits visitor traffic…». Проверки: pest, infrastructure. Реальную нагрузку и лимиты Nginx/PHP-FPM не проверяли.

## Обновление 21.12.2026 (12): суперадминистратор и создание компаний

- Мультитенантность: у каждого пользователя `organization_id`; контекст берётся из аутентифицированного пользователя, модели чата с fail-closed global scope.
- Роль `super_admin`: аккаунт без организации, единственное право `platform.manage`. Раздел `/platform`: список компаний и создание компании вместе с её администратором (роль `owner`) в одной транзакции. Суперадминистратор не видит диалоги, настройки и API компаний (403).
- Администратор компании входит и создаёт сотрудников только своей компании; выдать роль `super_admin` из компании нельзя.
- Команда `php artisan aidesk:super-admin {email} [--name=]` создаёт аккаунт или меняет пароль (скрытый ввод).
- Тест `tests/Feature/PlatformTest.php`. Проверки: build, pint, pest, infrastructure; в браузере локально: вход, создание компании, вход администратора, добавление сотрудника, 403 в обе стороны, мобильная ширина.

## Обновление 21.12.2026 (13): общие быстрые ответы

- Миграция `2026_12_21_000008`: у групп и кнопок быстрых ответов флаг `shared`. Общие создаёт владелец или администратор (`team.manage`), их видят все операторы компании. Оператор может вставить текст, но не может изменить, удалить или переставить общий шаблон (403). Личные шаблоны по-прежнему только свои.
- В настройках быстрых ответов у администратора есть галочка «Общий доступ для всех». У оператора общие группы помечены замком.
- Проверки: pest 117, infrastructure 7, build. В браузере локально: администратор создал общую кнопку «Адрес», оператор вставил её в ответ и не увидел кнопок изменения.

## Обновление 22.12.2026 (14): личный фон переписки

- В «Настройки приложения» оператор выбирает один из 10 фонов: Каракули, Облака, Листья, Цветочки, Букет, Мрамор, Рельеф, Кирпич, Гламур, Черепа. Узор — тонкие линии того же оттенка, что и пастельный градиент, с лёгким размытием. Плитка 480 px стыкуется без швов: мотивы у края повторяются на соседней плитке. Входящие сообщения белые, исходящие — светлый оттенок той же темы. Настройка хранится в браузере (`chatWallpaper` в `aidesk-preferences-v1`) и на коллег не влияет. Неизвестный прежний идентификатор фона сбрасывается на «Каракули».
- В «Диалогах» фон занимает секцию «Переписка» ниже шапки. Форма ответа закреплена внизу, без верхней границы; поле ввода без рамки.
- В шапке рядом с «Решён» есть меню из трёх точек. Первый пункт — «Фон переписки»: снизу открывается панель без затемнения и без размытия, переписка остаётся видна. Клик по фону сразу меняет узор диалога.
- SVG собираются скриптом `scripts/generate-wallpapers.mjs` в `public/wallpapers/`.
- Проверки: `npm run build`. В браузере локально у оператора, диалог 45: «Каракули» на desktop и mobile; меню и нижняя панель без затемнения; живая смена «Облака», «Листья», «Мрамор», «Рельеф», «Кирпич»; превью в настройках.

## Обновление 22.12.2026 (15): исходные doodle-плитки и блоки сообщений

- Фон переписки берёт 10 исходных SVG из набора владельца: 8 плиток Plotcaster и `glamorous.svg` / `skulls.svg`. Геометрия плитки сохранена, заливка перекрашена под тему. Скрипт `scripts/tint-wallpapers.mjs` пишет файлы в `public/wallpapers/`. Прежний генератор тонких линий больше не используется.
- Плитка показана вдвое меньше исходного размера: Plotcaster 196 px, Гламур и Черепа 90 px. `background-repeat` и точный `background-size` стыкуют края без швов.
- В блоках сообщений текст 16 px, время внутри блока справа внизу. Имена клиента и оператора из блоков убраны; подпись «Внутренняя заметка» остаётся. Исходящий блок оператора ярче: для «Каракули» фон `#c8f09a`.
- Проверки: `npm run build`. В браузере локально у оператора, диалог 45: «Каракули» на desktop и узкой ширине, без имён в блоках, шрифт 16 px; живая смена «Облака» и «Черепа»; плитки стыкуются.

## Обновление 23.12.2026 (16): градиенты и пузыри как в Telegram Web

- С Telegram Web Chat Wallpaper сняты первые 10 плиток: градиент `linear-gradient(135deg, …)`, узор canvas `mix-blend-mode: soft-light` и `--opacity-max`/`opacity: 0.5`. Живой чат подтвердил тот же blend 0.5. Цвета блоков от темы, не от фона: входящие `#ffffff`, исходящие `#e3fee0`, текст `#000000`.
- Эти 10 градиентов стоят на наших фонах по порядку сетки Telegram: Каракули и Облака делят один оливковый градиент Telegram (плитки 1 и 2), дальше Листья…Черепа. Свои SVG сохранены. Узор рисуется чёрным с `fill-opacity: 1`, поверх градиента слой `soft-light` с opacity 0.5.
- У Plotcaster-плиток 1–8 viewBox обрезан с `0 0 104 104` до `2 2 100 100`: исходный файл оставлял поле 2 единицы, из‑за него на стыке была пустая полоса. Гламур и Черепа уже стыковались по краю `0 0 180 180`.
- Проверки: `npm run build`. В браузере локально, диалог 45: все 10 фонов, computed gradient/opacity/mix/пузыри совпали с аудитом; «Каракули», «Облака», «Листья», «Цветочки», «Букет», «Мрамор», «Рельеф», «Кирпич» без пустой полосы на стыке; узкая ширина и превью в настройках.

## Обновление 23.12.2026 (17): иконки статуса оператора

- В шапке и в меню аккаунта цветные точки статуса заменены иконками: «Принимаю чаты» — `CircleCheck`, «Отошёл» — `Clock3`, «Не в сети» — `WifiOff`. Те же иконки стоят на кнопке в шапке, на бейдже аватара в сайдбаре и в пункте «Статус».
- Активный пункт больше не отмечается чёрной точкой слева: как в Select, справа стоит галочка (`DropdownMenuRadioItem indicator="select"`). Роль `menuitemradio` сохранена.
- Кнопка статуса в шапке: `rounded-md`, высота 36px, радиус 8px — как у `Input` и `SelectTrigger`.
- На ширине до 767px три статуса открываются прямо в меню аккаунта: боковое подменю на 390px обрезалось справа.
- Из выпадающего списка статуса в шапке убраны подпись «Ваш статус» и разделитель: остаются только три пункта.
- Проверки: `npm run build`. В браузере локально, диалог 45: шапка и сайдбар на desktop и 390px, смена «Принимаю чаты» / «Отошёл» / «Не в сети», галочка у активного пункта, меню шапки без «Ваш статус».
- Коммиты `3cd47a6` и `14bdb40` в `develop` и `main`. На chat.dealershtab.ru выложен `main` `14bdb40`: `composer install --no-dev`, `npm ci && npm run build`, `optimize`, перезапуск queue/reverb. Проверено: `/login` 200, `/wallpapers/doodles.svg` и `skulls.svg` 200, `/sdk/aidesk.js` 200, WSS `/app/` 101, queue и reverb active. Полный цикл входа оператора на проде в этой выкладке не открывался.

## Обновление 23.12.2026 (18): «Запомнить меня» на входе

- На форме `/login` не было «Запомнить меня»: в таблице `users` уже есть `remember_token`, но форма и `Auth::attempt` этот флаг не передавали.
- Добавлена галочка «Запомнить меня». Если она включена, Laravel ставит remember-cookie; без неё сессия остаётся обычной. Выход по-прежнему сбрасывает вход.
- Проверки: `vendor/bin/pest` 118, `npm run build`. В браузере локально: галочка на desktop и 390px, вход с включённой галочкой, `remember_token` записан.
- Коммит `855e5c0` в `develop` и `main`, выложен на chat.dealershtab.ru. На форме входа продакшена галочка «Запомнить меня» есть.
- На сервере `mddevelop@yandex.ru` переведён в `super_admin` без организации, пароль сохранён. Удалены организация Dealershtab, сотрудники компании, сайты, виджеты, контакты, диалоги, сообщения и связанные записи. Остался один пользователь платформы, компаний нет. Схема БД не пересоздавалась.

## Обновление 23.12.2026 (19): карточка автомобиля с кнопки на сайте

- На кнопку «Написать менеджеру» можно повесить `chat-car-img`, `chat-car-name`, `chat-car-price`, `chat-car-url` (или те же имена с `data-`). SDK открывает чат и передаёт карточку через проверенный postMessage. Относительные адреса фото и страницы раскрываются от страницы сайта.
- Карточка не уходит сама: она встаёт черновиком над полем ввода. Клиент может изменить текст и нажимает «Отправить»; карточка и текст уходят одним сообщением. В первом сообщении диалога подставляется текст из настроек канала (`design.texts.car_hello`, по умолчанию «Здравствуйте, интересует этот автомобиль.»). Следующая машина в том же диалоге прикрепляет только карточку. Повторный клик до отправки заменяет черновик. Если контакты ещё не собраны, карточка ждёт форму; после «Продолжить» клиент отправляет её сам.
- Посетитель отправляет `POST /messages` с `card`: имя обязательно, цена и ссылки необязательны, только http(s) без логина. Сервер пишет нормализованную карточку в `messages.card` (миграция `2026_12_23_000001`). Пустой текст заменяется подписью из названия и цены; свой текст сохраняется. Оператор карточку отправить не может.
- Карточка видна в виджете и в Inbox: фото слева, справа название и под ним цена. Если есть ссылка, оператор нажимает карточку и открывает страницу автомобиля в новой вкладке. Текст клиента под карточкой тёмный и на светлом, и в тёмном виджете. Инструкция добавлена во вкладку «Установка». Первый текст карточки настраивается в «Каналы связи → Дизайн → Текст» отдельно для каждого сайта.
- Проверки: `vendor/bin/pest` 120 PASS, 1619 assertions; Pint PASS; `composer validate --strict` PASS; `npm run build` PASS. В браузере локально: поле первого текста в дизайне канала, публикация своего текста, клик с `chat-car-url`, ссылка в черновике и в Inbox, переход оператора на страницу автомобиля.
- Выложено на git и chat.dealershtab.ru: см. раздел (25).

## Обновление 23.12.2026 (20): меню «Управление» у оператора

- У оператора в «Управлении» больше нет групп «Система» и «Мои» и пункта «Организация». Остаются «Настройки приложения», «Мой профиль» и «Выйти из учётной записи». Пункт «Управление» открывает настройки приложения.
- Страница `/settings/organization` закрыта без права `directory.manage` (ответ 403). После входа оператор попадает в `/inbox`, владелец и администратор — по-прежнему в организацию.
- Проверки: `vendor/bin/pest` 120 PASS, 1619 assertions; Pint PASS; `composer validate --strict` PASS; `npm run build` PASS. В браузере локально: меню оператора на desktop и 390px, профиль, выход, повторный вход в Inbox; у владельца полное меню «Система» / «Мои» сохранено. Прямой запрос оператора к `/settings/organization` — 403.
- Выложено на git и chat.dealershtab.ru: см. раздел (25).

## Обновление 23.12.2026 (21): оператор без «Посетителей» и «Управления»

- В боковом меню оператора остаются «Диалоги». Пункты «Посетители» и «Управление» скрыты. Профиль и настройки приложения по-прежнему открываются из меню аккаунта.
- `/visitors` и `GET /api/v1/visitors` требуют право `visitors.view`. Его имеют владелец, администратор и руководитель; оператор получает 403.
- Перед выкладкой: `vendor/bin/pest` 120 PASS, 1619 assertions; Pint PASS; `composer validate --strict` PASS; `npm run build` PASS.
- Выложено на git и chat.dealershtab.ru: см. раздел (25).

## Обновление 23.12.2026 (22): список диалогов больше не мигает при обновлении

- `role="presentation"` в Inbox — внутренняя обёртка Radix ScrollArea. Каждые 15 секунд и при возврате фокуса список заново ставил `loading`, пустой экран сменялся спиннером, высота блока прыгала.
- Фоновое обновление списка больше не включает индикатор загрузки. Спиннер остаётся при первом открытии и при смене вкладки, поиска или фильтров.
- В браузере локально: пустой список «Входящие» 18 секунд без смены содержимого; открытый диалог 45 тоже без мигания обёртки.
- Выложено на git и chat.dealershtab.ru: см. раздел (25).

## Обновление 23.12.2026 (23): свёрнутое боковое меню

- В режиме `collapsible="icon"` шапка показывает только логотип Dealershtab, без текста «Dealershtab» и «Чат». Логотип занимает 32×32, как иконка в блоке shadcn sidebar-07.
- Нижний блок пользователя больше не обрезается: аватар 32×32 стоит по центру кнопки, имя и статус скрываются, как в `NavUser` shadcn. Значок статуса остаётся на аватаре.
- У свёрнутых кнопок меню возвращён `rounded-md` из стандартного `sidebar.tsx`.
- В браузере локально: свёрнутое и раскрытое меню оператора на Inbox.
- Выложено на git и chat.dealershtab.ru: см. раздел (25).

## Обновление 23.12.2026 (24): без скругления у свёрнутых кнопок меню

- Когда боковое меню скрыто до иконок, у `sidebar-menu-button` убран `border-radius`. В раскрытом меню скругление остаётся.
- В браузере локально: свёрнутые кнопки 32×32 с радиусом 0, раскрытые — 8px.
- Выложено на git и chat.dealershtab.ru: см. раздел (25).

## Обновление 23.12.2026 (25): выкладка карточек, прав оператора и бокового меню

- Коммиты `6fa43f8`, `8f7d86e` и `f288bca` запушены в `develop` и `main`.
- На chat.dealershtab.ru выложен `main` `f288bca`: `composer install --no-dev`, миграция `2026_12_23_000001`, `npm ci && npm run build`, `optimize`, перезапуск queue/reverb.
- Проверено: `/login` 200, `/sdk/aidesk.js` 200 и содержит `chat-car-name`, WSS `/app/` 101, queue и reverb active, миграция карточки в статусе Ran. Полный цикл входа оператора и клик по кнопке автомобиля на сайте в этой выкладке не открывались.

## Обновление 23.12.2026 (26): карточка и текст в одном блоке

- Сообщение с карточкой автомобиля больше не разваливается: фото, название, цена и текст клиента стоят в одном белом пузыре. Время остаётся внутри этого же блока.
- Поле ввода держит кнопку эмодзи и «Отправить» в отдельной нижней строке. Длинный текст растёт над ними и не закрывает кнопки. Панель эмодзи открывается над этой строкой.
- Полоса прокрутки переписки и поля ввода тонкая и светлая.
- Фото автомобиля показывается целиком, без обрезки по бокам: рамка 104×70, `object-fit: contain`. Так же в Inbox оператора.
- Проверено локально в браузере: черновик с длинным текстом, открытая панель эмодзи, отправленное сообщение «Volga K40» и тот же блок в Inbox владельца, диалог 50.
- Коммит `9a43c92` запушен в `develop` и `main`. На chat.dealershtab.ru выложен `main` `9a43c92`: `composer install --no-dev`, `npm ci && npm run build`, `optimize`, перезапуск queue/reverb. Миграций не было.
- Проверено: `/login` 200, `/sdk/aidesk.js` 200, WSS `/app/` 101, queue и reverb active, в исходниках продакшена есть `aw-has-car` и `object-fit:contain`. Полный цикл клика по кнопке автомобиля на живом сайте в этой выкладке не открывался.
