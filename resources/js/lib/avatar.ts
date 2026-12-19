/**
 * Playful anonymous identity: an animal emoji on a pastel gradient and a matching nickname («Весёлый Лис»).
 * Deterministic from a seed (the visitor id), so the same person looks the same in every list. Uses native Unicode
 * emoji only: no images, fonts or third-party artwork are bundled.
 */
type Animal = {e: string; n: string; f?: true};

const ANIMALS: Animal[] = [
    {e: '🦊', n: 'Лис'}, {e: '🐻', n: 'Медведь'}, {e: '🐯', n: 'Тигр'}, {e: '🦁', n: 'Лев'}, {e: '🐺', n: 'Волк'}, {e: '🦄', n: 'Единорог'},
    {e: '🐧', n: 'Пингвин'}, {e: '🐙', n: 'Осьминог'}, {e: '🐳', n: 'Кит'}, {e: '🐬', n: 'Дельфин'}, {e: '🦔', n: 'Ёжик'}, {e: '🦫', n: 'Бобёр'},
    {e: '🦥', n: 'Ленивец'}, {e: '🐘', n: 'Слон'}, {e: '🦒', n: 'Жираф'}, {e: '🐹', n: 'Хомяк'}, {e: '🐰', n: 'Кролик'}, {e: '🐶', n: 'Пёс'},
    {e: '🐱', n: 'Кот'}, {e: '🐲', n: 'Дракон'}, {e: '🦅', n: 'Орёл'}, {e: '🦢', n: 'Лебедь'}, {e: '🦩', n: 'Фламинго'}, {e: '🦀', n: 'Краб'},
    {e: '🦘', n: 'Кенгуру'}, {e: '🦖', n: 'Динозавр'}, {e: '🐵', n: 'Мартышонок'}, {e: '🐴', n: 'Конь'},
    {e: '🐼', n: 'Панда', f: true}, {e: '🐨', n: 'Коала', f: true}, {e: '🐸', n: 'Лягушка', f: true}, {e: '🐢', n: 'Черепаха', f: true}, {e: '🦓', n: 'Зебра', f: true},
    {e: '🦉', n: 'Сова', f: true}, {e: '🦆', n: 'Уточка', f: true}, {e: '🐠', n: 'Рыбка', f: true}, {e: '🐌', n: 'Улитка', f: true}, {e: '🐝', n: 'Пчела', f: true},
    {e: '🦋', n: 'Бабочка', f: true}, {e: '🐞', n: 'Божья коровка', f: true}, {e: '🦙', n: 'Лама', f: true}, {e: '🐑', n: 'Овечка', f: true}, {e: '🐐', n: 'Козочка', f: true},
    {e: '🐔', n: 'Курочка', f: true}, {e: '🐷', n: 'Свинка', f: true}, {e: '🐭', n: 'Мышка', f: true}, {e: '🐮', n: 'Бурёнка', f: true}, {e: '🦜', n: 'Попугайка', f: true},
];

const ADJECTIVES: [string, string][] = [
    ['Весёлый', 'Весёлая'], ['Рыжий', 'Рыжая'], ['Смелый', 'Смелая'], ['Добрый', 'Добрая'], ['Хитрый', 'Хитрая'], ['Быстрый', 'Быстрая'], ['Звёздный', 'Звёздная'], ['Солнечный', 'Солнечная'],
    ['Тихий', 'Тихая'], ['Умный', 'Умная'], ['Ловкий', 'Ловкая'], ['Яркий', 'Яркая'], ['Любопытный', 'Любопытная'], ['Бодрый', 'Бодрая'], ['Шустрый', 'Шустрая'], ['Мудрый', 'Мудрая'],
    ['Задорный', 'Задорная'], ['Лучистый', 'Лучистая'], ['Пушистый', 'Пушистая'], ['Космический', 'Космическая'],
];

function hash(seed: string, salt: number) {
    let x = (2166136261 ^ Math.imul(salt, 16777619)) >>> 0;
    for (let i = 0; i < seed.length; i++) {
        x ^= seed.charCodeAt(i);
        x = Math.imul(x, 16777619) >>> 0;
    }
    x ^= x >>> 15;
    x = Math.imul(x, 2246822519) >>> 0;
    x ^= x >>> 13;
    return x >>> 0;
}

export function visitorIdentity(seed: string) {
    const animal = ANIMALS[hash(seed, 1) % ANIMALS.length];
    const adjective = ADJECTIVES[hash(seed, 2) % ADJECTIVES.length][animal.f ? 1 : 0];
    const hue = hash(seed, 3) % 360;

    return {
        emoji: animal.e,
        name: `${adjective} ${animal.n}`,
        background: `linear-gradient(135deg, hsl(${hue} 92% 87%), hsl(${(hue + 55) % 360} 88% 76%))`,
    };
}