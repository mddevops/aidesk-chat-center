import type {CSSProperties} from 'react';

/** Personal chat wallpapers for the operator inbox. Gradients, pattern blend and bubble colors match Telegram Web Chat Wallpaper tiles. */
export type ChatWallpaper = {
    id: string;
    name: string;
    color: string;
    gradient: string;
    pattern: string;
    patternSize: number;
    patternOpacity: number;
    incoming: {background: string; color: string};
    outgoing: {background: string; color: string};
    chip: {background: string; color: string};
};

const tile = (file: string) => `url("/wallpapers/${file}?v=5")`;
const incoming = {background: '#ffffff', color: '#000000'};
const outgoing = {background: '#e3fee0', color: '#000000'};
const chip = {background: 'rgba(0,0,0,.22)', color: '#ffffff'};
const patternOpacity = 0.5;

export const CHAT_WALLPAPERS: ChatWallpaper[] = [
    {id: 'doodles', name: 'Каракули', color: '#88b58a', gradient: 'linear-gradient(135deg, rgb(219, 221, 187), rgb(107, 165, 135), rgb(213, 216, 141), rgb(136, 184, 132))', pattern: tile('doodles.svg'), patternSize: 196, patternOpacity, incoming, outgoing, chip},
    {id: 'clouds', name: 'Облака', color: '#88b58a', gradient: 'linear-gradient(135deg, rgb(219, 221, 187), rgb(107, 165, 135), rgb(213, 216, 141), rgb(136, 184, 132))', pattern: tile('clouds.svg'), patternSize: 196, patternOpacity, incoming, outgoing, chip},
    {id: 'leaves', name: 'Листья', color: '#c5acac', gradient: 'linear-gradient(135deg, rgb(64, 205, 222), rgb(172, 134, 237), rgb(233, 132, 216), rgb(239, 211, 89))', pattern: tile('leaves.svg'), patternSize: 196, patternOpacity, incoming, outgoing, chip},
    {id: 'ditsy', name: 'Цветочки', color: '#ecca7e', gradient: 'linear-gradient(135deg, rgb(234, 163, 110), rgb(240, 228, 134), rgb(242, 158, 191), rgb(232, 192, 110))', pattern: tile('ditsy.svg'), patternSize: 196, patternOpacity, incoming, outgoing, chip},
    {id: 'floral', name: 'Букет', color: '#b6cdfb', gradient: 'linear-gradient(135deg, rgb(218, 234, 203), rgb(162, 180, 255), rgb(236, 203, 255), rgb(185, 226, 255))', pattern: tile('floral.svg'), patternSize: 196, patternOpacity, incoming, outgoing, chip},
    {id: 'liquid', name: 'Мрамор', color: '#ddcb78', gradient: 'linear-gradient(135deg, rgb(127, 194, 137), rgb(228, 213, 115), rgb(175, 214, 119), rgb(240, 192, 122))', pattern: tile('liquid.svg'), patternSize: 196, patternOpacity, incoming, outgoing, chip},
    {id: 'topographic', name: 'Рельеф', color: '#c1a5d0', gradient: 'linear-gradient(135deg, rgb(178, 177, 238), rgb(212, 167, 201), rgb(108, 140, 212))', pattern: tile('topographic.svg'), patternSize: 196, patternOpacity, incoming, outgoing, chip},
    {id: 'bricks', name: 'Кирпич', color: '#ebb66f', gradient: 'linear-gradient(135deg, rgb(164, 100, 244), rgb(237, 172, 76), rgb(233, 108, 175), rgb(247, 221, 109))', pattern: tile('bricks.svg'), patternSize: 196, patternOpacity, incoming, outgoing, chip},
    {id: 'glamorous', name: 'Гламур', color: '#8ed8b1', gradient: 'linear-gradient(135deg, rgb(220, 235, 146), rgb(143, 225, 214), rgb(103, 163, 242), rgb(133, 214, 133))', pattern: tile('glamorous.svg'), patternSize: 90, patternOpacity, incoming, outgoing, chip},
    {id: 'skulls', name: 'Черепа', color: '#9e67c3', gradient: 'linear-gradient(135deg, rgb(254, 196, 150), rgb(221, 108, 185), rgb(150, 47, 191), rgb(79, 91, 213))', pattern: tile('skulls.svg'), patternSize: 90, patternOpacity, incoming, outgoing, chip},
];

export function chatWallpaper(id: string | undefined): ChatWallpaper {
    return CHAT_WALLPAPERS.find(item => item.id === id) ?? CHAT_WALLPAPERS[0];
}

export function wallpaperBaseStyle(wallpaper: ChatWallpaper): CSSProperties {
    return {
        backgroundColor: wallpaper.color,
        backgroundImage: wallpaper.gradient,
        backgroundSize: 'cover',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'center',
    };
}

export function wallpaperPatternStyle(wallpaper: ChatWallpaper, patternSize = wallpaper.patternSize): CSSProperties {
    return {
        backgroundImage: wallpaper.pattern,
        backgroundSize: `${patternSize}px ${patternSize}px`,
        backgroundRepeat: 'repeat',
        backgroundPosition: '0 0',
        mixBlendMode: 'soft-light',
        opacity: wallpaper.patternOpacity,
    };
}

export function wallpaperStyle(wallpaper: ChatWallpaper, patternSize = wallpaper.patternSize): CSSProperties {
    return {
        ...wallpaperBaseStyle(wallpaper),
        backgroundImage: `${wallpaper.pattern}, ${wallpaper.gradient}`,
        backgroundSize: `${patternSize}px ${patternSize}px, cover`,
        backgroundRepeat: 'repeat, no-repeat',
        backgroundPosition: '0 0, center',
    };
}
