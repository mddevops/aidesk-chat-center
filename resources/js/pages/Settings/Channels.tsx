import { Head, Link } from '@inertiajs/react';
import { Car, Globe2, Mail, MessageCircle, Plus, Search, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EmptyState, PageHeader, Section } from '@/components/settings/kit';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { UserAvatar } from '@/components/UserAvatar';
import { settingsLayout } from '@/layouts/settings-layout';
import { cn } from '@/lib/utils';

type Operator = { id: number; name: string; avatar_url: string | null; online: boolean };
type Row = {
    site: { id: number; name: string; origin: string };
    channel: { id: number; name: string } | null;
    published_version: number | null; tracking: boolean; restricted: boolean;
    operators: Operator[]; activity: number[]; week_total: number; pending: number;
};

const SOON = [
    { title: 'Авито', text: 'Сообщения из объявлений в общем окне диалогов.', icon: MessageCircle },
    { title: 'Авто.ру', text: 'Обращения по автомобилям из каталога.', icon: Car },
    { title: 'Max', text: 'Чат с клиентами в мессенджере Max.', icon: Send },
    { title: 'Почта', text: 'Письма клиентов как диалоги.', icon: Mail },
];

function Bars({ values }: { values: number[] }) {
    const peak = Math.max(1, ...values);
    return (
        <span role="img" aria-label={`Обращения за 7 дней: ${values.join(', ')}`} className="flex h-6 items-end gap-0.5">
            {values.map((value, index) => <span key={index} style={{ height: `${Math.max(12, (value / peak) * 100)}%` }} className={cn('w-1.5 rounded-sm', value > 0 ? 'bg-primary/70' : 'bg-muted')} />)}
        </span>
    );
}

export default function Channels({ channels }: { channels: Row[] }) {
    const [query, setQuery] = useState('');
    const rows = useMemo(() => {
        const needle = query.trim().toLowerCase();
        return needle ? channels.filter((row) => `${row.site.name} ${row.site.origin}`.toLowerCase().includes(needle)) : channels;
    }, [channels, query]);
    return (
        <>
            <Head title="Каналы связи" />
            <ScrollArea className="min-h-0 flex-1">
                <div className="mx-auto w-full max-w-5xl space-y-6 p-5 sm:p-8">
                    <PageHeader icon={Globe2} eyebrow="Система" title="Каналы связи" description="Откуда к вам приходят обращения. Для каждого сайта свой чат: оформление, операторы и публикация настраиваются отдельно." actions={<Button asChild variant="outline"><Link href="/settings/organization#sites"><Plus />Добавить сайт</Link></Button>} />
                    <Section title="Подключённые каналы" description="«Обращений / в очереди» — за последние 7 дней и ждущие ответа сейчас.">
                        {channels.length === 0 ? (
                            <EmptyState icon={Globe2} title="Каналов пока нет" text="Канал появляется, когда в организации добавлен сайт. Добавьте сайт и настройте для него чат." action={<Button asChild><Link href="/settings/organization#sites">Добавить сайт</Link></Button>} />
                        ) : (
                            <div className="space-y-4">
                                {channels.length > 4 && (
                                    <div className="relative max-w-xs">
                                        <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                                        <Input aria-label="Поиск по имени или адресу канала" placeholder="Поиск по имени или адресу" className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} />
                                    </div>
                                )}
                                {rows.length === 0 && <p className="text-muted-foreground py-6 text-center text-sm">Ничего не найдено.</p>}
                                <ul className="space-y-3">
                                    {rows.map((row) => (
                                        <li key={row.site.id} className="bg-card flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border p-4 shadow-xs">
                                            <div className="flex min-w-0 flex-1 basis-60 items-center gap-3">
                                                <span className="bg-primary/10 text-primary grid size-10 shrink-0 place-items-center rounded-lg"><Globe2 className="size-5" /></span>
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium">{row.site.name}</p>
                                                    <p className="text-muted-foreground truncate text-xs">{row.site.origin}</p>
                                                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                                                        {row.published_version ? <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">Опубликован · версия {row.published_version}</Badge> : <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400">Не опубликован</Badge>}
                                                        {row.tracking && <Badge variant="secondary">Видны посетители</Badge>}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="min-w-40">
                                                <p className="text-muted-foreground mb-1.5 text-xs">{row.restricted ? 'Назначенные операторы' : 'Все операторы'}</p>
                                                <Link href={`/settings/messenger?site=${row.site.id}#operators`} className="flex items-center gap-1 rounded-md" aria-label={`Операторы канала ${row.site.name}: ${row.operators.length}`}>
                                                    {row.operators.length === 0 && <span className="text-muted-foreground text-sm">Нет операторов</span>}
                                                    <span className="flex -space-x-2">{row.operators.slice(0, 4).map((operator) => <span key={operator.id} title={operator.name} className="ring-card rounded-full ring-2"><UserAvatar user={operator} size="sm" online={operator.online} /></span>)}</span>
                                                    {row.operators.length > 4 && <span className="text-muted-foreground ml-2 text-xs">+{row.operators.length - 4}</span>}
                                                    <span className="text-primary ml-2 text-sm">{row.restricted ? 'Изменить' : '+ Назначить'}</span>
                                                </Link>
                                            </div>
                                            <div className="min-w-28">
                                                <p className="text-muted-foreground mb-1.5 text-xs">Обращений / в очереди</p>
                                                <div className="flex items-center gap-3"><Bars values={row.activity} /><span className="text-sm tabular-nums">{row.week_total} / <span className={row.pending > 0 ? 'font-medium text-red-600 dark:text-red-400' : undefined}>{row.pending}</span></span></div>
                                            </div>
                                            <Button asChild><Link href={`/settings/messenger?site=${row.site.id}`} aria-label={`Настроить канал ${row.site.name}`}>Настроить</Link></Button>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </Section>
                    <Section title="Добавьте новые каналы" description="Сейчас доступен чат для сайта. Остальные каналы готовятся: подключения нет, пока их нельзя включить.">
                        <ul className="grid gap-3 sm:grid-cols-2">
                            <li className="bg-card flex items-center gap-3 rounded-xl border p-4">
                                <span className="bg-primary/10 text-primary grid size-10 shrink-0 place-items-center rounded-lg"><Globe2 className="size-5" /></span>
                                <div className="min-w-0 flex-1"><p className="font-medium">Чат для сайта</p><p className="text-muted-foreground text-xs">Виджет в одну строку кода для вашего сайта.</p></div>
                                <Button asChild variant="outline" size="sm"><Link href="/settings/organization#sites">Добавить</Link></Button>
                            </li>
                            {SOON.map((item) => (
                                <li key={item.title} className="flex items-center gap-3 rounded-xl border border-dashed p-4 opacity-80">
                                    <span className="bg-muted text-muted-foreground grid size-10 shrink-0 place-items-center rounded-lg"><item.icon className="size-5" /></span>
                                    <div className="min-w-0 flex-1"><p className="font-medium">{item.title}</p><p className="text-muted-foreground text-xs">{item.text}</p></div>
                                    <Badge variant="secondary">Скоро</Badge>
                                </li>
                            ))}
                        </ul>
                    </Section>
                </div>
            </ScrollArea>
        </>
    );
}

Channels.layout = settingsLayout('Каналы связи');