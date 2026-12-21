import { Head, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Bell, BellRing, MessageSquare, RefreshCw, X } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { api, ApiError } from '@/lib/api';
import { createEcho } from '@/lib/echo';
import { comboFromEvent, HOTKEY_EVENT, type HotkeyAction } from '@/lib/hotkeys';
import { getPreferences, updatePreferences, usePreferences } from '@/lib/preferences';
import { playSound } from '@/lib/sounds';
import { Button } from '@/components/ui/button';
import { HeaderActions } from '@/components/HeaderActions';
import { ClientDrawer } from '@/components/inbox/ClientDrawer';
import { ConversationList, type ListFilters, type ListView } from '@/components/inbox/ConversationList';
import { ClientCard } from '@/components/inbox/ClientCard';
import { ConversationThread, type Draft } from '@/components/inbox/ConversationThread';
import { type Conversation, type Entry, type Operator } from '@/components/inbox/types';
import type { SharedProps } from '@/lib/types';

type Props = SharedProps & {organization:Entry; operators:Operator[]; departments:Entry[]; initialConversationId:number|null};
type ListPage = {data:Conversation[]; meta:{next_cursor:string|null; has_more:boolean}};
const PANEL_KEY = 'aidesk-client-panel';
type Notice = {event_id:string; data:{conversation_id:number; message_id?:number; sender_type?:string}};

export default function InboxPage() {
    const {auth, organization, operators, departments, initialConversationId} = usePage<Props>().props;
    const [view, setView] = useState<ListView>('incoming');
    const [search, setSearch] = useState('');
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState('');
    const [channel, setChannel] = useState('');
    const [channels, setChannels] = useState<Entry[]>([]);
    const [rows, setRows] = useState<Conversation[]>([]);
    const [cursor, setCursor] = useState<string|null>(null);
    const [loading, setLoading] = useState(true);
    const [moreBusy, setMoreBusy] = useState(false);
    const [error, setError] = useState('');
    const [selected, setSelected] = useState(initialConversationId);
    const selectedRef = useRef(selected);
    const [detail, setDetail] = useState<Conversation|null>(null);
    const [cardOpen, setCardOpen] = useState(false);
    const [tick, setTick] = useState(0);
    const [connection, setConnection] = useState('Подключаемся…');
    const [toast, setToast] = useState<{text:string; id:number}|null>(null);
    const preferences = usePreferences();
    const [permission, setPermission] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'denied');
    const notifications = permission==='granted' && preferences.browserNotifications;
    const rowsRef = useRef<Conversation[]>([]);
    const drafts = useRef(new Map<number,Draft>());
    const mounted = useRef(true);
    const listEpoch = useRef(0);
    const fetchCurrent = useRef<()=>void>(()=>{});
    const refreshTimer = useRef<number|undefined>(undefined);
    const notices = useRef(new Set<string>());
    const [listTick, setListTick] = useState(0);
    const [selectedDepartment, setSelectedDepartment] = useState('');
    const [counts, setCounts] = useState({incoming: 0, mine: 0});
    const [panelCollapsed, setPanelCollapsed] = useState(() => {try {return localStorage.getItem(PANEL_KEY) === '1';} catch {return false;}});
    const canManage = auth.permissions.includes('chat.manage');
    useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;clearTimeout(refreshTimer.current);};},[]);
    useEffect(()=>{const timer=window.setTimeout(()=>setQuery(search.trim()),250);return()=>clearTimeout(timer);},[search]);
    const choose = useCallback((id:number|null)=>{if(id!==selectedRef.current)setDetail(null);selectedRef.current=id;setSelected(id);setCardOpen(false);const url=new URL(window.location.href);if(id)url.searchParams.set('conversation',String(id));else url.searchParams.delete('conversation');window.history.replaceState(window.history.state,'',url);},[]);
    const refreshList = useCallback(()=>{clearTimeout(refreshTimer.current);refreshTimer.current=window.setTimeout(()=>{if(mounted.current)setListTick(value=>value+1);},200);},[]);
    const unavailable = useCallback(()=>{choose(null);setToast({text:'Доступ к диалогу изменился. Список обновлён.',id:0});refreshList();},[choose,refreshList]);
    const onClient = useCallback((conversation:Conversation)=>setDetail(previous=>previous&&previous.id===conversation.id&&previous.version>conversation.version?previous:conversation),[]);
    const changed = useCallback((conversation:Conversation)=>{setDetail(conversation);setView(conversation.assigned_user_id===auth.user?.id?'mine':'all');setTick(value=>value+1);refreshList();},[refreshList,auth.user?.id]);
    const left = useCallback(()=>{choose(null);refreshList();},[choose,refreshList]);
    const contactSaved = useCallback((conversation:Conversation)=>{setDetail(conversation);setTick(value=>value+1);refreshList();},[refreshList]);
    function params(next?:string) { const p=new URLSearchParams({view});if(query)p.set('q',query);if(status)p.set('status',status);if(channel)p.set('channel_id',channel);if(selectedDepartment)p.set('department_id',selectedDepartment);if(next)p.set('cursor',next);return p.toString(); }
    useEffect(()=>{
        const epoch=++listEpoch.current;
        const controller=new AbortController();setError('');setLoading(true);
        void api<ListPage>(`/api/v1/conversations?${params()}`,{signal:controller.signal}).then(result=>{if(mounted.current&&epoch===listEpoch.current){setRows(result.data);setCursor(result.meta.next_cursor);}}).catch(error=>{if(error.name!=='AbortError'&&mounted.current){setError(error.message);if(error instanceof ApiError&&error.status===401)window.location.assign('/login');}}).finally(()=>{if(mounted.current&&epoch===listEpoch.current)setLoading(false);});
        return()=>controller.abort();
    },[view,query,status,channel,selectedDepartment,listTick]);
    useEffect(()=>{void api<{data:{incoming:number;mine:number}}>('/api/v1/conversations/counts').then(result=>{if(mounted.current)setCounts(result.data);}).catch(()=>{});},[listTick,view]);
    useEffect(()=>{void api<{data:Entry[]}>('/api/v1/channels').then(result=>setChannels(result.data)).catch(error=>setError(error.message));},[]);
    useEffect(()=>{
        const refresh=()=>{if(!document.hidden){refreshList();setTick(value=>value+1);}};
        fetchCurrent.current=refresh;
        const timer=window.setInterval(refresh,15000);
        document.addEventListener('visibilitychange',refresh);window.addEventListener('online',refresh);window.addEventListener('focus',refresh);
        return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('online',refresh);window.removeEventListener('focus',refresh);};
    },[refreshList]);
    useEffect(()=>{
        if(!auth.user)return;
        const echo=createEcho();
        const onNotice=(notice:Notice)=>{
            if(notices.current.has(notice.event_id))return;
            notices.current.add(notice.event_id);if(notices.current.size>500)notices.current.delete(notices.current.values().next().value!);
            refreshList();if(notice.data.conversation_id===selectedRef.current)setTick(value=>value+1);
            if(notice.data.sender_type==='visitor'){const sounds=getPreferences().sounds;if(sounds.enabled)playSound(rowsRef.current.some(row=>row.id===notice.data.conversation_id)?sounds.message:sounds.newConversation);}
            if(notice.data.sender_type==='visitor'&&(document.hidden||notice.data.conversation_id!==selectedRef.current)){
                setToast({text:'Новое сообщение клиента',id:notice.data.conversation_id});
                if(typeof Notification!=='undefined'&&Notification.permission==='granted'&&getPreferences().browserNotifications&&document.hidden){const notification=new Notification('Dealershtab Чат',{body:'Получено новое сообщение клиента',tag:notice.event_id});notification.onclick=()=>{window.focus();choose(notice.data.conversation_id);notification.close();};}
            }
        };
        echo.private(`organizations.${organization.id}.operators.${auth.user.id}`).subscribed(()=>{setConnection('Обновления онлайн');fetchCurrent.current();}).error(()=>setConnection('Нет подписки · опрос 15 с')).listen('.chat.message_available.v1',onNotice).listen('.chat.conversation_changed.v1',onNotice);
        const state=(value:{current:string})=>{setConnection(value.current==='connected'?'Подключаем диалоги…':'Переподключаемся · опрос 15 с');if(value.current==='connected')fetchCurrent.current();};
        echo.connector.pusher.connection.bind('state_change',state);
        return()=>{echo.connector.pusher.connection.unbind('state_change',state);echo.disconnect();};
    },[auth.user?.id,organization.id,choose,refreshList]);
    useEffect(()=>{
        const handler=(event:KeyboardEvent)=>{
            const combo=comboFromEvent(event);if(!combo)return;
            const entry=(Object.entries(preferences.hotkeys) as [HotkeyAction,string][]).find(([,value])=>value===combo);if(!entry)return;
            event.preventDefault();
            const action=entry[0];
            if(action==='previous'||action==='next'){const list=rowsRef.current;if(!list.length)return;const index=list.findIndex(row=>row.id===selectedRef.current);const target=list[index<0?(action==='next'?0:list.length-1):Math.min(list.length-1,Math.max(0,index+(action==='next'?1:-1)))];if(target)choose(target.id);return;}
            window.dispatchEvent(new CustomEvent(HOTKEY_EVENT,{detail:action}));
        };
        window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler);
    },[preferences.hotkeys,choose]);
    useEffect(()=>{if(!toast)return;const timer=window.setTimeout(()=>setToast(null),6000);return()=>clearTimeout(timer);},[toast]);
    async function loadMore(){if(!cursor)return;setMoreBusy(true);try{const result=await api<ListPage>(`/api/v1/conversations?${params(cursor)}`);setRows(previous=>Array.from(new Map([...previous,...result.data].map(row=>[row.id,row])).values()));setCursor(result.meta.next_cursor);}catch(error){setError((error as Error).message);}finally{setMoreBusy(false);}}
    rowsRef.current=rows;
    const unread=rows.reduce((sum,row)=>sum+row.unread_count,0);
    const filters:ListFilters={status,channel,department:selectedDepartment};
    const setFilters=(next:ListFilters)=>{setStatus(next.status);setChannel(next.channel);setSelectedDepartment(next.department);};
    const openSearch=(phone:string)=>{setSearch(phone);setView('all');choose(null);};
    const toggleCard=()=>setPanelCollapsed(value=>{const next=!value;try{localStorage.setItem(PANEL_KEY,next?'1':'0');}catch{/* Not persisted in private mode. */}return next;});
    return <><Head title={unread ? `(${unread}) Диалоги` : 'Диалоги'}/>
        <HeaderActions>
            <span className="text-muted-foreground flex items-center gap-1.5 text-xs" role="status" title={connection}><span className={`size-2 rounded-full ${connection==='Обновления онлайн'?'bg-emerald-500':'bg-amber-500'}`}/><span className="hidden xl:inline">{connection}</span></span>
            <Button className="hidden sm:inline-flex" variant="ghost" size="icon" aria-label="Обновить диалоги" onClick={()=>fetchCurrent.current()}><RefreshCw/></Button>
            <Button variant="outline" size="icon" aria-label={notifications?'Уведомления включены':'Включить уведомления браузера'} disabled={typeof Notification==='undefined'} onClick={async()=>{if(typeof Notification==='undefined')return;if(Notification.permission==='granted'){updatePreferences({browserNotifications:!preferences.browserNotifications});setToast({text:preferences.browserNotifications?'Уведомления выключены':'Уведомления включены',id:0});return;}const result=await Notification.requestPermission();setPermission(result);if(result==='granted')updatePreferences({browserNotifications:true});setToast({text:result==='granted'?'Уведомления включены':'Разрешение можно изменить в настройках браузера',id:0});}}>{notifications?<BellRing/>:<Bell/>}</Button>
        </HeaderActions>
        <div className="flex min-h-0 flex-1 overflow-hidden bg-background">
            <ConversationList className={selected?'hidden md:flex':'flex'} view={view} onView={next=>{setView(next);choose(null);}} search={search} onSearch={setSearch} filters={filters} onFilters={setFilters} counts={counts} channels={channels} departments={departments} rows={rows} loading={loading} error={error} hasMore={!!cursor} moreBusy={moreBusy} onMore={()=>void loadMore()} selected={selected} onSelect={choose}/>
            <main className={`${selected?'flex':'hidden md:flex'} min-h-0 min-w-0 flex-1 flex-col`}>{selected
                ? <ConversationThread key={selected} id={selected} refreshTick={tick} drafts={drafts} operators={operators} departments={departments} cardCollapsed={panelCollapsed} onBack={()=>choose(null)} onClient={onClient} onCard={()=>setCardOpen(true)} onToggleCard={toggleCard} onChange={refreshList} onChanged={changed} onContact={contactSaved} onLeft={left} onConflict={()=>setTick(value=>value+1)} onUnavailable={unavailable}/>
                : <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
                    <div className="bg-card mb-5 grid size-16 place-items-center rounded-2xl border shadow-sm"><MessageSquare className="text-primary size-7"/></div>
                    <h2 className="text-lg font-semibold">Выберите диалог</h2>
                    <p className="text-muted-foreground mt-2 max-w-xs text-sm">{counts.incoming>0?`В очереди ${counts.incoming} ${counts.incoming===1?'обращение':'обращений'} ждут ответа.`:'Откройте обращение слева, чтобы прочитать переписку и помочь клиенту.'}</p>
                    {counts.incoming>0&&view!=='incoming'&&<Button className="mt-4" size="sm" onClick={()=>setView('incoming')}>Открыть входящие</Button>}
                </div>}</main>
            {selected&&detail&&!panelCollapsed&&<div className="hidden w-[320px] shrink-0 border-l xl:block"><ClientCard key={detail.id} conversation={detail} onSearch={openSearch} onContact={contactSaved} onClose={()=>setCardOpen(false)}/></div>}
        </div>
        {cardOpen&&selected&&detail&&<ClientDrawer onClose={()=>setCardOpen(false)}><ClientCard key={detail.id} conversation={detail} onSearch={openSearch} onContact={contactSaved} onClose={()=>setCardOpen(false)}/></ClientDrawer>}
        {toast&&<div role="status" className="bg-card fixed right-4 bottom-5 z-50 flex max-w-[calc(100vw-32px)] items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-xl"><Button type="button" variant="link" className="h-auto p-0 text-left whitespace-normal text-foreground" onClick={()=>{if(toast.id)choose(toast.id);setToast(null);}}>{toast.text}</Button><Button type="button" variant="ghost" size="icon" className="size-6" aria-label="Закрыть уведомление" onClick={()=>setToast(null)}><X size={15}/></Button></div>}
    </>;
}
InboxPage.layout=(page:ReactNode)=><AppLayout breadcrumbs={[{title:'Диалоги',href:'/inbox'}]}>{page}</AppLayout>;