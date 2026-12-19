import { usePage } from '@inertiajs/react';
import { Availability } from '@/components/inbox/Availability';
import { Breadcrumbs, type Crumb } from '@/components/breadcrumbs';
import { SidebarTrigger } from '@/components/ui/sidebar';
import type { SharedProps } from '@/lib/types';

export function AppSidebarHeader({ breadcrumbs = [] }: { breadcrumbs?: Crumb[] }) {
    const { auth } = usePage<SharedProps>().props;
    return (
        <header className="border-sidebar-border/50 flex h-16 shrink-0 items-center gap-2 border-b px-4 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 md:px-4">
            <div className="flex min-w-0 items-center gap-2">
                <SidebarTrigger className="-ml-1" />
                <Breadcrumbs breadcrumbs={breadcrumbs} />
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-2">
                {/* Operator status is available on every page: one heartbeat keeps it fresh wherever the operator works. */}
                {auth.permissions.includes('chat.reply') && <Availability />}
                {/* Pages mount their toolbar here (see HeaderActions). */}
                <div id="app-header-actions" className="flex shrink-0 items-center gap-2" />
            </div>
        </header>
    );
}