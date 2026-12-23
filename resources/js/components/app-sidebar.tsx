import { Link, usePage } from '@inertiajs/react';
import { Building2, Eye, MessageSquare, SlidersHorizontal } from 'lucide-react';
import { AppLogo } from '@/components/AppLogo';
import { NavMain, type NavItem } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { settingsHome } from '@/layouts/settings-layout';
import type { SharedProps } from '@/lib/types';

export function AppSidebar() {
    const { auth } = usePage<SharedProps>().props;
    const permissions = auth.permissions;
    const platform = permissions.includes('platform.manage');
    const items: NavItem[] = platform ? [{ title: 'Компании', href: '/platform', icon: Building2, prefix: '/platform' }] : [
        ...(permissions.includes('chat.view') ? [{ title: 'Диалоги', href: '/inbox', icon: MessageSquare }] : []),
        ...(permissions.includes('visitors.view') ? [{ title: 'Посетители', href: '/visitors', icon: Eye }] : []),
        ...(permissions.includes('directory.manage') || permissions.includes('chat.manage') || permissions.includes('reports.view') ? [{ title: 'Управление', href: settingsHome(permissions), icon: SlidersHorizontal, prefix: '/settings' }] : []),
    ];

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild tooltip="Dealershtab Чат">
                            <Link href={platform ? '/platform' : permissions.includes('chat.view') ? '/inbox' : settingsHome(permissions)}>
                                <AppLogo className="size-8!" />
                                <span className="grid min-w-0 flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                                    <span className="truncate font-semibold">Dealershtab</span>
                                    <span className="text-muted-foreground truncate text-xs">Чат</span>
                                </span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>
            <SidebarContent>
                <nav aria-label="Навигация по пространству" className="flex flex-col gap-2">
                    <NavMain items={items} />
                </nav>
            </SidebarContent>
            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
