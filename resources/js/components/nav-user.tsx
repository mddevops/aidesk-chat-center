import { usePage } from '@inertiajs/react';
import { ChevronsUpDown } from 'lucide-react';
import { AvailabilityIcon, useAvailability, type AvailabilityOption } from '@/components/inbox/Availability';
import { UserAvatar } from '@/components/UserAvatar';
import { UserMenuContent } from '@/components/user-menu-content';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';
import { useIsMobile } from '@/hooks/use-mobile';
import type { SharedProps } from '@/lib/types';

/** The platform account has no company and no operator status, so it must not poll the availability API. */
export function NavUser() {
    const { auth } = usePage<SharedProps>().props;
    return auth.permissions.includes('platform.manage') ? <NavUserMenu operator={false} /> : <OperatorNavUser />;
}

function OperatorNavUser() {
    const operator = usePage<SharedProps>().props.auth.permissions.includes('chat.reply');
    const { option } = useAvailability();
    return <NavUserMenu operator={operator} option={option} />;
}

function NavUserMenu({ operator, option }: { operator: boolean; option?: AvailabilityOption }) {
    const { auth } = usePage<SharedProps>().props;
    const { state, setOpenMobile } = useSidebar();
    const isMobile = useIsMobile();
    const user = auth.user;
    const platform = auth.permissions.includes('platform.manage');
    if (!user) return null;

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground group-data-[collapsible=icon]:overflow-visible" aria-label="Меню аккаунта">
                            <span className="relative flex size-8 shrink-0 items-center justify-center">
                                <UserAvatar user={user} size="sm" />
                                {operator && option && <span className="bg-sidebar ring-sidebar absolute right-0 bottom-0 grid size-3.5 place-items-center rounded-full ring-2"><AvailabilityIcon option={option} className="size-2.5" /></span>}
                            </span>
                            <span className="grid min-w-0 flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                                <span className="truncate font-medium">{user.name}</span>
                                <span className="text-muted-foreground truncate text-xs">{operator && option ? option.label : user.email}</span>
                            </span>
                            <ChevronsUpDown className="ml-auto size-4 group-data-[collapsible=icon]:hidden" />
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="w-64 rounded-lg" side={isMobile ? 'bottom' : state === 'collapsed' ? 'right' : 'top'} align="start" sideOffset={8} collisionPadding={12}>
                        <UserMenuContent user={user} operator={operator} platform={platform} onNavigate={() => setOpenMobile(false)} />
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}