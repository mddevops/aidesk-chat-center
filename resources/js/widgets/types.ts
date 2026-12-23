/** A checkbox under the contact form; the text may contain links written as [words](https://address) or [words](standard). */
export type ConsentItem = {id: string; required: boolean; text: string};
export type Condition = {type: string; op: string; value: string | number | null};
export type Rule = {id: string; name: string; enabled: boolean; match: 'all' | 'any'; conditions: Condition[]; action: {type: 'invite_message' | 'offline_invite' | 'hide_label' | 'system_message'; title: string; text: string}};
export type Position = 'bottom_left' | 'bottom_center' | 'bottom_right' | 'side_bottom_right' | 'side_center_right' | 'side_bottom_left' | 'side_center_left';
export type Offset = 'default' | 'small' | 'large';
export type HoverEffect = 'none' | 'dialog' | 'shadow' | 'scale' | 'fade';
export type IdleEffect = 'none' | 'waves' | 'pulse' | 'scale' | 'wobble' | 'shake' | 'jelly' | 'spin' | 'bounce';
export type RectIdleEffect = 'none' | 'scale' | 'pulse' | 'shake';
export type DialogEffect = 'none' | 'fade' | 'slide_up' | 'slide_down' | 'slide_side' | 'zoom' | 'bounce';
export type DesktopAnimation = {hover: HoverEffect; idle: IdleEffect; rect_idle: RectIdleEffect; interval_seconds: number; dialog_animation: DialogEffect; dialog_ms: number};
export type MobileAnimation = {idle: IdleEffect; interval_seconds: number; dialog_animation: DialogEffect; dialog_ms: number};
export type FormField = {key: 'name' | 'phone' | 'email'; label: string; enabled: boolean; required: boolean};

/** Channel settings. The editor receives every group; visitors only get the public subset (no notifications/operators). */
export type WidgetConfig = {
    department_ids: number[];
    departments?: {id: number; name: string}[];
    name: string;
    options: {language?: 'ru'; sounds: boolean; hide_when_offline: boolean; deferred_load: boolean; track_visitors?: boolean; show_agent?: boolean; auto_close_hours?: number};
    rating: {enabled: boolean; scale: 2 | 3 | 5; logic: 'messages' | 'resolved'; after_messages: number; text_before: string; text_positive: string; text_negative: string};
    operators?: {user_ids: number[]};
    buttons: {enabled: boolean; items: string[]};
    notifications?: {log_emails: string[]; offline_emails: string[]; timezone: string; send_logs: boolean; min_online: number; offline_plain: boolean};
    design: {
        desktop: {shape: 'rect' | 'round'; position: Position; round_offset: Offset; animation?: DesktopAnimation};
        mobile: {shape: 'rect' | 'round'; position: 'left' | 'right'; round_offset: Offset; use_desktop_color: boolean; color: string; animation?: MobileAnimation};
        font: {family: string; size: number; weight: 'normal' | 'bold' | 'italic' | 'bold_italic'; theme: 'auto' | 'light' | 'dark'};
        color: {mode: 'solid' | 'gradient'; from: string; to: string};
        client_message: string;
        pattern: string;
        icon: string;
        texts: {online_title: string; offline_title: string; offline_message: string; header_title: string; header_subtitle: string; agent_title?: string; greeting: string; car_hello?: string};
    };
    auto_actions: {rules: Rule[]};
    contact_form: {when: 'never' | 'before' | 'during'; fields: FormField[]};
    consents: {enabled: boolean; items: ConsentItem[]; personal: {company: string; address: string}};
    captcha: {enabled: boolean; site_key: string; threshold?: number; secret_set?: boolean; secret_key?: string};
    online?: boolean;
    /** The consultant shown in the window header while operators are online: first name and photo only. */
    agent?: {name: string; avatar_url: string | null} | null;
    consent_url?: string;
};
