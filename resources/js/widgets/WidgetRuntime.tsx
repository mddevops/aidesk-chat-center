import {Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode} from 'react';
import {ArrowUp, Frown, Meh, RotateCw, Smile, Star, ThumbsDown, ThumbsUp} from 'lucide-react';
import {visitorEcho} from './realtime';
import {EMOJI} from './emoji';
import {renderConsent} from './consent';
import {isDark, rootVars, STATIC_CSS} from './theme';
import type {WidgetConfig} from './types';

type CarCard = {type?: string; name: string; price: string | null; image: string | null; url: string | null};
type Message = {delivery_status: string; created_at: string; id: number; sequence: number; body: string; card?: CarCard | null; sender_type: string; operator_name: string | null; operator_avatar_url?: string | null; kind?: string; dialog?: string; attachments: {id: number; name: string}[]};
type Pending = {client_message_id: string; body: string; attachment_ids: number[]; card?: CarCard | null};
export type PreviewView = 'chat' | 'buttons' | 'rating' | 'contact' | 'consent' | 'offline';
type Waiter = {resolve: (value: string) => void; reject: () => void};
declare global {
    interface Window {grecaptcha?: {ready: (callback: () => void) => void; execute: (key: string, options: {action: string}) => Promise<string>}}
}

/** Strict visitor phone mask: +7 (___) ___-__-__. */
const PHONE_MASK = '+7 (___) ___-__-__';
const PHONE_PATTERN = '\\+7 \\(\\d{3}\\) \\d{3}-\\d{2}-\\d{2}';
function maskPhone(raw: string, previous: string): string {
    const all = raw.replace(/\D/g, '');
    if (!all) return '';
    let digits = all;
    if (digits[0] === '7' || digits[0] === '8') digits = digits.slice(1);
    digits = digits.slice(0, 10);
    if (!digits && previous && raw.length < previous.length) return '';
    let out = '+7 (' + digits.slice(0, 3);
    if (digits.length > 3) out += ') ' + digits.slice(3, 6);
    if (digits.length > 6) out += '-' + digits.slice(6, 8);
    if (digits.length > 8) out += '-' + digits.slice(8, 10);
    return out;
}
const initial = (name: string) => (name.trim()[0] ?? 'О').toUpperCase();
function beep() {
    try {
        const context = new AudioContext(), oscillator = context.createOscillator(), gain = context.createGain();
        oscillator.frequency.value = 880; gain.gain.value = 0.04; oscillator.connect(gain); gain.connect(context.destination); oscillator.start();
        setTimeout(() => {oscillator.stop(); void context.close();}, 140);
    } catch { /* Autoplay may be blocked until the visitor interacts. */ }
}
function loadRecaptcha(key: string): Promise<void> {
    return new Promise((resolve, reject) => {
        if (window.grecaptcha) return resolve();
        const script = document.createElement('script');
        script.src = 'https://www.google.com/recaptcha/api.js?render=' + encodeURIComponent(key); script.async = true;
        script.onload = () => resolve(); script.onerror = () => reject(new Error('Не удалось загрузить защиту от спама.'));
        document.head.appendChild(script);
    });
}
function RatingIcons({scale, value, onPick}: {scale: 2 | 3 | 5; value: number; onPick: (score: number) => void}) {
    const icons = scale === 2 ? [ThumbsDown, ThumbsUp] : scale === 3 ? [Frown, Meh, Smile] : [Star, Star, Star, Star, Star];
    const names = scale === 2 ? ['Плохо', 'Хорошо'] : scale === 3 ? ['Плохо', 'Нормально', 'Хорошо'] : ['1', '2', '3', '4', '5'].map(n => n + ' из 5');
    return <div className="aw-scale" role="group" aria-label="Оценка">{icons.map((Icon, index) => {
        const score = index + 1, active = scale === 5 ? score <= value : score === value;
        return <button key={score} type="button" aria-label={names[index]} aria-pressed={active} onClick={() => onPick(score)}><Icon size={20} fill={scale === 5 && active ? 'currentColor' : 'none'}/></button>;
    })}</div>;
}
function Card({children, title, onClose}: {children: ReactNode; title?: string; onClose?: () => void}) {
    return <section className="aw-card" aria-label={title}>{onClose && <button type="button" className="aw-card-x" aria-label="Закрыть" onClick={onClose}>×</button>}{title && <h3>{title}</h3>}{children}</section>;
}

/** Round photo with the first letter as a fallback when there is no photo or it fails to load. */
function Face({name, url, className, children}: {name: string; url: string | null; className: string; children?: React.ReactNode}) {
    const [failed, setFailed] = useState<string | null>(null);
    return <span className={className} aria-hidden="true">{url && failed !== url ? <img src={url} alt="" onError={() => setFailed(url)}/> : initial(name)}{children}</span>;
}
function safeHttp(value: unknown): string | null {
    if (typeof value !== 'string' || !value) return null;
    try {const url = new URL(value); return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;} catch {return null;}
}
function readCar(data: Record<string, unknown>): CarCard | null {
    const name = typeof data.name === 'string' ? data.name.trim().slice(0, 200) : '';
    if (!name) return null;
    const price = typeof data.price === 'string' ? data.price.trim().slice(0, 80) : '';
    return {name, price: price || null, image: safeHttp(data.image), url: safeHttp(data.url)};
}
function carCaption(card: CarCard): string {return card.price ? card.name + '\n' + card.price : card.name;}
const CAR_HELLO = 'Здравствуйте, интересует этот автомобиль.';
function carHello(config: WidgetConfig): string {return (config.design.texts.car_hello ?? CAR_HELLO).trim();}
function cardOnlyBody(message: {body: string; card?: CarCard | null}): boolean {
    if (!message.card?.name) return false;
    return !message.body || message.body === carCaption(message.card) || message.body === message.card.name;
}
function CarView({card}: {card: CarCard}) {
    const [failed, setFailed] = useState(false);
    const body = <>
        {card.image && !failed && <img src={card.image} alt="" onError={() => setFailed(true)}/>}
        <span className="aw-car-text"><b>{card.name}</b>{card.price && <em>{card.price}</em>}</span>
    </>;
    return card.url ? <a className="aw-car" href={card.url} target="_blank" rel="noopener noreferrer" title="Открыть автомобиль">{body}</a> : <div className="aw-car">{body}</div>;
}

export function WidgetRuntime({configuration: c, channel = '', parentOrigin = '', preview = false, previewView = 'chat', embedded = false, compact = false, onClose}: {configuration: WidgetConfig; channel?: string; parentOrigin?: string; preview?: boolean; previewView?: PreviewView; embedded?: boolean; compact?: boolean; onClose?: () => void}) {
    const [credential, setCredential] = useState<string | null>(null);
    const token = useRef<string | null>(null);
    const waiters = useRef<Waiter[]>([]);
    const [booting, setBooting] = useState(!preview);
    const [identified, setIdentified] = useState(false);
    const [started, setStarted] = useState(false);
    const [messages, setMessages] = useState<Message[]>([]);
    const [body, setBody] = useState('');
    const [values, setValues] = useState({name: '', phone: '', email: ''});
    const [department, setDepartment] = useState('');
    const [accepted, setAccepted] = useState<Record<string, boolean>>({});
    const [askForm, setAskForm] = useState(false);
    const [queued, setQueued] = useState<string | null>(null);
    const [draftCard, setDraftCard] = useState<CarCard | null>(null);
    const offerCar = useRef<(card: CarCard) => void>(() => undefined);
    const helloPending = useRef(false);
    const [error, setError] = useState('');
    const [networkError, setNetworkError] = useState('');
    const [busy, setBusy] = useState(false);
    const [live, setLive] = useState(false);
    const [closed, setClosed] = useState(false);
    // «Начать новый диалог» after the previous one was closed; earlier dialogs stay above as history.
    const [fresh, setFresh] = useState(false);
    // An operator put this browser on the blacklist: the chat is closed for it.
    const [blocked, setBlocked] = useState(false);
    const [earlier, setEarlier] = useState<Message[]>([]);
    const convId = useRef<string | null>(null);
    const [pending, setPending] = useState<Pending | null>(null);
    // The message is on screen from the moment it is sent; only a real failure turns it red with a retry action.
    const [failed, setFailed] = useState(false);
    const [emojiOpen, setEmojiOpen] = useState(false);
    const input = useRef<HTMLTextAreaElement>(null);
    const [online, setOnline] = useState(c.online ?? true);
    const [agent, setAgent] = useState(c.agent ?? null);
    const [mobile, setMobile] = useState(false);
    const [invites, setInvites] = useState<string[]>([]);
    const [notes, setNotes] = useState<string[]>([]);
    const [offlineInvite, setOfflineInvite] = useState<{title: string; text: string} | null>(null);
    const [rated, setRated] = useState<number | null>(null);
    const [ratingScore, setRatingScore] = useState(0);
    const [ratingComment, setRatingComment] = useState('');
    const [ratingDismissed, setRatingDismissed] = useState(false);
    const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme:dark)').matches);
    const active = useRef(true);
    const recoveryRequested = useRef(false);
    const marked = useRef(0);
    const lastOperator = useRef(0);
    const cursor = useRef(0), historyBusy = useRef(false), scroll = useRef<HTMLDivElement>(null), atBottom = useRef(true);
    const endpoint = '/widget/v1/channels/' + channel;
    const dark = isDark(c.design.font.theme, systemDark);
    const fields = c.contact_form.fields.filter(field => field.enabled);
    const consentItems = c.consents.enabled ? c.consents.items : [];
    // «Не запрашивать»: the visitor writes at once and the server gives them an anonymous contact.
    const anonymous = c.contact_form.when === 'never';
    const showForm = !preview ? (!booting && !identified && !anonymous && (c.contact_form.when === 'before' || askForm)) : previewView === 'contact' || previewView === 'consent';
    const composerVisible = preview ? true : !booting && (identified || anonymous || (c.contact_form.when === 'during' && !askForm));
    const operatorCount = messages.filter(message => message.sender_type !== 'visitor').length;
    const ratingReady = c.rating.enabled && !rated && !ratingDismissed && !preview && (c.rating.logic === 'resolved' ? closed : operatorCount > 0 && messages.length >= c.rating.after_messages);
    const showRating = preview ? previewView === 'rating' : ratingReady;
    const vars = useMemo(() => rootVars(c) as CSSProperties, [c]);
    const greeting = online ? c.design.texts.greeting : c.design.texts.offline_message;

    function post(type: string, extra: Record<string, unknown> = {}) {if (!preview) parent.postMessage({type, ...extra}, parentOrigin);}
    // Holding the header stretches the host window; the host (SDK) owns the iframe size and clamps it to the screen.
    const resizable = !preview && !compact && !mobile && !!parentOrigin;
    const dragFrom = useRef<{x: number; y: number} | null>(null);
    const drag = {
        onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
            if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            dragFrom.current = {x: e.screenX, y: e.screenY};
            post('aidesk:resize', {phase: 'start'});
        },
        onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
            if (dragFrom.current) post('aidesk:resize', {phase: 'move', dx: e.screenX - dragFrom.current.x, dy: e.screenY - dragFrom.current.y});
        },
        onPointerUp: () => {dragFrom.current = null;},
        onPointerCancel: () => {dragFrom.current = null;},
        onDoubleClick: (e: ReactMouseEvent<HTMLElement>) => {if (!(e.target as HTMLElement).closest('button')) post('aidesk:resize', {phase: 'reset'});},
    };
    function resetSession() {
        token.current = null; setCredential(null); setStarted(false); setIdentified(false); setMessages([]); cursor.current = 0; marked.current = 0; lastOperator.current = 0;
        setPending(null); setDraftCard(null); setEmojiOpen(false); setRated(null); setRatingScore(0); setRatingComment(''); setRatingDismissed(false); setClosed(false); setFresh(false); setEarlier([]); convId.current = null; post('aidesk:forget');
    }
    async function request(path: string, method = 'GET', data?: unknown): Promise<any> {
        const form = data instanceof FormData;
        const response = await fetch(endpoint + path, {method, credentials: 'omit', signal: AbortSignal.timeout(15000), headers: {Accept: 'application/json', Authorization: 'Bearer ' + token.current, ...(data !== undefined && !form ? {'Content-Type': 'application/json'} : {})}, body: data === undefined ? undefined : form ? data : JSON.stringify(data)});
        const result = await response.json();
        if (!response.ok) {
            if (response.status === 401) resetSession();
            if (response.status === 403 && result.error?.code === 'blocked') setBlocked(true);
            const failure = new Error(result.errors ? Object.values(result.errors).flat().join(' ') : result.error?.message || 'Не удалось выполнить запрос.') as Error & {status: number};
            failure.status = response.status; throw failure;
        }
        return result;
    }
    function markRead() {
        const sequence = cursor.current;
        if (preview || !token.current || !active.current || !atBottom.current || document.visibilityState !== 'visible' || !sequence || sequence <= marked.current) return;
        marked.current = sequence;
        void request('/read', 'POST', {last_read_sequence: sequence}).catch(() => {if (marked.current === sequence) marked.current = 0;});
    }
    async function recover() {
        if (preview || !token.current) return;
        if (historyBusy.current) {recoveryRequested.current = true; return;}
        historyBusy.current = true;
        const recoveringToken = token.current;
        try {
            const current = await request('/conversations/current');
            if (recoveringToken !== token.current) return;
            const dialog: string | null = current.data?.id ?? null;
            if (dialog && convId.current && dialog !== convId.current) {
                // A new dialog started after the previous one was closed: the old one moves to the history above.
                await loadEarlier();
                if (recoveringToken !== token.current) return;
                setMessages([]); cursor.current = 0; marked.current = 0; lastOperator.current = 0;
                setRated(null); setRatingScore(0); setRatingComment(''); setRatingDismissed(false); setFresh(false);
            } else if (dialog && !convId.current) await loadEarlier();
            if (dialog) convId.current = dialog;
            setIdentified(current.identified); setClosed(current.data?.status === 'closed'); if (typeof current.data?.rating === 'number') setRated(current.data.rating);
            let more = true;
            while (more && token.current) {
                const result = await request('/messages?after_sequence=' + cursor.current);
                if (recoveringToken !== token.current) return;
                // Another dialog was opened between the two requests: start over instead of mixing sequences.
                if (dialog && result.meta.conversation_id && result.meta.conversation_id !== dialog) {recoveryRequested.current = true; return;}
                setMessages(old => {const map = new Map(old.map(m => [m.id, m])); for (const m of result.data) map.set(m.id, m); return [...map.values()].sort((a, b) => a.sequence - b.sequence).map(m => m.sender_type === 'visitor' ? {...m, delivery_status: m.sequence <= result.meta.operator_read_sequence ? 'read' : 'stored'} : m);});
                cursor.current = result.meta.next_after_sequence;
                more = result.meta.has_more;
            }
            if (cursor.current) await request('/delivered', 'POST', {last_delivered_sequence: cursor.current});
            setNetworkError('');
        } catch (e) {setNetworkError(e instanceof Error ? e.message : 'Соединение прервано. Повторяем подключение…');}
        finally {historyBusy.current = false; setBooting(false); if (recoveryRequested.current) {recoveryRequested.current = false; void recover();}}
    }
    async function loadEarlier() {
        try {setEarlier((await request('/conversations/previous')).data);} catch { /* The history above is optional. */}
    }
    function ensureSession(): Promise<string> {
        if (token.current) return Promise.resolve(token.current);
        return new Promise((resolve, reject) => {waiters.current.push({resolve, reject}); post('aidesk:start');});
    }

    useEffect(() => {
        const media = matchMedia('(prefers-color-scheme:dark)');
        const update = () => setSystemDark(media.matches); media.addEventListener('change', update); return () => media.removeEventListener('change', update);
    }, []);
    useEffect(() => {
        if (preview) return;
        const text = (value: unknown, max: number) => typeof value === 'string' ? value.slice(0, max) : '';
        const receive = (event: MessageEvent) => {
            if (event.origin !== parentOrigin || event.source !== parent || !event.data) return;
            const data = event.data;
            if (data.type === 'aidesk:credential') {
                const value = data.credential;
                if (typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)) {
                    token.current = value; setCredential(value); setStarted(true);
                    waiters.current.splice(0).forEach(waiter => waiter.resolve(value));
                } else setBooting(false);
            }
            if (data.type === 'aidesk:error') {setBusy(false); setError('Не удалось начать чат. Попробуйте ещё раз.'); waiters.current.splice(0).forEach(waiter => waiter.reject());}
            if (data.type === 'aidesk:visible') {active.current = data.visible === true; setMobile(data.mobile === true); if (active.current) void recover();}
            if (data.type === 'aidesk:presence') {
                setOnline(data.online === true);
                const next = data.agent as {name?: unknown; avatar_url?: unknown} | null | undefined;
                setAgent(next && typeof next.name === 'string' ? {name: next.name.slice(0, 40), avatar_url: typeof next.avatar_url === 'string' && next.avatar_url.startsWith('/') ? next.avatar_url : null} : null);
            }
            if (data.type === 'aidesk:invite' && text(data.text, 500)) setInvites(old => old.includes(text(data.text, 500)) ? old : [...old, text(data.text, 500)]);
            if (data.type === 'aidesk:system' && text(data.text, 500)) setNotes(old => old.includes(text(data.text, 500)) ? old : [...old, text(data.text, 500)]);
            if (data.type === 'aidesk:offline_invite' && text(data.text, 500)) setOfflineInvite({title: text(data.title, 60), text: text(data.text, 500)});
            if (data.type === 'aidesk:car') {const card = readCar(data); if (card) offerCar.current(card);}
        };
        window.addEventListener('message', receive); post('aidesk:ready');
        return () => window.removeEventListener('message', receive);
    }, [preview, parentOrigin]);
    useEffect(() => {
        if (preview || !credential) return;
        void recover();
        let disposed = false;
        let echo: ReturnType<typeof visitorEcho> | undefined;
        const seen = new Set<string>();
        void request('/realtime').then(({data}) => {
            if (disposed || token.current !== credential) return;
            echo = visitorEcho(endpoint, credential, resetSession);
            echo.connector.pusher.connection.bind('state_change', () => setLive(false));
            echo.private(data.channel).subscribed(() => {setLive(true); void recover();}).error(() => setLive(false)).listen('.chat.visitor_changed.v1', (event: {event_id: string}) => {
                if (!event.event_id || seen.has(event.event_id)) return;
                seen.add(event.event_id); if (seen.size > 500) seen.delete(seen.values().next().value!);
                void recover();
            });
        }).catch(() => setLive(false));
        const interval = window.setInterval(() => {if (active.current && document.visibilityState === 'visible') void recover();}, 15000);
        const restore = () => void recover(); window.addEventListener('online', restore); window.addEventListener('focus', restore);
        return () => {disposed = true; echo?.disconnect(); setLive(false); clearInterval(interval); window.removeEventListener('online', restore); window.removeEventListener('focus', restore);};
    }, [credential, preview]);
    useLayoutEffect(() => {if (atBottom.current && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight; markRead();}, [messages, showForm, showRating, invites, notes, pending, failed]);
    useLayoutEffect(() => {
        const el = input.current;
        if (!el) return;
        el.style.height = '0px';
        el.style.height = `${Math.min(Math.max(el.scrollHeight, 56), 128)}px`;
    }, [body, draftCard, composerVisible, pending]);
    useEffect(() => {
        const last = [...messages].reverse().find(message => message.sender_type !== 'visitor');
        if (!last) return;
        if (lastOperator.current && last.id > lastOperator.current && c.options.sounds) beep();
        lastOperator.current = Math.max(lastOperator.current, last.id);
    }, [messages]);

    async function sendText(text: string, card: CarCard | null = null) {
        const payload = pending || {client_message_id: crypto.randomUUID(), body: text.trim() || (card ? carCaption(card) : ''), attachment_ids: [] as number[], card};
        if (!payload.body && !payload.attachment_ids.length && !payload.card) return;
        setPending(payload); setFailed(false); setBusy(true); setError(''); setBody(''); setDraftCard(null); setEmojiOpen(false); atBottom.current = true;
        try {
            await ensureSession();
            const result = await request('/messages', 'POST', payload.card ? {client_message_id: payload.client_message_id, body: payload.body, card: payload.card} : {client_message_id: payload.client_message_id, body: payload.body, attachment_ids: payload.attachment_ids});
            // The first message after a closed dialog opens a new one: its sequence restarts, so recover() switches to it.
            if (!closed) setMessages(old => [...old.filter(m => m.id !== result.data.id), result.data].sort((a, b) => a.sequence - b.sequence));
            else await recover();
            setPending(null); post('aidesk:message_sent'); await recover();
        } catch (e) {
            const status = (e as Error & {status?: number}).status;
            if (status && status >= 400 && status < 500 && status !== 408 && status !== 429) {
                // The server refused the message for good: give the text back for editing and say why.
                setPending(null); setBody(payload.card && payload.body === carCaption(payload.card) ? '' : payload.body); if (payload.card) setDraftCard(payload.card); setError(e instanceof Error ? e.message : 'Сообщение не принято.');
            } else {
                // The outcome is unknown: the same client_message_id is retried, so a delivered message is never duplicated.
                setFailed(true);
            }
        } finally {setBusy(false);}
    }
    function cancelPending() {
        if (!pending) return;
        setBody(pending.card && pending.body === carCaption(pending.card) ? '' : pending.body); if (pending.card) setDraftCard(pending.card); setPending(null); setFailed(false); setError('');
    }
    async function identify(event: FormEvent) {
        event.preventDefault(); if (preview) return; setBusy(true); setError('');
        try {
            await ensureSession();
            let captcha: string | undefined;
            if (c.captcha.enabled && c.captcha.site_key) {
                await loadRecaptcha(c.captcha.site_key);
                captcha = await new Promise<string>((resolve, reject) => window.grecaptcha!.ready(() => window.grecaptcha!.execute(c.captcha.site_key, {action: 'identify'}).then(resolve, reject)));
            }
            await request('/identify', 'POST', {name: values.name, phone: values.phone, ...(fields.some(f => f.key === 'email') ? {email: values.email || null} : {}), department_id: department ? Number(department) : null, consent: consentItems.every(item => !item.required || accepted[item.id]), consents_accepted: consentItems.filter(item => accepted[item.id]).map(item => item.id), consent_version: 'contact-v1', captcha_token: captcha});
            setIdentified(true); setAskForm(false);
            if (queued) {const text = queued; setQueued(null); await sendText(text, draftCard);}
            else requestAnimationFrame(() => input.current?.focus());
        } catch (e) {setError(e instanceof Error ? e.message : 'Не удалось сохранить контакт.');}
        finally {setBusy(false);}
    }
    async function send(event?: FormEvent) {
        event?.preventDefault(); if (preview || busy || (closed && !fresh)) return;
        const text = pending?.body ?? body;
        const card = pending?.card ?? draftCard;
        if (!identified && !anonymous) {if (text.trim() || card) {if (text.trim()) setQueued(text.trim()); setAskForm(true);} return;}
        await sendText(text, card);
    }
    function quick(text: string) {
        if (preview) return;
        if (!identified && !anonymous) {setQueued(text); setAskForm(true); return;}
        void sendText(text);
    }
    offerCar.current = (card: CarCard) => {
        if (preview || blocked) return;
        if (closed && !fresh) setFresh(true);
        setDraftCard(card);
        helloPending.current = true;
        if (!identified && !anonymous && c.contact_form.when !== 'before') setAskForm(false);
        requestAnimationFrame(() => input.current?.focus());
    };
    useEffect(() => {
        if (!helloPending.current || booting) return;
        helloPending.current = false;
        const first = !messages.some(message => message.sender_type === 'visitor') && !queued;
        const hello = carHello(c);
        if (first && hello) setBody(current => current.trim() ? current : hello);
    }, [booting, c, draftCard, messages, queued]);
    async function rate() {
        if (preview || !ratingScore) return; setBusy(true); setError('');
        try {await request('/rating', 'POST', {score: ratingScore, comment: ratingComment.trim() || null}); setRated(ratingScore);}
        catch (e) {setError(e instanceof Error ? e.message : 'Не удалось отправить оценку.');}
        finally {setBusy(false);}
    }
    function insertEmoji(emoji: string) {
        const el = input.current; const start = el?.selectionStart ?? body.length; const end = el?.selectionEnd ?? body.length;
        const next = (body.slice(0, start) + emoji + body.slice(end)).slice(0, 2000);
        setBody(next); setEmojiOpen(false);
        requestAnimationFrame(() => {el?.focus(); const position = Math.min(start + emoji.length, next.length); el?.setSelectionRange(position, position);});
    }
    async function download(file: {id: number; name: string}) {
        try {
            const r = await fetch(endpoint + '/attachments/' + file.id, {credentials: 'omit', headers: {Authorization: 'Bearer ' + token.current}}); if (!r.ok) throw new Error();
            const url = URL.createObjectURL(await r.blob()); const a = document.createElement('a'); a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch {setError('Не удалось скачать файл.');}
    }

    const title = online ? c.design.texts.header_title : c.design.texts.offline_title;
    const subtitle = online ? c.design.texts.header_subtitle : 'Ответим при первой возможности';
    const previewMessages: Message[] = preview && previewView === 'chat' ? [{id: 1, sequence: 1, sender_type: 'visitor', operator_name: null, body: 'Здравствуйте! Подскажите по наличию', created_at: new Date().toISOString(), delivery_status: 'read', attachments: []}] : [];
    const shown = preview ? previewMessages : messages;
    const all = preview ? shown : [...earlier, ...shown];
    // The header shows whoever answered last, otherwise the consultant who is online now.
    const replier = [...messages].reverse().find(m => m.sender_type === 'operator' && m.kind === 'message' && m.operator_name);
    const agentCard = c.options.show_agent === false ? null : preview ? (online ? {name: 'Мария', avatar_url: '/images/avatars/operators/female/female_01.webp'} : null)
        : replier ? {name: replier.operator_name!, avatar_url: replier.operator_avatar_url ?? null} : online ? agent : null;
    const quickItems = c.buttons.enabled && !shown.length && !queued ? c.buttons.items.filter(Boolean) : [];

    return <section className={`aw-root aw-win${dark ? ' aw-dark' : ''}${mobile ? ' aw-flat' : ''}`} style={vars} aria-label="Чат с оператором">
        <style>{STATIC_CSS + (embedded ? '' : 'html,body,#widget-root{height:100%;margin:0}')}</style>
        <header className={`aw-head${resizable ? ' aw-drag' : ''}${agentCard ? ' aw-has-agent' : ''}`} {...(resizable ? drag : {})} title={resizable ? 'Потяните, чтобы изменить размер окна' : undefined}>
            {agentCard ? <div className="aw-agent">
                <Face name={agentCard.name} url={agentCard.avatar_url} className="aw-agent-ph"><i className={online ? 'aw-dot' : 'aw-dot aw-dot-off'}/></Face>
                <div className="aw-agent-text"><b>{agentCard.name}</b><small>{c.design.texts.agent_title || 'Консультант'}</small></div>
            </div> : <><div className="aw-head-title">{title}</div><div className="aw-head-sub">{subtitle}</div></>}
            <button type="button" className="aw-x" aria-label="Закрыть чат" onClick={() => {onClose?.(); post('aidesk:close');}}>×</button>
            {live && <span role="status" className="aw-sr">Обновления подключены</span>}
        </header>
       {preview && <div className="aw-sr">Предпросмотр · сообщения не отправляются</div>}
        <div ref={scroll} className="aw-body" onScroll={() => {const el = scroll.current!; atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; markRead();}}>
            {offlineInvite && <Card title={offlineInvite.title || c.design.texts.offline_title} onClose={() => setOfflineInvite(null)}><p style={{whiteSpace: 'pre-wrap'}}>{offlineInvite.text}</p></Card>}
            {(preview ? previewView === 'offline' : false) && <Card title={c.design.texts.offline_title}><p style={{whiteSpace: 'pre-wrap'}}>{c.design.texts.offline_message}</p></Card>}
            <div className="aw-row"><span className="aw-avatar" aria-hidden="true">{initial(c.name)}</span><div className="aw-bubble-msg">{greeting}</div></div>
            {invites.map(text => <div className="aw-row" key={text}><span className="aw-avatar" aria-hidden="true">{initial(c.name)}</span><div className="aw-bubble-msg">{text}</div></div>)}
            {quickItems.length > 0 && <div className="aw-quick">{quickItems.map((text, index) => <button key={index} type="button" onClick={() => quick(text)}>{text}</button>)}</div>}
            <div aria-live="polite" aria-label="Сообщения">{all.map((m, i) => <Fragment key={m.id}><div className={`aw-row${m.sender_type === 'visitor' ? ' aw-me' : ''}`}>
                {m.sender_type !== 'visitor' && <Face name={m.operator_name || c.name} url={m.operator_avatar_url ?? null} className="aw-avatar"/>}
                <div className={`aw-bubble-msg${m.card?.name ? ' aw-has-car' : ''}`}>
                    {m.sender_type !== 'visitor' && <small className="aw-meta" style={{marginTop: 0, marginBottom: 2}}>{m.operator_name || 'Консультант'}</small>}
                    {m.card?.name && <CarView card={m.card}/>}
                    {!cardOnlyBody(m) && <div className={m.card?.name ? 'aw-car-caption' : undefined}>{m.body}</div>}
                    {m.attachments.map(f => <button key={f.id} type="button" className="aw-retry" style={{position: 'static', display: 'block', marginTop: 6}} onClick={() => void download(f)}>↓ {f.name}</button>)}
                    <small className="aw-meta">{new Date(m.created_at).toLocaleTimeString('ru', {hour: '2-digit', minute: '2-digit'})}{m.sender_type === 'visitor' && m.delivery_status === 'read' ? ' · Прочитано оператором' : ''}</small>
                </div>
            </div>{m.dialog && all[i + 1]?.dialog !== m.dialog && <p className="aw-sys">Диалог завершён</p>}</Fragment>)}</div>
            {notes.map(text => <p key={text} className="aw-sys">{text}</p>)}
            {pending && <>
                <div className="aw-row aw-me"><div className={`aw-bubble-msg${pending.card ? ' aw-has-car' : ''} ${failed ? 'aw-bad' : 'aw-sending'}`}>{pending.card && <CarView card={pending.card}/>} {!cardOnlyBody(pending) && <div className={pending.card ? 'aw-car-caption' : undefined}>{pending.body}</div>}</div></div>
                {failed && <div role="alert" className="aw-fail"><span>Не доставлено</span><button type="button" disabled={busy} onClick={() => void sendText(pending.body, pending.card ?? null)}><RotateCw size={13}/>Повторить</button><button type="button" disabled={busy} onClick={cancelPending}>{pending.card ? 'Отменить' : 'Изменить текст'}</button></div>}
            </>}
            {queued && <div className="aw-row aw-me"><div className="aw-bubble-msg">{queued}</div></div>}
            {draftCard && showForm && <div className="aw-draft aw-draft-form"><CarView card={draftCard}/><button type="button" aria-label="Убрать карточку" onClick={() => setDraftCard(null)}>×</button></div>}
            {showForm && <Card title="Представьтесь, пожалуйста"><form onSubmit={identify} aria-label="Контакты">
                <p className="aw-note" style={{margin: '0 0 12px'}}>{queued && !draftCard ? 'Ваше сообщение отправится сразу после этого шага.' : draftCard ? 'После этого шага можно отправить карточку автомобиля.' : 'Чтобы оператор мог вам ответить.'}</p>
                {fields.map(field => field.key === 'phone'
                    ? <label className="aw-field" key={field.key}><span>{field.label}{field.required ? ' *' : ''}</span>
                        <em className="aw-mask" aria-hidden="true"><i>{values.phone}</i>{PHONE_MASK.slice(values.phone.length)}</em>
                        <input name="phone" type="tel" inputMode="tel" required={field.required} maxLength={PHONE_MASK.length} pattern={PHONE_PATTERN} title="Формат: +7 (999) 123-45-67" autoComplete="tel" value={values.phone} onChange={e => setValues(old => ({...old, phone: maskPhone(e.target.value, old.phone)}))}/></label>
                    : <label className="aw-field" key={field.key}><span>{field.label}{field.required ? ' *' : ''}</span>
                        <input name={field.key} type={field.key === 'email' ? 'email' : 'text'} required={field.required} maxLength={field.key === 'name' ? 150 : 254} autoComplete={field.key} value={values[field.key]} onChange={e => setValues(old => ({...old, [field.key]: e.target.value}))}/></label>)}
                {(c.departments?.length || 0) > 0 && <label className="aw-field"><span>Отдел</span><select required value={department} onChange={e => setDepartment(e.target.value)}><option value="">Выберите отдел</option>{c.departments!.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>}
                {consentItems.map(item => <label className="aw-check" key={item.id}><input type="checkbox" required={item.required} checked={!!accepted[item.id]} onChange={e => setAccepted(old => ({...old, [item.id]: e.target.checked}))}/><span>{renderConsent(item.text, c.consent_url)}</span></label>)}
                <button className="aw-btn" disabled={busy && !preview}>Продолжить</button>
                {c.captcha.enabled && <p className="aw-note" style={{marginTop: 8}}>Защищено reCAPTCHA</p>}
            </form></Card>}
            {showRating && !rated && <Card title="Оставьте отзыв" onClose={() => setRatingDismissed(true)}>
                <p>{c.rating.text_before}</p>
                <RatingIcons scale={c.rating.scale} value={ratingScore} onPick={setRatingScore}/>
                <label className="aw-field"><span>Ваш комментарий</span><input maxLength={1000} value={ratingComment} onChange={e => setRatingComment(e.target.value)}/></label>
                <button type="button" className="aw-btn" aria-label="Отправить отзыв" disabled={!ratingScore || busy} onClick={() => void rate()}>Отправить</button>
            </Card>}
            {rated !== null && !preview && <Card title="Спасибо за оценку"><p>{rated * 2 > c.rating.scale ? c.rating.text_positive : c.rating.text_negative}</p></Card>}
        </div>
        {(error || networkError) && !blocked && <div role="alert" className="aw-error" style={{padding: '4px 16px'}}>{error || networkError}</div>}
        {blocked && <p role="alert" className="aw-note" style={{padding: 16}}>Чат для вас недоступен.</p>}
        {composerVisible && !blocked && <form className={`aw-composer${draftCard ? ' aw-has-draft' : ''}`} onSubmit={e => void send(e)} aria-label="Сообщение">
            {closed && !fresh ? <div style={{padding: '12px 16px 16px'}}><p className="aw-note">Диалог завершён.</p><button type="button" className="aw-btn" onClick={() => {setFresh(true); setError(''); requestAnimationFrame(() => input.current?.focus());}}>Начать новый диалог</button></div> : <>
                {draftCard && <div className="aw-draft"><CarView card={draftCard}/><button type="button" aria-label="Убрать карточку" onClick={() => setDraftCard(null)}>×</button></div>}
                <textarea ref={input} aria-label="Ваше сообщение" maxLength={2000} value={body} disabled={(busy && !preview) || !!pending || preview} placeholder="Введите сообщение" onChange={e => setBody(e.target.value)} onKeyDown={e => {if (e.key === 'Enter' && !e.shiftKey) {e.preventDefault(); void send();}}}/>
                <div className="aw-composer-bar">
                    <div className="aw-tools">
                        <button type="button" aria-label="Эмодзи" title="Эмодзи" aria-expanded={emojiOpen} aria-haspopup="true" disabled={preview || busy || !!pending} onClick={() => setEmojiOpen(open => !open)}><Smile size={18}/></button>
                    </div>
                    <button className={`aw-send${body.trim() || draftCard ? ' aw-ready' : ''}`} aria-label="Отправить" disabled={busy || !!pending || (!body.trim() && !draftCard)}><ArrowUp size={18}/></button>
                </div>
                {emojiOpen && <div className="aw-emoji" role="group" aria-label="Выберите эмодзи" onKeyDown={e => {if (e.key === 'Escape') {e.stopPropagation(); setEmojiOpen(false); input.current?.focus();}}}>{EMOJI.map(emoji => <button key={emoji} type="button" aria-label={emoji} onClick={() => insertEmoji(emoji)}>{emoji}</button>)}</div>}
            </>}
        </form>}
    </section>;
}
