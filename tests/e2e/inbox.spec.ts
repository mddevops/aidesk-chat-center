import { test, expect, type Page, type APIRequestContext } from '@playwright/test';

async function headers(page:Page) {
    const cookie=(await page.context().cookies()).find(cookie=>cookie.name==='XSRF-TOKEN');
    return {'Accept':'application/json','X-XSRF-TOKEN':decodeURIComponent(cookie!.value)};
}
async function login(page:Page,email:string,password:string) {
    await page.goto('/login');
    await page.getByLabel('Электронная почта').fill(email);
    await page.getByLabel('Пароль',{exact:true}).fill(password);
    await page.getByRole('button',{name:'Войти',exact:true}).click();
    await expect(page.getByRole('heading',{level:1})).toHaveText('Организация и команда');
}
async function props(page:Page) {await page.reload();return JSON.parse((await page.locator('#app').getAttribute('data-page'))!).props;}

async function clientCard(page:Page,mobile:boolean) {
    if(mobile) await page.getByRole('button',{name:'Открыть карточку клиента',exact:true}).click();
    return page.getByRole('complementary',{name:'Карточка клиента'});
}
async function closeCard(page:Page,mobile:boolean) {if(mobile)await page.getByRole('button',{name:'Закрыть карточку клиента',exact:true}).click();}

// Setup uses real HTTP endpoints; all operator handling below uses the real Inbox UI.
const appUrl=process.env.E2E_BASE_URL||'http://127.0.0.1:8000';
test('operator Inbox handles realtime messages, safe retries, notes, files, quick replies and transfer',async({page,browser,playwright},info)=>{
    test.setTimeout(120000);
    const mobile=info.project.name==='mobile';
    const suffix=`${info.project.name}-${Date.now()}`;
    const clientName=`Клиент Inbox ${suffix}`;
    const origin=`https://${info.project.name}.inbox.example.test`;
    await login(page,'e2e-owner-a@example.test','E2eOnlyPassword123');
    let own=await props(page);
    const h=await headers(page);
    let ownSite=own.sites.find((site:{origin:string})=>site.origin===origin);
    if(!ownSite){
        await page.request.post('/settings/showrooms',{headers:h,data:{name:`Inbox салон ${suffix}`},maxRedirects:0});
        own=await props(page);
        const salon=own.showrooms.find((salon:{name:string})=>salon.name===`Inbox салон ${suffix}`);
        expect((await page.request.post('/settings/sites',{headers:h,data:{name:`Inbox сайт ${suffix}`,origin,showroom_id:salon.id},maxRedirects:0})).status()).toBe(302);
        own=await props(page);ownSite=own.sites.find((site:{origin:string})=>site.origin===origin);
    }
    const available=(await(await page.request.get('/api/v1/channels')).json()).data;
    let channel=available.find((channel:{site_id:number})=>channel.site_id===ownSite.id);
    if(!channel){const response=await page.request.post('/api/v1/channels',{headers:h,data:{name:`Inbox канал ${info.project.name}`,site_id:ownSite.id}});expect(response.status()).toBe(201);channel=(await response.json()).data;}
    expect((await page.request.post('/settings/departments',{headers:h,data:{name:`Inbox отдел ${suffix}`},maxRedirects:0})).status()).toBe(302);
    own=await props(page);
    const department=own.departments.find((entry:{name:string})=>entry.name===`Inbox отдел ${suffix}`);
    const operatorName=`Оператор Inbox ${suffix}`;
    const operatorEmail=`inbox-${suffix}@example.test`;
    expect((await page.request.post('/settings/members',{headers:h,data:{name:operatorName,email:operatorEmail,password:'InboxOperator123',password_confirmation:'InboxOperator123',role:'operator',gender:'male',department_id:department.id},maxRedirects:0})).status()).toBe(302);
    const visitor=await playwright.request.newContext({baseURL:appUrl,extraHTTPHeaders:{Origin:origin,Accept:'application/json'}});
    const base=`/widget/v1/channels/${channel.public_id}`;
    const start=await visitor.post(`${base}/sessions`,{data:{landing_url:'https://dealer.example/cars/kia-rio?utm_source=yandex&token=private',referrer:'https://yandex.ru/search/?text=kia'}});expect(start.status()).toBe(201);
    const token=(await start.json()).data.credential;
    const vh={Authorization:`Bearer ${token}`};
    expect((await visitor.post(`${base}/identify`,{headers:vh,data:{name:clientName,phone:'8 (999) 555-01-23',consent:true,consents_accepted:['personal'],consent_version:'contact-v1'}})).status()).toBe(200);
    expect((await visitor.post(`${base}/messages`,{headers:vh,data:{body:'Хочу узнать о наличии автомобиля',client_message_id:crypto.randomUUID()}})).status()).toBe(201);
    const current=(await(await visitor.get(`${base}/conversations/current`,{headers:vh})).json()).data;
    const all=(await(await page.request.get('/api/v1/conversations?q=9995550123')).json()).data;
    const conversation=all.find((entry:{public_id:string})=>entry.public_id===current.id);
    expect(conversation).toBeTruthy();
    const row=`[data-conversation-id="${conversation.id}"]`;
    try {
        await page.goto('/inbox');
        await expect(page.getByLabel('Поиск диалогов',{exact:true})).toBeVisible();
        await expect(page.locator(row)).toBeVisible();
        if(!mobile) await expect(page.getByText('Обновления онлайн',{exact:true})).toBeVisible();
        await expect(page.locator(row).getByLabel('Непрочитанных: 1')).toBeVisible();
        await page.locator(row).click();
        const log=page.getByRole('log',{name:'История сообщений'});
        await expect(log.getByText('Хочу узнать о наличии автомобиля',{exact:true})).toBeVisible();
        const thread=page.getByRole('region',{name:'Переписка',exact:true});
        await page.getByRole('button',{name:'Принять диалог',exact:true}).click();
        await expect(thread.getByText('В работе',{exact:true})).toBeVisible();
        await expect(page.getByRole('log').getByText(/принял диалог/)).toBeVisible();
        await expect(page.getByLabel('Сообщение клиенту',{exact:true})).toBeEnabled();
        const liveText=`Сообщение в реальном времени ${suffix}`;
        expect((await visitor.post(`${base}/messages`,{headers:vh,data:{body:liveText,client_message_id:crypto.randomUUID()}})).status()).toBe(201);
        await expect(log.getByText(liveText,{exact:true})).toBeVisible({timeout:12000});
        await expect(page.getByLabel('Прикрепить файлы',{exact:true})).toHaveCount(0);
        await page.getByLabel('Сообщение клиенту',{exact:true}).fill(`Обычный ответ ${suffix}`);
        await page.getByRole('button',{name:'Эмодзи',exact:true}).click();await expect(page.getByRole('dialog',{name:'Эмодзи'}).getByRole('button')).toHaveCount(20);await page.getByRole('button',{name:'👍',exact:true}).click();
        await expect(page.getByLabel('Сообщение клиенту',{exact:true})).toHaveValue(`Обычный ответ ${suffix}👍`);
        await page.getByRole('button',{name:'Отправить',exact:true}).click();
        await expect(log.getByText(`Обычный ответ ${suffix}👍`,{exact:true})).toBeVisible();
        const visitorHistory=(await(await visitor.get(`${base}/messages`,{headers:vh})).json()).data;
        expect(visitorHistory.some((message:{body:string})=>message.body===`Обычный ответ ${suffix}👍`)).toBeTruthy();
        // Personal quick replies: group -> buttons -> insert from the slider and the dropdown.
        await page.getByRole('button',{name:'Настроить быстрые ответы',exact:true}).click();
        const settings=page.getByRole('dialog',{name:'Быстрые ответы'});
        await settings.getByLabel('Новая группа',{exact:true}).fill(`Р1 ${suffix}`);await settings.getByRole('button',{name:'Добавить группу',exact:true}).click();
        await expect(settings.getByRole('heading',{name:`Кнопки: Р1 ${suffix}`})).toBeVisible();
        const replyTitle=`Адрес ${suffix}`;
        for(const title of [replyTitle,`Карта ${suffix}`,`График ${suffix}`]){
            await settings.getByRole('button',{name:'Новая кнопка',exact:true}).click();
            await settings.getByLabel('Название кнопки',{exact:true}).fill(title);await settings.getByLabel('Текст ответа',{exact:true}).fill(title===replyTitle?`Подготовим предложение ${suffix}`:`Текст ${title}`);
            await settings.getByRole('button',{name:'Сохранить кнопку',exact:true}).click();
            await expect(settings.getByText(title,{exact:true})).toBeVisible();
        }
        const handles=settings.getByRole('region',{name:'Кнопки группы'}).getByRole('button',{name:'Перетащить'});await expect(handles).toHaveCount(3);
        const first=await handles.nth(0).boundingBox(),third=await handles.nth(2).boundingBox();
        await page.mouse.move(first!.x+first!.width/2,first!.y+first!.height/2);await page.mouse.down();await page.mouse.move(third!.x+third!.width/2,third!.y+third!.height+10,{steps:12});await page.mouse.up();
        await expect.poll(async()=>(await(await page.request.get('/api/v1/quick-reply-groups')).json()).data.at(-1).buttons.at(-1).title).toBe(replyTitle);
        await page.keyboard.press('Escape');await expect(settings).toHaveCount(0);
        const strip=page.getByRole('group',{name:'Быстрые ответы',exact:true});
        await page.getByRole('button',{name:'Шаблоны быстрых ответов',exact:true}).click();
        const menu=page.getByRole('dialog',{name:'Шаблоны быстрых ответов'});await menu.getByRole('button',{name:`Р1 ${suffix}`,exact:true}).click();await page.keyboard.press('Escape');
        await expect(strip.getByRole('button')).toHaveCount(3);
        await strip.getByRole('button',{name:replyTitle,exact:true}).click();        await expect(page.getByLabel('Сообщение клиенту',{exact:true})).toHaveValue(`Подготовим предложение ${suffix}`);
        await page.getByRole('button',{name:'Отправить',exact:true}).click();
        await expect(log.getByText(`Подготовим предложение ${suffix}`,{exact:true})).toBeVisible();
        await page.getByRole('tab',{name:'Заметка',exact:true}).click();
        const note=`Не показывать клиенту ${suffix}`;
        await page.getByLabel('Текст внутренней заметки',{exact:true}).fill(note);
        await page.getByRole('button',{name:'Добавить заметку',exact:true}).click();
        await expect(log.getByText(note,{exact:true})).toBeVisible();
        expect((await(await visitor.get(`${base}/messages`,{headers:vh})).json()).data.some((message:{body:string})=>message.body===note)).toBeFalsy();
        await page.getByRole('tab',{name:'Ответ клиенту',exact:true}).click();
        let interrupted=false;
        await page.route(`**/api/v1/conversations/${conversation.id}/messages`,async route=>{
            if(route.request().method()==='POST'&&!interrupted){interrupted=true;await route.fetch();await route.abort('failed');}else await route.continue();
        });
        const retriedText=`Повтор без дубля ${suffix}`;
        await page.getByLabel('Сообщение клиенту',{exact:true}).fill(retriedText);
        await page.getByRole('button',{name:'Отправить',exact:true}).click();
        await expect(page.getByRole('button',{name:'Повторить отправку',exact:true})).toBeEnabled();
        await page.getByRole('button',{name:'Повторить отправку',exact:true}).click();
        await expect(log.getByText(retriedText,{exact:true})).toHaveCount(1);
        expect((await(await visitor.get(`${base}/messages`,{headers:vh})).json()).data.filter((message:{body:string})=>message.body===retriedText)).toHaveLength(1);
        await page.unroute(`**/api/v1/conversations/${conversation.id}/messages`);
        await page.getByRole('button',{name:'Действия с диалогом',exact:true}).click();
        await page.getByRole('menuitem',{name:'Передать диалог…'}).click();
        const transfer=page.getByRole('dialog',{name:'Передать диалог',exact:true});
        await transfer.getByRole('combobox',{name:'Отдел назначения',exact:true}).click();await page.getByRole('option',{name:department.name,exact:true}).click();
        await transfer.getByRole('combobox',{name:'Назначить оператора',exact:true}).click();await page.getByRole('option',{name:operatorName,exact:true}).click();
        await transfer.getByRole('button',{name:'Передать диалог',exact:true}).click();
        await expect(transfer).toHaveCount(0);
        const management=await clientCard(page,mobile);
        await expect(management.getByText('Контекст визита',{exact:true})).toBeVisible();
        await expect(management.getByRole('link',{name:'dealer.example/cars/kia-rio'})).toBeVisible();
        await expect(management.getByText('yandex',{exact:true})).toBeVisible();
        await expect(management.getByText('private')).toHaveCount(0);
        await expect(management.getByRole('definition').filter({hasText:operatorName})).toBeVisible();
        await closeCard(page,mobile);
        if(!mobile)await page.setViewportSize({width:1440,height:1000});
        await page.screenshot({path:info.outputPath('inbox-light.png')});
        if(mobile) await page.getByRole('button',{name:'Показать или скрыть боковую панель',exact:true}).click();
        await page.getByRole('button',{name:'Меню аккаунта',exact:true}).click();
        await page.getByRole('menuitem',{name:'Включить тёмную тему',exact:true}).click();
        await expect(page.locator('html')).toHaveClass('dark');
        await page.screenshot({path:info.outputPath('inbox-dark.png')});
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
        const operatorContext=await browser.newContext({baseURL:appUrl,viewport:mobile?{width:390,height:844}:{width:1440,height:1000}});
        try {
            const operatorPage=await operatorContext.newPage();
            await login(operatorPage,operatorEmail,'InboxOperator123');
            await operatorPage.goto(`${appUrl}/inbox`);
            await operatorPage.getByRole('tab',{name:'Мои диалоги',exact:true}).click();
            await operatorPage.locator(row).click();
            await expect(operatorPage.getByLabel('Сообщение клиенту',{exact:true})).toBeEnabled();
            await operatorPage.getByLabel('Сообщение клиенту',{exact:true}).fill(`Ответ оператора ${suffix}`);
            await operatorPage.getByRole('button',{name:'Отправить',exact:true}).click();
            await expect(operatorPage.getByRole('log').getByText(`Ответ оператора ${suffix}`,{exact:true})).toBeVisible();
            await operatorPage.getByRole('button',{name:'Завершить диалог',exact:true}).click();
            await expect(operatorPage.getByRole('region',{name:'Переписка',exact:true}).getByText('Завершён',{exact:true})).toBeVisible();
            await operatorPage.getByRole('button',{name:'Вернуть в очередь',exact:true}).click();
            await expect(operatorPage.getByLabel('Сообщение клиенту',{exact:true})).toHaveCount(0);
        } finally {await operatorContext.close();}
    } finally {await visitor.dispose();}
});
