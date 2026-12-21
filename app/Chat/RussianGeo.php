<?php

namespace App\Chat;

/**
 * Russian names for the English regions and cities that DB-IP Lite returns for Russia.
 * Keys are normalized (lower case, no apostrophes); unknown names are kept as in the database.
 */
class RussianGeo
{
    private const REGIONS = [
        'moscow' => 'Москва', 'moscow oblast' => 'Московская область', 'st. petersburg' => 'Санкт-Петербург', 'st.-petersburg' => 'Санкт-Петербург',
        'sebastopol city' => 'Севастополь', 'leningradskaya oblast' => 'Ленинградская область', 'novosibirsk oblast' => 'Новосибирская область',
        'sverdlovsk oblast' => 'Свердловская область', 'sverdlovsk' => 'Свердловская область', 'krasnodar krai' => 'Краснодарский край', 'krasnodarskiy' => 'Краснодарский край',
        'chelyabinsk' => 'Челябинская область', 'chelyabinsk oblast' => 'Челябинская область', 'rostov' => 'Ростовская область', 'rostov oblast' => 'Ростовская область',
        'nizhny novgorod oblast' => 'Нижегородская область', 'tatarstan republic' => 'Республика Татарстан', 'bashkortostan republic' => 'Республика Башкортостан',
        'samara oblast' => 'Самарская область', 'krasnoyarsk krai' => 'Красноярский край', 'krasnoyarskiy' => 'Красноярский край', 'perm krai' => 'Пермский край', 'perm' => 'Пермский край',
        'tomsk oblast' => 'Томская область', 'primorye' => 'Приморский край', 'primorskiy (maritime) kray' => 'Приморский край', 'irkutsk oblast' => 'Иркутская область',
        'omsk oblast' => 'Омская область', 'omsk' => 'Омская область', 'altay kray' => 'Алтайский край', 'altai' => 'Республика Алтай', 'volgograd oblast' => 'Волгоградская область',
        'voronezh oblast' => 'Воронежская область', 'voronezj' => 'Воронежская область', 'kuzbass' => 'Кемеровская область — Кузбасс', 'kemerovo oblast' => 'Кемеровская область — Кузбасс',
        'saratov oblast' => 'Саратовская область', 'saratovskaya oblast' => 'Саратовская область', 'yaroslavl oblast' => 'Ярославская область', 'jaroslavl' => 'Ярославская область',
        'novgorod oblast' => 'Новгородская область', 'khabarovsk' => 'Хабаровский край', 'stavropol kray' => 'Ставропольский край', 'khanty-mansia' => 'Ханты-Мансийский автономный округ — Югра',
        'tver oblast' => 'Тверская область', 'ulyanovsk' => 'Ульяновская область', 'udmurtiya republic' => 'Удмуртская Республика', 'orenburg oblast' => 'Оренбургская область',
        'buryatiya republic' => 'Республика Бурятия', 'kaliningrad oblast' => 'Калининградская область', 'kaliningrad' => 'Калининградская область', 'tyumen oblast' => 'Тюменская область',
        'vladimir oblast' => 'Владимирская область', 'vladimir' => 'Владимирская область', 'murmansk' => 'Мурманская область', 'belgorod oblast' => 'Белгородская область',
        'ryazan oblast' => 'Рязанская область', 'vologda oblast' => 'Вологодская область', 'lipetsk oblast' => 'Липецкая область', 'tula oblast' => 'Тульская область', 'tula' => 'Тульская область',
        'kursk oblast' => 'Курская область', 'kursk' => 'Курская область', 'sakhalin oblast' => 'Сахалинская область', 'amur oblast' => 'Амурская область', 'bryansk oblast' => 'Брянская область',
        'penza oblast' => 'Пензенская область', 'penza' => 'Пензенская область', 'komi' => 'Республика Коми', 'kurgan oblast' => 'Курганская область', 'crimea' => 'Республика Крым',
        'ivanovo oblast' => 'Ивановская область', 'ivanovo' => 'Ивановская область', 'arkhangelskaya' => 'Архангельская область', 'arkhangelsk oblast' => 'Архангельская область',
        'smolensk oblast' => 'Смоленская область', 'smolenskaya oblast' => 'Смоленская область', 'chuvash republic' => 'Чувашская Республика', 'chuvashia' => 'Чувашская Республика',
        'pskov oblast' => 'Псковская область', 'oryol oblast' => 'Орловская область', 'orel oblast' => 'Орловская область', 'kirov oblast' => 'Кировская область', 'kirov' => 'Кировская область',
        'astrakhan oblast' => 'Астраханская область', 'astrakhan' => 'Астраханская область', 'adygeya republic' => 'Республика Адыгея', 'kaluga oblast' => 'Калужская область',
        'kaluga' => 'Калужская область', 'tambov oblast' => 'Тамбовская область', 'dagestan' => 'Республика Дагестан', 'kabardino-balkariya republic' => 'Кабардино-Балкарская Республика',
        'mordoviya republic' => 'Республика Мордовия', 'khakasiya republic' => 'Республика Хакасия', 'north ossetia' => 'Республика Северная Осетия — Алания',
        'north ossetia–alania' => 'Республика Северная Осетия — Алания', 'sakha' => 'Республика Саха (Якутия)', 'kamchatka' => 'Камчатский край', 'yamalo-nenets' => 'Ямало-Ненецкий автономный округ',
        'mariy-el republic' => 'Республика Марий Эл', 'kostroma oblast' => 'Костромская область', 'karelia' => 'Республика Карелия',
        'karachayevo-cherkesiya republic' => 'Карачаево-Черкесская Республика', 'chukotka' => 'Чукотский автономный округ', 'zabaykalskiy (transbaikal) kray' => 'Забайкальский край',
        'chechnya' => 'Чеченская Республика', 'magadan oblast' => 'Магаданская область', 'ingushetiya republic' => 'Республика Ингушетия',
        'kalmykiya republic' => 'Республика Калмыкия', 'tyva republic' => 'Республика Тыва', 'jewish autonomous oblast' => 'Еврейская автономная область', 'nenets' => 'Ненецкий автономный округ',
    ];

    private const CITIES = [
        'moscow' => 'Москва', 'st petersburg' => 'Санкт-Петербург', 'st. petersburg' => 'Санкт-Петербург', 'novosibirsk' => 'Новосибирск', 'yekaterinburg' => 'Екатеринбург',
        'krasnodar' => 'Краснодар', 'ufa' => 'Уфа', 'rostov-on-don' => 'Ростов-на-Дону', 'kazan' => 'Казань', 'krasnoyarsk' => 'Красноярск', 'samara' => 'Самара', 'perm' => 'Пермь',
        'nizhny novgorod' => 'Нижний Новгород', 'chelyabinsk' => 'Челябинск', 'tomsk' => 'Томск', 'omsk' => 'Омск', 'voronezh' => 'Воронеж', 'barnaul' => 'Барнаул', 'vladivostok' => 'Владивосток',
        'irkutsk' => 'Иркутск', 'volgograd' => 'Волгоград', 'khabarovsk' => 'Хабаровск', 'saratov' => 'Саратов', 'stavropol' => 'Ставрополь', 'kemerovo' => 'Кемерово', 'yaroslavl' => 'Ярославль',
        'pargolovo' => 'Парголово', 'izhevsk' => 'Ижевск', 'kaliningrad' => 'Калининград', 'ulan-ude' => 'Улан-Удэ', 'orenburg' => 'Оренбург', 'ryazan' => 'Рязань', 'tver' => 'Тверь',
        'tyumen' => 'Тюмень', 'ulyanovsk' => 'Ульяновск', 'lipetsk' => 'Липецк', 'murmansk' => 'Мурманск', 'vologda' => 'Вологда', 'veliky novgorod' => 'Великий Новгород',
        'novgorod' => 'Великий Новгород', 'khanty-mansiysk' => 'Ханты-Мансийск', 'kursk' => 'Курск', 'vladimir' => 'Владимир', 'belgorod' => 'Белгород', 'tula' => 'Тула',
        'blagoveshchensk' => 'Благовещенск', 'bryansk' => 'Брянск', 'khimki' => 'Химки', 'penza' => 'Пенза', 'yuzhno-sakhalinsk' => 'Южно-Сахалинск', 'kurgan' => 'Курган', 'kirov' => 'Киров',
        'arkhangelsk' => 'Архангельск', 'cheboksary' => 'Чебоксары', 'pskov' => 'Псков', 'magnitogorsk' => 'Магнитогорск', 'sochi' => 'Сочи', 'oryol' => 'Орёл', 'abakan' => 'Абакан',
        'vladikavkaz' => 'Владикавказ', 'astrakhan' => 'Астрахань', 'dubna' => 'Дубна', 'maykop' => 'Майкоп', 'kaluga' => 'Калуга', 'tambov' => 'Тамбов', 'yakutsk' => 'Якутск',
        'syktyvkar' => 'Сыктывкар', 'bratsk' => 'Братск', 'podolsk' => 'Подольск', 'surgut' => 'Сургут', 'mezhdurechensk' => 'Междуреченск', 'elektrostal' => 'Электросталь',
        'artyom' => 'Артём', 'naberezhnye chelny' => 'Набережные Челны', 'petropavlovsk-kamchatskiy' => 'Петропавловск-Камчатский', 'korolyov' => 'Королёв', 'shchyolkovo' => 'Щёлково',
        'noginsk' => 'Ногинск', 'makhachkala' => 'Махачкала', 'kstovo' => 'Кстово', 'tolyatti' => 'Тольятти', 'saransk' => 'Саранск', 'ivanovo' => 'Иваново', 'kolomna' => 'Коломна',
        'aksay' => 'Аксай', 'smolensk' => 'Смоленск', 'volzhsky' => 'Волжский', 'novokuznetsk' => 'Новокузнецк', 'nizhnevartovsk' => 'Нижневартовск', 'zelenograd' => 'Зеленоград',
        'taganrog' => 'Таганрог', 'novorossiysk' => 'Новороссийск', 'yoshkar-ola' => 'Йошкар-Ола', 'norilsk' => 'Норильск', 'murom' => 'Муром', 'vyborg' => 'Выборг',
        'tuapse' => 'Туапсе', 'lyubertsy' => 'Люберцы', 'reutov' => 'Реутов', 'kamensk-uralskiy' => 'Каменск-Уральский', 'salekhard' => 'Салехард', 'kimry' => 'Кимры', 'nizhny tagil' => 'Нижний Тагил',
        'ramenskoye' => 'Раменское', 'mytishchi' => 'Мытищи', 'gorno-altaysk' => 'Горно-Алтайск', 'kostroma' => 'Кострома', 'ukhta' => 'Ухта', 'simferopol' => 'Симферополь',
        'petrozavodsk' => 'Петрозаводск', 'obninsk' => 'Обнинск', 'krasnogorsk' => 'Красногорск', 'dolgoprudny' => 'Долгопрудный', 'lobnya' => 'Лобня', 'gatchina' => 'Гатчина',
        'cherkessk' => 'Черкесск', 'kovrov' => 'Ковров', 'kopeysk' => 'Копейск', 'kronstadt' => 'Кронштадт', 'nalchik' => 'Нальчик', 'biysk' => 'Бийск', 'kirovsk' => 'Кировск',
        'ust-ilimsk' => 'Усть-Илимск', 'anadyr' => 'Анадырь', 'adler' => 'Адлер', 'pervouralsk' => 'Первоуральск', 'kamyshin' => 'Камышин', 'berdsk' => 'Бердск', 'fryazino' => 'Фрязино',
        'odintsovo' => 'Одинцово', 'chekhov' => 'Чехов', 'sebastopol' => 'Севастополь', 'sevastopol' => 'Севастополь', 'klin' => 'Клин', 'anapa' => 'Анапа', 'orsk' => 'Орск',
        'kogalym' => 'Когалым', 'balakovo' => 'Балаково', 'glazov' => 'Глазов', 'azov' => 'Азов', 'kansk' => 'Канск', 'miass' => 'Миасс', 'rostov veliky' => 'Ростов Великий',
        'kiselyovsk' => 'Киселёвск', 'cherepovets' => 'Череповец', 'balashikha' => 'Балашиха', 'voskresensk' => 'Воскресенск', 'chaykovskiy' => 'Чайковский', 'vsevolozhsk' => 'Всеволожск',
        'dimitrovgrad' => 'Димитровград', 'armavir' => 'Армавир', 'novomoskovsk' => 'Новомосковск', 'severodvinsk' => 'Северодвинск', 'rybinsk' => 'Рыбинск', 'yalta' => 'Ялта',
        'pushkino' => 'Пушкино', 'chita' => 'Чита', 'yelabuga' => 'Елабуга', 'zhigulevsk' => 'Жигулёвск', 'nefteyugansk' => 'Нефтеюганск', 'zlatoust' => 'Златоуст', 'magadan' => 'Магадан',
        'shuya' => 'Шуя', 'zvenigorod' => 'Звенигород', 'grozny' => 'Грозный', 'kingisepp' => 'Кингисепп', 'yurga' => 'Юрга', 'belovo' => 'Белово', 'noyabrsk' => 'Ноябрьск', 'uglich' => 'Углич',
        'almetyevsk' => 'Альметьевск', 'engels' => 'Энгельс', 'solnechnogorsk' => 'Солнечногорск', 'novokuybyshevsk' => 'Новокуйбышевск', 'sergiyev posad' => 'Сергиев Посад',
        'zheleznogorsk' => 'Железногорск', 'dmitrov' => 'Дмитров', 'domodedovo' => 'Домодедово', 'vidnoye' => 'Видное', 'sibay' => 'Сибай', 'nakhodka' => 'Находка', 'kovdor' => 'Ковдор',
    ];

    public static function region(?string $name): ?string
    {
        return $name === null ? null : (self::REGIONS[self::key($name)] ?? $name);
    }

    public static function city(?string $name): ?string
    {
        return $name === null ? null : (self::CITIES[self::key($name)] ?? $name);
    }

    private static function key(string $name): string
    {
        return mb_strtolower(trim(str_replace(["\u{2019}", "'", '`', "\u{2018}"], '', $name)));
    }
}
