import {useState, type ReactNode} from 'react';
import {Check, Copy, ExternalLink, Mail, Monitor, Pencil, Phone, Search, Smartphone, Tablet, X} from 'lucide-react';
import {api} from '@/lib/api';
import {Input} from '@/components/ui/input';
import {Accordion, AccordionContent, AccordionItem, AccordionTrigger} from '@/components/ui/accordion';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {ScrollArea} from '@/components/ui/scroll-area';
import {SourceChip} from '@/components/visitors/source';
import {channelMeta, ContactAvatar} from './channel';
import {type Conversation, type Visit, statuses} from './types';

const full = new Intl.DateTimeFormat('ru', {day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'});

function Row({label, children}: {label: string; children: ReactNode}) {
    return <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-baseline gap-2 py-1.5 text-sm"><dt className="text-muted-foreground text-xs">{label}</dt><dd className="min-w-0 break-words">{children}</dd></div>;
}

const safeLink = (value: string | null) => value && /^https?:\/\//i.test(value) ? value : null;
const hostPath = (value: string) => {try {const url = new URL(value); return url.host + (url.pathname === '/' ? '' : url.pathname);} catch {return value;}};
const UTM_LABELS: Record<string, string> = {source: 'источник', medium: 'канал', campaign: 'кампания', term: 'запрос', content: 'объявление'};
const DEVICES = {desktop: {label: 'Компьютер', icon: Monitor}, mobile: {label: 'Телефон', icon: Smartphone}, tablet: {label: 'Планшет', icon: Tablet}};

function VisitInfo({visit}: {visit: Visit}) {
    const landing = safeLink(visit.landing_url), referrer = safeLink(visit.referrer);
    const device = visit.device ? DEVICES[visit.device] : null;
    return <dl>
        {visit.landing_url && <Row label="Страница">{landing ? <a href={landing} target="_blank" rel="noopener noreferrer" className="hover:text-primary inline-flex max-w-full items-center gap-1 underline-offset-2 hover:underline"><span className="truncate">{hostPath(landing)}</span><ExternalLink className="size-3 shrink-0"/></a> : visit.landing_url}</Row>}
        <Row label="Источник"><span className="flex items-start gap-2"><SourceChip source={visit.source} className="mt-0.5"/><span>{visit.source.text}</span></span></Row>
        {referrer && <Row label="Переход с"><a href={referrer} target="_blank" rel="noopener noreferrer" className="hover:text-primary underline-offset-2 hover:underline">{hostPath(referrer)}</a></Row>}
        {(visit.geo?.city || visit.geo?.region || visit.geo?.country) && <Row label="Откуда">{[visit.geo.city, visit.geo.region, visit.geo.country].filter(Boolean).join(', ')}</Row>}
        {visit.ip && <Row label="IP-адрес"><span className="font-mono text-xs">{visit.ip}</span></Row>}
        {visit.visits_count !== undefined && <Row label="Визиты">{visit.visits_count === 1 ? 'Первый визит' : `${visit.visits_count}-й визит`}{visit.pages_in_visit ? ` · страниц: ${visit.pages_in_visit}` : ''}</Row>}
        {visit.current_url && safeLink(visit.current_url) && <Row label="Сейчас на"><a href={safeLink(visit.current_url)!} target="_blank" rel="noopener noreferrer" className="hover:text-primary inline-flex max-w-full items-center gap-1.5 underline-offset-2 hover:underline">{visit.online !== undefined && <span aria-label={visit.online ? 'Онлайн' : 'Не в сети'} className={`size-2 shrink-0 rounded-full ${visit.online ? 'bg-emerald-500' : 'bg-muted-foreground/40'}`}/>}<span className="truncate">{visit.current_title || hostPath(visit.current_url)}</span></a></Row>}
        {visit.utm && <Row label="Метки"><span className="flex flex-wrap gap-1">{Object.entries(visit.utm).map(([key, value]) => <Badge key={key} variant="secondary" className="font-normal" title={UTM_LABELS[key] ?? key}>{value}</Badge>)}</span></Row>}
        {(visit.browser || visit.os) && <Row label="Браузер">{[visit.browser, visit.os].filter(Boolean).join(' · ')}</Row>}
        {device && <Row label="Устройство"><span className="inline-flex items-center gap-1.5"><device.icon className="text-muted-foreground size-3.5"/>{device.label}</span></Row>}
        {visit.started_at && <Row label="Первый заход">{full.format(new Date(visit.started_at))}</Row>}
    </dl>;
}

/** Read-only client panel. Commands live in the conversation header; the history of changes lives in the thread. */
export function ClientCard({conversation, onSearch, onContact, onClose}: {conversation: Conversation; onSearch: (query: string) => void; onContact: (conversation: Conversation) => void; onClose: () => void}) {
    const [copied, setCopied] = useState(false);
    const [editing, setEditing] = useState(false);
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState('');
    const {contact, channel, visit} = conversation;
    const phone = contact.phone;
    const rename = async () => {
        const next = name.trim();
        if (!next || next === contact.name) {setEditing(false); return;}
        setBusy(true); setProblem('');
        try {onContact((await api<{data: Conversation}>(`/api/v1/conversations/${conversation.id}/contact`, {method: 'PATCH', body: {name: next}})).data); setEditing(false);}
        catch (error) {setProblem((error as Error).message);}
        finally {setBusy(false);}
    };
    const copy = async () => {if (!phone) return; try {await navigator.clipboard.writeText(phone); setCopied(true); window.setTimeout(() => setCopied(false), 1500);} catch { /* Clipboard is unavailable in insecure contexts. */}};
    return <aside className="bg-card h-full" aria-label="Карточка клиента">
        <ScrollArea className="h-full" viewportClassName="px-5 py-5">
            <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-semibold">Информация</h2><Button variant="ghost" size="icon" aria-label="Закрыть карточку клиента" className="-mr-2 size-8 xl:hidden" onClick={onClose}><X/></Button></div>
            <div className="flex flex-col items-center text-center">
                <ContactAvatar name={contact.name} seed={conversation.avatar_seed} kind={channel.kind} size="lg"/>
                {editing
                    ? <form className="mt-3 flex w-full items-center gap-1" onSubmit={event => {event.preventDefault(); void rename();}}><Input autoFocus aria-label="Имя клиента" maxLength={150} value={name} onChange={event => setName(event.target.value)} onKeyDown={event => {if (event.key === 'Escape') {event.stopPropagation(); setEditing(false);}}}/><Button type="submit" size="icon" className="size-8 shrink-0" aria-label="Сохранить имя" disabled={busy}><Check/></Button><Button type="button" variant="ghost" size="icon" className="size-8 shrink-0" aria-label="Отмена" onClick={() => setEditing(false)}><X/></Button></form>
                    : <div className="mt-3 flex max-w-full items-center gap-1"><h3 className="text-base font-semibold break-words">{contact.name}</h3>{conversation.permissions.reply && <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0" aria-label="Изменить имя клиента" onClick={() => {setName(contact.name); setProblem(''); setEditing(true);}}><Pencil/></Button>}</div>}
                {problem && <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">{problem}</p>}
                <p className="text-muted-foreground mt-0.5 text-xs">{channelMeta(channel.kind).label} · контакт №{contact.id}</p>
                {phone
                    ? <div className="mt-4 flex w-full gap-2">
                        <Button asChild variant="outline" size="sm" className="min-w-0 flex-1"><a href={`tel:${phone}`} aria-label={`Позвонить ${phone}`}><Phone/><span className="truncate">{phone}</span></a></Button>
                        <Button variant="outline" size="icon" className="size-8 shrink-0" aria-label={copied ? 'Телефон скопирован' : 'Скопировать телефон'} onClick={() => void copy()}>{copied ? <Check className="text-emerald-600"/> : <Copy/>}</Button>
                    </div>
                    : <p className="text-muted-foreground mt-3 text-xs">Телефон не указан. Если клиент напишет номер в чат, нажмите на него и выберите «Сохранить в контакты».</p>}
            </div>
            <Accordion type="multiple" defaultValue={['contact', 'dialog', 'visit']} className="mt-4">
                <AccordionItem value="contact"><AccordionTrigger>Контакт</AccordionTrigger><AccordionContent>
                    <dl>
                        <Row label="Телефон">{phone ? <a href={`tel:${phone}`} className="hover:text-primary">{phone}</a> : <span className="text-muted-foreground">Не указан</span>}</Row>
                        {contact.email && <Row label="E-mail"><a href={`mailto:${contact.email}`} className="hover:text-primary inline-flex items-center gap-1 break-all"><Mail className="text-muted-foreground size-3.5 shrink-0"/>{contact.email}</a></Row>}
                        {conversation.rating && <Row label="Оценка">{conversation.rating.score} из {conversation.rating.scale}{conversation.rating.comment && <span className="text-muted-foreground mt-1 block text-xs">{conversation.rating.comment}</span>}</Row>}
                    </dl>
                    <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => onSearch(phone ?? contact.name)}><Search/>История обращений</Button>
                </AccordionContent></AccordionItem>
                <AccordionItem value="dialog"><AccordionTrigger>Диалог</AccordionTrigger><AccordionContent>
                    <dl>
                        <Row label="Канал">{channel.name}</Row>
                        <Row label="Статус">{statuses[conversation.status]}</Row>
                        {conversation.participants.length > 0 && <Row label="Участники">{conversation.participants.map(user => user.name).join(', ')}</Row>}
                        <Row label="Ответственный">{conversation.assigned_user?.name || <span className="text-muted-foreground">Не назначен</span>}</Row>
                        <Row label="Отдел">{conversation.department?.name || <span className="text-muted-foreground">Общая очередь</span>}</Row>
                        {conversation.created_at && <Row label="Начат">{full.format(new Date(conversation.created_at))}</Row>}
                    </dl>
                </AccordionContent></AccordionItem>
                {visit && <AccordionItem value="visit"><AccordionTrigger>Контекст визита</AccordionTrigger><AccordionContent><VisitInfo visit={visit}/></AccordionContent></AccordionItem>}
            </Accordion>
        </ScrollArea>
    </aside>;
}
