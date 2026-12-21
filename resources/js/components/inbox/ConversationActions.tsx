import {useEffect, useState, type ReactNode} from 'react';
import {Ban, CheckCheck, CircleCheck, Forward, LogOut, Pin, RotateCcw, UserRoundPlus} from 'lucide-react';
import {api, ApiError} from '@/lib/api';
import {cn} from '@/lib/utils';
import {Choice} from '@/components/Field';
import {UserAvatar} from '@/components/UserAvatar';
import {HOTKEY_EVENT, type HotkeyAction} from '@/lib/hotkeys';
import {Button} from '@/components/ui/button';
import {Checkbox} from '@/components/ui/checkbox';
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {Label} from '@/components/ui/label';
import {RadioGroup, RadioGroupItem} from '@/components/ui/radio-group';
import {Textarea} from '@/components/ui/textarea';
import {Tooltip, TooltipContent, TooltipTrigger} from '@/components/ui/tooltip';
import {type Conversation, type Entry, type Operator, type TeamMember} from './types';

const DOT = {available: 'bg-emerald-500', away: 'bg-amber-400', offline: 'bg-muted-foreground/40'};
const STATUS = {available: 'В сети', away: 'Отошёл', offline: 'Не в сети'};

/** Colleague in a list: photo with the presence dot, name and position. */
function Person({member}: {member: TeamMember}) {
    return <span className="flex items-center gap-2.5 text-left">
        <span className="relative shrink-0"><UserAvatar user={member} size="sm"/><span aria-hidden="true" className={cn('ring-popover absolute right-0 bottom-0 size-2.5 rounded-full ring-2', DOT[member.status])}/></span>
        <span className="grid min-w-0 leading-tight"><span className="truncate text-sm">{member.name}</span><span className="text-muted-foreground truncate text-xs">{member.title} · {STATUS[member.status]}</span></span>
    </span>;
}

function Tool({label, onClick, disabled, pressed, className, children}: {label: string; onClick: () => void; disabled?: boolean; pressed?: boolean; className?: string; children: ReactNode}) {
    return <Tooltip><TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className={cn('size-8', className)} aria-label={label} aria-pressed={pressed} disabled={disabled} onClick={onClick}>{children}</Button>
    </TooltipTrigger><TooltipContent>{label}</TooltipContent></Tooltip>;
}

/** Colleagues with photo and presence, loaded once when a dialog that needs them opens. */
function useTeam(needed: boolean) {
    const [team, setTeam] = useState<TeamMember[] | null>(null);
    const [problem, setProblem] = useState('');
    useEffect(() => {
        if (!needed || team) return;
        let live = true;
        void api<{data: TeamMember[]}>('/api/v1/team').then(result => {if (live) setTeam(result.data);}).catch(error => {if (live) setProblem((error as Error).message);});
        return () => {live = false;};
    }, [needed, team]);
    return {team: team ?? [], loading: needed && !team && !problem, problem};
}

/** Header commands of one conversation. Every state command carries the version for optimistic locking. */
export function ConversationActions({conversation, operators, departments, onChanged, onUpdated, onLeft, onConflict, onError}: {
    conversation: Conversation; operators: Operator[]; departments: Entry[];
    onChanged: (conversation: Conversation) => void; onUpdated: (conversation: Conversation) => void; onLeft: () => void; onConflict: () => void; onError: (message: string) => void;
}) {
    const [busy, setBusy] = useState(false);
    const [dialog, setDialog] = useState<'invite' | 'transfer' | 'spam' | null>(null);
    const [target, setTarget] = useState('');
    const [mode, setMode] = useState<'user' | 'department'>('user');
    const [department, setDepartment] = useState('');
    const [responsible, setResponsible] = useState(true);
    const [text, setText] = useState('');
    const [spam, setSpam] = useState(false);
    const {team, loading, problem} = useTeam(dialog === 'invite' || dialog === 'transfer');
    const {permissions, status} = conversation;
    const canTransfer = permissions.assign && status !== 'closed';
    const open = (name: 'invite' | 'transfer' | 'spam') => {setTarget(''); setText(''); setSpam(false); setResponsible(true); setMode('user'); setDepartment(conversation.department_id ? String(conversation.department_id) : ''); setDialog(name);};

    async function run(path: string, init: {method?: string; body?: unknown} = {}, done?: (data: Conversation) => void) {
        setBusy(true); onError('');
        try {
            const result = await api<{data: Conversation}>(`/api/v1/conversations/${conversation.id}/${path}`, {method: init.method ?? 'POST', body: init.body});
            setDialog(null); (done ?? onUpdated)(result.data);
        } catch (error) {
            onError((error as Error).message);
            if (error instanceof ApiError && error.status === 409) onConflict();
        } finally {setBusy(false);}
    }
    const change = (operation: string, data: Record<string, unknown> = {}) => run(operation, {body: {version: conversation.version, reason: text.trim() || null, ...data}}, onChanged);
    const quick = (status: 'closed' | 'pending', reason: string | null = null) => run('transition', {body: {version: conversation.version, status, reason}}, onChanged);
    const leave = async () => {
        if (permissions.is_participant) {
            setBusy(true); onError('');
            try {await api(`/api/v1/conversations/${conversation.id}/leave`, {method: 'POST'}); onLeft();} catch (error) {onError((error as Error).message);} finally {setBusy(false);}
        } else void quick('pending', 'Оператор вышел из диалога');
    };

    // Keyboard shortcuts from «Настройки приложения» arrive as one window event and use the same commands as the buttons.
    useEffect(() => {
        const handler = (event: Event) => {
            const action = (event as CustomEvent<HotkeyAction>).detail;
            if (busy) return;
            if (action === 'accept' && permissions.accept) void change('accept');
            else if (action === 'close' && permissions.transition && status !== 'closed') void quick('closed');
            else if (action === 'transfer' && canTransfer) open('transfer');
        };
        window.addEventListener(HOTKEY_EVENT, handler);
        return () => window.removeEventListener(HOTKEY_EVENT, handler);
    });

    const invitable = team.filter(member => member.id !== conversation.assigned_user_id && !conversation.participants.some(row => row.id === member.id));
    const transferable = team.filter(member => member.id !== conversation.assigned_user_id);
    const chosen = team.find(member => String(member.id) === target);
    const submitTransfer = () => mode === 'department'
        ? change('assign', {assigned_user_id: null, department_id: department ? Number(department) : null})
        : change('assign', {assigned_user_id: Number(target), department_id: responsible ? (chosen?.department_id ?? null) : null, responsible});
    const people = (list: TeamMember[]) => list.map(member => ({value: String(member.id), label: <Person member={member}/>}));

    return <div className="flex shrink-0 items-center gap-0.5">
        <Tool label={conversation.pinned ? 'Открепить диалог' : 'Закрепить диалог'} pressed={conversation.pinned} disabled={busy} className={conversation.pinned ? 'text-primary' : 'text-muted-foreground'}
            onClick={() => void run('pin', {method: conversation.pinned ? 'DELETE' : 'PUT'})}><Pin className={conversation.pinned ? 'fill-current' : ''}/></Tool>
        {permissions.invite && <Tool label="Пригласить в диалог" disabled={busy} className="text-emerald-600 dark:text-emerald-400" onClick={() => open('invite')}><UserRoundPlus/></Tool>}
        {canTransfer && <Tool label="Передать диалог" disabled={busy} className="text-emerald-600 dark:text-emerald-400" onClick={() => open('transfer')}><Forward/></Tool>}
        {permissions.spam && <Tool label="Добавить в чёрный список" disabled={busy} className="text-red-600 dark:text-red-400" onClick={() => open('spam')}><Ban/></Tool>}
        {permissions.leave && <Tool label="Выйти из диалога" disabled={busy} className="text-sky-600 dark:text-sky-400" onClick={() => void leave()}><LogOut/></Tool>}
        {permissions.accept && <Button size="sm" className="ml-1" disabled={busy} aria-label="Принять диалог" onClick={() => void change('accept')}><CheckCheck/><span className="hidden sm:inline">Принять</span></Button>}
        {permissions.transition && status !== 'closed' && <Button size="sm" variant="outline" className="ml-1 gap-1.5" disabled={busy} aria-label="Завершить диалог" onClick={() => void quick('closed')}><CircleCheck className="text-emerald-600 dark:text-emerald-400"/>Решён</Button>}
        {permissions.transition && status === 'closed' && <Button size="sm" variant="outline" className="ml-1" disabled={busy} aria-label="Вернуть в очередь" onClick={() => void quick('pending')}><RotateCcw/><span className="hidden sm:inline">Вернуть в очередь</span></Button>}

        <Dialog open={dialog === 'invite'} onOpenChange={value => !value && setDialog(null)}>
            <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
                <DialogHeader><DialogTitle>Пригласить в диалог</DialogTitle></DialogHeader>
                <div className="grid gap-4">
                    <Choice ariaLabel="Сотрудник" value={target} onValueChange={setTarget} placeholder={loading ? 'Загружаем сотрудников…' : 'Сотрудник (имя, email)'} options={people(invitable)} className="h-12"/>
                    {problem && <p role="alert" className="text-destructive text-xs">{problem}</p>}
                    {!loading && !problem && invitable.length === 0 && <p className="text-muted-foreground text-xs">Все доступные сотрудники уже участвуют в диалоге.</p>}
                    <Textarea aria-label="Сообщение сотруднику" rows={6} maxLength={500} placeholder="Что нужно знать коллеге? Тема диалога, детали, ваши действия." value={text} onChange={event => setText(event.target.value)}/>
                    <p className="text-muted-foreground text-xs">Сотрудник получит доступ к диалогу и сможет отвечать клиенту. Диалог останется назначен на вас.</p>
                </div>
                <DialogFooter><Button type="button" variant="outline" onClick={() => setDialog(null)}>Отмена</Button>
                    <Button type="button" disabled={busy || !target} onClick={() => void run('invite', {body: {user_id: Number(target), message: text.trim() || null}})}>Пригласить</Button></DialogFooter>
            </DialogContent>
        </Dialog>

        <Dialog open={dialog === 'transfer'} onOpenChange={value => !value && setDialog(null)}>
            <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
                <DialogHeader><DialogTitle>Передать диалог</DialogTitle></DialogHeader>
                <div className="grid gap-4">
                    <RadioGroup value={mode} onValueChange={value => setMode(value as 'user' | 'department')} className="flex gap-6" aria-label="Кому передать">
                        <div className="flex items-center gap-2"><RadioGroupItem id="transfer-user" value="user"/><Label htmlFor="transfer-user" className="font-normal">Сотруднику</Label></div>
                        <div className="flex items-center gap-2"><RadioGroupItem id="transfer-department-mode" value="department"/><Label htmlFor="transfer-department-mode" className="font-normal">Отделу</Label></div>
                    </RadioGroup>
                    {mode === 'user'
                        ? <Choice ariaLabel="Сотрудник" value={target} onValueChange={setTarget} placeholder={loading ? 'Загружаем сотрудников…' : 'Сотрудник (имя, email)'} options={people(transferable)} className="h-12"/>
                        : <Choice ariaLabel="Отдел" value={department} onValueChange={setDepartment} placeholder="Отдел" options={[{value: '', label: 'Общая очередь'}, ...departments.map(row => ({value: String(row.id), label: row.name}))]}/>}
                    {problem && <p role="alert" className="text-destructive text-xs">{problem}</p>}
                    <Textarea aria-label="Комментарий коллегам" rows={5} maxLength={500} placeholder="Комментарий для тех, кто получит диалог" value={text} onChange={event => setText(event.target.value)}/>
                    {mode === 'user' && <div className="grid gap-1"><div className="flex items-center gap-2"><Checkbox id="transfer-responsible" checked={responsible} onCheckedChange={value => setResponsible(value === true)}/><Label htmlFor="transfer-responsible" className="font-normal">Назначить оператора ответственным</Label></div>
                        <p className="text-muted-foreground pl-6 text-xs">Если не отмечено, диалог вернётся в очередь отдела сотрудника, а сам он получит к нему доступ.</p></div>}
                </div>
                <DialogFooter><Button type="button" variant="outline" onClick={() => setDialog(null)}>Отмена</Button>
                    <Button type="button" disabled={busy || (mode === 'user' && !target)} onClick={() => void submitTransfer()}>Передать диалог</Button></DialogFooter>
            </DialogContent>
        </Dialog>

        <Dialog open={dialog === 'spam'} onOpenChange={value => !value && setDialog(null)}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader><DialogTitle>Добавить клиента в чёрный список?</DialogTitle><DialogDescription>Клиент больше не сможет писать с этого браузера, а текущий диалог будет завершён.</DialogDescription></DialogHeader>
                <div className="flex items-center gap-2"><Checkbox id="spam-flag" checked={spam} onCheckedChange={value => setSpam(value === true)}/><Label htmlFor="spam-flag" className="font-normal">Это спам!</Label></div>
                <DialogFooter><Button type="button" variant="outline" onClick={() => setDialog(null)}>Отмена</Button>
                    <Button type="button" variant="destructive" disabled={busy} onClick={() => void run('spam', {body: {spam}})}>В чёрный список</Button></DialogFooter>
            </DialogContent>
        </Dialog>
    </div>;
}
