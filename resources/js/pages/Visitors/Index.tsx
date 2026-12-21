import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowDown, ArrowUp, ExternalLink, Eye, Filter, Globe2, MessageSquare, Minus, Monitor, RefreshCw, Search, Smartphone, Tablet, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { EmptyState, PageHeader } from '@/components/settings/kit';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SourceChip, SourceLabel } from '@/components/visitors/source';
import { VisitorAvatar } from '@/components/VisitorAvatar';
import AppLayout from '@/layouts/app-layout';
import { api } from '@/lib/api';
import { visitorIdentity } from '@/lib/avatar';
import { getPreferences } from '@/lib/preferences';
import { playSound } from '@/lib/sounds';
import type { SharedProps } from '@/lib/types';
import { cn } from '@/lib/utils';

type Entry = { id: number; name: string };
type Row = {
    id: string; online: boolean; name: string | null; channel: Entry | null;
    started_at: string; first_seen_at: string; last_seen_at: string; duration_seconds: number;
    current_url: string | null; current_title: string | null; landing_url: string | null; referrer: string | null; utm: Record<string, string> | null;
    visits_count: number; pages_in_visit: number;
    source: { key: string; paid: boolean; label: string; text: string };
    device: { browser: string | null; os: string | null; device: 'desktop' | 'mobile' | 'tablet' | null };
    geo: { country_code: string | null; country: string | null; region: string | null; city: string | null }; ip: string | null;
    interest: 'high' | 'medium' | 'low'; dialogs: number; conversation: { id: number; status: string; assigned_user: string | null } | null;
    contact: { name: string; phone: string | null } | null;
};
type Result = { data: Row[]; meta: { total: number; limit: number; online_total: number } };

const SEGMENTS = [
    { value: 'priority', label: 'Высокий интерес' },
    { value: 'returning', label: 'Повторные' },
    { value: 'long', label: 'Долго на сайте' },
    { value: 'paid', label: 'Из рекламы' },
    { value: 'no_dialog', label: 'Без диалога' },
];
const INTEREST = {
    high: { label: 'Высокий', icon: ArrowUp, className: 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400' },
    medium: { label: 'Средний', icon: Minus, className: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400' },
    low: { label: 'Низкий', icon: ArrowDown, className: 'text-muted-foreground' },
};
const INTEREST_HINT = 'Оценка по поведению: платный клик, повторный визит, 3+ страницы, 3+ минуты на сайте, оставленный контакт, диалог.';
const DEVICES = { desktop: { label: 'Компьютер', icon: Monitor }, mobile: { label: 'Телефон', icon: Smartphone }, tablet: { label: 'Планшет', icon: Tablet } };
const STATUS = { pending: 'в очереди', open: 'в работе', closed: 'завершён' } as Record<string, string>;

function duration(seconds: number) {
    if (seconds < 60) return `${seconds} сек`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)} мин`;
    const hours = Math.floor(seconds / 3600), minutes = Math.floor((seconds % 3600) / 60);
    return hours >= 24 ? '> 24 ч' : `${hours} ч ${minutes.toString().padStart(2, '0')} мин`;
}
const hostPath = (value: string) => { try { const url = new URL(value); return url.host + (url.pathname === '/' ? '' : url.pathname); } catch { return value; } };
const safeLink = (value: string | null) => (value && /^https?:\/\//i.test(value) ? value : null);
const ago = (value: string) => { const s = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 1000)); return s < 60 ? 'только что' : `${duration(s)} назад`; };
const where = (row: Row) => [row.geo.city, row.geo.region, row.geo.country].filter(Boolean).join(', ');
const title = (row: Row) => row.name || visitorIdentity(row.id).name;

export default function Visitors({ channels }: { channels: Entry[] }) {
    const { auth } = usePage<SharedProps>().props;
    const [scope, setScope] = useState<'online' | 'recent'>('online'), [query, setQuery] = useState(''), [debounced, setDebounced] = useState('');
    const [channelIds, setChannelIds] = useState<number[]>([]), [segments, setSegments] = useState<string[]>([]);
    const [result, setResult] = useState<Result | null>(null), [error, setError] = useState(''), [updated, setUpdated] = useState<Date | null>(null), [selected, setSelected] = useState<string | null>(null);
    const request = useRef(0), seen = useRef<Set<string> | null>(null);

    useEffect(() => { const timer = setTimeout(() => setDebounced(query), 300); return () => clearTimeout(timer); }, [query]);
    const load = useCallback(async () => {
        const id = ++request.current;
        const params = new URLSearchParams({ scope });
        if (debounced.trim()) params.set('q', debounced.trim());
        channelIds.forEach((value) => params.append('channel_ids[]', String(value)));
        segments.forEach((value) => params.append('segments[]', value));
        try {
            const response = await api<Result>('/api/v1/visitors?' + params.toString());
            if (id !== request.current) return;
            // A sound for a visitor who was not online on the previous refresh (not on the very first load).
            const online = new Set(response.data.filter((row) => row.online).map((row) => row.id));
            if (scope === 'online' && seen.current && [...online].some((visitor) => !seen.current!.has(visitor))) { const sounds = getPreferences().sounds; if (sounds.enabled) playSound(sounds.visitor); }
            seen.current = scope === 'online' ? online : null;
            setResult(response); setUpdated(new Date()); setError('');
        } catch (e) { if (id === request.current) setError((e as Error).message); }
    }, [scope, debounced, channelIds, segments]);
    useEffect(() => { seen.current = null; }, [scope, debounced, channelIds, segments]);
    useEffect(() => { void load(); }, [load]);
    // Presence is not pushed over Reverb: refresh while the tab is visible.
    useEffect(() => {
        const timer = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 10000);
        return () => clearInterval(timer);
    }, [load]);

    const rows = result?.data ?? [], current = rows.find((row) => row.id === selected) ?? null;
    const filtered = segments.length > 0 || channelIds.length > 0 || debounced.trim() !== '';

    return (
        <>
            <Head title="Посетители" />
            <ScrollArea className="min-h-0 flex-1">
                <div className="mx-auto w-full max-w-7xl space-y-5 p-5 sm:p-8">
                    <PageHeader icon={Eye} eyebrow="Рабочее пространство" title="Посетители" description="Кто сейчас на сайтах: откуда пришёл, что смотрит и стоит ли написать первым. Список обновляется каждые 10 секунд." />
                    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

                    <div className="flex flex-wrap items-center gap-3">
                        <Tabs value={scope} onValueChange={(value) => setScope(value as 'online' | 'recent')}>
                            <TabsList>
                                <TabsTrigger value="online" className="px-3">Сейчас на сайте{result && <Badge variant="secondary">{result.meta.online_total}</Badge>}</TabsTrigger>
                                <TabsTrigger value="recent" className="px-3">За 24 часа</TabsTrigger>
                            </TabsList>
                        </Tabs>
                        <div className="relative min-w-52 flex-1 sm:max-w-xs">
                            <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                            <Input aria-label="Поиск по посетителям" placeholder="Город, страница, имя, телефон" className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} />
                        </div>
                        {channels.length > 1 && <FilterPopover label="Каналы" icon={Globe2} options={channels.map((c) => ({ value: String(c.id), label: c.name }))} value={channelIds.map(String)} onChange={(next) => setChannelIds(next.map(Number))} />}
                        <FilterPopover label="Сегменты" icon={Filter} options={SEGMENTS} value={segments} onChange={setSegments} />
                        {filtered && <Button variant="ghost" size="sm" onClick={() => { setQuery(''); setChannelIds([]); setSegments([]); }}><X />Сбросить</Button>}
                        <span className="text-muted-foreground ml-auto inline-flex items-center gap-1.5 text-xs"><RefreshCw className="size-3" />{updated ? `Обновлено в ${updated.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'Загрузка…'}</span>
                    </div>

                    {result && rows.length === 0 ? (
                        <EmptyState icon={Eye} title={filtered ? 'Никого не найдено' : scope === 'online' ? 'Сейчас на сайтах никого нет' : 'За последние 24 часа посетителей не было'}
                            text={filtered ? 'Измените запрос или сбросьте фильтры.' : 'Посетители появляются, когда открывают страницу сайта с вашим виджетом. Если список всегда пуст — включите «Показывать посетителей сайта» в настройках виджета и опубликуйте изменения.'}
                            action={!filtered && auth.permissions.includes('directory.manage') ? <Button asChild variant="outline"><Link href="/settings/messenger">Настройки виджета</Link></Button> : undefined} />
                    ) : (
                        <>
                            <div className="bg-card hidden overflow-hidden rounded-xl border shadow-sm md:block">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Посетитель</TableHead>
                                            <TableHead title={INTEREST_HINT}>Интерес</TableHead>
                                            <TableHead>На сайте</TableHead>
                                            <TableHead>Страница</TableHead>
                                            <TableHead className="text-right" title="Страниц за визит">Стр.</TableHead>
                                            <TableHead className="text-right" title="Количество визитов">Визиты</TableHead>
                                            <TableHead>Источник</TableHead>
                                            <TableHead>Диалог</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {rows.map((row) => (
                                            <TableRow key={row.id} tabIndex={0} role="button" aria-label={`Открыть карточку: ${title(row)}`} className="cursor-pointer" onClick={() => setSelected(row.id)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelected(row.id); } }}>
                                                <TableCell className="whitespace-normal">
                                                    <div className="flex items-center gap-3">
                                                        <VisitorAvatar seed={row.id} online={row.online} />
                                                        <div className="min-w-0"><p className="truncate font-medium">{title(row)}</p><p className="text-muted-foreground truncate text-xs">{where(row) || (row.online ? 'Онлайн' : ago(row.last_seen_at))}</p></div>
                                                    </div>
                                                </TableCell>
                                                <TableCell><InterestBadge value={row.interest} /></TableCell>
                                                <TableCell className="whitespace-nowrap">{duration(row.duration_seconds)}</TableCell>
                                                <TableCell className="max-w-64 whitespace-normal"><p className="truncate text-sm">{row.current_title || (row.current_url ? hostPath(row.current_url) : '—')}</p>{row.current_url && row.current_title && <p className="text-muted-foreground truncate text-xs">{hostPath(row.current_url)}</p>}</TableCell>
                                                <TableCell className="text-right tabular-nums">{row.pages_in_visit}</TableCell>
                                                <TableCell className="text-right tabular-nums">{row.visits_count}</TableCell>
                                                <TableCell className="max-w-48"><SourceLabel source={row.source} /></TableCell>
                                                <TableCell className="whitespace-nowrap">{row.conversation ? <span className="inline-flex items-center gap-1.5 text-sm"><MessageSquare className="text-muted-foreground size-3.5" />{STATUS[row.conversation.status] ?? row.conversation.status}</span> : <span className="text-muted-foreground text-sm">—</span>}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                            <ul className="grid gap-3 md:hidden">
                                {rows.map((row) => (
                                    <li key={row.id}>
                                        <Button type="button" variant="outline" onClick={() => setSelected(row.id)} className="bg-card h-auto w-full flex-col items-stretch justify-start gap-3 rounded-xl p-4 text-left font-normal whitespace-normal shadow-sm">
                                            <span className="flex items-center gap-3">
                                                <VisitorAvatar seed={row.id} online={row.online} />
                                                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{title(row)}</span><span className="text-muted-foreground block truncate text-xs">{where(row) || (row.online ? 'Онлайн' : ago(row.last_seen_at))}</span></span>
                                                <InterestBadge value={row.interest} />
                                            </span>
                                            <span className="truncate text-sm">{row.current_title || (row.current_url ? hostPath(row.current_url) : '—')}</span>
                                            <span className="text-muted-foreground flex items-center justify-between gap-3 text-xs"><SourceLabel source={row.source} /><span className="whitespace-nowrap">{duration(row.duration_seconds)} · {row.pages_in_visit} стр.</span></span>
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                            {result && result.meta.total > result.meta.limit && <p className="text-muted-foreground text-center text-xs">Показаны последние {result.meta.limit} из {result.meta.total}. Уточните поиск или фильтры.</p>}
                        </>
                    )}
                </div>
            </ScrollArea>
            <Sheet open={!!current} onOpenChange={(open) => !open && setSelected(null)}>
                <SheetContent className="w-full gap-0 p-0 sm:max-w-md">{current && <Details row={current} />}</SheetContent>
            </Sheet>
        </>
    );
}

Visitors.layout = (page: ReactNode) => <AppLayout breadcrumbs={[{ title: 'Рабочее пространство', href: '/inbox' }, { title: 'Посетители', href: '/visitors' }]}>{page}</AppLayout>;

function InterestBadge({ value }: { value: Row['interest'] }) {
    const item = INTEREST[value];
    return <Badge variant="outline" title={INTEREST_HINT} className={cn('gap-1 font-medium', item.className)}><item.icon className="size-3" />{item.label}</Badge>;
}

function FilterPopover({ label, icon: Icon, options, value, onChange }: { label: string; icon: typeof Filter; options: { value: string; label: string }[]; value: string[]; onChange: (value: string[]) => void }) {
    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button variant="outline" size="sm"><Icon />{label}{value.length > 0 && <Badge variant="secondary" className="px-1.5">{value.length}</Badge>}</Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-64 p-2">
                <ul>
                    {options.map((option) => (
                        <li key={option.value}>
                            <label className="hover:bg-accent flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm">
                                <Checkbox checked={value.includes(option.value)} onCheckedChange={(checked) => onChange(checked === true ? [...value, option.value] : value.filter((item) => item !== option.value))} />
                                {option.label}
                            </label>
                        </li>
                    ))}
                </ul>
                {value.length > 0 && <Button variant="ghost" size="sm" className="mt-1 w-full" onClick={() => onChange([])}>Снять выбор</Button>}
            </PopoverContent>
        </Popover>
    );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
    return <div className="grid grid-cols-[7rem_minmax(0,1fr)] items-baseline gap-2 py-1.5 text-sm"><dt className="text-muted-foreground text-xs">{label}</dt><dd className="min-w-0 break-words">{children}</dd></div>;
}

function Details({ row }: { row: Row }) {
    const identity = visitorIdentity(row.id), device = row.device.device ? DEVICES[row.device.device] : null;
    const page = safeLink(row.current_url), referrer = safeLink(row.referrer), landing = safeLink(row.landing_url);
    return (
        <div className="flex h-full min-h-0 flex-col">
            <SheetHeader className="border-b p-5 pr-12">
                <div className="flex items-center gap-4">
                    <VisitorAvatar seed={row.id} size="lg" online={row.online} />
                    <div className="min-w-0">
                        <SheetTitle className="truncate">{row.name || identity.name}</SheetTitle>
                        <SheetDescription>{row.online ? 'Сейчас на сайте' : `Был на сайте ${ago(row.last_seen_at)}`}{where(row) ? ` · ${where(row)}` : ''}</SheetDescription>
                        <div className="mt-2 flex items-center gap-2"><InterestBadge value={row.interest} />{row.channel && <span className="text-muted-foreground truncate text-xs">{row.channel.name}</span>}</div>
                    </div>
                </div>
            </SheetHeader>
            <ScrollArea className="min-h-0 flex-1" viewportClassName="p-5">
                <div className="space-y-6">
                    <section>
                        <h3 className="mb-2 text-sm font-semibold">Откуда пришёл</h3>
                        <div className="flex items-start gap-3 rounded-lg border p-3"><SourceChip source={row.source} className="mt-0.5" /><p className="text-sm leading-6">{row.source.text}</p></div>
                        <dl className="mt-2">
                            {referrer && <Fact label="Переход с"><a href={referrer} target="_blank" rel="noopener noreferrer" className="hover:text-primary underline-offset-2 hover:underline">{hostPath(referrer)}</a></Fact>}
                            {landing && <Fact label="Первая страница"><a href={landing} target="_blank" rel="noopener noreferrer" className="hover:text-primary inline-flex max-w-full items-center gap-1 underline-offset-2 hover:underline"><span className="truncate">{hostPath(landing)}</span><ExternalLink className="size-3 shrink-0" /></a></Fact>}
                            {row.utm && <Fact label="Метки"><span className="flex flex-wrap gap-1">{Object.entries(row.utm).map(([key, value]) => <Badge key={key} variant="secondary" className="font-normal" title={key}>{value}</Badge>)}</span></Fact>}
                        </dl>
                    </section>
                    <section>
                        <h3 className="mb-2 text-sm font-semibold">Визит</h3>
                        <dl>
                            <Fact label="Сейчас на">{page ? <a href={page} target="_blank" rel="noopener noreferrer" className="hover:text-primary inline-flex max-w-full items-center gap-1 underline-offset-2 hover:underline"><span className="truncate">{row.current_title || hostPath(page)}</span><ExternalLink className="size-3 shrink-0" /></a> : '—'}</Fact>
                            <Fact label="На сайте">{duration(row.duration_seconds)} · страниц: {row.pages_in_visit}</Fact>
                            <Fact label="Визиты">{row.visits_count === 1 ? 'Первый визит' : `${row.visits_count}-й визит`}</Fact>
                            <Fact label="Впервые">{new Date(row.first_seen_at).toLocaleString('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</Fact>
                        </dl>
                    </section>
                    <section>
                        <h3 className="mb-2 text-sm font-semibold">Устройство и место</h3>
                        <dl>
                            {where(row) && <Fact label="Откуда">{where(row)}</Fact>}
                            {row.ip && <Fact label="IP-адрес"><span className="font-mono text-xs">{row.ip}</span></Fact>}
                            {(row.device.browser || row.device.os) && <Fact label="Браузер">{[row.device.browser, row.device.os].filter(Boolean).join(' · ')}</Fact>}
                            {device && <Fact label="Устройство"><span className="inline-flex items-center gap-1.5"><device.icon className="text-muted-foreground size-3.5" />{device.label}</span></Fact>}
                        </dl>
                    </section>
                    <section>
                        <h3 className="mb-2 text-sm font-semibold">Диалог</h3>
                        {row.conversation ? (
                            <div className="space-y-3">
                                <p className="text-muted-foreground text-sm">{row.contact?.name}{row.contact?.phone ? ` · ${row.contact.phone}` : ''}<br />Диалогов: {row.dialogs}. Последний — {STATUS[row.conversation.status] ?? row.conversation.status}{row.conversation.assigned_user ? `, ответственный: ${row.conversation.assigned_user}` : ''}.</p>
                                <Button asChild className="w-full"><Link href={`/inbox?conversation=${row.conversation.id}`}><MessageSquare />Открыть диалог</Link></Button>
                            </div>
                        ) : <p className="text-muted-foreground text-sm">Диалога пока нет. Он появится, когда посетитель напишет через виджет.</p>}
                    </section>
                </div>
            </ScrollArea>
        </div>
    );
}
