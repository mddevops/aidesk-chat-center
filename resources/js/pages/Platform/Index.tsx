import { Head, useForm, usePage } from '@inertiajs/react';
import { Building2, Check, Copy, KeyRound, Plus, Wand2 } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import AppLayout from '@/layouts/app-layout';
import { Choice, Field, FormErrors } from '@/components/Field';
import { EmptyState, PageHeader, Section, Toast } from '@/components/settings/kit';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { SharedProps } from '@/lib/types';

type Company = { id: number; name: string; timezone: string; created_at: string | null; users: number; active_users: number; admin: { name: string; email: string; is_active: boolean } | null };

const TIMEZONES: [string, string][] = [
    ['Europe/Kaliningrad', 'Калининград (UTC+2)'], ['Europe/Moscow', 'Москва (UTC+3)'], ['Europe/Samara', 'Самара (UTC+4)'], ['Asia/Yekaterinburg', 'Екатеринбург (UTC+5)'],
    ['Asia/Omsk', 'Омск (UTC+6)'], ['Asia/Krasnoyarsk', 'Красноярск (UTC+7)'], ['Asia/Irkutsk', 'Иркутск (UTC+8)'], ['Asia/Yakutsk', 'Якутск (UTC+9)'],
    ['Asia/Vladivostok', 'Владивосток (UTC+10)'], ['Asia/Magadan', 'Магадан (UTC+11)'], ['Asia/Kamchatka', 'Камчатка (UTC+12)'], ['Europe/Minsk', 'Минск (UTC+3)'],
    ['Asia/Almaty', 'Алматы (UTC+5)'], ['Asia/Tashkent', 'Ташкент (UTC+5)'], ['UTC', 'UTC'],
];

function generatePassword() {
    const letters = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ', digits = '23456789', all = letters + digits;
    const random = new Uint32Array(16);
    crypto.getRandomValues(random);
    const chars = Array.from(random.slice(0, 14), (n) => all[n % all.length]);
    chars[0] = letters[random[14] % letters.length];
    chars[13] = digits[random[15] % digits.length];
    return chars.join('');
}

export default function PlatformIndex() {
    const { organizations, flash } = usePage<SharedProps & { organizations: Company[] }>().props;
    const [creating, setCreating] = useState(false);
    const [toast, setToast] = useState('');
    const closeToast = useCallback(() => setToast(''), []);
    useEffect(() => { if (flash.success) setToast(flash.success); }, [flash.success]);
    const add = <Button onClick={() => setCreating(true)}><Plus />Создать компанию</Button>;

    return (
        <>
            <Head title="Компании" />
            <ScrollArea className="min-h-0 flex-1">
                <div className="mx-auto w-full max-w-5xl space-y-6 p-5 sm:p-8">
                    <PageHeader icon={Building2} eyebrow="Платформа" title="Компании" description="Здесь создаются компании и их администраторы. Администратор сам добавляет сотрудников, сайты и отделы. Диалоги и данные компаний отсюда недоступны." actions={add} />
                    <Section title="Все компании" description={`Всего: ${organizations.length}`}>
                        {organizations.length === 0
                            ? <EmptyState icon={Building2} title="Компаний пока нет" text="Создайте компанию и её администратора — он сможет войти и настроить чат." action={add} />
                            : <Table>
                                <TableHeader><TableRow><TableHead>Компания</TableHead><TableHead>Администратор</TableHead><TableHead className="text-right">Сотрудники</TableHead></TableRow></TableHeader>
                                <TableBody>
                                    {organizations.map((company) => (
                                        <TableRow key={company.id}>
                                            <TableCell className="font-medium">{company.name}<div className="text-muted-foreground text-xs font-normal">{company.timezone}</div></TableCell>
                                            <TableCell>{company.admin ? <>{company.admin.name}{!company.admin.is_active && <Badge variant="secondary" className="ml-2">Отключён</Badge>}<div className="text-muted-foreground text-xs break-all">{company.admin.email}</div></> : <span className="text-muted-foreground">Не назначен</span>}</TableCell>
                                            <TableCell className="text-right tabular-nums">{company.active_users} / {company.users}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>}
                    </Section>
                </div>
            </ScrollArea>
            {creating && <CreateDialog onClose={() => setCreating(false)} />}
            <Toast message={toast} onClose={closeToast} />
        </>
    );
}

function CreateDialog({ onClose }: { onClose: () => void }) {
    const form = useForm({ name: '', timezone: 'Europe/Moscow', admin_name: '', admin_email: '', admin_gender: '', password: '', password_confirmation: '' });
    const [visible, setVisible] = useState(false), [copied, setCopied] = useState(false);
    const setPassword = (value: string) => form.setData((data) => ({ ...data, password: value, password_confirmation: value }));
    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        form.post('/platform/organizations', { preserveScroll: true, onSuccess: onClose, onFinish: () => form.reset('password', 'password_confirmation') });
    };
    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
                <form onSubmit={submit} className="grid gap-4">
                    <DialogHeader><DialogTitle>Новая компания</DialogTitle><DialogDescription>Создаётся компания и её администратор. Администратор входит по почте и паролю и сам добавляет сотрудников.</DialogDescription></DialogHeader>
                    <FormErrors errors={form.errors} />
                    <div className="grid items-start gap-4 sm:grid-cols-2">
                        <Field label="Название компании" required autoFocus maxLength={150} value={form.data.name} onChange={(event) => form.setData('name', event.target.value)} />
                        <div className="grid gap-2"><Label>Часовой пояс</Label><Choice ariaLabel="Часовой пояс" value={form.data.timezone} onValueChange={(value) => form.setData('timezone', value)} options={TIMEZONES.map(([value, label]) => ({ value, label }))} /></div>
                    </div>
                    <div className="grid items-start gap-4 sm:grid-cols-2">
                        <Field label="Имя администратора" required maxLength={150} value={form.data.admin_name} onChange={(event) => form.setData('admin_name', event.target.value)} />
                        <Field label="Почта администратора" type="email" required value={form.data.admin_email} onChange={(event) => form.setData('admin_email', event.target.value)} />
                    </div>
                    <div className="grid gap-2">
                        <Label>Пол администратора</Label>
                        <Choice ariaLabel="Пол администратора" value={form.data.admin_gender} onValueChange={(value) => form.setData('admin_gender', value)} placeholder="Выберите пол" options={[{ value: 'female', label: 'Женский' }, { value: 'male', label: 'Мужской' }]} />
                        <p className="text-muted-foreground text-xs leading-5">По полу подберётся случайное фото. Администратор сам сменит его в профиле.</p>
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="admin-password">Пароль администратора</Label>
                        <div className="flex gap-2">
                            <Input id="admin-password" type={visible ? 'text' : 'password'} autoComplete="new-password" minLength={12} required value={form.data.password} onChange={(event) => setPassword(event.target.value)} />
                            <Button type="button" variant="outline" onClick={() => { setPassword(generatePassword()); setVisible(true); setCopied(false); }}><Wand2 />Сгенерировать</Button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <Button type="button" variant="ghost" size="sm" onClick={() => setVisible(!visible)}><KeyRound />{visible ? 'Скрыть пароль' : 'Показать пароль'}</Button>
                            {form.data.password && <Button type="button" variant="ghost" size="sm" onClick={async () => { await navigator.clipboard?.writeText(form.data.password); setCopied(true); }}>{copied ? <Check /> : <Copy />}{copied ? 'Скопировано' : 'Скопировать'}</Button>}
                        </div>
                        <p className="text-muted-foreground text-xs leading-5">Не менее 12 символов, буквы и цифры. После сохранения пароль не показывается — передайте его администратору по защищённому каналу.</p>
                    </div>
                    <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Отмена</Button><Button type="submit" disabled={form.processing || !form.data.admin_gender}>Создать компанию</Button></DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

PlatformIndex.layout = (page: ReactNode) => <AppLayout breadcrumbs={[{ title: 'Компании', href: '/platform' }]}>{page}</AppLayout>;
