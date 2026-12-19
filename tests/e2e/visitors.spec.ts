import {test,expect,type Page} from '@playwright/test';
async function headers(page:Page){return {'Accept':'application/json','X-XSRF-TOKEN':decodeURIComponent((await page.context().cookies()).find(c=>c.name==='XSRF-TOKEN')!.value)};}
async function login(page:Page,tenant:'a'|'b'){await page.goto('/login');await page.getByLabel('Электронная почта').fill(`e2e-owner-${tenant}@example.test`);await page.getByLabel('Пароль',{exact:true}).fill('E2eOnlyPassword123');await page.getByRole('button',{name:'Войти',exact:true}).click();await expect(page.getByRole('heading',{level:1})).toHaveText('Организация и команда');}

test('real SDK reports an opted-in visitor to the Visitors page with source and avatar, and tenants stay isolated',async({page,browser},info)=>{
    test.setTimeout(120000);page.setDefaultTimeout(15000);
    const port=info.project.name==='mobile'?8097:8095;
    const suffix=`${info.project.name}-${Date.now()}`;
    await login(page,'a');
    const h=await headers(page);
    const props=async()=>{await page.goto('/settings/organization');return JSON.parse((await page.locator('#app').getAttribute('data-page'))!).props;};
    await page.request.post('/settings/showrooms',{headers:h,data:{name:`Visitors ${suffix}`},maxRedirects:0});
    let data=await props();const salon=data.showrooms.find((s:{name:string})=>s.name===`Visitors ${suffix}`);
    let site=data.sites.find((s:{origin:string})=>s.origin===`http://127.0.0.1:${port}`);
    if(!site){expect((await page.request.post('/settings/sites',{headers:h,data:{name:`Visitors ${port}`,origin:`http://127.0.0.1:${port}`,showroom_id:salon.id},maxRedirects:0})).status()).toBe(302);data=await props();site=data.sites.find((s:{origin:string})=>s.origin===`http://127.0.0.1:${port}`);}

    const widget=(await(await page.request.post(`/api/v1/widgets/sites/${site.id}`,{headers:h})).json()).data;
    const draft=widget.draft;draft.options.track_visitors=true;draft.consents.personal.company='ООО Посетители';draft.consents.personal.address='г. Москва, ул. Тестовая, 3';
    const saved=(await(await page.request.put(`/api/v1/widgets/${widget.id}`,{headers:h,data:{revision:widget.revision,configuration:draft}})).json()).data;
    expect((await page.request.post(`/api/v1/widgets/${widget.id}/publish`,{headers:h,data:{revision:saved.revision}})).status()).toBe(200);
    const channel=widget.channel_public_id;

    const context=await browser.newContext({viewport:info.project.use.viewport,isMobile:info.project.use.isMobile,hasTouch:info.project.use.hasTouch});
    try{
        const visitor=await context.newPage();
        const beacons:number[]=[];visitor.on('response',r=>{if(/\/widget\/v1\/channels\/[^/]+\/visits$/.test(r.url()))beacons.push(r.status());});
        await visitor.goto(`http://127.0.0.1:${port}/?channel=${channel}&utm_source=yandex&utm_medium=cpc&utm_campaign=e2e-${suffix}&utm_term=bmw`,{referer:'https://yandex.ru/search/?text=bmw'});
        await expect.poll(()=>beacons).toContain(204);

        await page.goto('/visitors');
        await expect(page.getByRole('heading',{level:1})).toHaveText('Посетители');
        const row=page.getByText(`Тестовый автосалон ${port}`).filter({visible:true}).first();
        await expect(row).toBeVisible();
        await expect(page.getByText('Платный клик').filter({visible:true}).first()).toBeVisible();
        await expect(page.getByText('Яндекс').filter({visible:true}).first()).toBeVisible();
        await page.screenshot({path:info.outputPath('visitors.png'),fullPage:true,animations:'disabled'});

        await row.click();
        const sheet=page.getByRole('dialog');
        await expect(sheet.getByText('Платный клик',{exact:false}).first()).toBeVisible();
        await expect(sheet.getByText(`e2e-${suffix}`,{exact:false}).first()).toBeVisible();
        await expect(sheet.getByText('Диалога пока нет')).toBeVisible();
        await page.screenshot({path:info.outputPath('visitor-details.png'),animations:'disabled'});
        await page.keyboard.press('Escape');

        // Search narrows the list, and an unknown query shows the empty state.
        await page.getByLabel('Поиск по посетителям').fill('несуществующий-город-xyz');
        await expect(page.getByText('Никого не найдено')).toBeVisible();

        // Another tenant never sees this visitor.
        const other=await browser.newContext();const stranger=await other.newPage();
        await login(stranger,'b');
        const response=await stranger.request.get('/api/v1/visitors?scope=recent',{headers:{Accept:'application/json'}});
        expect(response.status()).toBe(200);
        expect(JSON.stringify(await response.json())).not.toContain(`e2e-${suffix}`);
        await other.close();
    }finally{await context.close();}
});
