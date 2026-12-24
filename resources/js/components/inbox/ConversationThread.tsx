import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { ArrowDown, ArrowLeft, Check, CheckCheck, Copy, FileText, LoaderCircle, MoreVertical, PanelRight, PanelRightClose, PanelRightOpen, RotateCw, StickyNote, UserRoundPlus, X } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { channelMeta, ContactAvatar, StatusDot } from './channel';
import { Badge } from '@/components/ui/badge';

function ChannelMark({ kind }: { kind: string }) {
    const meta = channelMeta(kind), Icon = meta.icon;
    return <span title={meta.label} className={`inline-grid size-4 shrink-0 place-items-center rounded-full text-[9px] font-bold ${meta.className}`}>{Icon ? <Icon className="size-2.5"/> : meta.glyph}</span>;
}
import { Composer } from './Composer';
import { ConversationActions } from './ConversationActions';
import { canonicalPhone, dayKey, dayLabel, splitPhones } from './format';
import { type Activity, type Attachment, type CarCard, type Conversation, type Entry, type Message, type MessagePage, type Operator, statuses, time } from './types';
import { usePreferences } from '@/lib/preferences';
import { chatWallpaper, wallpaperBaseStyle, wallpaperPatternStyle, type ChatWallpaper } from '@/lib/chat-wallpapers';
import { WallpaperPicker } from './WallpaperPicker';

type Pending = {client_message_id: string; body: string; kind: 'message' | 'note'; attachment_ids: number[]};
export type Draft = {body: string; kind: 'message' | 'note'; files: Attachment[]; pending: Pending | null};
type TimelineItem = {type: 'message'; at: string; message: Message} | {type: 'event'; at: string; activity: Activity};
const sameAuthor = (a: Message, b: Message) => a.kind === 'message' && b.kind === 'message' && a.sender_type === b.sender_type && a.operator_name === b.operator_name;

function eventLabel(activity: Activity, operators: Operator[]): string {
    const actor = activity.actor.name, after = activity.changes.after;
    const target = after.assigned_user_id ? operators.find(user => user.id === after.assigned_user_id)?.name : null;
    const reason = activity.reason && activity.type !== 'route' ? ` — ${activity.reason}` : '';
    switch (activity.type) {
        case 'route': return target ? `Диалог автоматически назначен: ${target}` : 'Диалог поставлен в очередь';
        case 'accept': return `${actor} принял диалог${reason}`;
        case 'assign': return (target ? `${actor} передал диалог: ${target}` : `${actor} вернул диалог в общую очередь`) + reason;
        case 'invite': return `${actor} пригласил в диалог: ${operators.find(user => user.id === after.invited_user_id)?.name ?? 'сотрудника'}${reason}`;
        case 'leave': return `${actor} вышел из диалога`;
        case 'spam': return `${actor} добавил клиента в чёрный список${after.spam ? ' как спам' : ''}`;
        case 'transition': if (activity.actor.id === null && after.status === 'closed') return `Диалог завершён автоматически${reason}`; return (after.status === 'closed' ? `${actor} завершил диалог` : after.status === 'pending' ? `${actor} вернул диалог в очередь` : `${actor} возобновил диалог`) + reason;
        default: return `${actor}: ${activity.type}`;
    }
}

/** A phone number written by the client: a click offers to save it to the contact or to copy it. */
function PhoneLink({raw, saved, onSave}: {raw: string; saved: boolean; onSave?: (raw: string) => void}) {
    const copy = () => {void navigator.clipboard?.writeText(canonicalPhone(raw)).catch(() => { /* Clipboard is unavailable in insecure contexts. */});};
    return <DropdownMenu><DropdownMenuTrigger asChild><button type="button" aria-label={`Номер ${raw}: действия`} className="underline decoration-dotted underline-offset-2 hover:decoration-solid">{raw}</button></DropdownMenuTrigger>
        <DropdownMenuContent align="start">
            {onSave && <DropdownMenuItem disabled={saved} onSelect={() => onSave(raw)}><UserRoundPlus/>{saved ? 'Уже в контактах' : 'Сохранить в контакты'}</DropdownMenuItem>}
            <DropdownMenuItem onSelect={copy}><Copy/>Скопировать</DropdownMenuItem>
        </DropdownMenuContent>
    </DropdownMenu>;
}

function CarCardView({card}: {card: CarCard}) {
    const inner = <>
        {card.image && <img src={card.image} alt="" referrerPolicy="no-referrer" className="h-[70px] w-[104px] shrink-0 rounded-lg bg-muted object-contain object-center"/>}
        <span className="min-w-0">
            <span className="block font-medium leading-snug">{card.name}</span>
            {card.price && <span className="mt-1 block text-[15px] font-semibold">{card.price}</span>}
            {card.url && <span className="mt-1 block text-[12px] underline underline-offset-2 opacity-80">Открыть на сайте</span>}
        </span>
    </>;
    const className = 'flex min-w-[220px] items-center gap-2.5 text-inherit no-underline';
    return card.url ? <a href={card.url} target="_blank" rel="noopener noreferrer" title="Открыть автомобиль" className={`${className} cursor-pointer rounded-lg`}>{inner}</a> : <div className={className}>{inner}</div>;
}

function MessageBubble({message, startsGroup, contactPhone, wallpaper, onSavePhone}: {message: Message; startsGroup: boolean; contactPhone: string | null; wallpaper: ChatWallpaper; onSavePhone?: (raw: string) => void}) {
    const note = message.kind === 'note', operator = message.sender_type === 'operator';
    const tone = operator ? wallpaper.outgoing : wallpaper.incoming;
    return <article data-message-id={message.id} className={`flex ${note ? 'justify-center' : operator ? 'justify-end' : 'justify-start'} ${startsGroup ? 'mt-2.5' : 'mt-1'}`}>
        <div className={`max-w-[88%] rounded-[18px] px-3 py-1.5 text-[16px] leading-[1.35] shadow-[0_1px_1.5px_rgba(20,30,16,.08)] sm:max-w-[75%] ${note ? 'w-full max-w-full border border-amber-300/50 bg-amber-100/70 text-amber-950 sm:max-w-full dark:bg-amber-900/20 dark:text-amber-100' : operator ? 'rounded-br-[6px]' : 'rounded-bl-[6px]'}`} style={note ? undefined : {background: tone.background, color: tone.color}}>
            {note && <div className="mb-0.5 flex items-center gap-1 text-xs font-medium opacity-75"><StickyNote className="size-3"/><span>Внутренняя заметка</span></div>}
            {message.card?.name && <CarCardView card={message.card}/>}
            {(!message.card?.name || (message.body && message.body !== message.card.name && message.body !== `${message.card.name}\n${message.card.price ?? ''}`)) && <p className={`whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${message.card?.name ? 'mt-2' : ''}`}>{message.sender_type === 'visitor' && !note ? splitPhones(message.body).map((piece, index) => typeof piece === 'string' ? piece : <PhoneLink key={index} raw={piece.phone} saved={canonicalPhone(piece.phone) === contactPhone} onSave={onSavePhone}/>) : message.body}</p>}
            {message.attachments.map(file => <a key={file.id} className="mt-2 flex max-w-full items-center gap-2 rounded-lg border border-current/20 p-2 underline-offset-2 hover:underline" href={`/api/v1/attachments/${file.id}`} download><FileText className="size-4 shrink-0"/><span className="min-w-0 break-all">{file.name}</span></a>)}
            <div className="mt-0.5 flex items-center justify-end gap-1 text-[12px] leading-none opacity-60"><time dateTime={message.created_at} title={new Date(message.created_at).toLocaleString('ru')}>{time(message.created_at)}</time>{operator && (message.kind === 'message' && message.delivery_status !== 'stored' ? <CheckCheck className="size-3.5" aria-label={message.delivery_status === 'read' ? 'Прочитано посетителем' : 'Получено браузером посетителя'}/> : <Check className="size-3.5" aria-label="Сохранено на сервере"/>)}</div>
        </div>
    </article>;
}

export function ConversationThread({id, refreshTick, drafts, operators, departments, cardCollapsed, onBack, onClient, onCard, onToggleCard, onChange, onChanged, onContact, onLeft, onConflict, onUnavailable}: {id:number; refreshTick:number; drafts:MutableRefObject<Map<number,Draft>>; operators:Operator[]; departments:Entry[]; cardCollapsed:boolean; onBack:()=>void; onCard:()=>void; onToggleCard:()=>void; onClient:(conversation:Conversation)=>void; onChange:()=>void; onChanged:(conversation:Conversation)=>void; onContact:(conversation:Conversation)=>void; onLeft:()=>void; onConflict:()=>void; onUnavailable:()=>void}) {
    const wallpaper = chatWallpaper(usePreferences().chatWallpaper);
    const initial = drafts.current.get(id);
    const [conversation, setConversation] = useState<Conversation | null>(null);
    const [messages, setMessages] = useState<Message[]>([]);
    const [activities, setActivities] = useState<Activity[]>([]);
    const [body, setBody] = useState(initial?.body || '');
    const [kind, setKind] = useState<'message'|'note'>(initial?.kind || 'message');
    const [files, setFiles] = useState<Attachment[]>(initial?.files || []);
    const [pending, setPending] = useState<Pending | null>(initial?.pending || null);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [hasOlder, setHasOlder] = useState(false);
    const [olderBusy, setOlderBusy] = useState(false);
    const [visible, setVisible] = useState(!document.hidden);
    const [atBottom, setAtBottom] = useState(true);
    const [wallpaperOpen, setWallpaperOpen] = useState(false);
    const list = useRef<HTMLDivElement>(null);
    const endSequence = useRef(0);
    const follow = useRef(true);
    const initialized = useRef(false);
    const busy = useRef(false);
    const refreshPending=useRef(false);
    const mounted = useRef(true);
    const marked = useRef(0);
    useEffect(() => { mounted.current = true; return () => {mounted.current = false;}; }, []);
    useEffect(() => {drafts.current.set(id, {body, kind, files, pending});}, [id, body, kind, files, pending, drafts]);
    const refresh = useCallback(async () => {
        if(document.hidden)return;
        if(busy.current){refreshPending.current=true;return;}
        busy.current = true;
        try {
            const detail = (await api<{data:Conversation}>(`/api/v1/conversations/${id}`)).data;
            let cursor = endSequence.current;
            let accumulated: Message[] = [];
            let more = true;let readHead=0, deliveredHead=0;
            while (more && mounted.current) {
                const result = await api<MessagePage>(`/api/v1/conversations/${id}/messages?${initialized.current ? `after_sequence=${cursor}` : 'latest=1'}`);
                accumulated = accumulated.concat(result.data);readHead=result.meta.visitor_last_read_sequence;deliveredHead=result.meta.visitor_last_delivered_sequence;
                cursor = result.meta.next_after_sequence;
                more = result.meta.has_more;
                if (!initialized.current && mounted.current) setHasOlder(result.meta.has_older);
                if (!initialized.current) break;
            }
            if (!mounted.current) return;
            endSequence.current = cursor;
            initialized.current = true;
            setConversation(previous=>previous&&previous.version>detail.version?previous:detail);
            onClient(detail);
            setMessages(previous => Array.from(new Map([...previous, ...accumulated].map(message => [message.id, message])).values()).sort((a,b) => a.sequence-b.sequence).map(m=>m.sender_type==='operator'&&m.kind==='message'?{...m,delivery_status:m.sequence<=readHead?'read':m.sequence<=deliveredHead?'delivered':'stored'}:m));
            setLoading(false);
        } catch (error) {
            if (!mounted.current) return;
            if (error instanceof ApiError && [403,404].includes(error.status)) {setMessages([]); onUnavailable();}
            else setError((error as Error).message);
            setLoading(false);
        } finally {busy.current = false;if(refreshPending.current&&mounted.current){refreshPending.current=false;void refresh();}}
    }, [id, onClient, onUnavailable]);
    useEffect(() => { void refresh(); }, [refresh, refreshTick]);
    useEffect(() => {
        if (!conversation) return;
        let live = true;
        void api<{data: Activity[]}>(`/api/v1/conversations/${id}/activities`).then(result => {if (live) setActivities(result.data.slice().reverse());}).catch(() => { /* The feed still works without system events. */});
        return () => {live = false;};
    }, [id, conversation?.version]);
    useEffect(() => {
        const timer = window.setInterval(() => void refresh(), 15000);
        const show = () => {setVisible(!document.hidden); if (!document.hidden) void refresh();};
        document.addEventListener('visibilitychange', show);
        window.addEventListener('online', show);
        return () => {clearInterval(timer); document.removeEventListener('visibilitychange', show); window.removeEventListener('online', show);};
    }, [refresh]);
    useLayoutEffect(() => {if (follow.current && list.current) list.current.scrollTop = list.current.scrollHeight;}, [messages, pending, sending]);
    useEffect(() => {
        const sequence = messages.at(-1)?.sequence || 0;
        if (!conversation?.permissions.read || !visible || !atBottom || !sequence || sequence <= marked.current) return;
        marked.current = sequence;
        void api(`/api/v1/conversations/${id}/read`, {method:'POST', body:{last_read_sequence:sequence}}).then(onChange).catch(() => {marked.current = 0;});
    }, [conversation?.permissions.read, messages, visible, atBottom, id, onChange]);
    async function loadOlder() {
        if (!messages.length) return;
        setOlderBusy(true); setAtBottom(false);
        try {
            const height = list.current?.scrollHeight || 0;
            const top = list.current?.scrollTop || 0;
            const result = await api<MessagePage>(`/api/v1/conversations/${id}/messages?before_sequence=${messages[0].sequence}`);
            follow.current = false;
            setHasOlder(result.meta.has_older);
            setMessages(previous => Array.from(new Map([...result.data,...previous].map(message => [message.id,message])).values()).sort((a,b)=>a.sequence-b.sequence));
            requestAnimationFrame(() => {if (list.current) list.current.scrollTop = list.current.scrollHeight-height+top;});
        } catch(error) {setError((error as Error).message);} finally {setOlderBusy(false);}
    }
    async function savePhone(phone: string) {
        setError('');
        try {
            const saved = (await api<{data: Conversation}>(`/api/v1/conversations/${id}/contact`, {method: 'PATCH', body: {phone}})).data;
            if (!mounted.current) return;
            setConversation(saved); onContact(saved);
        } catch (error) {if (mounted.current) setError((error as Error).message);}
    }
    async function send() {
        if (sending || !conversation?.permissions.reply) return;
        const snapshot = pending || {client_message_id:crypto.randomUUID(), body:body.trim(), kind, attachment_ids:files.map(file=>file.id)};
        setPending(snapshot); setSending(true); setError(''); setBody(''); follow.current = true;
        try {
            await api(`/api/v1/conversations/${id}/messages`, {method:'POST', body:snapshot});
            if (!mounted.current) return;
            setBody(''); setFiles([]); setPending(null);
            follow.current = true; setAtBottom(true);
            await refresh(); onChange();
        } catch(error) {if (mounted.current) setError((error as Error).message);}
        finally {if (mounted.current) setSending(false);}
    }
    const timeline = useMemo(() => {
        const items: TimelineItem[] = [
            ...messages.map(message => ({type: 'message' as const, at: message.created_at, message})),
            ...activities.map(activity => ({type: 'event' as const, at: activity.created_at, activity})),
        ];
        return items.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
    }, [messages, activities]);
    const scrollToEnd = () => {const el = list.current; if (el) {follow.current = true; el.scrollTo({top: el.scrollHeight, behavior: 'smooth'});}};
    let previous: TimelineItem | null = null;
    const rows = timeline.map(item => {
        const newDay = !previous || dayKey(previous.at) !== dayKey(item.at);
        const startsGroup = item.type === 'message' && (newDay || !previous || previous.type !== 'message' || !sameAuthor(previous.message, item.message) || new Date(item.at).getTime() - new Date(previous.at).getTime() > 5 * 60_000);
        previous = item;
        return {item, newDay, startsGroup};
    });
    return <section className="relative flex h-full min-h-0 min-w-0 flex-col" aria-label="Переписка" style={wallpaperBaseStyle(wallpaper)}>
        <div aria-hidden className="pointer-events-none absolute inset-0" style={wallpaperPatternStyle(wallpaper)}/>
        <header className="bg-card relative z-10 flex h-16 shrink-0 items-center justify-between gap-3 border-b px-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
                <Button variant="ghost" size="icon" className="md:hidden" aria-label="К списку диалогов" onClick={onBack}><ArrowLeft/></Button>
                {conversation ? <ContactAvatar name={conversation.contact.name} seed={conversation.avatar_seed} kind={conversation.channel.kind}/> : <Skeleton className="size-10 rounded-full"/>}
                <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold sm:text-base">{conversation?.contact.name || 'Загрузка диалога…'}</h2>
                    {conversation && <p className="text-muted-foreground mt-0.5 flex min-w-0 items-center gap-1.5 text-xs"><ChannelMark kind={conversation.channel.kind}/><span className="truncate">{channelMeta(conversation.channel.kind).label}</span><span className="hidden sm:inline">№ {conversation.id}</span><Badge variant="secondary" className="h-5 gap-1 px-1.5 font-normal"><StatusDot status={conversation.status}/>{statuses[conversation.status]}</Badge>{conversation.assigned_user && <span className="hidden truncate md:inline">{conversation.assigned_user.name}</span>}</p>}
                </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
                {conversation && <ConversationActions conversation={conversation} operators={operators} departments={departments} onChanged={onChanged} onUpdated={updated=>{setConversation(updated);onContact(updated);}} onLeft={onLeft} onConflict={onConflict} onError={setError}/>}
                <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-8" aria-label="Ещё действия"><MoreVertical/></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => setWallpaperOpen(true)}>Фон переписки</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
                <Button variant="ghost" size="icon" className="size-8 xl:hidden" aria-label="Открыть карточку клиента" onClick={onCard}><PanelRight/></Button>
                <Button variant="ghost" size="icon" className="hidden size-8 xl:inline-flex" aria-label="Показать или скрыть панель клиента" aria-pressed={!cardCollapsed} onClick={onToggleCard}>{cardCollapsed ? <PanelRightOpen/> : <PanelRightClose/>}</Button>
            </div>
        </header>
        {conversation && !conversation.permissions.reply && conversation.status !== 'closed' && <div role="status" className="text-muted-foreground relative z-10 px-5 py-2 text-xs">{conversation.permissions.accept ? 'Примите диалог, чтобы ответить клиенту.' : 'Режим наблюдения. Отправка и отметка прочтения недоступны.'}</div>}
        <div className="relative z-10 min-h-0 flex-1">
            <div className="absolute inset-0"><ScrollArea className="h-full" viewportRef={list} viewportClassName="overscroll-contain px-3 py-4 sm:px-6" viewportProps={{role: 'log', 'aria-label': 'История сообщений', 'aria-live': 'polite', onScroll: () => {const el = list.current; if (el) {const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < 60; follow.current = bottom; setAtBottom(bottom);}}}}>
                {loading && <div className="text-muted-foreground flex justify-center p-8"><LoaderCircle className="animate-spin" aria-label="Загружаем сообщения"/></div>}
                {hasOlder && <div className="mb-4 text-center"><Button variant="outline" size="sm" disabled={olderBusy} onClick={() => void loadOlder()}>Ранние сообщения</Button></div>}
                {!loading && !messages.length && !error && <p className="text-muted-foreground py-10 text-center text-sm">В этом диалоге пока нет сообщений.</p>}
                <div>{rows.map(({item, newDay, startsGroup}) => <div key={`${item.type}-${item.type === 'message' ? item.message.id : item.activity.id}`}>
                    {newDay && <div role="separator" className="my-4 flex items-center gap-3 first:mt-0"><span className="h-px flex-1 bg-black/10"/><span className="rounded-full px-3 py-0.5 text-xs" style={{background: wallpaper.chip.background, color: wallpaper.chip.color}}>{dayLabel(item.at)}</span><span className="h-px flex-1 bg-black/10"/></div>}
                    {item.type === 'event'
                        ? <p className="my-3 flex justify-center text-center text-xs"><span className="rounded-full px-3 py-1" style={{background: wallpaper.chip.background, color: wallpaper.chip.color}}>{eventLabel(item.activity, operators)} · {time(item.at)}</span></p>
                        : <MessageBubble message={item.message} startsGroup={startsGroup} contactPhone={conversation?.contact.phone ?? null} wallpaper={wallpaper} onSavePhone={conversation?.permissions.reply ? phone => void savePhone(phone) : undefined}/>}
                </div>)}</div>
                {pending && <div aria-label={sending ? 'Отправляется' : 'Не доставлено'} className="mt-3">
                    <article className="flex justify-end"><div className={`max-w-[88%] rounded-[18px] rounded-br-[6px] px-3 py-1.5 text-[16px] leading-[1.35] shadow-[0_1px_1.5px_rgba(20,30,16,.08)] sm:max-w-[75%] ${pending.kind === 'note' ? 'border border-amber-300/50 bg-amber-100/70 text-amber-950 dark:bg-amber-900/20 dark:text-amber-100' : ''} ${sending ? 'opacity-60' : 'ring-1 ring-red-500'}`} style={pending.kind === 'note' ? undefined : {background: wallpaper.outgoing.background, color: wallpaper.outgoing.color}}>
                        {pending.kind === 'note' && <div className="mb-0.5 flex items-center gap-1 text-xs font-medium opacity-75"><StickyNote className="size-3"/><span>Внутренняя заметка</span></div>}
                        <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{pending.body}</p>
                    </div></article>
                    {!sending && <div role="alert" className="mt-1 flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs font-medium text-red-600 dark:text-red-400"><span>Не доставлено</span><button type="button" className="inline-flex items-center gap-1 hover:underline" onClick={() => void send()}><RotateCw className="size-3.5"/>Повторить</button><button type="button" className="hover:underline" onClick={() => {setBody(pending.body); setPending(null);}}>Изменить текст</button></div>}
                </div>}
            </ScrollArea></div>
            {!atBottom && <Button size="icon" variant="secondary" className="absolute right-5 bottom-3 rounded-full shadow-md" aria-label="К последним сообщениям" onClick={scrollToEnd}><ArrowDown/></Button>}
        </div>        {error && <div role="alert" className="relative z-10 flex items-start justify-between gap-2 border-t border-red-500/20 bg-card px-5 py-2 text-xs text-red-600 dark:text-red-400"><span>{error}</span><Button type="button" variant="ghost" size="icon" className="size-6" onClick={()=>setError('')} aria-label="Скрыть ошибку"><X size={15}/></Button></div>}
        {conversation?.permissions.reply ? <form onSubmit={e=>{e.preventDefault(); void send();}} className="sticky bottom-0 z-10 shrink-0 p-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-4"><Tabs value={kind} onValueChange={value=>setKind(value as typeof kind)} className="mb-2"><TabsList className="h-8 bg-white/70"><TabsTrigger value="message" disabled={!!pending} className="px-3 text-xs">Ответ клиенту</TabsTrigger><TabsTrigger value="note" disabled={!!pending} className="px-3 text-xs data-[state=active]:bg-amber-200 data-[state=active]:text-amber-950 dark:data-[state=active]:bg-amber-300 dark:data-[state=active]:text-amber-950">Заметка</TabsTrigger></TabsList></Tabs>
            <Composer value={body} onChange={setBody} label={kind==='note' ? 'Текст внутренней заметки' : 'Сообщение клиенту'} placeholder={kind==='note' ? 'Видно только вашей команде…' : 'Напишите ответ клиенту…'} maxLength={10000} disabled={sending || !!pending} sending={sending} note={kind==='note'}
                canSend={!sending && (!!body.trim() || files.length>0)} submitLabel={pending ? 'Повторить отправку' : kind==='note' ? 'Добавить заметку' : 'Отправить'} onTooLong={()=>setError('Сообщение не должно превышать 10000 символов.')}
                onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault(); void send();}}}/>
            {files.length>0 && <div className="mt-2 flex flex-wrap gap-2">{files.map(file=><span key={file.id} className="inline-flex max-w-full items-center gap-1 rounded-md border border-border px-2 py-1 text-xs"><span className="truncate">{file.name}</span><Button type="button" variant="ghost" size="icon" className="size-5" disabled={!!pending} aria-label={`Убрать ${file.name}`} onClick={()=>setFiles(files.filter(f=>f.id!==file.id))}><X size={12}/></Button></span>)}</div>}
</form> : <div className="sticky bottom-0 z-10 p-5 text-center text-sm" style={{color: wallpaper.chip.color}}>{conversation?.status==='closed' ? 'Диалог завершён. Верните его в очередь, чтобы продолжить.' : 'Доступен просмотр переписки'}</div>}
        <WallpaperPicker open={wallpaperOpen} onClose={() => setWallpaperOpen(false)}/>
    </section>;
}
