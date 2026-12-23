import { Link, router, usePage } from '@inertiajs/react';
import { LogOut, type LucideIcon, Building2, Globe2, Settings2, Shuffle, UserRound, Users } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import AppLayout from '@/layouts/app-layout';
import type { SharedProps } from '@/lib/types';
import { cn } from '@/lib/utils';

type Item = { title: string; href: string; icon: LucideIcon; permission?: string };
const GROUPS: { label: string; items: Item[] }[] = [
    {
        label: 'Система',
        items: [
            { title: 'Каналы связи', href: '/settings/channels', icon: Globe2, permission: 'directory.manage' },
            { title: 'Сотрудники', href: '/settings/organization#team', icon: Users, permission: 'team.manage' },
            { title: 'Организация', href: '/settings/organization', icon: Building2, permission: 'directory.manage' },
            { title: 'Маршрутизация чатов', href: '/settings/routing', icon: Shuffle, permission: 'chat.manage' },
        ],
    },
    {
        label: 'Мои',
        items: [
            { title: 'Настройки приложения', href: '/settings/app', icon: Settings2 },
            { title: 'Мой профиль', href: '/settings/profile', icon: UserRound },
        ],
    },
];

/** First page of «Управление» the current user may open: the target of the main menu entry. */
export function settingsHome(permissions: string[]) {
    for (const group of GROUPS) for (const item of group.items) if (!item.permission || permissions.includes(item.permission)) return item.href;
    return '/settings/profile';
}

function useHash() {
    const [hash, setHash] = useState(() => (typeof window === 'undefined' ? '' : window.location.hash));
    useEffect(() => {
        const sync = () => setHash(window.location.hash);
        window.addEventListener('hashchange', sync);
        return () => window.removeEventListener('hashchange', sync);
    }, []);
    return hash;
}

function SettingsNav() {
    const page = usePage<SharedProps>();
    const path = page.url.split(/[?#]/)[0];
    const hash = useHash();
    const permissions = page.props.auth.permissions;
    const groups = GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => !item.permission || permissions.includes(item.permission)) })).filter((group) => group.items.length > 0);
    const personalOnly = groups.length === 1 && groups[0].label === 'Мои';
    const active = (item: Item) => {
        const [target, targetHash] = item.href.split('#');
        if (path !== target) return false;
        if (target !== '/settings/organization') return true;
        // «Сотрудники» and «Организация» share one page and are told apart by the tab in the address.
        return targetHash ? hash === `#${targetHash}` : hash !== '#team';
    };
    return (
        <nav aria-label="Разделы управления" className="shrink-0 border-b md:w-60 md:border-r md:border-b-0">
            <ScrollArea className="md:h-full" orientation="horizontal" hideScrollbar>
                <div className={cn('flex gap-1 p-2 md:block md:w-auto md:space-y-5 md:p-4', personalOnly ? 'w-full flex-wrap' : 'w-max')}>
                    {groups.map((group) => (
                        <div key={group.label} className="flex gap-1 md:block">
                            {!personalOnly && <p className="text-muted-foreground hidden px-2 pb-1.5 text-xs font-medium tracking-wide uppercase md:block">{group.label}</p>}
                            <ul className="flex gap-1 md:block md:space-y-0.5">
                                {group.items.map((item) => (
                                    <li key={item.href}>
                                        <Link href={item.href} aria-current={active(item) ? 'page' : undefined} className={cn('hover:bg-accent flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm whitespace-nowrap transition-colors', active(item) && 'bg-accent font-medium')}>
                                            <item.icon className="text-muted-foreground size-4 shrink-0" />{item.title}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                    <Button type="button" variant="ghost" onClick={() => router.post('/logout')} className={cn('text-muted-foreground hover:text-foreground justify-start gap-2.5 px-2.5', personalOnly ? 'md:w-full' : 'w-full')}>
                        <LogOut className="size-4 shrink-0" />Выйти из учётной записи
                    </Button>
                </div>
            </ScrollArea>
        </nav>
    );
}

function SettingsFrame({ title, options, page }: { title: string; options: { bare?: boolean; crumbs?: { title: string; href: string }[] }; page: ReactNode }) {
    const crumbs = [{ title: 'Управление', href: settingsHome(usePage<SharedProps>().props.auth.permissions) }, ...(options.crumbs ?? []), { title, href: '#' }];
    return (
        <AppLayout breadcrumbs={crumbs}>
            {options.bare ? page : (
                <div className="flex min-h-0 flex-1 flex-col md:flex-row">
                    <SettingsNav />
                    <div className="flex min-h-0 min-w-0 flex-1 flex-col">{page}</div>
                </div>
            )}
        </AppLayout>
    );
}

/** «Управление»: second-level menu on the left (a scrolling strip on phones) and the section on the right. */
export function settingsLayout(title: string, options: { bare?: boolean; crumbs?: { title: string; href: string }[] } = {}) {
    return function Layout(page: ReactNode) {
        return <SettingsFrame title={title} options={options} page={page} />;
    };
}
