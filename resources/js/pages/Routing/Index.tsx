import { Head, Link } from '@inertiajs/react';
import { Clock, Minus, Pencil, Plus, Settings2, Shuffle, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { EmptyState, initials, PageHeader, Section, Toast } from '@/components/settings/kit';
import { SelectField } from '@/components/Field';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { settingsLayout } from '@/layouts/settings-layout';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';

type Entry = { id: number; name: string };
type Operator = Entry & { department_id: number | null; role: string };
type Window = { day: number; start: string; end: string };
type Rule = { id: number; channel_id: number; department_id: number | null; strategy: string; operator_ids: number[]; fallback_user_id: number | null; is_active: boolean; revision: number };
type Profile = { user_id: number; capacity: number; schedule: Window[] | null; status: string; heartbeat_at: string | null };
type Queue = { channel: Entry; department: Entry | null };

const STRATEGIES = [
    { value: 'round_robin', title: 'По очереди', text: 'Новые диалоги достаются операторам по кругу — поровну.' },
    { value: 'least_load', title: 'Наименьшая нагрузка', text: 'Диалог получает тот, у кого сейчас меньше всего открытых диалогов.' },
];
const DAYS = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
const SHORT_DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const ROLE_LABELS: Record<string, string> = { owner: 'Владелец', admin: 'Администратор', supervisor: 'Руководитель', operator: 'Оператор' };
const PRESENCE_FRESH_MS = 90_000;

function presence(profile?: Profile) {
    const fresh = profile?.heartbeat_at && Date.now() - new Date(profile.heartbeat_at).getTime() < PRESENCE_FRESH_MS;
    if (profile?.status === 'available' && fresh) return { label: 'Принимает чаты', dot: 'bg-emerald-500' };
    if (profile?.status === 'away' && fresh) return { label: 'Отошёл', dot: 'bg-amber-500' };
    return { label: 'Не в сети', dot: 'bg-muted-foreground/40' };
}

function scheduleSummary(schedule: Window[] | null | undefined) {
    if (schedule == null) return 'Без ограничений';
    if (schedule.length === 0) return 'Нет смен';
    const sorted = [...schedule].sort((a, b) => a.day - b.day);
    const groups: Window[][] = [];
    for (const item of sorted) {
        const last = groups[groups.length - 1];
        const prev = last?.[last.length - 1];
        if (prev && prev.day + 1 === item.day && prev.start === item.start && prev.end === item.end) last.push(item);
        else groups.push([item]);
    }
    return groups.map((g) => `${g.length > 1 ? `${SHORT_DAYS[g[0].day - 1]}–${SHORT_DAYS[g[g.length - 1].day - 1]}` : SHORT_DAYS[g[0].day - 1]} ${g[0].start}–${g[0].end}`).join('; ');
}

export default function Routing({ channels, departments, operators, timezone }: { channels: Entry[]; departments: Entry[]; operators: Operator[]; timezone: string }) {
    const [rules, setRules] = useState<Rule[]>([]), [states, setStates] = useState<Profile[]>([]), [error, setError] = useState(''), [notice, setNotice] = useState(''), [loaded, setLoaded] = useState(false);
    const [ruleDialog, setRuleDialog] = useState<Queue | null>(null), [operatorDialog, setOperatorDialog] = useState<Operator | null>(null);
    const closeNotice = useCallback(() => setNotice(''), []);

    const load = useCallback(async () => {
        const response = await api<{ data: { rules: Rule[]; states: Profile[] } }>('/api/v1/routing');
        setRules(response.data.rules);
        setStates(response.data.states);
        setLoaded(true);
        return response.data;
    }, []);
    useEffect(() => { void load().catch((e) => setError((e as Error).message)); }, [load]);
    // Presence is a live value: refresh while the page is open so the "now" column is not stale.
    useEffect(() => {
        const timer = setInterval(() => { if (document.visibilityState === 'visible') void load().catch(() => undefined); }, 30000);
        return () => clearInterval(timer);
    }, [load]);

    const ruleFor = (queue: Queue) => rules.find((r) => r.channel_id === queue.channel.id && (r.department_id ?? null) === (queue.department?.id ?? null));
    const profile = (id: number) => states.find((s) => s.user_id === id);
    const nameOf = (id: number | null) => operators.find((o) => o.id === id)?.name;

    return (
        <>
            <Head title="Маршрутизация чатов" />
            <ScrollArea className="min-h-0 flex-1">
                <div className="mx-auto w-full max-w-5xl space-y-6 p-5 sm:p-8">
                    <PageHeader icon={Shuffle} eyebrow="Система" title="Маршрутизация чатов" description="Решает, кто из операторов получает новый диалог. Пока правило не создано, диалоги ждут в очереди, и оператор принимает их вручную." />
                    {error && <Alert variant="destructive"><AlertDescription>{error} <Button type="button" variant="link" className="h-auto p-0 underline" onClick={() => void load().then(() => setError('')).catch((e) => setError((e as Error).message))}>Обновить данные</Button></AlertDescription></Alert>}

                    <Tabs defaultValue="rules" className="gap-6">
                        <TabsList className="h-10">
                            <TabsTrigger value="rules" className="px-4"><Shuffle />Правила</TabsTrigger>
                            <TabsTrigger value="operators" className="px-4"><Users />Операторы<Badge variant="secondary" className="ml-1">{operators.length}</Badge></TabsTrigger>
                        </TabsList>

                        <TabsContent value="rules" className="space-y-6">
                            <ol className="text-muted-foreground grid gap-3 text-sm sm:grid-cols-3">
                                {[['1', 'Приходит диалог', 'Из виджета сайта в выбранный канал и отдел.'], ['2', 'Ищем оператора', 'В группе правила: на связи, в расписании, есть свободное место.'], ['3', 'Не нашли — очередь', 'Диалог остаётся в очереди, его можно принять вручную.']].map(([n, title, text]) => (
                                    <li key={n} className="flex items-start gap-3 rounded-lg border p-3">
                                        <span className="bg-muted text-foreground flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium">{n}</span>
                                        <span><span className="text-foreground block font-medium">{title}</span>{text}</span>
                                    </li>
                                ))}
                            </ol>
                            {channels.length === 0 && <EmptyState icon={Shuffle} title="Нет каналов" text="Правила задаются для каналов чата. Сначала создайте канал в разделе «Каналы связи»." action={<Button asChild><Link href="/settings/channels">Открыть «Каналы связи»</Link></Button>} />}
                            {channels.map((channel) => (
                                <Section key={channel.id} title={channel.name} description="Правила для этого канала: общая очередь и каждый отдел настраиваются отдельно.">
                                    <ul className="divide-y">
                                        {[null, ...departments].map((department) => {
                                            const queue = { channel, department };
                                            const rule = ruleFor(queue);
                                            const group = rule ? (rule.operator_ids.length ? plural(rule.operator_ids.length) : 'все подходящие операторы') : null;
                                            return (
                                                <li key={department?.id ?? 'general'} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <p className="font-medium">{department ? department.name : 'Общая очередь'}</p>
                                                            {!rule ? <Badge variant="outline">Не настроено</Badge> : rule.is_active ? <Badge className="bg-emerald-600 text-white">Включено</Badge> : <Badge variant="secondary">Выключено</Badge>}
                                                        </div>
                                                        <p className="text-muted-foreground mt-1 text-xs leading-5">
                                                            {rule ? <>{STRATEGIES.find((s) => s.value === rule.strategy)?.title} · {group}{rule.fallback_user_id && <> · резерв: {nameOf(rule.fallback_user_id) ?? '—'}</>}</> : department ? 'Диалоги этого отдела ждут в очереди, пока их не примут вручную.' : 'Диалоги без отдела ждут в очереди, пока их не примут вручную.'}
                                                        </p>
                                                    </div>
                                                    <Button variant={rule ? 'outline' : 'default'} size="sm" disabled={!loaded} aria-label={`${rule ? 'Изменить' : 'Настроить'} правило: ${channel.name}, ${department?.name ?? 'общая очередь'}`} onClick={() => setRuleDialog(queue)}>{rule ? <Pencil /> : <Settings2 />}{rule ? 'Изменить' : 'Настроить'}</Button>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </Section>
                            ))}
                        </TabsContent>

                        <TabsContent value="operators">
                            <Section title="Нагрузка и расписание" description={`Сколько диалогов оператор ведёт одновременно и когда он может получать новые. Часовой пояс: ${timezone}.`}>
                                {operators.length === 0 ? <EmptyState icon={Users} title="Нет операторов" text="Добавьте сотрудников в разделе «Сотрудники»." action={<Button asChild><Link href="/settings/organization#team">Открыть команду</Link></Button>} /> : (
                                    <Table>
                                        <TableHeader><TableRow><TableHead>Оператор</TableHead><TableHead>Сейчас</TableHead><TableHead className="hidden sm:table-cell">Одновременно</TableHead><TableHead className="hidden md:table-cell">Расписание</TableHead><TableHead className="w-12" /></TableRow></TableHeader>
                                        <TableBody>
                                            {operators.map((operator) => {
                                                const state = profile(operator.id), now = presence(state);
                                                return (
                                                    <TableRow key={operator.id}>
                                                        <TableCell className="whitespace-normal">
                                                            <div className="flex items-center gap-3">
                                                                <Avatar className="size-9"><AvatarFallback className="text-xs">{initials(operator.name)}</AvatarFallback></Avatar>
                                                                <div className="min-w-0"><p className="font-medium break-words">{operator.name}</p><p className="text-muted-foreground text-xs">{ROLE_LABELS[operator.role] ?? operator.role}{operator.department_id ? ` · ${departments.find((d) => d.id === operator.department_id)?.name ?? ''}` : ''}</p></div>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell><span className="inline-flex items-center gap-2 text-sm whitespace-nowrap"><span className={cn('size-2 rounded-full', now.dot)} />{now.label}</span></TableCell>
                                                        <TableCell className="hidden sm:table-cell">{plural(state?.capacity ?? 5, 'dialogs')}</TableCell>
                                                        <TableCell className="text-muted-foreground hidden text-sm whitespace-normal md:table-cell">{scheduleSummary(state?.schedule)}</TableCell>
                                                        <TableCell className="text-right"><Button variant="ghost" size="icon" aria-label={`Изменить нагрузку и расписание: ${operator.name}`} onClick={() => setOperatorDialog(operator)}><Pencil /></Button></TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                )}
                                <p className="text-muted-foreground mt-4 text-xs leading-5">Расписание само не включает оператора: он выбирает «Принимаю чаты» в меню статуса (шапка страницы или меню аккаунта). Без подтверждения из открытой вкладки статус сбрасывается через 90 секунд.</p>
                            </Section>
                        </TabsContent>
                    </Tabs>
                </div>
            </ScrollArea>

            {ruleDialog && <RuleDialog key={`${ruleDialog.channel.id}-${ruleDialog.department?.id ?? 0}`} queue={ruleDialog} rule={ruleFor(ruleDialog)} operators={operators} departments={departments} profile={profile} onClose={() => setRuleDialog(null)} onReload={load} onSaved={(message) => { setNotice(message); setRuleDialog(null); }} />}
            {operatorDialog && <OperatorDialog key={operatorDialog.id} operator={operatorDialog} state={profile(operatorDialog.id)} timezone={timezone} onClose={() => setOperatorDialog(null)} onSaved={async (message) => { await load(); setNotice(message); setOperatorDialog(null); }} />}
            <Toast message={notice} onClose={closeNotice} />
        </>
    );
}

Routing.layout = settingsLayout('Маршрутизация чатов');

function plural(n: number, kind: 'dialogs' | 'operators' = 'operators') {
    const mod10 = n % 10, mod100 = n % 100;
    const index = mod10 === 1 && mod100 !== 11 ? 0 : mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20) ? 1 : 2;
    const forms = kind === 'dialogs' ? ['диалог', 'диалога', 'диалогов'] : ['оператор', 'оператора', 'операторов'];
    return `${kind === 'dialogs' ? 'до ' : ''}${n} ${forms[index]}`;
}

function RuleDialog({ queue, rule, operators, departments, profile, onClose, onReload, onSaved }: { queue: Queue; rule?: Rule; operators: Operator[]; departments: Entry[]; profile: (id: number) => Profile | undefined; onClose: () => void; onReload: () => Promise<unknown>; onSaved: (message: string) => void }) {
    const [strategy, setStrategy] = useState(rule?.strategy ?? 'round_robin'), [ids, setIds] = useState<number[]>(rule?.operator_ids ?? []), [fallback, setFallback] = useState(rule?.fallback_user_id ? String(rule.fallback_user_id) : ''), [active, setActive] = useState(rule?.is_active ?? true);
    const [query, setQuery] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
    const department = queue.department;
    const eligible = useMemo(() => operators.filter((o) => !department || ['owner', 'admin', 'supervisor'].includes(o.role) || o.department_id === department.id), [operators, department]);
    const shown = eligible.filter((o) => o.name.toLowerCase().includes(query.trim().toLowerCase()));
    async function save() {
        setBusy(true);
        setError('');
        try {
            await api('/api/v1/routing/channels/' + queue.channel.id, { method: 'PUT', body: { department_id: department?.id ?? null, strategy, operator_ids: ids, fallback_user_id: fallback ? Number(fallback) : null, is_active: active, revision: rule?.revision ?? 0 } });
            await onReload();
            onSaved('Правило сохранено. Новые диалоги распределяются сразу, очередь проверяется каждую минуту.');
        } catch (e) {
            setError((e as Error).message);
            if (e instanceof ApiError && e.status === 409) await onReload();
        } finally {
            setBusy(false);
        }
    }
    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-xl" aria-describedby="rule-description">
                <DialogHeader className="border-b p-5 pr-12">
                    <DialogTitle>Правило распределения</DialogTitle>
                    <DialogDescription id="rule-description">Канал «{queue.channel.name}» · {department ? `отдел «${department.name}»` : 'общая очередь (диалоги без отдела)'}</DialogDescription>
                </DialogHeader>
                <ScrollArea className="min-h-0 flex-1" viewportClassName="max-h-[calc(100dvh-14rem)]">
                    <div className="grid gap-6 p-5">
                        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
                        <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
                            <div><Label htmlFor="rule-active">Автоматическое распределение</Label><p className="text-muted-foreground mt-1 text-xs leading-5">Выключено — диалоги ждут в очереди, их принимают вручную.</p></div>
                            <Switch id="rule-active" checked={active} onCheckedChange={setActive} />
                        </div>
                        <fieldset className="grid gap-3">
                            <legend className="mb-1 text-sm font-medium">Способ назначения</legend>
                            <RadioGroup value={strategy} onValueChange={setStrategy} aria-label="Способ назначения" className="grid gap-2 sm:grid-cols-2">
                                {STRATEGIES.map((item) => (
                                    <label key={item.value} className={cn('hover:bg-accent flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors', strategy === item.value && 'border-primary bg-accent')}>
                                        <RadioGroupItem value={item.value} className="mt-0.5" aria-label={item.title} />
                                        <span><span className="block text-sm font-medium">{item.title}</span><span className="text-muted-foreground block text-xs leading-5">{item.text}</span></span>
                                    </label>
                                ))}
                            </RadioGroup>
                        </fieldset>
                        <fieldset className="grid gap-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <legend className="text-sm font-medium">Основная группа</legend>
                                <div className="flex gap-1"><Button type="button" variant="ghost" size="sm" onClick={() => setIds(eligible.map((o) => o.id).filter((id) => String(id) !== fallback))}>Выбрать всех</Button><Button type="button" variant="ghost" size="sm" disabled={!ids.length} onClick={() => setIds([])}>Снять выбор</Button></div>
                            </div>
                            {eligible.length > 8 && <Input aria-label="Поиск оператора" placeholder="Поиск по имени" value={query} onChange={(e) => setQuery(e.target.value)} />}
                            {eligible.length === 0 ? <p className="text-muted-foreground rounded-lg border border-dashed p-3 text-sm">В этом отделе пока нет операторов. Назначьте сотрудников в разделе «Сотрудники».</p> : (
                                <ul className="divide-y rounded-lg border">
                                    {shown.map((o) => {
                                        const now = presence(profile(o.id));
                                        return (
                                            <li key={o.id}>
                                                <label className="hover:bg-accent flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm">
                                                    <Checkbox checked={ids.includes(o.id)} onCheckedChange={(checked) => setIds(checked === true ? [...ids, o.id] : ids.filter((id) => id !== o.id))} />
                                                    <span className="min-w-0 flex-1 break-words">{o.name}</span>
                                                    <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs whitespace-nowrap"><span className={cn('size-2 rounded-full', now.dot)} />{now.label}</span>
                                                </label>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                            <p className="text-muted-foreground text-xs leading-5">Никого не выбрали — подойдут все операторы, кроме резервного.</p>
                        </fieldset>
                        <div className="grid gap-2">
                            <SelectField label="Резервный оператор" value={fallback} onValueChange={setFallback} options={[{ value: '', label: 'Без резервного' }, ...eligible.filter((o) => !ids.includes(o.id)).map((o) => ({ value: String(o.id), label: o.name }))]} />
                            <p className="text-muted-foreground text-xs leading-5">Получает диалог, если никто из основной группы не может. Резерв тоже должен быть на связи, в расписании и иметь свободное место.</p>
                        </div>
                    </div>
                </ScrollArea>
                <DialogFooter className="border-t p-4"><Button type="button" variant="outline" onClick={onClose}>Отмена</Button><Button type="button" disabled={busy} onClick={() => void save()}>Сохранить правило</Button></DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function OperatorDialog({ operator, state, timezone, onClose, onSaved }: { operator: Operator; state?: Profile; timezone: string; onClose: () => void; onSaved: (message: string) => Promise<void> }) {
    const [capacity, setCapacity] = useState(state?.capacity ?? 5), [scheduled, setScheduled] = useState(state?.schedule != null), [schedule, setSchedule] = useState<Window[]>(state?.schedule ?? []);
    const [busy, setBusy] = useState(false), [error, setError] = useState('');
    const setDays = (days: number[], start = '09:00', end = '18:00') => setSchedule(days.map((day) => ({ day, start, end })));
    async function save() {
        setBusy(true);
        setError('');
        try {
            await api('/api/v1/routing/operators/' + operator.id, { method: 'PUT', body: { capacity, schedule: scheduled ? schedule : null } });
            await onSaved('Нагрузка и расписание сохранены.');
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-xl" aria-describedby="operator-description">
                <DialogHeader className="border-b p-5 pr-12"><DialogTitle>{operator.name}</DialogTitle><DialogDescription id="operator-description">Нагрузка и расписание оператора. Часовой пояс: {timezone}.</DialogDescription></DialogHeader>
                <ScrollArea className="min-h-0 flex-1" viewportClassName="max-h-[calc(100dvh-14rem)]">
                    <div className="grid gap-6 p-5">
                        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
                        <div className="grid gap-2">
                            <Label htmlFor="capacity">Одновременных диалогов</Label>
                            <div className="flex items-center gap-2">
                                <Button type="button" variant="outline" size="icon" aria-label="Меньше" disabled={capacity <= 1} onClick={() => setCapacity(Math.max(1, capacity - 1))}><Minus /></Button>
                                <Input id="capacity" type="number" min={1} max={100} className="w-20 text-center" value={capacity} onChange={(e) => setCapacity(Math.min(100, Math.max(1, Number(e.target.value) || 1)))} />
                                <Button type="button" variant="outline" size="icon" aria-label="Больше" disabled={capacity >= 100} onClick={() => setCapacity(Math.min(100, capacity + 1))}><Plus /></Button>
                            </div>
                            <p className="text-muted-foreground text-xs leading-5">Когда у оператора столько открытых диалогов, новые автоматически ему не назначаются. Вручную назначить можно всегда.</p>
                        </div>
                        <fieldset className="grid gap-3">
                            <legend className="mb-1 text-sm font-medium">Когда получать новые диалоги</legend>
                            <RadioGroup value={scheduled ? 'schedule' : 'always'} onValueChange={(value) => { setScheduled(value === 'schedule'); if (value === 'schedule' && schedule.length === 0) setDays([1, 2, 3, 4, 5]); }} aria-label="Режим работы" className="grid gap-2 sm:grid-cols-2">
                                <label className={cn('hover:bg-accent flex cursor-pointer items-start gap-3 rounded-lg border p-3', !scheduled && 'border-primary bg-accent')}><RadioGroupItem value="always" className="mt-0.5" aria-label="Всегда, когда на связи" /><span><span className="block text-sm font-medium">Всегда, когда на связи</span><span className="text-muted-foreground block text-xs leading-5">Без ограничений по времени.</span></span></label>
                                <label className={cn('hover:bg-accent flex cursor-pointer items-start gap-3 rounded-lg border p-3', scheduled && 'border-primary bg-accent')}><RadioGroupItem value="schedule" className="mt-0.5" aria-label="По расписанию" /><span><span className="block text-sm font-medium">По расписанию</span><span className="text-muted-foreground block text-xs leading-5">Только в выбранные дни и часы.</span></span></label>
                            </RadioGroup>
                        </fieldset>
                        {scheduled && (
                            <div className="grid gap-3">
                                <div className="flex flex-wrap gap-2">
                                    <Button type="button" variant="outline" size="sm" onClick={() => setDays([1, 2, 3, 4, 5])}><Clock />Будни 09–18</Button>
                                    <Button type="button" variant="outline" size="sm" onClick={() => setDays([1, 2, 3, 4, 5, 6, 7])}>Каждый день 09–18</Button>
                                    <Button type="button" variant="ghost" size="sm" disabled={!schedule.length} onClick={() => setSchedule([])}>Очистить</Button>
                                </div>
                                <ul className="divide-y rounded-lg border">
                                    {DAYS.map((label, i) => {
                                        const day = i + 1, window = schedule.find((w) => w.day === day);
                                        return (
                                            <li key={day} className="flex flex-wrap items-center gap-3 px-3 py-2">
                                                <label className="flex w-40 items-center gap-2 text-sm"><Checkbox checked={!!window} onCheckedChange={(checked) => setSchedule(checked === true ? [...schedule, { day, start: '09:00', end: '18:00' }] : schedule.filter((w) => w.day !== day))} />{label}</label>
                                                {window ? (
                                                    <div className="flex items-center gap-2">
                                                        <Input aria-label={`${label}: начало`} type="time" className="w-28" value={window.start} onChange={(e) => setSchedule(schedule.map((w) => (w.day === day ? { ...w, start: e.target.value } : w)))} />
                                                        <span className="text-muted-foreground">—</span>
                                                        <Input aria-label={`${label}: окончание`} type="time" className="w-28" value={window.end} onChange={(e) => setSchedule(schedule.map((w) => (w.day === day ? { ...w, end: e.target.value } : w)))} />
                                                    </div>
                                                ) : <span className="text-muted-foreground text-sm">Выходной</span>}
                                            </li>
                                        );
                                    })}
                                </ul>
                                {schedule.length === 0 && <p className="text-xs leading-5 text-amber-600 dark:text-amber-500">Ни один день не выбран — оператор не будет получать новые диалоги автоматически.</p>}
                            </div>
                        )}
                    </div>
                </ScrollArea>
                <DialogFooter className="border-t p-4"><Button type="button" variant="outline" onClick={onClose}>Отмена</Button><Button type="button" disabled={busy} onClick={() => void save()}>Сохранить расписание</Button></DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
