import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { updatePreferences, usePreferences } from '@/lib/preferences';
export function ThemeToggle() {
    const preferences = usePreferences();
    const dark = preferences.theme === 'dark' || (preferences.theme === 'system' && document.documentElement.classList.contains('dark'));
    return <Button variant="outline" size="icon" onClick={() => updatePreferences({ theme: dark ? 'light' : 'dark' })} aria-label={dark ? 'Включить светлую тему' : 'Включить тёмную тему'}>{dark ? <Sun size={18} /> : <Moon size={18} />}</Button>;
}