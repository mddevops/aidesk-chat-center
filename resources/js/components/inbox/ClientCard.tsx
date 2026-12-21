import {useState, type ReactNode} from 'react';
import {Check, Copy, ExternalLink, Mail, Monitor, Phone, Search, Smartphone, Tablet, X} from 'lucide-react';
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
export function ClientCard({conversation, onSearch, onClose}: {conversation: Conversation; onSearch: (phone: string) => void; onClose: () => void}) {
    const [copied, setCopied] = useState(false);
    const {contact, channel, visit} = conversation;
    const copy = async () => {try {await navigator.clipboard.writeText(contact.phone); setCopied(true); window.setTimeout(() => setCopied(false), 1500);} catch { /* Clipboard is unavailable in insecure contexts. */}};
    return <aside className="bg-card h-full" aria-label="Карточка клиента">
        <ScrollArea className="h-full" viewportClassName="px-5 py-5">
            <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-semibold">Информация</h2><Button variant="ghost" size="icon" aria-label="Закрыть карточку клиента" className="-mr-2 size-8 xl:hidden" onClick={onClose}><X/></Button></div>
            <div className="flex flex-col items-center text-center">
                <ContactAvatar name={contact.name} seed={conversation.avatar_seed} kind={channel.kind} size="lg"/>
                <h3 className="mt-3 text-base font-semibold break-words">{contact.name}</h3>
                <p className="text-muted-foreground mt-0.5 text-xs">{channelMeta(channel.kind).label} · контакт №{contact.id}</p>
                <div className="mt-4 flex w-full gap-2">
                    <Button asChild variant="outline" size="sm" className="min-w-0 flex-1"><a href={`tel:${contact.phone}`} aria-label={`Позвонить ${contact.phone}`}><Phone/><span className="truncate">{contact.phone}</span></a></Button>
                    <Button variant="outline" size="icon" className="size-8 shrink-0" aria-label={copied ? 'Телефон скопирован' : 'Скопировать телефон'} onClick={() => void copy()}>{copied ? <Check className="text-emerald-600"/> : <Copy/>}</Button>
                </div>
            </div>
            <Accordion type="multiple" defaultValue={['contact', 'dialog', 'visit']} className="mt-4">
                <AccordionItem value="contact"><AccordionTrigger>Контакт</AccordionTrigger><AccordionContent>
                    <dl>
                        <Row label="Телефон"><a href={`tel:${contact.phone}`} className="hover:text-primary">{contact.phone}</a></Row>
                        {contact.email && <Row label="E-mail"><a href={`mailto:${contact.email}`} className="hover:text-primary inline-flex items-center gap-1 break-all"><Mail className="text-muted-foreground size-3.5 shrink-0"/>{contact.email}</a></Row>}
                        {conversation.rating && <Row label="Оценка">{conversation.rating.score} из {conversation.rating.scale}{conversation.rating.comment && <span className="text-muted-foreground mt-1 block text-xs">{conversation.rating.comment}</span>}</Row>}
                    </dl>
                    <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => onSearch(contact.phone)}><Search/>История обращений</Button>
                </AccordionContent></AccordionItem>
                <AccordionItem value="dialog"><AccordionTrigger>Диалог</AccordionTrigger><AccordionContent>
                    <dl>
                        <Row label="Канал">{channel.name}</Row>
                        <Row label="Статус">{statuses[conversation.status]}</Row>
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
