import * as ScrollAreaPrimitive from '@radix-ui/react-scroll-area';
import * as React from 'react';
import { cn } from '@/lib/utils';

type Orientation = 'vertical' | 'horizontal' | 'both';

/**
 * shadcn/ui ScrollArea. Differences: `viewportRef` / `viewportProps` give access to the scrolling element
 * (scroll position, onScroll, role/aria), and `orientation` chooses the scrollbars. Vertical areas force a block
 * wrapper, otherwise Radix's `display: table` wrapper stops long text from wrapping inside flex layouts.
 */
function ScrollArea({
    className,
    children,
    orientation = 'vertical',
    hideScrollbar = false,
    viewportRef,
    viewportClassName,
    viewportProps,
    ...props
}: React.ComponentProps<typeof ScrollAreaPrimitive.Root> & {
    orientation?: Orientation;
    /** Scrolling still works (wheel, touch, keyboard); only the bar is not drawn. */
    hideScrollbar?: boolean;
    viewportRef?: React.Ref<HTMLDivElement>;
    viewportClassName?: string;
    viewportProps?: Omit<React.ComponentProps<typeof ScrollAreaPrimitive.Viewport>, 'className' | 'ref' | 'children'>;
}) {
    return (
        <ScrollAreaPrimitive.Root data-slot="scroll-area" className={cn('relative overflow-hidden', className)} {...props}>
            <ScrollAreaPrimitive.Viewport
                ref={viewportRef}
                data-slot="scroll-area-viewport"
                className={cn(
                    'focus-visible:ring-ring/50 size-full rounded-[inherit] transition-[color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:outline-1',
                    orientation === 'vertical' && '[&>div]:!block',
                    viewportClassName,
                )}
                {...viewportProps}
            >
                {children}
            </ScrollAreaPrimitive.Viewport>
            {!hideScrollbar && orientation !== 'horizontal' && <ScrollBar orientation="vertical" />}
            {!hideScrollbar && orientation !== 'vertical' && <ScrollBar orientation="horizontal" />}
            <ScrollAreaPrimitive.Corner />
        </ScrollAreaPrimitive.Root>
    );
}

function ScrollBar({ className, orientation = 'vertical', ...props }: React.ComponentProps<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>) {
    return (
        <ScrollAreaPrimitive.ScrollAreaScrollbar
            data-slot="scroll-area-scrollbar"
            orientation={orientation}
            className={cn(
                'flex touch-none p-px transition-colors select-none',
                orientation === 'vertical' && 'h-full w-2.5 border-l border-l-transparent',
                orientation === 'horizontal' && 'h-2.5 flex-col border-t border-t-transparent',
                className,
            )}
            {...props}
        >
            <ScrollAreaPrimitive.ScrollAreaThumb data-slot="scroll-area-thumb" className="bg-border hover:bg-muted-foreground/40 relative flex-1 rounded-full transition-colors" />
        </ScrollAreaPrimitive.ScrollAreaScrollbar>
    );
}

export { ScrollArea, ScrollBar };
