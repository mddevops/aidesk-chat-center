import { CheckCircle2, X, type LucideIcon } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Page title block shared by settings screens: breadcrumb-like eyebrow, title, one-line explanation and primary actions. */
export function PageHeader({ icon: Icon, eyebrow = 'Настройки', title, description, actions }: { icon: LucideIcon; eyebrow?: string; title: string; description: string; actions?: ReactNode }) {
    return (
        <header className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
                <div className="text-muted-foreground flex items-center gap-2 text-sm"><Icon className="size-4" />{eyebrow}</div>
                <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">{title}</h1>
                <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">{description}</p>
            </div>
            {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
        </header>
    );
}

/** Empty list with an explanation of what the section is for and the next action. */
export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: ReactNode }) {
    return (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-10 text-center">
            <span className="bg-muted text-muted-foreground flex size-10 items-center justify-center rounded-full"><Icon className="size-5" /></span>
            <div>
                <p className="font-medium">{title}</p>
                <p className="text-muted-foreground mt-1 max-w-sm text-sm leading-6">{text}</p>
            </div>
            {action}
        </div>
    );
}

/** Section card: title + explanation on top, optional actions on the right, content below. */
export function Section({ title, description, actions, children, className }: { title: string; description?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
    return (
        <section className={cn('bg-card min-w-0 rounded-xl border shadow-sm', className)}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
                <div className="min-w-0">
                    <h2 className="font-semibold">{title}</h2>
                    {description && <p className="text-muted-foreground mt-1 text-sm leading-5">{description}</p>}
                </div>
                {actions}
            </div>
            <div className="p-5">{children}</div>
        </section>
    );
}

/** Non-blocking confirmation; disappears on its own, can be dismissed. */
export function Toast({ message, onClose }: { message: string; onClose: () => void }) {
    useEffect(() => {
        if (!message) return;
        const timer = setTimeout(onClose, 6000);
        return () => clearTimeout(timer);
    }, [message, onClose]);
    if (!message) return null;
    return (
        <div role="status" className="bg-popover text-popover-foreground fixed bottom-4 left-1/2 z-[60] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-start gap-3 rounded-lg border p-3 pr-2 text-sm shadow-lg">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
            <span className="min-w-0 flex-1 leading-5">{message}</span>
            <Button variant="ghost" size="icon" className="size-6" aria-label="Закрыть уведомление" onClick={onClose}><X className="size-3.5" /></Button>
        </div>
    );
}

export function initials(name: string) {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || '?';
}
