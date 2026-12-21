import {useSyncExternalStore} from 'react';
import {ChevronDown} from 'lucide-react';
import {api, ApiError} from '@/lib/api';
import {cn} from '@/lib/utils';
import {Button} from '@/components/ui/button';
import {DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger} from '@/components/ui/dropdown-menu';

type State = {status: string; revision: number; capacity: number};
type Store = {state: State | null; error: string; busy: boolean};

export const AVAILABILITY_OPTIONS = [
    {value: 'available', label: 'Принимаю чаты', dot: 'bg-emerald-500'},
    {value: 'away', label: 'Отошёл', dot: 'bg-amber-500'},
    {value: 'offline', label: 'Не в сети', dot: 'bg-muted-foreground/50'},
];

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
            {AVAILABILITY_OPTIONS.map(item => <DropdownMenuRadioItem key={item.value} value={item.value}><span className={cn('mr-1 size-2 rounded-full', item.dot)}/>{item.label}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
        {error && <p role="alert" className="text-destructive px-2 py-1.5 text-xs">{error}</p>}
    </>;
}

export function Availability() {
    const {state, busy, option} = useAvailability();
    return <DropdownMenu>
        <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" aria-label="Доступность оператора" disabled={!state || busy} className="h-9 gap-2 rounded-full px-3">
                <span className={cn('size-2 rounded-full', option.dot)}/><span className="hidden sm:inline">{option.label}</span><ChevronDown className="text-muted-foreground size-3.5"/>
            </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={8} collisionPadding={12} className="w-52">
            <DropdownMenuLabel className="text-muted-foreground text-xs font-normal">Ваш статус</DropdownMenuLabel>
            <DropdownMenuSeparator/>
            <AvailabilityItems/>
        </DropdownMenuContent>
    </DropdownMenu>;
}