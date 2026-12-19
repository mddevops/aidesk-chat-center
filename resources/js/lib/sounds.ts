/**
 * Notification sounds synthesized with the Web Audio API: no audio files are bundled, so nothing to license.
 * Browsers only allow playback after the user interacted with the page; a blocked sound is silently skipped.
 */
export type SoundId = 'off' | 'default' | 'chime' | 'bell' | 'pop';

export const SOUND_OPTIONS: {value: SoundId; label: string}[] = [
    {value: 'default', label: 'По умолчанию'},
    {value: 'chime', label: 'Колокольчик'},
    {value: 'bell', label: 'Звонок'},
    {value: 'pop', label: 'Всплеск'},
    {value: 'off', label: 'Нет (беззвучно)'},
];

type Note = {f: number; at: number; length: number; type?: OscillatorType; gain?: number};
const PATTERNS: Record<Exclude<SoundId, 'off'>, Note[]> = {
    default: [{f: 880, at: 0, length: 0.14}, {f: 1175, at: 0.14, length: 0.2}],
    chime: [{f: 1047, at: 0, length: 0.25, type: 'triangle'}, {f: 1319, at: 0.12, length: 0.25, type: 'triangle'}, {f: 1568, at: 0.24, length: 0.4, type: 'triangle'}],
    bell: [{f: 660, at: 0, length: 0.5, type: 'square', gain: 0.05}, {f: 660, at: 0.28, length: 0.5, type: 'square', gain: 0.05}],
    pop: [{f: 420, at: 0, length: 0.08, gain: 0.16}, {f: 640, at: 0.07, length: 0.12, gain: 0.14}],
};

let context: AudioContext | null = null;

export function playSound(id: SoundId) {
    if (id === 'off' || typeof window === 'undefined') return;
    try {
        const Context = window.AudioContext ?? (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
        if (!Context) return;
        context ??= new Context();
        if (context.state === 'suspended') void context.resume();
        const start = context.currentTime + 0.01;
        for (const note of PATTERNS[id]) {
            const oscillator = context.createOscillator(), gain = context.createGain();
            oscillator.type = note.type ?? 'sine';
            oscillator.frequency.value = note.f;
            const peak = note.gain ?? 0.12;
            gain.gain.setValueAtTime(0.0001, start + note.at);
            gain.gain.exponentialRampToValueAtTime(peak, start + note.at + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + note.at + note.length);
            oscillator.connect(gain).connect(context.destination);
            oscillator.start(start + note.at);
            oscillator.stop(start + note.at + note.length + 0.05);
        }
    } catch { /* Audio is a nicety: never break the page. */ }
}