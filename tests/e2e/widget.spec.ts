import {test,expect,type Page} from '@playwright/test';
async function headers(page:Page){return {'Accept':'application/json','X-XSRF-TOKEN':decodeURIComponent((await page.context().cookies()).find(c=>c.name==='XSRF-TOKEN')!.value)};}
test('published iframe SDK exchanges real messages with Inbox and isolates website sessions',async({page,browser},info)=>{
    test.setTimeout(120000);page.setDefaultTimeout(15000);
    const ports=info.project.name==='mobile'?[8097,8098]:[8095,8096];
    const suffix=`${info.project.name}-${Date.now()}`;
    const title=`Чат SDK ${suffix}`;
    await page.goto('/login');await page.getByLabel('Электронная почта').fill('e2e-owner-a@example.test');await page.getByLabel('Пароль',{exact:true}).fill('E2eOnlyPassword123');await page.getByRole('button',{name:'Войти',exact:true}).click();
    await expect(page.getByRole('heading',{level:1})).toHaveText('Организация и команда');
    const h=await headers(page);
    const props=async()=>{await page.goto('/settings/organization');return JSON.parse((await page.locator('#app').getAttribute('data-page'))!).props;};
    await page.request.post('/settings/showrooms',{headers:h,data:{name:`SDK ${suffix}`},maxRedirects:0});
    let data=await props();const salon=data.showrooms.find((s:{name:string})=>s.name===`SDK ${suffix}`);
    const sites:number[]=[];const siteNames:string[]=[];
    for(const port of ports){
        let site=data.sites.find((s:{origin:string})=>s.origin===`http://127.0.0.1:${port}`);
        if(!site){expect((await page.request.post('/settings/sites',{headers:h,data:{name:`SDK ${port}`,origin:`http://127.0.0.1:${port}`,showroom_id:salon.id},maxRedirects:0})).status()).toBe(302);data=await props();site=data.sites.find((s:{origin:string})=>s.origin===`http://127.0.0.1:${port}`);}
        sites.push(site.id);siteNames.push(site.name);
    }
    await page.goto('/settings/messenger');
    const nav=(name:string)=>page.getByRole('tablist',{name:'Разделы настроек канала'}).getByRole('tab',{name,exact:true}).click();
    let sessionRequests=0;page.on('request',r=>{if(/\/widget\/v1\/.*\/(sessions|messages|identify|rating)$/.test(r.url()))sessionRequests++;});
    await page.getByLabel('Сайт виджета').click();await page.getByRole('option',{name:siteNames[0],exact:true}).click();
    await nav('Дизайн');
    await expect(page.getByRole('complementary')).toHaveCount(0);
    const live=page.locator('[data-live-widget]');await live.getByRole('button',{name:/Напишите нам, мы онлайн!|Отправьте нам сообщение|Чат SDK/}).first().click();
    await expect(page.getByText('Предпросмотр · сообщения не отправляются')).toBeAttached();await expect(live.locator('.aw-head')).toBeVisible();
    await live.getByRole('button',{name:'Закрыть чат',exact:true}).click();await expect(live.locator('.aw-head')).toHaveCount(0);
    await expect(page.getByRole('group',{name:'Иконка кнопки'}).getByRole('button')).toHaveCount(10);
    await page.getByRole('button',{name:'Иконка: Сердце',exact:true}).click();await expect(page.getByRole('button',{name:'Иконка: Сердце',exact:true})).toHaveAttribute('aria-pressed','true');
    expect(await page.getByRole('button',{name:/^Узор \d+$/}).count()).toBe(20);await page.getByRole('button',{name:'Узор 20',exact:true}).click();await expect(page.getByRole('button',{name:'Узор 20',exact:true})).toHaveAttribute('aria-pressed','true');
    await page.getByRole('tab',{name:'Мобильная версия'}).click();await expect(page.getByRole('radio',{name:'Прямоугольная'})).toHaveCount(0);
    const phone=page.getByRole('complementary');await expect(phone).toBeVisible();await expect(page.locator('[data-live-widget]')).toHaveCount(0);
    await phone.getByRole('button',{name:/Напишите нам, мы онлайн!|Отправьте нам сообщение|Чат SDK/}).click();await expect(phone.getByText('Предпросмотр · сообщения не отправляются')).toBeAttached();await phone.getByRole('button',{name:'Закрыть чат',exact:true}).click();
    await page.getByRole('tab',{name:'Версия для ПК'}).click();    if(info.project.name==='mobile'){await page.getByLabel('Цвет (тема окна)',{exact:true}).click();await page.getByRole('option',{name:'Тёмный',exact:true}).click();}
    for(const label of ['Шапка онлайн-чата','Шапка офлайн-чата','Заголовок окна'])await page.getByLabel(label,{exact:true}).fill(title);
    await nav('Кнопки в чате');await page.getByRole('button',{name:'Здравствуйте!',exact:true}).click();
    await nav('Согласия пользователя');await page.getByLabel('Название компании').fill('ООО Тест SDK');await page.getByLabel('Юридический адрес').fill('г. Москва, ул. Проверочная, 1');
    await nav('Форма контактов');await page.getByRole('radio',{name:'Сразу при открытии чата'}).click();
    await page.getByRole('button',{name:'Сохранить черновик',exact:true}).click();
    await expect(page.getByRole('status').filter({hasText:'Черновик сохранён'})).toBeVisible();
    await page.getByRole('button',{name:'Опубликовать',exact:true}).click();await expect(page.getByRole('status').filter({hasText:'Настройки опубликованы'})).toBeVisible();
    expect(sessionRequests).toBe(0);
    await nav('Установка');const code=await page.getByLabel('Код установки').inputValue();const channel=code.match(/data-channel="([^"]+)"/)![1];
    const second=(await(await page.request.post(`/api/v1/widgets/sites/${sites[1]}`,{headers:h})).json()).data;
    const secondDraft=second.draft;secondDraft.contact_form.when='before';secondDraft.consents.personal.company='ООО Второй сайт';secondDraft.consents.personal.address='г. Москва, ул. Вторая, 2';
    const saved=(await(await page.request.put(`/api/v1/widgets/${second.id}`,{headers:h,data:{revision:second.revision,configuration:secondDraft}})).json()).data;
    expect((await page.request.post(`/api/v1/widgets/${second.id}/publish`,{headers:h,data:{revision:saved.revision}})).status()).toBe(200);
    await page.screenshot({path:info.outputPath('builder.png'),fullPage:true,animations:'disabled'});
    const context=await browser.newContext({viewport:info.project.use.viewport,isMobile:info.project.use.isMobile,hasTouch:info.project.use.hasTouch});
    try{
        const visitor=await context.newPage();visitor.setDefaultTimeout(15000);
        const realtimeEvents:{event:string;data:string}[]=[];
        let disconnect:undefined|(()=>void);let sockets=0;let holdReconnect=false;let releaseReconnect:undefined|(()=>void);
        await visitor.routeWebSocket(new RegExp('^ws://(?:127[.]0[.]0[.]1|localhost):8080/'),async route=>{sockets++;if(holdReconnect)await new Promise<void>(resolve=>{releaseReconnect=resolve;});route.connectToServer();disconnect=()=>route.close({code:1012,reason:'Проверка восстановления'});});
        visitor.on('websocket',socket=>socket.on('framereceived',frame=>{try{const event=JSON.parse(String(frame.payload));if(event.event==='chat.visitor_changed.v1')realtimeEvents.push(event);}catch{}}));await visitor.goto(`http://127.0.0.1:${ports[0]}/?channel=${channel}`);
        await visitor.getByRole('button',{name:title}).click();
        const chat=visitor.frameLocator('iframe[title]');await expect(chat.getByText(title,{exact:true})).toBeVisible();
        const frameBox=visitor.locator('iframe[title]');const closeChat=chat.getByRole('button',{name:'Закрыть чат',exact:true});await expect(closeChat).toBeVisible();
        if(info.project.name!=='mobile'){
            const head=chat.locator('.aw-head');await expect(head).toHaveCSS('cursor','move');
            const before=(await frameBox.boundingBox())!;const headBox=(await head.boundingBox())!;const startX=headBox.x+headBox.width/2,startY=headBox.y+20;
            await visitor.mouse.move(startX,startY);await visitor.mouse.down();await visitor.mouse.move(startX-150,startY-120,{steps:8});await visitor.mouse.up();
            await expect.poll(async()=>(await frameBox.boundingBox())!.width).toBeGreaterThan(before.width+100);const grown=(await frameBox.boundingBox())!;expect(grown.height).toBeGreaterThan(before.height+80);
            await visitor.mouse.move(startX,startY);await visitor.mouse.down();await visitor.mouse.move(startX-3000,startY-3000,{steps:4});await visitor.mouse.up();
            const maxed=(await frameBox.boundingBox())!;const view=visitor.viewportSize()!;expect(maxed.width).toBeLessThanOrEqual(view.width);expect(maxed.height).toBeLessThanOrEqual(view.height);expect(maxed.y).toBeGreaterThanOrEqual(0);
            await head.dblclick({position:{x:60,y:20}});await expect.poll(async()=>(await frameBox.boundingBox())!.width).toBe(before.width);
        }
        await closeChat.click();await expect(frameBox).toBeHidden();await visitor.getByRole('button',{name:title}).click();await expect(frameBox).toBeVisible();
        const phone=chat.getByLabel('Ваш телефон');await expect(chat.locator('.aw-mask')).toHaveText('+7 (___) ___-__-__');await phone.pressSequentially('9999876543');await expect(phone).toHaveValue('+7 (999) 987-65-43');
        await phone.fill('');await phone.fill('+7 (999) 111');await expect(phone).toHaveValue('+7 (999) 111');await phone.fill('8 (999) 987-65-43');await expect(phone).toHaveValue('+7 (999) 987-65-43');
        await chat.getByLabel('Ваше имя').fill(`Посетитель SDK ${suffix}`);await chat.getByRole('checkbox').check();await chat.getByRole('button',{name:'Продолжить',exact:true}).click();
        await expect(chat.getByText('Обновления подключены',{exact:true})).toBeVisible();
        const text=`Вопрос из настоящего виджета ${suffix}`;await chat.getByLabel('Ваше сообщение').fill(text);await chat.getByRole('button',{name:'Отправить',exact:true}).click();await expect(chat.getByText(text,{exact:true})).toBeVisible();
        const retryText=`Повтор без дубля ${suffix}`;
        await expect(chat.getByLabel('Прикрепить файл')).toHaveCount(0);await expect(chat.getByRole('button',{name:'Скачать историю диалога'})).toHaveCount(0);await expect(chat.locator('.aw-leaf')).toHaveCount(0);
        await chat.getByRole('button',{name:'Эмодзи',exact:true}).click();await expect(chat.locator('.aw-emoji button')).toHaveCount(20);await chat.getByRole('button',{name:'👍',exact:true}).click();await expect(chat.getByLabel('Ваше сообщение')).toHaveValue('👍');await expect(chat.locator('.aw-emoji')).toHaveCount(0);
        let lost=false;
        await visitor.route('**/widget/v1/channels/*/messages',async route=>{
            if(route.request().method()==='POST'&&!lost){lost=true;await route.fetch();await route.abort('failed');}else await route.continue();
        });
        await chat.getByLabel('Ваше сообщение').fill(retryText);await chat.getByRole('button',{name:'Отправить',exact:true}).click();
        await expect(chat.getByRole('button',{name:'Повторить отправку',exact:true})).toBeEnabled();
        await chat.getByRole('button',{name:'Повторить отправку',exact:true}).click();
        await expect(chat.getByText(retryText,{exact:true})).toHaveCount(1);await expect(chat.getByRole('button',{name:'Отправить',exact:true})).toBeVisible();
        await visitor.unroute('**/widget/v1/channels/*/messages');
        await page.goto('/inbox');await page.getByRole('textbox',{name:'Поиск диалогов'}).fill(`Посетитель SDK ${suffix}`);
        const conversations=(await(await page.request.get('/api/v1/conversations?q='+encodeURIComponent(`Посетитель SDK ${suffix}`))).json()).data;expect(conversations).toHaveLength(1);
        const conversation=conversations[0];const stored=(await(await page.request.get(`/api/v1/conversations/${conversation.id}/messages`)).json()).data;expect(stored.filter((m:{body:string})=>m.body===retryText)).toHaveLength(1);await page.locator(`[data-conversation-id="${conversation.id}"]`).click();
        await page.getByRole('button',{name:'Принять диалог',exact:true}).click();
        const reply=`Ответ в установленный виджет ${suffix}`;await page.getByLabel('Сообщение клиенту',{exact:true}).fill(reply);await page.getByRole('button',{name:'Отправить',exact:true}).click();await expect(chat.getByText(reply,{exact:true})).toBeVisible({timeout:12000});
        await chat.getByText(reply,{exact:true}).scrollIntoViewIfNeeded();
        await expect(page.getByRole('log').getByLabel('Прочитано посетителем').first()).toBeVisible({timeout:15000});
        await expect(chat.getByText(/Прочитано оператором/).first()).toBeVisible({timeout:15000});
        await expect.poll(()=>realtimeEvents.length).toBeGreaterThan(0);
        expect(JSON.stringify(realtimeEvents)).not.toContain(reply);
        expect(disconnect).toBeDefined();const beforeSockets=sockets;holdReconnect=true;disconnect!();
        await expect.poll(()=>sockets).toBeGreaterThan(beforeSockets);
        await expect(chat.getByText('Обновления подключены',{exact:true})).toHaveCount(0);
        const restoredReply=`После reconnect ${suffix}`;await page.getByLabel('Сообщение клиенту',{exact:true}).fill(restoredReply);await page.getByRole('button',{name:'Отправить',exact:true}).click();
        await expect(page.getByRole('log').getByText(restoredReply,{exact:true})).toBeVisible();
        holdReconnect=false;releaseReconnect!();
        await expect(chat.getByText('Обновления подключены',{exact:true})).toBeVisible({timeout:15000});
        await expect(chat.getByText(restoredReply,{exact:true})).toBeVisible({timeout:5000});
        await visitor.reload();await visitor.getByRole('button',{name:title}).click();await expect(chat.getByText(reply,{exact:true})).toBeVisible();await expect(chat.getByLabel('Ваше имя')).toHaveCount(0);
        if(info.project.name==='mobile'){const box=await visitor.locator('iframe[title]').boundingBox();expect(box!.width).toBe(visitor.viewportSize()!.width);expect(box!.height).toBe(visitor.viewportSize()!.height);}
        await visitor.screenshot({path:info.outputPath('widget.png'),animations:'disabled'});
        await visitor.goto(`http://127.0.0.1:${ports[1]}/?channel=${second.channel_public_id}`);await visitor.getByRole('button',{name:/Напишите нам, мы онлайн|Отправьте нам сообщение/}).click();const other=visitor.frameLocator('iframe[title]');await expect(other.getByLabel('Ваше имя')).toBeVisible();await expect(other.getByText(reply,{exact:true})).toHaveCount(0);
        await other.getByLabel('Ваше имя').fill('Тот же телефон');await other.getByLabel('Ваш телефон').fill('+79999876543');await expect(other.getByLabel('Ваш телефон')).toHaveValue('+7 (999) 987-65-43');await other.getByRole('checkbox').check();await other.getByRole('button',{name:'Продолжить',exact:true}).click();await expect(other.getByLabel('Ваше сообщение')).toBeVisible();await expect(other.getByText(reply,{exact:true})).toHaveCount(0);
    }finally{await context.close().catch(()=>{});}
});
