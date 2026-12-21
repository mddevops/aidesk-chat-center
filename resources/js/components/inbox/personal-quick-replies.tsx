import {usePage} from '@inertiajs/react';
import {useCallback, useEffect, useRef, useState, type ReactNode} from 'react';
import {closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent} from '@dnd-kit/core';
import {arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy} from '@dnd-kit/sortable';
import {CSS} from '@dnd-kit/utilities';
import {GripVertical, Lock, Pencil, Plus, Trash2} from 'lucide-react';
import {api} from '@/lib/api';
import {cn} from '@/lib/utils';
import {Choice} from '@/components/Field';
import {Button} from '@/components/ui/button';
import {Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {ScrollArea} from '@/components/ui/scroll-area';
import {Textarea} from '@/components/ui/textarea';
import {Checkbox} from '@/components/ui/checkbox';
import type {SharedProps} from '@/lib/types';

export type QuickButton = {id: number; group_id: number; title: string; body: string; shared?: boolean};
export type QuickGroup = {id: number; name: string; shared: boolean; editable: boolean; buttons: QuickButton[]};

/** Personal quick replies of the current operator: groups with buttons, ordered by drag and drop. */
export function useQuickReplies() {
    const [groups, setGroups] = useState<QuickGroup[]>([]);
    const [error, setError] = useState('');
    const [loaded, setLoaded] = useState(false);
    const reload = useCallback(async () => {
        try {
            setGroups((await api<{data: QuickGroup[]}>('/api/v1/quick-reply-groups')).data);
            setError('');
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setLoaded(true);
        }
    }, []);
    useEffect(() => {void reload();}, [reload]);
    return {groups, setGroups, error, setError, loaded, reload};
}
export type QuickReplies = ReturnType<typeof useQuickReplies>;

function SortableRow({id, disabled, children, className}: {id: number; disabled?: boolean; children: (handle: ReactNode) => ReactNode; className?: string}) {
    const {attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging} = useSortable({id, disabled});
    const handle = <Button type="button" variant="ghost" size="icon" ref={setActivatorNodeRef} aria-label="Перетащить" className="text-muted-foreground size-7 shrink-0 cursor-grab touch-none active:cursor-grabbing" {...attributes} {...listeners}><GripVertical className="size-4"/></Button>;
    return <div ref={setNodeRef} style={{transform: CSS.Transform.toString(transform), transition}} className={cn('bg-card flex items-center gap-2 rounded-lg border p-2', isDragging && 'z-10 opacity-80 shadow-lg', className)}>{children(handle)}</div>;
}

export function QuickReplySettings({open, onOpenChange, quick}: {open: boolean; onOpenChange: (open: boolean) => void; quick: QuickReplies}) {
    const {groups, setGroups, reload, error, setError} = quick;
    const [selected, setSelected] = useState<number | null>(null);
    const canShare = usePage<SharedProps>().props.auth.permissions.includes('team.manage');
    const [share, setShare] = useState(false);
    const [groupName, setGroupName] = useState('');
    const [renaming, setRenaming] = useState<{id: number; name: string} | null>(null);
    const [editing, setEditing] = useState<{id: number | null; title: string; body: string; group_id: number} | null>(null);
    const [busy, setBusy] = useState(false);
    const formRef = useRef<HTMLDivElement>(null);
    const sensors = useSensors(useSensor(PointerSensor, {activationConstraint: {distance: 4}}), useSensor(KeyboardSensor, {coordinateGetter: sortableKeyboardCoordinates}));
    const group = groups.find(g => g.id === selected) ?? groups[0] ?? null;

    useEffect(() => {if (open) {void reload(); setEditing(null); setRenaming(null);}}, [open, reload]);
    useEffect(() => {formRef.current?.scrollIntoView({block: 'nearest'});}, [editing?.id, editing === null]);
    useEffect(() => {if (groups.length && !groups.some(g => g.id === selected)) setSelected(groups[0].id);}, [groups, selected]);

    async function run(action: () => Promise<unknown>) {
        setBusy(true); setError('');
        try {await action();} catch (e) {setError((e as Error).message); await reload();} finally {setBusy(false);}
    }
    const addGroup = () => run(async () => {
        const name = groupName.trim(); if (!name) return;
        const created = (await api<{data: QuickGroup}>('/api/v1/quick-reply-groups', {method: 'POST', body: {name, shared: canShare && share}})).data;
        setGroups(old => created.shared ? [created, ...old] : [...old, created]); setSelected(created.id); setGroupName('');
    });
    const saveGroupName = () => run(async () => {
        if (!renaming || !renaming.name.trim()) return;
        const updated = (await api<{data: QuickGroup}>(`/api/v1/quick-reply-groups/${renaming.id}`, {method: 'PATCH', body: {name: renaming.name.trim()}})).data;
        setGroups(old => old.map(g => g.id === updated.id ? updated : g)); setRenaming(null);
    });
    const removeGroup = (target: QuickGroup) => {
        if (!window.confirm(`Удалить группу «${target.name}» вместе с ${target.buttons.length} кнопками?`)) return;
        void run(async () => {await api(`/api/v1/quick-reply-groups/${target.id}`, {method: 'DELETE'}); setGroups(old => old.filter(g => g.id !== target.id));});
    };
    const saveButton = () => run(async () => {
        if (!editing || !editing.title.trim() || !editing.body.trim()) return;
        const body = {title: editing.title.trim(), body: editing.body.trim()};
        if (editing.id === null) {
            await api('/api/v1/quick-reply-buttons', {method: 'POST', body: {...body, group_id: editing.group_id}});
        } else {
            await api(`/api/v1/quick-reply-buttons/${editing.id}`, {method: 'PATCH', body});
            const current = groups.find(g => g.buttons.some(b => b.id === editing.id));
            if (current && current.id !== editing.group_id) {
                const target = groups.find(g => g.id === editing.group_id);
                if (target && current.shared === target.shared) await api('/api/v1/quick-reply-buttons/order', {method: 'PUT', body: {group_id: editing.group_id, ids: [...(target.buttons.map(b => b.id)), editing.id]}});
            }
        }
        setEditing(null); await reload();
    });
    const removeButton = (button: QuickButton) => run(async () => {
        await api(`/api/v1/quick-reply-buttons/${button.id}`, {method: 'DELETE'});
        setGroups(old => old.map(g => ({...g, buttons: g.buttons.filter(b => b.id !== button.id)})));
    });
    const dropGroups = (event: DragEndEvent) => {
        const {active, over} = event; if (!over || active.id === over.id) return;
        const moving = groups.find(g => g.id === active.id), target = groups.find(g => g.id === over.id);
        if (!moving?.editable || !target?.editable || moving.shared !== target.shared) return;
        const section = groups.filter(g => g.shared === moving.shared && g.editable);
        const nextSection = arrayMove(section, section.findIndex(g => g.id === active.id), section.findIndex(g => g.id === over.id));
        const next = moving.shared ? [...nextSection, ...groups.filter(g => !g.shared)] : [...groups.filter(g => g.shared), ...nextSection];
        setGroups(next);
        void run(() => api('/api/v1/quick-reply-groups/order', {method: 'PUT', body: {shared: moving.shared, ids: nextSection.map(g => g.id)}}));
    };
    const dropButtons = (event: DragEndEvent) => {
        const {active, over} = event; if (!over || active.id === over.id || !group) return;
        const buttons = arrayMove(group.buttons, group.buttons.findIndex(b => b.id === active.id), group.buttons.findIndex(b => b.id === over.id));
        setGroups(old => old.map(g => g.id === group.id ? {...g, buttons} : g));
        void run(() => api('/api/v1/quick-reply-buttons/order', {method: 'PUT', body: {group_id: group.id, ids: buttons.map(b => b.id)}}));
    };

    return <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl" aria-describedby={undefined}>
            <DialogHeader className="shrink-0 border-b px-6 py-4 pr-14"><DialogTitle>Быстрые ответы</DialogTitle></DialogHeader>
            <div className="flex min-h-0 flex-col gap-3 px-6 py-4">
                {error && <p role="alert" className="text-destructive shrink-0 text-sm">{error}</p>}
                <div className="grid h-[min(34rem,calc(100dvh-14rem))] min-h-0 grid-rows-[11rem_minmax(0,1fr)] gap-4 md:grid-cols-[15rem_minmax(0,1fr)] md:grid-rows-1 md:gap-6">
                    <section aria-label="Группы" className="flex min-h-0 flex-col gap-3">
                        <div className="grid shrink-0 gap-2">
                            <div className="flex gap-2"><Input aria-label="Новая группа" placeholder="Новая группа, например Р1" maxLength={40} value={groupName} onChange={e => setGroupName(e.target.value)} onKeyDown={e => {if (e.key === 'Enter') {e.preventDefault(); void addGroup();}}}/><Button type="button" size="icon" className="shrink-0" aria-label="Добавить группу" disabled={busy || !groupName.trim()} onClick={() => void addGroup()}><Plus/></Button></div>
                            {canShare && <label className="flex items-center gap-2 text-xs"><Checkbox checked={share} onCheckedChange={value => setShare(value === true)} aria-label="Общий доступ для всех сотрудников"/>Общий доступ для всех</label>}
                        </div>
                        <ScrollArea className="min-h-0 flex-1" viewportClassName="pr-3">
                            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={dropGroups}>
                                <SortableContext items={groups.map(g => g.id)} strategy={verticalListSortingStrategy}>
                                    <div className="space-y-2">{groups.map(g => <SortableRow key={g.id} id={g.id} disabled={!g.editable} className={cn(group?.id === g.id && 'border-primary')}>{handle => <>
                                        {g.editable ? handle : <span className="text-muted-foreground grid size-7 shrink-0 place-items-center" title="Общий шаблон, меняет администратор"><Lock className="size-3.5"/></span>}
                                        {renaming?.id === g.id
                                            ? <Input autoFocus aria-label="Название группы" className="h-8 min-w-0 flex-1" maxLength={40} value={renaming.name} onChange={e => setRenaming({id: g.id, name: e.target.value})} onKeyDown={e => {if (e.key === 'Enter') {e.preventDefault(); void saveGroupName();} if (e.key === 'Escape') setRenaming(null);}} onBlur={() => void saveGroupName()}/>
                                            : <Button type="button" variant="ghost" className="h-7 min-w-0 flex-1 justify-start truncate px-2 text-left text-sm font-normal" aria-pressed={group?.id === g.id} onClick={() => setSelected(g.id)}>{g.name}{g.shared && <span className="text-muted-foreground ml-1 text-xs">общие</span>}<span aria-hidden="true" className="text-muted-foreground ml-1 text-xs">{g.buttons.length}</span></Button>}
                                        {g.editable && <><Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Переименовать группу ${g.name}`} onClick={() => setRenaming({id: g.id, name: g.name})}><Pencil className="size-3.5"/></Button>
                                        <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Удалить группу ${g.name}`} onClick={() => removeGroup(g)}><Trash2 className="size-3.5"/></Button></>}
                                    </>}</SortableRow>)}</div>
                                </SortableContext>
                            </DndContext>
                            {groups.length === 0 && <p className="text-muted-foreground text-xs">Групп пока нет. Создайте первую.</p>}
                        </ScrollArea>
                    </section>
                    <section aria-label="Кнопки группы" className="flex min-h-0 min-w-0 flex-col gap-3">
                        <div className="flex h-9 shrink-0 items-center justify-between gap-2"><h3 className="truncate text-sm font-medium">{group ? `Кнопки: ${group.name}` : 'Кнопки'}</h3>
                            {group?.editable && !editing && <Button type="button" size="sm" onClick={() => setEditing({id: null, title: '', body: '', group_id: group.id})}><Plus/>Новая кнопка</Button>}
                            {group && !group.editable && <span className="text-muted-foreground text-xs">Общие шаблоны меняет администратор</span>}</div>
                        <ScrollArea className="min-h-0 flex-1" viewportClassName="pr-3">
                            <div className="space-y-3">
                                {editing && <div ref={formRef} className="bg-muted/40 space-y-3 rounded-lg border p-3">
                                    <div className="grid gap-1.5"><Label htmlFor="qr-title">Название кнопки</Label><Input id="qr-title" maxLength={60} placeholder="Адрес" value={editing.title} onChange={e => setEditing({...editing, title: e.target.value})}/></div>
                                    <div className="grid gap-1.5"><Label htmlFor="qr-body">Текст ответа</Label><Textarea id="qr-body" rows={4} maxLength={10000} placeholder="г. Ростов, улица Шолохова 27А" value={editing.body} onChange={e => setEditing({...editing, body: e.target.value})}/></div>
                                    {editing.id !== null && <div className="grid gap-1.5"><Label htmlFor="qr-group">Группа</Label><Choice id="qr-group" value={String(editing.group_id)} onValueChange={value => setEditing({...editing, group_id: Number(value)})} options={groups.filter(g => g.editable && g.shared === (groups.find(item => item.id === editing.group_id)?.shared ?? false)).map(g => ({value: String(g.id), label: g.name}))}/></div>}
                                    <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setEditing(null)}>Отмена</Button><Button type="button" disabled={busy || !editing.title.trim() || !editing.body.trim()} onClick={() => void saveButton()}>Сохранить кнопку</Button></div>
                                </div>}
                                {group && <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={dropButtons}>
                                    <SortableContext items={group.buttons.map(b => b.id)} strategy={verticalListSortingStrategy}>
                                        <div className="space-y-2">{group.buttons.map(b => <SortableRow key={b.id} id={b.id} disabled={!group.editable}>{handle => <>
                                            {group.editable ? handle : null}
                                            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{b.title}</p><p className="text-muted-foreground line-clamp-2 text-xs break-words">{b.body}</p></div>
                                            {group.editable && <><Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Изменить кнопку ${b.title}`} onClick={() => setEditing({id: b.id, title: b.title, body: b.body, group_id: b.group_id})}><Pencil className="size-3.5"/></Button>
                                            <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Удалить кнопку ${b.title}`} onClick={() => void removeButton(b)}><Trash2 className="size-3.5"/></Button></>}
                                        </>}</SortableRow>)}</div>
                                    </SortableContext>
                                </DndContext>}
                                {group && group.buttons.length === 0 && !editing && <p className="text-muted-foreground text-xs">В этой группе пока нет кнопок.</p>}
                                {!group && <p className="text-muted-foreground text-xs">Сначала создайте группу слева.</p>}
                            </div>
                        </ScrollArea>
                    </section>
                </div>
            </div>
            <DialogFooter className="shrink-0 border-t px-6 py-3"><DialogClose asChild><Button type="button" variant="outline">Закрыть</Button></DialogClose></DialogFooter>
        </DialogContent>
    </Dialog>;
}