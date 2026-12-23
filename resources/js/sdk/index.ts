import {buttonAnimation, launcherClass, launcherInner, leaveMs, rootVars, startIdle, STATIC_CSS, varsToCss, windowClass, windowVars} from '../widgets/theme';
import type {Condition, Rule, WidgetConfig} from '../widgets/types';

type State = {visits: number; closedAt: number; inviteAt: number; firstMessageAt: number; once: Record<string, true>; ab: 'A' | 'B'};

(function () {
    const script = document.currentScript as HTMLScriptElement | null;
    if (!script || !script.dataset.channel) return;
    const channel = script.dataset.channel;
    if (!/^[a-f0-9-]{36}$/i.test(channel) || document.querySelector(`[data-aidesk-host="${channel}"]`)) return;
    const base = new URL(script.src).origin;
    const endpoint = `${base}/widget/v1/channels/${channel}`;
    const pageStart = Date.now();

    const fetchConfiguration = () => fetch(endpoint + '/configuration', {credentials: 'omit', headers: {Accept: 'application/json'}}).then(r => {
        if (!r.ok) throw new Error('configuration');
        return r.json() as Promise<{data: {configuration: WidgetConfig}}>;
    });

    fetchConfiguration().then(result => {
        const config = result.data.configuration;
        if (config.options.deferred_load && document.readyState !== 'complete') {
            window.addEventListener('load', () => mount(config), {once: true});
        } else mount(config);
    }).catch(() => { /* Unpublished or disallowed sites must not mount a chat. */ });

    function mount(c: WidgetConfig) {
        let online = c.online !== false;
        let agent = c.agent ?? null;
        const host = document.createElement('div');
        host.dataset.aideskHost = channel;
        document.body.appendChild(host);
        const root = host.attachShadow({mode: 'open'});
        const style = document.createElement('style');
        style.textContent = ':host{all:initial!important}' + STATIC_CSS;
        root.appendChild(style);
        const shell = document.createElement('div');
        shell.className = 'aw-root';
        shell.setAttribute('style', varsToCss(rootVars(c)));
        root.appendChild(shell);

        const mobileQuery = matchMedia('(max-width:600px)');
        const frame = document.createElement('iframe');
        frame.title = c.name;
        frame.referrerPolicy = 'no-referrer';
        frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-downloads allow-popups');
        const launcher = document.createElement('button');
        launcher.type = 'button';
        launcher.setAttribute('aria-expanded', 'false');
        const bubble = document.createElement('div');
        bubble.setAttribute('role', 'status'); bubble.style.display = 'none';
        shell.append(frame, launcher, bubble);

        const stateKey = `aidesk-state:${base}:${channel}`;
        const sessionKey = `aidesk-session:${base}:${channel}`;
        const defaults = (): State => ({visits: 0, closedAt: 0, inviteAt: 0, firstMessageAt: 0, once: {}, ab: Math.random() < 0.5 ? 'A' : 'B'});
        let state: State = defaults();
        try {Object.assign(state, JSON.parse(localStorage.getItem(stateKey) || '{}'));} catch { /* Private mode: keep volatile state. */ }
        const save = () => {try {localStorage.setItem(stateKey, JSON.stringify(state));} catch { /* Ignore storage failures. */}};
        let pages = 1, siteStart = Date.now();
        try {
            pages = Number(sessionStorage.getItem('aidesk-pages') || 0) + 1; sessionStorage.setItem('aidesk-pages', String(pages));
            if (sessionStorage.getItem('aidesk-site-start')) siteStart = Number(sessionStorage.getItem('aidesk-site-start')); else {sessionStorage.setItem('aidesk-site-start', String(siteStart)); state.visits++; save();}
        } catch { /* Counters are best effort. */ }

        // Presence for the operator's «Посетители» section: opt-in per channel, anonymous, no cookies (a random key in localStorage).
        let visitorKey: string | null = null;
        if (c.options.track_visitors) {
            const keyName = `aidesk-vk:${base}`;
            try {visitorKey = localStorage.getItem(keyName);} catch { /* Private mode: no stable key. */ }
            if (!visitorKey || !/^[A-Za-z0-9-]{16,64}$/.test(visitorKey)) {
                visitorKey = crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
                try {localStorage.setItem(keyName, visitorKey);} catch { /* Ignore storage failures. */ }
            }
        }
        let lastPing = '';
        const ping = (first: boolean) => {
            if (!visitorKey || (!first && document.visibilityState === 'hidden')) return;
            const body: Record<string, string> = {key: visitorKey, url: location.href, title: document.title};
            if (first) {body.landing_url = location.href; body.referrer = document.referrer;}
            lastPing = location.href;
            fetch(endpoint + '/visits', {method: 'POST', credentials: 'omit', keepalive: true, headers: {Accept: 'application/json', 'Content-Type': 'application/json'}, body: JSON.stringify(body)}).catch(() => { /* Presence is best effort. */ });
        };
        if (visitorKey) {
            ping(true);
            setInterval(() => ping(false), 30000);
            setInterval(() => {if (location.href !== lastPing) ping(false);}, 4000);
            document.addEventListener('visibilitychange', () => {if (document.visibilityState === 'visible') ping(false);});
        }

        let ready = false, loaded = false, credential: string | null = null, bootstrap: Promise<void> | null = null, isOpen = false, leaving = false, labelHidden = false, stopIdle: () => void = () => undefined, leaveTimer = 0;
        try {credential = localStorage.getItem(sessionKey);} catch { /* No stored session. */ }
        const pending: {type: string; [key: string]: unknown}[] = [];
        const post = (data: Record<string, unknown>) => {if (ready && frame.contentWindow) frame.contentWindow.postMessage(data, base);};
        const queue = (data: {type: string; [key: string]: unknown}) => {if (ready) post(data); else pending.push(data);};
        const mobile = () => mobileQuery.matches;
        const shape = (): 'rect' | 'round' => mobile() ? 'round' : c.design.desktop.shape;

        // Window size set by dragging the chat header; the iframe never gets more than the visible screen.
        let size: {w: number; h: number} | null = null, startSize = {w: 0, h: 0};
        const side = () => c.design.desktop.position.includes('left') ? 'left' : c.design.desktop.position === 'bottom_center' ? 'center' : 'right';
        function applySize() {
            if (!size || mobile()) {frame.style.width = frame.style.height = frame.style.marginLeft = ''; return;}
            const maxW = side() === 'center' ? innerWidth : innerWidth - 30;
            const w = Math.max(300, Math.min(size.w, maxW)), h = Math.max(320, Math.min(size.h, innerHeight));
            frame.style.width = w + 'px'; frame.style.height = h + 'px';
            frame.style.marginLeft = side() === 'center' ? -w / 2 + 'px' : '';
        }
        function resize(data: {phase?: unknown; dx?: unknown; dy?: unknown}) {
            if (mobile()) return;
            if (data.phase === 'reset') {size = null; applySize(); return;}
            if (data.phase === 'start') {startSize = {w: frame.offsetWidth, h: frame.offsetHeight}; return;}
            const dx = Number(data.dx), dy = Number(data.dy);
            if (data.phase !== 'move' || !startSize.w || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
            // Windows are anchored to the bottom edge, so dragging up/outward grows them.
            const growX = side() === 'left' ? dx : side() === 'center' ? -2 * dx : -dx;
            size = {w: startSize.w + growX, h: startSize.h - dy}; applySize();
        }
        addEventListener('resize', applySize);

        function render() {
            launcher.className = launcherClass(c, mobile()) + (isOpen || labelHidden || (!online && c.options.hide_when_offline) ? ' aw-hidden' : '');
            launcher.innerHTML = launcherInner(c, online, shape());
            launcher.setAttribute('aria-label', online ? c.design.texts.online_title : c.design.texts.offline_title);
            frame.className = windowClass(c, mobile()) + (isOpen || leaving ? ' aw-open' : '') + (leaving ? ' aw-leave' : '');
            for (const [name, value] of Object.entries(windowVars(c, mobile()))) frame.style.setProperty(name, value);
            applySize();
            stopIdle();
            stopIdle = isOpen ? () => undefined : startIdle(launcher, c, mobile());
            launcher.setAttribute('aria-expanded', String(isOpen));
        }
        function hideBubble() {bubble.style.display = 'none';}
        function showBubble(text: string) {
            if (isOpen) return;
            bubble.className = 'aw-bubble'; bubble.textContent = text; bubble.style.display = 'block';
            const side = mobile() ? c.design.mobile.position : c.design.desktop.position.includes('left') ? 'left' : c.design.desktop.position === 'bottom_center' ? 'center' : 'right';
            const bottom = shape() === 'round' ? 92 : c.design.desktop.position.startsWith('side') ? 40 : 52;
            bubble.style.bottom = bottom + 'px'; bubble.style.left = bubble.style.right = 'auto'; bubble.style.marginLeft = '0';
            if (side === 'left') bubble.style.left = '40px'; else if (side === 'center') {bubble.style.left = '50%'; bubble.style.marginLeft = '-130px';} else bubble.style.right = '40px';
        }
        function setOpen(open: boolean) {
            if (open === isOpen) return;
            isOpen = open; hideBubble();
            window.clearTimeout(leaveTimer);
            leaving = false;
            if (open && !loaded) {frame.src = endpoint + '/frame'; loaded = true;}
            if (!open) {
                state.closedAt = Date.now(); save();
                const wait = leaveMs(c, mobile());
                if (wait > 0) {leaving = true; leaveTimer = window.setTimeout(() => {leaving = false; render();}, wait);}
            }
            render();
            post({type: 'aidesk:visible', visible: open, mobile: mobile()});
        }
        launcher.addEventListener('click', () => setOpen(true));
        // Site buttons such as «Написать менеджеру» pass the car card through data attributes and open this chat.
        const carAttr = (el: Element, key: string) => (el.getAttribute('data-' + key) || el.getAttribute(key) || '').trim();
        const carUrl = (value: string) => {
            if (!value) return '';
            try {const url = new URL(value, location.href); return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';} catch {return '';}
        };
        let lastCar = '', lastCarAt = 0;
        document.addEventListener('click', event => {
            const target = event.target instanceof Element ? event.target.closest('[chat-car-name],[data-chat-car-name]') : null;
            if (!target) return;
            const name = carAttr(target, 'chat-car-name').slice(0, 200);
            if (!name) return;
            event.preventDefault();
            const card = {type: 'aidesk:car', name, price: carAttr(target, 'chat-car-price').slice(0, 80), image: carUrl(carAttr(target, 'chat-car-img')), url: carUrl(carAttr(target, 'chat-car-url') || (target instanceof HTMLAnchorElement ? target.href : ''))};
            const stamp = card.name + '|' + card.price + '|' + card.image + '|' + card.url;
            if (stamp === lastCar && Date.now() - lastCarAt < 1500) {setOpen(true); return;}
            lastCar = stamp; lastCarAt = Date.now();
            setOpen(true);
            queue(card);
        }, true);
        // Hover effect «dialog»: the window opens when a pointer enters the round desktop button (never on touch screens).
        launcher.addEventListener('mouseenter', () => {if (!mobile() && matchMedia('(hover:hover)').matches && buttonAnimation(c, false).shape === 'round' && buttonAnimation(c, false).hover === 'dialog') setOpen(true);});
        bubble.addEventListener('click', () => setOpen(true));
        mobileQuery.addEventListener('change', () => {render(); post({type: 'aidesk:visible', visible: isOpen, mobile: mobile()});});

        window.addEventListener('message', event => {
            if (event.origin !== base || event.source !== frame.contentWindow || !event.data) return;
            const type = event.data.type;
            if (type === 'aidesk:close') setOpen(false);
            if (type === 'aidesk:resize') resize(event.data);
            if (type === 'aidesk:ready') {
                ready = true;
                post({type: 'aidesk:credential', credential});
                post({type: 'aidesk:visible', visible: isOpen, mobile: mobile()});
                post({type: 'aidesk:presence', online, agent});
                pending.splice(0).forEach(post);
            }
            if (type === 'aidesk:forget') {credential = null; try {localStorage.removeItem(sessionKey);} catch { /* Nothing stored. */}}
            if (type === 'aidesk:message_sent' && !state.firstMessageAt) {state.firstMessageAt = Date.now(); save();}
            if (type === 'aidesk:start') {
                if (credential) {post({type: 'aidesk:credential', credential}); return;}
                if (bootstrap) return;
                bootstrap = fetch(endpoint + '/sessions', {method: 'POST', credentials: 'omit', signal: AbortSignal.timeout(15000), headers: {Accept: 'application/json', 'Content-Type': 'application/json'}, body: JSON.stringify({landing_url: location.href, referrer: document.referrer, ...(visitorKey ? {visitor_key: visitorKey} : {})})})
                    .then(r => {if (!r.ok) throw new Error('session'); return r.json();})
                    .then(result => {credential = result.data.credential; try {localStorage.setItem(sessionKey, credential!);} catch { /* Volatile session. */} post({type: 'aidesk:credential', credential});})
                    .catch(() => post({type: 'aidesk:error'}))
                    .finally(() => {bootstrap = null;});
            }
        });

        // Operator presence is refreshed without reloading the site.
        window.setInterval(() => {
            if (document.visibilityState !== 'visible') return;
            fetchConfiguration().then(result => {
                const next = result.data.configuration.online !== false;
                const nextAgent = result.data.configuration.agent ?? null;
                const agentChanged = (nextAgent?.name ?? null) !== (agent?.name ?? null);
                if (next !== online || agentChanged) {
                    const changed = next !== online;
                    online = next; agent = nextAgent;
                    if (changed) render();
                    post({type: 'aidesk:presence', online, agent});
                }
            }).catch(() => { /* Keep the last known state. */ });
        }, 60000);

        // Automatic actions run in the page and talk to the chat only through the checked postMessage channel.
        let scrollDepth = 0, mouseTop = false;
        const measure = () => {const total = document.documentElement.scrollHeight - innerHeight; scrollDepth = total <= 0 ? 100 : Math.round(Math.min(100, (scrollY / total) * 100));};
        addEventListener('scroll', measure, {passive: true}); measure();
        document.addEventListener('mouseout', e => {if (e.clientY <= 0 && !e.relatedTarget) mouseTop = true;});
        const compare = (op: string, left: number | string, right: number | string) => {
            switch (op) {
                case 'gt': return Number(left) > Number(right);
                case 'lt': return Number(left) < Number(right);
                case 'eq': return String(left) === String(right);
                case 'contains': return String(left).toLowerCase().includes(String(right).toLowerCase());
                case 'not_contains': return !String(left).toLowerCase().includes(String(right).toLowerCase());
                default: return false;
            }
        };
        const seconds = (from: number) => from ? (Date.now() - from) / 1000 : Number.MAX_SAFE_INTEGER;
        function holds(rule: Rule, condition: Condition): boolean {
            const now = new Date(), value = condition.value ?? '';
            switch (condition.type) {
                case 'once': return !state.once[rule.id];
                case 'operators_online': return (value === 'yes') === online;
                case 'hour': return compare(condition.op, now.getHours(), value);
                case 'weekday': return compare(condition.op, now.getDay() || 7, value);
                case 'page_title': return compare(condition.op, document.title, value);
                case 'page_url': return compare(condition.op, location.href, value);
                case 'pages_viewed': return compare(condition.op, pages, value);
                case 'time_on_page': return compare(condition.op, (Date.now() - pageStart) / 1000, value);
                case 'time_on_site': return compare(condition.op, (Date.now() - siteStart) / 1000, value);
                case 'since_close': return compare(condition.op, seconds(state.closedAt), value);
                case 'since_first_message': return state.firstMessageAt > 0 && compare(condition.op, seconds(state.firstMessageAt), value);
                case 'since_last_invite': return compare(condition.op, seconds(state.inviteAt), value);
                case 'visits': return compare(condition.op, state.visits, value);
                case 'scroll': return compare(condition.op, scrollDepth, value);
                case 'mouse_top': return mouseTop;
                case 'ab_group': return state.ab === value;
                default: return false;
            }
        }
        const fired = new Set<string>();
        function run(rule: Rule) {
            const action = rule.action;
            if (rule.conditions.some(condition => condition.type === 'once')) {state.once[rule.id] = true;}
            if (action.type === 'invite_message') {state.inviteAt = Date.now(); queue({type: 'aidesk:invite', text: action.text}); showBubble(action.text);}
            if (action.type === 'offline_invite') {state.inviteAt = Date.now(); queue({type: 'aidesk:offline_invite', title: action.title, text: action.text}); setOpen(true);}
            if (action.type === 'system_message') queue({type: 'aidesk:system', text: action.text});
            if (action.type === 'hide_label') {labelHidden = true; render();}
            save();
        }
        window.setInterval(() => {
            if (document.visibilityState !== 'visible') return;
            for (const rule of c.auto_actions.rules) {
                if (fired.has(rule.id) || !rule.conditions.length) continue;
                const results = rule.conditions.map(condition => holds(rule, condition));
                if (rule.match === 'all' ? results.every(Boolean) : results.some(Boolean)) {fired.add(rule.id); run(rule);}
            }
        }, 1000);
        render();
    }
})();
