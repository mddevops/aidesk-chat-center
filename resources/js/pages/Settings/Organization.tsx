import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { Building2, Check, Copy, Globe2, KeyRound, Layers, MapPin, Pencil, Plus, Search, ShieldCheck, Users, Wand2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { EmptyState, initials, PageHeader, Section, Toast } from '@/components/settings/kit';
import { Field, FormErrors, SelectField } from '@/components/Field';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { UserAvatar } from '@/components/UserAvatar';
import { settingsLayout } from '@/layouts/settings-layout';
import type { SharedProps } from '@/lib/types';
import { cn } from '@/lib/utils';

type Entry = { id: number; name: string };
type Site = Entry & { origin: string; showroom_id: number };
type Member = Entry & { email: string; role: string; is_active: boolean; department_id: number | null; avatar_url: string | null };
type Props = SharedProps & { organization: Entry & { timezone: string }; showrooms: Entry[]; departments: Entry[]; sites: Site[]; members: Member[]; roles: { value: string; label: string }[] };
type Dialogs = { kind: 'showroom' | 'department'; entry: Entry | null } | { kind: 'site'; entry: Site | null } | { kind: 'member-new' } | { kind: 'member-edit'; entry: Member } | null;

const ROLE_INFO: Record<string, { label: string; text: string }> = {
    owner: { label: 'Владелец', text: 'Полный доступ ко всем настройкам организации.' },
    admin: { label: 'Администратор', text: 'Управляет организацией, командой, сайтами и настройками чата.' },
    supervisor: { label: 'Руководитель', text: 'Управляет диалогами и распределением, смотрит отчёты.' },
    operator: { label: 'Оператор', text: 'Отвечает клиентам в диалогах: из общей очереди и своего отдела.' },
    analyst: { label: 'Аналитик', text: 'Только просмотр отчётов, без доступа к диалогам.' },
};

const TIMEZONES: [string, string][] = [
    ['Europe/Kaliningrad', 'Калининград (UTC+2)'], ['Europe/Moscow', 'Москва (UTC+3)'], ['Europe/Samara', 'Самара (UTC+4)'], ['Asia/Yekaterinburg', 'Екатеринбург (UTC+5)'],
    ['Asia/Omsk', 'Омск (UTC+6)'], ['Asia/Krasnoyarsk', 'Красноярск (UTC+7)'], ['Asia/Irkutsk', 'Иркутск (UTC+8)'], ['Asia/Yakutsk', 'Якутск (UTC+9)'],
    ['Asia/Vladivostok', 'Владивосток (UTC+10)'], ['Asia/Magadan', 'Магадан (UTC+11)'], ['Asia/Kamchatka', 'Камчатка (UTC+12)'], ['Europe/Minsk', 'Минск (UTC+3)'],
    ['Asia/Almaty', 'Алматы (UTC+5)'], ['Asia/Tashkent', 'Ташкент (UTC+5)'], ['UTC', 'UTC'],
];

const KIND = {
    showroom: { endpoint: '/settings/showrooms', add: 'Добавить автосалон', edit: 'Изменить автосалон', label: 'Название автосалона', hint: 'Точка продаж. К автосалону привязываются сайты.', placeholder: 'Например, «Север»' },
    department: { endpoint: '/settings/departments', add: 'Добавить отдел', edit: 'Изменить отдел', label: 'Название отдела', hint: 'Группа операторов. Диалоги можно передавать между отделами.', placeholder: 'Например, «Продажи»' },
};

function plural(n: number, forms: [string, string, string]) {
    const mod10 = n % 10, mod100 = n % 100;
    return `${n} ${mod10 === 1 && mod100 !== 11 ? forms[0] : mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20) ? forms[1] : forms[2]}`;
}

function generatePassword() {
    const letters = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ', digits = '23456789', all = letters + digits;
    const random = new Uint32Array(16);
    crypto.getRandomValues(random);
    const chars = Array.from(random.slice(0, 14), (n) => all[n % all.length]);
    chars[0] = letters[random[14] % letters.length];
    chars[13] = digits[random[15] % digits.length];
    return chars.join('');
}

export default function OrganizationSettings() {
    const { organization, showrooms, departments, sites, members, roles, auth, flash } = usePage<Props>().props;
    const canManage = auth.permissions.includes('directory.manage');
    const canTeam = auth.permissions.includes('team.manage');
    const canOrg = auth.permissions.includes('organization.manage');
    const [tab, setTab] = useState(() => (typeof window !== 'undefined' && window.location.hash.slice(1)) || 'overview');
    const [dialog, setDialog] = useState<Dialogs>(null);
    const [toast, setToast] = useState('');
    const closeToast = useCallback(() => setToast(''), []);
    useEffect(() => { if (flash.success) setToast(flash.success); }, [flash.success]);
    useEffect(() => {
        const sync = () => { const value = window.location.hash.slice(1); if (value) setTab(value); };
        window.addEventListener('hashchange', sync);
        return () => window.removeEventListener('hashchange', sync);
    }, []);
    const go = (value: string) => { setTab(value); window.history.replaceState(null, '', `#${value}`); };
    const close = () => setDialog(null);

    return (
        <>
            <Head title="Организация и команда" />
            <ScrollArea className="min-h-0 flex-1">
                <div className="mx-auto w-full max-w-6xl space-y-6 p-5 sm:p-8">
                    <PageHeader icon={Building2} title="Организация и команда" description="Здесь настраивается структура компании: автосалоны, отделы, сайты, на которых работает чат, и сотрудники с их правами." />
                    <Tabs value={tab} onValueChange={go} className="gap-6">
                        <ScrollArea className="w-full" orientation="horizontal" hideScrollbar>
                            <TabsList className="h-10 w-max">
                                <TabsTrigger value="overview" className="px-4"><Building2 />Организация</TabsTrigger>
                                <TabsTrigger value="structure" className="px-4"><Layers />Структура<Badge variant="secondary" >{showrooms.length + departments.length}</Badge></TabsTrigger>
                                <TabsTrigger value="sites" className="px-4"><Globe2 />Сайты<Badge variant="secondary" >{sites.length}</Badge></TabsTrigger>
                                {canTeam && <TabsTrigger value="team" className="px-4"><Users />Сотрудники<Badge variant="secondary" >{members.length}</Badge></TabsTrigger>}
                            </TabsList>
                        </ScrollArea>

                        <TabsContent value="overview" className="space-y-6">
                            <OrganizationForm organization={organization} canEdit={canOrg} />
                            <QuickStart showrooms={showrooms.length} sites={sites.length} members={members.length} canTeam={canTeam} go={go} />
                        </TabsContent>

                        <TabsContent value="structure">
                            <div className="grid gap-6 md:grid-cols-2">
                                <Section title="Автосалоны" description="Точки продаж. К каждому автосалону привязываются сайты." actions={canManage && <Button size="sm" onClick={() => setDialog({ kind: 'showroom', entry: null })}><Plus />Добавить</Button>}>
                                    {showrooms.length === 0
                                        ? <EmptyState icon={MapPin} title="Автосалонов пока нет" text="Добавьте хотя бы один автосалон — без него нельзя подключить сайт." action={canManage && <Button onClick={() => setDialog({ kind: 'showroom', entry: null })}><Plus />Добавить автосалон</Button>} />
                                        : <ul className="divide-y">{showrooms.map((item) => <DirectoryRow key={item.id} entry={item} meta={plural(sites.filter((s) => s.showroom_id === item.id).length, ['сайт', 'сайта', 'сайтов'])} canManage={canManage} onEdit={() => setDialog({ kind: 'showroom', entry: item })} />)}</ul>}
                                </Section>
                                <Section title="Отделы" description="Группы операторов: продажи, сервис, кредит. Отдел можно выбрать при передаче диалога." actions={canManage && <Button size="sm" onClick={() => setDialog({ kind: 'department', entry: null })}><Plus />Добавить</Button>}>
                                    {departments.length === 0
                                        ? <EmptyState icon={Layers} title="Отделов пока нет" text="Отделы необязательны: без них все операторы работают с общей очередью." action={canManage && <Button onClick={() => setDialog({ kind: 'department', entry: null })}><Plus />Добавить отдел</Button>} />
                                        : <ul className="divide-y">{departments.map((item) => <DirectoryRow key={item.id} entry={item} meta={canTeam ? plural(members.filter((m) => m.department_id === item.id).length, ['сотрудник', 'сотрудника', 'сотрудников']) : undefined} canManage={canManage} onEdit={() => setDialog({ kind: 'department', entry: item })} />)}</ul>}
                                </Section>
                            </div>
                        </TabsContent>

                        <TabsContent value="sites">
                            <Section title="Сайты с чатом" description="Чат работает только на сайтах из этого списка. Адрес должен совпадать с адресом сайта: протокол и домен." actions={canManage && <Button size="sm" disabled={showrooms.length === 0} onClick={() => setDialog({ kind: 'site', entry: null })}><Plus />Добавить сайт</Button>}>
                                {showrooms.length === 0 && canManage && <p className="text-muted-foreground mb-4 rounded-lg border border-dashed p-3 text-sm">Чтобы добавить сайт, сначала <Button type="button" variant="link" className="text-foreground h-auto p-0 underline underline-offset-2" onClick={() => go('structure')}>создайте автосалон</Button>.</p>}
                                {sites.length === 0
                                    ? <EmptyState icon={Globe2} title="Сайтов пока нет" text="Добавьте сайт, затем настройте для него виджет чата в разделе «Каналы связи»." />
                                    : (
                                        <Table>
                                            <TableHeader><TableRow><TableHead>Сайт</TableHead><TableHead>Адрес</TableHead><TableHead className="hidden sm:table-cell">Автосалон</TableHead><TableHead className="w-24" /></TableRow></TableHeader>
                                            <TableBody>
                                                {sites.map((item) => (
                                                    <TableRow key={item.id}>
                                                        <TableCell className="font-medium whitespace-normal">{item.name}</TableCell>
                                                        <TableCell className="text-muted-foreground font-mono text-xs break-all whitespace-normal">{item.origin}</TableCell>
                                                        <TableCell className="hidden whitespace-normal sm:table-cell">{showrooms.find((s) => s.id === item.showroom_id)?.name ?? '—'}</TableCell>
                                                        <TableCell className="text-right">{canManage && <Button variant="ghost" size="icon" aria-label={`Изменить сайт ${item.name}`} onClick={() => setDialog({ kind: 'site', entry: item })}><Pencil /></Button>}</TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    )}
                                {sites.length > 0 && <p className="text-muted-foreground mt-4 text-sm">Внешний вид и тексты чата настраиваются в разделе <Link href="/settings/channels" className="text-foreground underline underline-offset-2">«Каналы связи»</Link>.</p>}
                            </Section>
                        </TabsContent>

                        {canTeam && (
                            <TabsContent value="team">
                                <TeamSection members={members} departments={departments} roles={roles} selfId={auth.user?.id} onAdd={() => setDialog({ kind: 'member-new' })} onEdit={(entry) => setDialog({ kind: 'member-edit', entry })} />
                            </TabsContent>
                        )}
                    </Tabs>
                </div>
            </ScrollArea>

            {dialog && (dialog.kind === 'showroom' || dialog.kind === 'department') && <NameDialog key={`${dialog.kind}-${dialog.entry?.id ?? 'new'}`} kind={dialog.kind} entry={dialog.entry} onClose={close} />}
            {dialog?.kind === 'site' && <SiteDialog key={`site-${dialog.entry?.id ?? 'new'}`} entry={dialog.entry} showrooms={showrooms} onClose={close} />}
            {dialog?.kind === 'member-new' && <MemberCreateDialog roles={roles} departments={departments} onClose={close} />}
            {dialog?.kind === 'member-edit' && <MemberEditDialog key={dialog.entry.id} member={dialog.entry} roles={roles} departments={departments} onClose={close} />}
            <Toast message={toast} onClose={closeToast} />
        </>
    );
}

OrganizationSettings.layout = settingsLayout('Организация и сотрудники');

function OrganizationForm({ organization, canEdit }: { organization: Props['organization']; canEdit: boolean }) {
    const form = useForm({ name: organization.name, timezone: organization.timezone });
    const zones = TIMEZONES.some(([value]) => value === organization.timezone) ? TIMEZONES : [...TIMEZONES, [organization.timezone, organization.timezone] as [string, string]];
    return (
        <Section title="Основные данные" description={canEdit ? 'Название видно сотрудникам. Часовой пояс используется в расписании операторов.' : 'Изменять эти данные может только владелец или администратор.'}>
            <form className="grid max-w-3xl items-end gap-4 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); form.patch('/settings/organization', { preserveScroll: true }); }}>
                <Field label="Название организации" required maxLength={150} value={form.data.name} disabled={!canEdit} onChange={(event) => form.setData('name', event.target.value)} />
                <SelectField label="Часовой пояс" value={form.data.timezone} disabled={!canEdit} onValueChange={(value) => form.setData('timezone', value)} options={zones.map(([value, label]) => ({ value, label }))} />
                {Object.keys(form.errors).length > 0 && <div className="sm:col-span-2"><FormErrors errors={form.errors} /></div>}
                {canEdit && <div className="sm:col-span-2"><Button type="submit" disabled={form.processing || !form.isDirty}>Сохранить</Button></div>}
            </form>
        </Section>
    );
}

function QuickStart({ showrooms, sites, members, canTeam, go }: { showrooms: number; sites: number; members: number; canTeam: boolean; go: (tab: string) => void }) {
    const steps = [
        { done: showrooms > 0, title: 'Добавьте автосалон', text: 'Точка продаж, к которой привязывается сайт.', action: () => go('structure') },
        { done: sites > 0, title: 'Подключите сайт', text: 'Адрес сайта, где будет работать чат.', action: () => go('sites') },
        ...(canTeam ? [{ done: members > 1, title: 'Пригласите сотрудников', text: 'Операторы, которые будут отвечать клиентам.', action: () => go('team') }] : []),
    ];
    return (
        <Section title="Быстрый старт" description="Порядок настройки, чтобы чат заработал на сайте.">
            <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {steps.map((step, index) => (
                    <li key={step.title}>
                        <Button type="button" variant="outline" onClick={step.action} className="h-full w-full items-start justify-start gap-3 rounded-lg p-3 text-left font-normal whitespace-normal">
                            <span className={cn('mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium', step.done && 'border-emerald-500 bg-emerald-500 text-white')}>{step.done ? <Check className="size-3.5" /> : index + 1}</span>
                            <span><span className="block text-sm font-medium">{step.title}</span><span className="text-muted-foreground block text-xs leading-5">{step.text}</span></span>
                        </Button>
                    </li>
                ))}
                <li>
                    <Link href="/settings/messenger" className="hover:bg-accent flex h-full items-start gap-3 rounded-lg border p-3 transition-colors">
                        <span className="text-muted-foreground mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-xs">{steps.length + 1}</span>
                        <span><span className="block text-sm font-medium">Настройте виджет чата</span><span className="text-muted-foreground block text-xs leading-5">Внешний вид, тексты и код для вставки на сайт.</span></span>
                    </Link>
                </li>
                <li>
                    <Link href="/settings/routing" className="hover:bg-accent flex h-full items-start gap-3 rounded-lg border p-3 transition-colors">
                        <span className="text-muted-foreground mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-xs">{steps.length + 2}</span>
                        <span><span className="block text-sm font-medium">Включите распределение</span><span className="text-muted-foreground block text-xs leading-5">Кто получает новые диалоги автоматически.</span></span>
                    </Link>
                </li>
            </ol>
        </Section>
    );
}

function DirectoryRow({ entry, meta, canManage, onEdit }: { entry: Entry; meta?: string; canManage: boolean; onEdit: () => void }) {
    return (
        <li className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0"><p className="font-medium break-words">{entry.name}</p>{meta && <p className="text-muted-foreground text-xs">{meta}</p>}</div>
            {canManage && <Button variant="ghost" size="icon" aria-label={`Изменить ${entry.name}`} onClick={onEdit}><Pencil /></Button>}
        </li>
    );
}

function NameDialog({ kind, entry, onClose }: { kind: 'showroom' | 'department'; entry: Entry | null; onClose: () => void }) {
    const info = KIND[kind];
    const form = useForm({ name: entry?.name ?? '' });
    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        const options = { preserveScroll: true, onSuccess: onClose };
        entry ? form.patch(`${info.endpoint}/${entry.id}`, options) : form.post(info.endpoint, options);
    };
    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={submit} className="grid gap-4">
                    <DialogHeader><DialogTitle>{entry ? info.edit : info.add}</DialogTitle><DialogDescription>{info.hint}</DialogDescription></DialogHeader>
                    <FormErrors errors={form.errors} />
                    <Field label={info.label} required maxLength={150} autoFocus placeholder={info.placeholder} value={form.data.name} onChange={(event) => form.setData('name', event.target.value)} />
                    <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Отмена</Button><Button type="submit" disabled={form.processing}>{entry ? 'Сохранить' : 'Добавить'}</Button></DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function SiteDialog({ entry, showrooms, onClose }: { entry: Site | null; showrooms: Entry[]; onClose: () => void }) {
    const form = useForm({ name: entry?.name ?? '', origin: entry?.origin ?? '', showroom_id: entry ? String(entry.showroom_id) : showrooms.length === 1 ? String(showrooms[0].id) : '' });
    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        const options = { preserveScroll: true, onSuccess: onClose };
        entry ? form.patch(`/settings/sites/${entry.id}`, options) : form.post('/settings/sites', options);
    };
    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-lg">
                <form onSubmit={submit} className="grid gap-4">
                    <DialogHeader><DialogTitle>{entry ? 'Изменить сайт' : 'Добавить сайт'}</DialogTitle><DialogDescription>Чат будет работать только на этом адресе.</DialogDescription></DialogHeader>
                    <FormErrors errors={form.errors} />
                    <Field label="Название сайта" required maxLength={150} autoFocus placeholder="Например, Основной сайт" value={form.data.name} onChange={(event) => form.setData('name', event.target.value)} />
                    <div className="grid gap-2">
                        <Field label="Адрес сайта" type="url" required placeholder="https://example.ru" value={form.data.origin} onChange={(event) => form.setData('origin', event.target.value)} />
                        <p className="text-muted-foreground text-xs">Только протокол и домен, без страниц: https://example.ru</p>
                    </div>
                    <SelectField label="Автосалон" required placeholder="Выберите автосалон" value={String(form.data.showroom_id)} onValueChange={(value) => form.setData('showroom_id', value)} options={showrooms.map((showroom) => ({ value: String(showroom.id), label: showroom.name }))} />
                    <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Отмена</Button><Button type="submit" disabled={form.processing}>{entry ? 'Сохранить сайт' : 'Добавить сайт'}</Button></DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function TeamSection({ members, departments, roles, selfId, onAdd, onEdit }: { members: Member[]; departments: Entry[]; roles: Props['roles']; selfId?: number; onAdd: () => void; onEdit: (member: Member) => void }) {
    const [query, setQuery] = useState('');
    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        return q ? members.filter((m) => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)) : members;
    }, [members, query]);
    return (
        <Section title="Сотрудники" description="Кто работает в системе и что им доступно. Закрытый доступ запрещает вход." actions={<Button size="sm" onClick={onAdd}><Plus />Добавить сотрудника</Button>}>
            {members.length > 5 && (
                <div className="relative mb-4 max-w-sm">
                    <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                    <Input aria-label="Поиск сотрудника" placeholder="Поиск по имени или почте" className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} />
                </div>
            )}
            {shown.length === 0 ? <EmptyState icon={Users} title="Никого не найдено" text="Измените запрос поиска." /> : (
                <Table>
                    <TableHeader><TableRow><TableHead>Сотрудник</TableHead><TableHead>Роль</TableHead><TableHead className="hidden md:table-cell">Отдел</TableHead><TableHead className="hidden sm:table-cell">Доступ</TableHead><TableHead className="w-12" /></TableRow></TableHeader>
                    <TableBody>
                        {shown.map((member) => {
                            const canEdit = member.role !== 'owner' && member.id !== selfId && roles.some((role) => role.value === member.role);
                            return (
                                <TableRow key={member.id} className={cn(!member.is_active && 'opacity-60')}>
                                    <TableCell className="whitespace-normal">
                                        <div className="flex items-center gap-3">
                                            <UserAvatar user={member} size="md" />
                                            <div className="min-w-0">
                                                <p className="font-medium break-words">{member.name}{member.id === selfId && <span className="text-muted-foreground ml-2 text-xs font-normal">это вы</span>}</p>
                                                <p className="text-muted-foreground text-xs break-all">{member.email}</p>
                                                <p className="text-muted-foreground text-xs md:hidden">{departments.find((d) => d.id === member.department_id)?.name ?? 'Без отдела'}</p>
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell><Badge variant={member.role === 'owner' || member.role === 'admin' ? 'default' : 'secondary'}>{ROLE_INFO[member.role]?.label ?? member.role}</Badge></TableCell>
                                    <TableCell className="hidden md:table-cell">{departments.find((d) => d.id === member.department_id)?.name ?? <span className="text-muted-foreground">Без отдела</span>}</TableCell>
                                    <TableCell className="hidden sm:table-cell"><Badge variant={member.is_active ? 'outline' : 'secondary'}>{member.is_active ? 'Открыт' : 'Закрыт'}</Badge></TableCell>
                                    <TableCell className="text-right">{canEdit && <Button variant="ghost" size="icon" aria-label={`Изменить доступ ${member.name}`} onClick={() => onEdit(member)}><Pencil /></Button>}</TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            )}
        </Section>
    );
}

function RoleSelect({ value, roles, onChange }: { value: string; roles: Props['roles']; onChange: (value: string) => void }) {
    return (
        <div className="grid gap-2">
            <SelectField label="Роль" value={value} onValueChange={onChange} options={roles.map((role) => ({ value: role.value, label: role.label }))} />
            <p className="text-muted-foreground flex items-start gap-1.5 text-xs leading-5"><ShieldCheck className="mt-0.5 size-3.5 shrink-0" />{ROLE_INFO[value]?.text}</p>
        </div>
    );
}

function MemberCreateDialog({ roles, departments, onClose }: { roles: Props['roles']; departments: Entry[]; onClose: () => void }) {
    const form = useForm({ name: '', email: '', password: '', password_confirmation: '', role: roles.find((r) => r.value === 'operator')?.value ?? roles[0]?.value ?? 'operator', department_id: '', gender: '' });
    const [visible, setVisible] = useState(false), [copied, setCopied] = useState(false);
    const setPassword = (value: string) => form.setData((data) => ({ ...data, password: value, password_confirmation: value }));
    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        form.post('/settings/members', { preserveScroll: true, onSuccess: onClose, onFinish: () => form.reset('password', 'password_confirmation') });
    };
    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
                <form onSubmit={submit} className="grid gap-4">
                    <DialogHeader><DialogTitle>Новый сотрудник</DialogTitle><DialogDescription>Сотрудник входит по почте и паролю. Пароль можно сменить после первого входа.</DialogDescription></DialogHeader>
                    <FormErrors errors={form.errors} />
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Имя сотрудника" required autoFocus maxLength={150} value={form.data.name} onChange={(event) => form.setData('name', event.target.value)} />
                        <Field label="Почта сотрудника" type="email" required value={form.data.email} onChange={(event) => form.setData('email', event.target.value)} />
                    </div>
                    <div className="grid items-start gap-4 sm:grid-cols-2">
                        <div>
                            <SelectField label="Пол сотрудника" value={form.data.gender} onValueChange={(value) => form.setData('gender', value)} options={[{ value: '', label: 'Выберите пол' }, { value: 'female', label: 'Женский' }, { value: 'male', label: 'Мужской' }]} />
                            <p className="text-muted-foreground mt-1.5 text-xs leading-5">По полу подберётся случайное фото. Сотрудник сам сменит его в профиле.</p>
                        </div>
                    </div>
                    <div className="grid items-start gap-4 sm:grid-cols-2">
                        <RoleSelect value={form.data.role} roles={roles} onChange={(value) => form.setData('role', value)} />
                        <SelectField label="Отдел сотрудника" value={String(form.data.department_id)} onValueChange={(value) => form.setData('department_id', value)} options={[{ value: '', label: 'Без отдела' }, ...departments.map((department) => ({ value: String(department.id), label: department.name }))]} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="member-password">Пароль сотрудника</Label>
                        <div className="flex gap-2">
                            <Input id="member-password" type={visible ? 'text' : 'password'} autoComplete="new-password" minLength={12} required value={form.data.password} onChange={(event) => setPassword(event.target.value)} />
                            <Button type="button" variant="outline" onClick={() => { setPassword(generatePassword()); setVisible(true); setCopied(false); }}><Wand2 />Сгенерировать</Button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <Button type="button" variant="ghost" size="sm" onClick={() => setVisible(!visible)}><KeyRound />{visible ? 'Скрыть пароль' : 'Показать пароль'}</Button>
                            {form.data.password && <Button type="button" variant="ghost" size="sm" onClick={async () => { await navigator.clipboard?.writeText(form.data.password); setCopied(true); }}>{copied ? <Check /> : <Copy />}{copied ? 'Скопировано' : 'Скопировать'}</Button>}
                        </div>
                        <p className="text-muted-foreground text-xs leading-5">Не менее 12 символов, буквы и цифры. После сохранения пароль не показывается — передайте его сотруднику по защищённому каналу.</p>
                    </div>
                    <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Отмена</Button><Button type="submit" disabled={form.processing || !form.data.gender}>Добавить сотрудника</Button></DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function MemberEditDialog({ member, roles, departments, onClose }: { member: Member; roles: Props['roles']; departments: Entry[]; onClose: () => void }) {
    const form = useForm({ role: member.role, department_id: member.department_id ? String(member.department_id) : '', is_active: member.is_active });
    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-lg">
                <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); form.patch(`/settings/members/${member.id}`, { preserveScroll: true, onSuccess: onClose }); }}>
                    <DialogHeader>
                        <DialogTitle>Доступ сотрудника</DialogTitle>
                        <DialogDescription>{member.name} · {member.email}</DialogDescription>
                    </DialogHeader>
                    <FormErrors errors={form.errors} />
                    <RoleSelect value={form.data.role} roles={roles} onChange={(value) => form.setData('role', value)} />
                    <SelectField label="Отдел" value={String(form.data.department_id)} onValueChange={(value) => form.setData('department_id', value)} options={[{ value: '', label: 'Без отдела' }, ...departments.map((department) => ({ value: String(department.id), label: department.name }))]} />
                    <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
                        <div><Label htmlFor="member-active">Доступ разрешён</Label><p className="text-muted-foreground mt-1 text-xs leading-5">Если выключить, сотрудник не сможет войти в систему.</p></div>
                        <Switch id="member-active" checked={form.data.is_active} onCheckedChange={(checked) => form.setData('is_active', checked)} />
                    </div>
                    <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Отмена</Button><Button type="submit" disabled={form.processing || !form.isDirty}>Сохранить</Button></DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
