import {useSyncExternalStore} from 'react';
import {ChevronDown, CircleCheck, Clock3, WifiOff, type LucideIcon} from 'lucide-react';
import {api, ApiError} from '@/lib/api';
import {cn} from '@/lib/utils';
import {Button} from '@/components/ui/button';
import {DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger} from '@/components/ui/dropdown-menu';

type State = {status: string; revision: number; capacity: number};
type Store = {state: State | null; error: string; busy: boolean};
export type AvailabilityOption = {value: string; label: string; icon: LucideIcon; tone: string};

export const AVAILABILITY_OPTIONS: AvailabilityOption[] = [
    {value: 'available', label: 'Принимаю чаты', icon: CircleCheck, tone: 'text-emerald-600 dark:text-emerald-400'},
    {value: 'away', label: 'Отошёл', icon: Clock3, tone: 'text-amber-600 dark:text-amber-400'},
    {value: 'offline', label: 'Не в сети', icon: WifiOff, tone: 'text-muted-foreground'},
];

export function AvailabilityIcon({option, className}: {option: AvailabilityOption; className?: string}) {
    const Icon = option.icon;
    return <Icon aria-hidden="true" className={cn('size-4 shrink-0', option.tone, className)}/>;
}

/**
 * Operator availability lives in one module-level store, so the header button and the account menu show the same
 * status and a single heartbeat keeps it fresh on every page. The revision protects against a stale tab.
 */
let store: Store = {state: null, error: '', busy: false};
const listeners = new Set<() => void>();
let started: ReturnType<typeof setInterval> | undefined;
const emit = (next: Partial<Store>) => {store = {...store, ...next}; listeners.forEach(listener => listener());};
function accept(next: State) {if (!store.state || next.revision >= store.state.revision) emit({state: next});}
async function load() {try {accept((await api<{data: State}>('/api/v1/availability')).data);} catch {emit({error: 'Нет статуса'});}}
async function heartbeat(status: string) {
    const value = store.state; if (!value) return;
    try {accept((await api<{data: State}>('/api/v1/availability', {method: 'POST', body: {status, revision: value.revision}})).data); emit({error: ''});}
    catch (e) {emit({error: (e as Error).message}); if (e instanceof ApiError && e.status === 409) await load();}
}
export async function setAvailability(status: string) {emit({busy: true}); await heartbeat(status); emit({busy: false});}
const restore = () => void load();
function subscribe(listener: () => void) {
    listeners.add(listener);
    if (listeners.size === 1) {
        void load();
        started = setInterval(() => {if (store.state?.status === 'available' && document.visibilityState === 'visible') void heartbeat('available');}, 30000);
        window.addEventListener('focus', restore);
    }
    return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {clearInterval(started); window.removeEventListener('focus', restore); store = {state: null, error: '', busy: false};}
    };
}
export function useAvailability() {
    const value = useSyncExternalStore(subscribe, () => store, () => store);
    const status = value.state?.status || 'offline';
    return {...value, status, option: AVAILABILITY_OPTIONS.find(item => item.value === status) ?? AVAILABILITY_OPTIONS[2]};
}

/** Radio group with the three statuses; used by the header button and the account menu. */
export function AvailabilityItems() {
    const {status, error} = useAvailability();
    return <>
        <DropdownMenuRadioGroup value={status} onValueChange={value => void setAvailability(value)}>
            {AVAILABILITY_OPTIONS.map(item => <DropdownMenuRadioItem key={item.value} value={item.value} indicator="select"><AvailabilityIcon option={item}/>{item.label}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
        {error && <p role="alert" className="text-destructive px-2 py-1.5 text-xs">{error}</p>}
    </>;
}

export function Availability() {
    const {state, busy, option} = useAvailability();
    return <DropdownMenu>
        <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" aria-label="Доступность оператора" disabled={!state || busy} className="border-input h-9 gap-2 rounded-md px-3 shadow-xs">
                <AvailabilityIcon option={option}/><span className="hidden sm:inline">{option.label}</span><ChevronDown className="text-muted-foreground size-3.5"/>
            </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={8} collisionPadding={12} className="w-52">
            <AvailabilityItems/>
        </DropdownMenuContent>
    </DropdownMenu>;
}
