import {mkdirSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const SIZE = 480;
const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'wallpapers');
mkdirSync(root, {recursive: true});

const wrap = (x, y, body) => {
    const parts = [];
    for (const dx of [-SIZE, 0, SIZE]) for (const dy of [-SIZE, 0, SIZE]) {
        parts.push(`<g transform="translate(${(x + dx).toFixed(2)} ${(y + dy).toFixed(2)})">${body}</g>`);
    }
    return parts.join('');
};

const stamp = (x, y, rotate, scale, body) => wrap(x, y, `<g transform="rotate(${rotate.toFixed(1)}) scale(${scale.toFixed(2)})">${body}</g>`);

const doodles = {
    sun: '<circle cx="0" cy="0" r="8"/><path d="M0-13.2v-4.2M0 13.2v4.2M-13.2 0h-4.2M13.2 0h4.2M-9.4-9.4l-3-3M9.4 9.4l3 3M9.4-9.4l3-3M-9.4 9.4l-3 3"/>',
    cloud: '<path d="M-16 4.5c0-5 3.8-8.6 8.6-8.6 1.4-5 6.4-7.6 11.2-6.2 3.8 1.1 6.2 4 6.4 7.6 4 .2 7.4 3.1 7.4 6.9 0 3.8-3.1 6.4-7.2 6.4H-10c-3.8 0-7-2.6-7-6.1 0-1 .8-.2 1 0z"/>',
    star: '<path d="M0-12.4 2.9-3.8 12-3.6 4.7 1.8 7.4 10.6 0 5.4-7.4 10.6-4.7 1.8-12-3.6-2.9-3.8z"/>',
    heart: '<path d="M0 10.8C-9 3.6-14-1.4-14-7-14-11.2-10.8-14-7-14-4-14-1.8-12.4 0-9.8 1.8-12.4 4-14 7-14c3.8 0 7 2.8 7 7 0 5.6-5 10.6-14 17.8z"/>',
    flower: '<circle cx="0" cy="0" r="2.6"/><path d="M0-10c2.8 0 4.6 2.1 4.6 4.4S2.6-1.4 0-1.4-4.6-3.3-4.6-5.6-2.8-10 0-10zM0 10c-2.8 0-4.6-2.1-4.6-4.4S-2.6 1.4 0 1.4s4.6 1.9 4.6 4.2S2.8 10 0 10zM-10 0c0-2.8 2.1-4.6 4.4-4.6S1.4-2.6 1.4 0-0.7 4.6-5.6 4.6-10 2.8-10 0zM10 0c0 2.8-2.1 4.6-4.4 4.6S-1.4 2.6-1.4 0 3.3-4.6 5.6-4.6 10-2.8 10 0z"/>',
    leaf: '<path d="M0 14c-9-5.2-13.4-13.2-10.6-20.4 6.4 1.4 10.8 7.2 11.6 14.2.8-7 5.2-12.8 11.6-14.2 2.8 7.2-1.6 15.2-10.6 20.4z"/><path d="M0 14V-4.6"/><path d="M0 4.2c-3.2-1.4-5.4-3.8-6.2-6.6M0 1.4c3.2-1.4 5.4-3.8 6.2-6.6"/>',
    moon: '<path d="M4.4-12.8A12.2 12.2 0 1 0 4.4 12.8 9.2 9.2 0 0 1 4.4-12.8z"/>',
    bird: '<path d="M-14 1.6c4.6-1.2 8.2-4.6 10.4-9.2 1.2 4.6 4.6 8.2 10.4 9.2-3.4 1.2-6.8 1.2-9.2 0-1.2 3.4-3.4 6.8-8 9.2 1.2-3.4 1.2-6.8-3.6-9.2z"/><circle cx="7.4" cy="-4.8" r=".8" fill="currentColor" stroke="none"/>',
    balloon: '<ellipse cx="0" cy="-3.4" rx="9" ry="11.2"/><path d="M0 7.8c0 3.4 1.7 5.6 0 9M-2.5 8h5"/>',
    cup: '<path d="M-9-6.6h15.6v9c0 4.4-3.4 7.8-7.8 7.8s-7.8-3.4-7.8-7.8z"/><path d="M6.6-3.4h3.8c2.2 0 3.6 1.6 3.6 3.6s-1.4 3.6-3.6 3.6H6.6"/><path d="M-5.6-10c1.1-2.2 3.4-2.2 4.5 0M0-11.2c1.1-2.2 3.4-2.2 4.5 0"/>',
    gift: '<rect x="-10" y="-3.4" width="20" height="14.4" rx="1.6"/><path d="M-10 2.2h20M0-3.4v14.4"/><path d="M0-3.4c-3.4-5.6-9-5.6-9-1.7S-3.4-1.2 0-3.4c3.4-5.6 9-5.6 9-1.7S3.4-1.2 0-3.4z"/>',
    music: '<path d="M-2.2 9.6a3.4 3.4 0 1 1-3.4-3.4V-9l13.4-3.4v13a3.4 3.4 0 1 1-3.4-3.4V-9.2L-2.2-6z"/>',
    umbrella: '<path d="M-13.4 1.2c0-7.8 6-13.4 13.4-13.4s13.4 5.6 13.4 13.4H-13.4z"/><path d="M0 1.2v12.2c0 2.2 1.8 3.4 3.6 3.4"/>',
    butterfly: '<path d="M0-2.2c-3.4-7.8-12.4-9-13.4-2.2 0 5.6 5.6 9 13.4 6.8 7.8 2.2 13.4-1.2 13.4-6.8-1-6.8-10-5.6-13.4 2.2z"/><path d="M0-2.2v13.4"/><path d="M0-9c-1.7-3.4-1.1-5.6 0-6.8 1.1 1.2 1.7 3.4 0 6.8"/>',
    snail: '<circle cx="-2.4" cy="1.2" r="8"/><path d="M-2.4 1.2a3.6 3.6 0 1 1 0 .1"/><path d="M5.6 4.6c4.6 0 9.2 1.2 11.4 4.6H-13.6c1.2-3.4 4.6-4.6 9.2-4.6"/><path d="M9-2.2c1.2-3.4 3.4-4.6 4.6-3.4M11.2-1.2c1.6-2.8 3.6-3.4 4.4-2.2"/>',
    envelope: '<rect x="-12.4" y="-8" width="24.8" height="16.8" rx="1.8"/><path d="M-12.4-7 0 2.4 12.4-7"/>',
    paw: '<ellipse cx="0" cy="4" rx="7" ry="5.6"/><circle cx="-7" cy="-3.6" r="2.6"/><circle cx="-2.4" cy="-7" r="2.6"/><circle cx="2.7" cy="-7" r="2.6"/><circle cx="7.1" cy="-3.5" r="2.6"/>',
    spark: '<path d="M0-9.2v18.4M-9.2 0h18.4M-6.4-6.4 6.4 6.4M6.4-6.4-6.4 6.4"/>',
    skull: '<path d="M0-13.4c7.8 0 13.4 5.8 13.4 13.6 0 4.9-2.4 9-6 11.4V18H-7.4v-6.4C-11-3.8-13.4.2-13.4.2-13.4-5.6-7.8-13.4 0-13.4z"/><circle cx="-4.7" cy="-1.4" r="2.4"/><circle cx="4.7" cy="-1.4" r="2.4"/><path d="M-2.7 5.8h5.4M-3.6 18v3.6M0 18v3.6M3.6 18v3.6"/>',
    icecream: '<path d="M-7.4-2.2c0-6.2 3.4-10.4 7.4-10.4s7.4 4.2 7.4 10.4"/><path d="M-8.2-2.2h16.4L0 16.4z"/><path d="M-4.6 3.4 0 16.4 4.6 3.4"/>',
    fish: '<path d="M-12 0c4.6-7.2 14.4-8.4 20.2-3.4 2.2 1.8 2.2 5 0 6.8C2.4 8.4-7.4 7.2-12 0z"/><path d="M8.2-3.4 14.4 0 8.2 3.4"/><circle cx="-5.4" cy="-1.2" r=".8" fill="currentColor" stroke="none"/>',
    tree: '<path d="M0 14.4V4.6"/><path d="M0-14.4 8.6-2.2H4.8L11.2 8.2H-11.2L-4.8-2.2H-8.6z"/>',
};

const mulberry32 = (seed) => {
    let t = seed >>> 0;
    return () => {
        t += 0x6D2B79F5;
        let r = Math.imul(t ^ (t >>> 15), 1 | t);
        r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
        return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
};

const scatterOrganic = (count, names, seed, minDist, scaleMin, scaleMax) => {
    const rng = mulberry32(seed);
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < count * 80) {
        guard += 1;
        const x = rng() * SIZE;
        const y = rng() * SIZE;
        const tooClose = placed.some(([px, py]) => {
            const dx = Math.min(Math.abs(x - px), SIZE - Math.abs(x - px));
            const dy = Math.min(Math.abs(y - py), SIZE - Math.abs(y - py));
            return Math.hypot(dx, dy) < minDist;
        });
        if (tooClose) continue;
        placed.push([
            x,
            y,
            (rng() - 0.5) * 36,
            scaleMin + rng() * (scaleMax - scaleMin),
            names[Math.floor(rng() * names.length)],
        ]);
    }
    return placed.map(([x, y, rotate, scale, name]) => stamp(x, y, rotate, scale, doodles[name])).join('');
};

const sineWave = (y, amp, periods, phase = 0) => {
    const step = SIZE / 48;
    let d = `M0 ${y.toFixed(2)}`;
    for (let x = step; x <= SIZE + 0.01; x += step) {
        const yy = y + Math.sin((x / SIZE) * Math.PI * 2 * periods + phase) * amp;
        d += ` L${x.toFixed(2)} ${yy.toFixed(2)}`;
    }
    return `<path d="${d}"/>`;
};

const themes = {
    doodles: {
        stroke: '#5f8d52',
        body: scatterOrganic(22, ['leaf', 'cloud', 'snail', 'bird', 'flower', 'heart', 'star', 'sun', 'butterfly', 'balloon', 'icecream', 'fish', 'moon', 'tree'], 17, 78, 1.05, 1.42),
    },
    clouds: {
        stroke: '#4f86b0',
        body: scatterOrganic(16, ['cloud', 'cloud', 'cloud', 'spark', 'moon'], 23, 86, 1.05, 1.5),
    },
    leaves: {
        stroke: '#4f8a4c',
        body: scatterOrganic(20, ['leaf', 'leaf', 'leaf', 'flower', 'tree'], 31, 74, 1.0, 1.45),
    },
    ditsy: {
        stroke: '#c45d80',
        body: scatterOrganic(28, ['flower', 'flower', 'flower', 'leaf', 'spark'], 41, 58, 0.78, 1.12),
    },
    floral: {
        stroke: '#c45d5a',
        body: scatterOrganic(18, ['flower', 'flower', 'leaf', 'butterfly'], 53, 82, 1.05, 1.5),
    },
    liquid: {
        stroke: '#2f868e',
        body: Array.from({length: 12}, (_, row) => sineWave(20 + row * 40, 11 + (row % 3) * 2, 3, row * 0.7)).join(''),
    },
    topographic: {
        stroke: '#3f7394',
        body: [
            wrap(86, 96, '<ellipse cx="0" cy="0" rx="54" ry="38"/><ellipse cx="0" cy="0" rx="36" ry="24"/><ellipse cx="0" cy="0" rx="18" ry="12"/>'),
            wrap(310, 78, '<ellipse cx="0" cy="0" rx="62" ry="44"/><ellipse cx="0" cy="0" rx="42" ry="28"/><ellipse cx="0" cy="0" rx="22" ry="14"/>'),
            wrap(168, 268, '<ellipse cx="0" cy="0" rx="70" ry="48"/><ellipse cx="0" cy="0" rx="46" ry="32"/><ellipse cx="0" cy="0" rx="24" ry="16"/>'),
            wrap(42, 360, '<ellipse cx="0" cy="0" rx="48" ry="34"/><ellipse cx="0" cy="0" rx="28" ry="18"/>'),
            wrap(390, 340, '<ellipse cx="0" cy="0" rx="52" ry="36"/><ellipse cx="0" cy="0" rx="32" ry="20"/>'),
            sineWave(188, 14, 2, 0.4),
            sineWave(214, 14, 2, 0.4 + Math.PI),
        ].join(''),
    },
    bricks: {
        stroke: '#b07842',
        body: Array.from({length: 16}, (_, row) => {
            const y = row * 30;
            const offset = row % 2 === 0 ? 0 : 30;
            return Array.from({length: 10}, (_, col) => {
                const x = col * 60 + offset - 30;
                return `<rect x="${x}" y="${y}" width="56" height="26" rx="2"/>`;
            }).join('');
        }).join(''),
    },
    glamorous: {
        stroke: '#b08438',
        body: scatterOrganic(20, ['spark', 'spark', 'star', 'star'], 67, 72, 0.9, 1.35),
    },
    skulls: {
        stroke: '#6f5c9e',
        body: scatterOrganic(16, ['skull'], 79, 88, 0.95, 1.28),
    },
};

function svg(stroke, body) {
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}" fill="none">
  <defs>
    <filter id="soft" x="-12%" y="-12%" width="124%" height="124%">
      <feGaussianBlur stdDeviation="0.68"/>
    </filter>
  </defs>
  <g fill="none" stroke="${stroke}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.5" filter="url(#soft)">${body}</g>
</svg>
`;
}

for (const [name, theme] of Object.entries(themes)) {
    writeFileSync(join(root, `${name}.svg`), svg(theme.stroke, theme.body));
}

console.log(`wrote ${Object.keys(themes).length} wallpapers`);
