import '../css/app.css';
import { createInertiaApp } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';
import { TooltipProvider } from '@/components/ui/tooltip';
const pages = import.meta.glob('./pages/**/*.tsx');
createInertiaApp({
    title: title => title ? `${title} — Dealershtab Чат` : 'Dealershtab Чат',
    resolve: async name => {
        const page = pages[`./pages/${name}.tsx`];
        if (!page) throw new Error(`Страница ${name} не найдена`);
        return page();
    },
    setup({ el, App, props }) {
        createRoot(el).render(<TooltipProvider delayDuration={0}><App {...props} /></TooltipProvider>);
    },
    progress: { color: '#3b6fe0' },
});
