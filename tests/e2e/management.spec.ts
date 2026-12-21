import {test,expect,type Page} from '@playwright/test';
async function login(page:Page){await page.goto('/login');await page.getByLabel('Электронная почта').fill('e2e-owner-a@example.test');await page.getByLabel('Пароль',{exact:true}).fill('E2eOnlyPassword123');await page.getByRole('button',{name:'Войти',exact:true}).click();await expect(page.getByRole('heading',{level:1})).toHaveText('Организация и команда');}

async function headers(page:Page){return {'Accept':'application/json','X-XSRF-TOKEN':decodeURIComponent((await page.context().cookies()).find(c=>c.name==='XSRF-TOKEN')!.value)};}

test('management menu, profile, application settings and channel list work for the owner',async({page},info)=>{
    test.setTimeout(90000);page.setDefaultTimeout(15000);
    const mobile=info.project.name==='mobile';
    await login(page);
    const h=await headers(page);const port=mobile?8097:8095;
    const props=async()=>{await page.goto('/settings/organization');return JSON.parse((await page.locator('#app').getAttribute('data-page'))!).props;};
    let data=await props();
    if(!data.sites.some((s:{origin:string})=>s.origin===`http://127.0.0.1:${port}`)){
        await page.request.post('/settings/showrooms',{headers:h,data:{name:`Управление ${Date.now()}`},maxRedirects:0});data=await props();
        expect((await page.request.post('/settings/sites',{headers:h,data:{name:`Управление ${port}`,origin:`http://127.0.0.1:${port}`,showroom_id:data.showrooms.at(-1).id},maxRedirects:0})).status()).toBe(302);
    }

    // Main menu holds only work screens plus «Управление»; settings live in the second-level menu.
    if(mobile)await page.getByRole('button',{name:'Показать или скрыть боковую панель'}).first().click();
    const main=page.getByRole('navigation',{name:'Навигация по пространству'});
    await expect(main.getByRole('link',{name:'Диалоги'})).toBeVisible();await expect(main.getByRole('link',{name:'Посетители'})).toBeVisible();await expect(main.getByRole('link',{name:'Управление'})).toBeVisible();
    await expect(main.getByRole('link',{name:'Распределение'})).toHaveCount(0);await expect(main.getByRole('link',{name:'Виджеты сайтов'})).toHaveCount(0);
    await page.keyboard.press('Escape');

    await page.goto('/settings/channels');
    const menu=page.getByRole('navigation',{name:'Разделы управления'});
    for(const name of ['Каналы связи','Сотрудники','Организация','Маршрутизация чатов','Настройки приложения','Мой профиль'])await expect(menu.getByRole('link',{name})).toBeVisible();
    await expect(page.getByRole('heading',{level:1})).toHaveText('Каналы связи');
    await page.screenshot({path:info.outputPath('channels.png'),fullPage:true,animations:'disabled'});

    // «Настроить» opens the builder with the site already chosen.
    const configure=page.getByRole('link',{name:/^Настроить канал /}).first();await configure.click();
    await expect(page.getByLabel('Сайт виджета')).not.toContainText('Выберите сайт');
    await expect(page.getByRole('tablist',{name:'Разделы настроек канала'})).toBeVisible();

    // Profile: the name and an uploaded photo survive a reload; deleting the photo falls back to initials.
    await page.goto('/settings/profile');
    const name=`Владелец ${info.project.name}`;
    await page.getByLabel('Ваше имя').fill(name);
    await page.getByRole('button',{name:'Сохранить',exact:true}).click();
    await expect(page.getByRole('status').filter({hasText:'Профиль сохранён'})).toBeVisible();
    await page.reload();await expect(page.getByLabel('Ваше имя')).toHaveValue(name);
    await page.getByLabel('Файл фотографии').setInputFiles('public/images/auth/login-light.webp');
    await expect(page.getByRole('status').filter({hasText:'Фото обновлено'})).toBeVisible();
    const photo=page.locator('main img[src^="/avatars/"], img[src^="/avatars/"]').first();
    await expect(photo).toBeVisible();expect(await photo.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBe(256);
    await page.reload();await expect(page.locator('img[src^="/avatars/"]').first()).toBeVisible();
    await page.screenshot({path:info.outputPath('profile.png'),fullPage:true,animations:'disabled'});
    await page.getByRole('button',{name:'Удалить фото'}).click();await expect(page.getByRole('status').filter({hasText:'Фото удалено'})).toBeVisible();
    await expect(page.locator('img[src^="/avatars/"]')).toHaveCount(0);
    await page.screenshot({path:info.outputPath('profile.png'),fullPage:true,animations:'disabled'});

    // Wrong current password is rejected without changing anything.
    await page.getByLabel('Текущий пароль').fill('definitely-wrong');await page.getByLabel('Новый пароль',{exact:true}).fill('AnotherPassword123');await page.getByLabel('Повторите новый пароль').fill('AnotherPassword123');
    await page.getByRole('button',{name:'Изменить пароль'}).click();await expect(page.getByText('Текущий пароль указан неверно.')).toBeVisible();

    // Application settings: theme, sound switch and a re-bound shortcut persist across reloads.
    await page.goto('/settings/app');
    await page.getByLabel('Тема',{exact:true}).click();await page.getByRole('option',{name:'Тёмная',exact:true}).click();await expect(page.locator('html')).toHaveClass(/dark/);
    await page.getByRole('tab',{name:'Звуки'}).click();
    await page.getByLabel('Включить звуковые уведомления').click();await expect(page.getByLabel('Звук при новом обращении')).toBeDisabled();
    await page.getByRole('tab',{name:'Горячие клавиши'}).click();
    const field=page.getByRole('button',{name:/Принять диалог: .*Изменить сочетание/});await field.click();
    await page.keyboard.press('Shift+A');await expect(page.getByRole('alert').filter({hasText:'Ctrl, Alt или Win'})).toBeVisible();
    await page.keyboard.press('Alt+Shift+Q');
    await expect(page.getByRole('button',{name:/Принять диалог: Alt \+ Shift \+ Q/})).toBeVisible();
    await page.reload();await expect(page.locator('html')).toHaveClass(/dark/);
    await page.getByRole('tab',{name:'Горячие клавиши'}).click();await expect(page.getByRole('button',{name:/Принять диалог: Alt \+ Shift \+ Q/})).toBeVisible();
    await page.screenshot({path:info.outputPath('app-settings.png'),fullPage:true,animations:'disabled'});
    await page.getByRole('button',{name:'Сбросить все'}).click();
    await page.getByRole('tab',{name:'Общие'}).click();await page.getByLabel('Тема',{exact:true}).click();await page.getByRole('option',{name:'Светлая',exact:true}).click();

    // The status can be changed from the account menu on every page.
    const accountMenu=async()=>{if(mobile&&!(await page.getByRole('button',{name:'Меню аккаунта'}).isVisible()))await page.getByRole('button',{name:'Показать или скрыть боковую панель'}).first().click();await page.getByRole('button',{name:'Меню аккаунта'}).click();};
    await accountMenu();
    await page.getByRole('menuitem',{name:/^Статус:/}).click();
    await page.getByRole('menuitemradio',{name:'Принимаю чаты'}).click();
    await expect.poll(async()=>(await(await page.request.get('/api/v1/availability')).json()).data.status).toBe('available');
    await accountMenu();await page.getByRole('menuitem',{name:/^Статус:/}).click();await page.getByRole('menuitemradio',{name:'Не в сети'}).click();
    await expect.poll(async()=>(await(await page.request.get('/api/v1/availability')).json()).data.status).toBe('offline');
});
