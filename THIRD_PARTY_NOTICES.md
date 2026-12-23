# Third-party components

- Laravel and Inertia.js: MIT.
- React: MIT. Tailwind CSS: MIT.
- shadcn/ui button pattern: MIT, https://github.com/shadcn-ui/ui/blob/main/LICENSE.md (Copyright (c) 2023 shadcn).
- Radix UI: MIT. Lucide: ISC.
- ReUI: free MIT badge adapted from https://reui.io/r/badge.json; uses a native span and existing dependencies. No paid assets or AIDesk source used.

Dependency metadata and full upstream notices remain in installed packages. See lock files for exact installed versions.

MIT license for shadcn/ui and adapted ReUI component:

Copyright (c) 2023 shadcn
Copyright ReUI contributors

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

Дополнительно (Phase 7a): `@radix-ui/react-switch`, `@radix-ui/react-radio-group`, `@radix-ui/react-tabs` — MIT; компоненты `switch`, `radio-group`, `tabs`, `card`, `alert` в `resources/js/components/ui` — шаблоны shadcn/ui (MIT, лицензия выше). Дизайн канала воспроизводит поведение и геометрию, но не код, шрифты или графику Jivo.
Дополнительно (Inbox composer): `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` — MIT (Claudéric Demers); `@radix-ui/react-dialog` — MIT; компонент `dialog` — шаблон shadcn/ui (MIT).
Дополнительно (ScrollArea): @radix-ui/react-scroll-area — MIT; компонент scroll-area — шаблон shadcn/ui (MIT).

Дополнительно (Inbox redesign): @radix-ui/react-popover, @radix-ui/react-accordion — MIT; компоненты popover и accordion — шаблоны shadcn/ui (MIT, лицензия выше).

Дополнительно (Посетители): GeoIP — база «IP to City Lite» от DB-IP.com (CC BY 4.0, https://db-ip.com; ссылка на источник обязательна, файл не коммитится, `storage/app/geoip`); PHP-библиотеки `geoip2/geoip2` и `maxmind-db/reader` — Apache-2.0. Аватары посетителей — нативные Unicode-эмодзи на градиентном фоне (графика не поставляется, лицензионных ограничений нет). Буквенные метки источников (Я, G, T, M, VK, A) — собственные, логотипы брендов не используются. Компоненты `sheet`, `table`, `checkbox` — шаблоны shadcn/ui (MIT, лицензия выше), `@radix-ui/react-checkbox` — MIT.

Дополнительно (19.12.2026): `@radix-ui/react-select` — MIT; компонент `select` в `resources/js/components/ui` — шаблон shadcn/ui (MIT, лицензия выше).

Дополнительно (фон переписки): плитки Plotcaster (`background-pattern` doodles/clouds/leaves/liquid/topographic/bricks и `floral-pattern` ditsy/line) — бесплатные cut-файлы с https://www.plotcaster.com/; `glamorous.svg` и `skulls.svg` предоставлены владельцем проекта. В `public/wallpapers/` заливка перекрашена под тему, геометрия плитки сохранена.
