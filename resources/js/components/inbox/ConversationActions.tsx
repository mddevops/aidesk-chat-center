import {useEffect, useState} from 'react';
import {CheckCheck, CircleCheck, MoreHorizontal, RotateCcw, Undo2, UserRoundPlus} from 'lucide-react';
import {api, ApiError} from '@/lib/api';
import {Choice} from '@/components/Field';
import {HOTKEY_EVENT, type HotkeyAction} from '@/lib/hotkeys';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {type Conversation, type Entry, type Operator} from './types';

/** Commands of one conversation (accept / transfer / close / reopen). Every command carries the version for optimistic locking. */
export function ConversationActions({conversation, operators, departments, onChanged, onConflict, onError}: {
    conversation: Conversation; operators: Operator[]; departments: Entry[];
    onChanged: (conversation: Conversation) => void; onConflict: () => void; onError: (message: string) => void;
}) {
    const [busy, setBusy] = useState(false);
    const [transfer, setTransfer] = useState(false);
    const [department, setDepartment] = useState('');
    const [operator, setOperator] = useState('');
    const [reason, setReason] = useState('');
    useEffect(() => {
        setDepartment(conversation.department_id ? String(conversation.department_id) : '');
        setOperator(conversation.assigned_user_id ? String(conversation.assigned_user_id) : '');
    }, [conversation.id, conversation.assigned_user_id, conversation.department_id]);

    async function change(operation: string, data: Record<string, unknown> = {}) {
        setBusy(true); onError('');
        try {
            const result = await api<{data: Conversation}>(`/api/v1/conversations/${conversation.id}/${operation}`, {method: 'POST', body: {version: conversation.version, reason: reason.trim() || null, ...data}});
            setReason(''); setTransfer(false); onChanged(result.data);
        } catch (error) {
            onError((error as Error).message);
            if (error instanceof ApiError && error.status === 409) onConflict();
        } finally {setBusy(false);}
    }

    const {permissions, status} = conversation;
    const candidates = operators.filter(user => !department || user.department_id === Number(department) || ['owner', 'admin', 'supervisor'].includes(user.role));
    const canTransfer = permissions.assign && status !== 'closed';
    const canRelease = permissions.transition && status === 'open';

    // Keyboard shortcuts from «Настройки приложения» arrive as one window event and use the same commands as the buttons.
    useEffect(() => {
        const handler = (event: Event) => {
            const action = (event as CustomEvent<HotkeyAction>).detail;
            if (busy) return;
            if (action === 'accept' && permissions.accept) void change('accept');
            else if (action === 'close' && permissions.transition && status !== 'closed') void change('transition', {status: 'closed'});
            else if (action === 'transfer' && canTransfer) setTransfer(true);
        };
        window.addEventListener(HOTKEY_EVENT, handler);
        return () => window.removeEventListener(HOTKEY_EVENT, handler);
    });

    return <div className="flex shrink-0 items-center gap-1.5">
        {permissions.accept && <Button size="sm" disabled={busy} aria-label="Принять диалог" onClick={() => void change('accept')}><CheckCheck/><span className="hidden sm:inline">Принять</span></Button>}
        {permissions.transition && status !== 'closed' && <Button size="sm" variant="outline" disabled={busy} aria-label="Завершить диалог" onClick={() => void change('transition', {status: 'closed'})}><CircleCheck/><span className="hidden md:inline">Завершить</span></Button>}
        {permissions.transition && status === 'closed' && <Button size="sm" variant="outline" disabled={busy} aria-label="Вернуть в очередь" onClick={() => void change('transition', {status: 'pending'})}><RotateCcw/><span className="hidden sm:inline">Вернуть в очередь</span></Button>}
        {(canTransfer || canRelease) && <DropdownMenu>
            <DropdownMenuTrigger asChild><Button size="icon" variant="outline" className="size-8" aria-label="Действия с диалогом"><MoreHorizontal/></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
                {canTransfer && <DropdownMenuItem onSelect={() => setTransfer(true)}><UserRoundPlus/>Передать диалог…</DropdownMenuItem>}
                {canRelease && <DropdownMenuItem disabled={busy} onSelect={() => void change('transition', {status: 'pending'})}><Undo2/>Снять назначение</DropdownMenuItem>}
            </DropdownMenuContent>
        </DropdownMenu>}
        <Dialog open={transfer} onOpenChange={setTransfer}>
            <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
                <DialogHeader><DialogTitle>Передать диалог</DialogTitle></DialogHeader>
                <div className="grid gap-4">
                    <div className="grid gap-1.5"><Label htmlFor="transfer-department">Отдел назначения</Label>
                        <Choice id="transfer-department" value={department} onValueChange={value => {setDepartment(value); setOperator('');}} options={[{value: '', label: 'Общая очередь'}, ...departments.map(row => ({value: String(row.id), label: row.name}))]}/></div>
                    <div className="grid gap-1.5"><Label htmlFor="transfer-operator">Назначить оператора</Label>
                        <Choice id="transfer-operator" value={operator} onValueChange={setOperator} options={[{value: '', label: 'Без оператора'}, ...candidates.map(row => ({value: String(row.id), label: row.name}))]}/></div>
                    <div className="grid gap-1.5"><Label htmlFor="transfer-reason">Причина изменения</Label><Input id="transfer-reason" maxLength={500} placeholder="Необязательно" value={reason} onChange={e => setReason(e.target.value)}/></div>
                </div>
                <DialogFooter><Button type="button" variant="outline" onClick={() => setTransfer(false)}>Отмена</Button>
                    <Button type="button" disabled={busy} onClick={() => void change('assign', {assigned_user_id: operator ? Number(operator) : null, department_id: department ? Number(department) : null})}>Передать диалог</Button></DialogFooter>
            </DialogContent>
        </Dialog>
    </div>;
}
