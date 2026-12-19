import {type Conversation} from './types';

const minute = 60_000;

/** Minutes the client has been waiting for an answer, or null when nobody is waiting. */
export function waitingMinutes(conversation: Pick<Conversation, 'status' | 'last_sender' | 'last_message_at'>, now: number): number | null {
    if (conversation.status === 'closed' || conversation.last_sender !== 'visitor' || !conversation.last_message_at) return null;
    return Math.max(0, Math.floor((now - new Date(conversation.last_message_at).getTime()) / minute));
}

export function formatWaiting(minutes: number): string {
    if (minutes < 1) return 'только что';
    if (minutes < 60) return `${minutes} мин`;
    if (minutes < 24 * 60) {const hours = Math.floor(minutes / 60), rest = minutes % 60; return rest ? `${hours} ч ${rest} мин` : `${hours} ч`;}
    return `${Math.floor(minutes / 1440)} д`;
}

/** Tone of the waiting timer: calm, attention, overdue. */
export function waitingTone(minutes: number): 'calm' | 'warn' | 'late' {
    return minutes >= 15 ? 'late' : minutes >= 5 ? 'warn' : 'calm';
}

const day = new Intl.DateTimeFormat('ru', {day: 'numeric', month: 'long'});
const dayWithYear = new Intl.DateTimeFormat('ru', {day: 'numeric', month: 'long', year: 'numeric'});

export const dayKey = (value: string) => {const d = new Date(value); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;};

export function dayLabel(value: string, now = new Date()): string {
    const date = new Date(value);
    const diff = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()) / 86_400_000);
    if (diff === 0) return 'Сегодня';
    if (diff === 1) return 'Вчера';
    return (date.getFullYear() === now.getFullYear() ? day : dayWithYear).format(date);
}

/** List time: clock today, "Вчера" yesterday, short date otherwise. */
export function listTime(value: string, now = new Date()): string {
    const label = dayLabel(value, now);
    if (label === 'Сегодня') return new Intl.DateTimeFormat('ru', {hour: '2-digit', minute: '2-digit'}).format(new Date(value));
    if (label === 'Вчера') return label;
    return new Intl.DateTimeFormat('ru', {day: '2-digit', month: '2-digit'}).format(new Date(value));
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;