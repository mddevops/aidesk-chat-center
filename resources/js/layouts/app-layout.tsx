import type { ReactNode } from 'react';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { AppShell } from '@/components/app-shell';
import type { Crumb } from '@/components/breadcrumbs';
import { SidebarInset } from '@/components/ui/sidebar';

export default function AppLayout({ breadcrumbs = [], children }: { breadcrumbs?: Crumb[]; children: ReactNode }) {
    return (
        <AppShell>
            <AppSidebar />
            <SidebarInset className="min-h-0 overflow-hidden md:peer-data-[variant=inset]:min-h-0">
                <AppSidebarHeader breadcrumbs={breadcrumbs} />
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
            </SidebarInset>
        </AppShell>
    );
}
