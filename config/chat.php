<?php

return [
    'visitor_session_days' => 30,
    // Technical version marker; the production legal consent text must be agreed separately.
    'consent_version' => 'contact-v1',
    'max_upload_kb' => 10240,
    // Visitor-side rate limits (per minute unless stated). Per-session limits stop one browser, per-IP limits stop
    // a script that opens many sessions. Tuned for a dealership site; tests lower them.
    'limits' => [
        'sessions_per_minute' => 20,
        'sessions_per_hour' => 120,
        'messages_per_minute' => 30,
        'messages_per_day' => 500,
        'messages_per_ip_minute' => 120,
        'messages_per_ip_hour' => 1000,
        'uploads_per_minute' => 5,
        'uploads_per_ip_minute' => 20,
        'reads_per_minute' => 240,
        'reads_per_ip_minute' => 1200,
        'receipts_per_minute' => 120,
        'downloads_per_minute' => 60,
    ],
    // Visitors section: a visitor is online if its page pinged within this many seconds; a new visit starts after the gap.
    'visitor_online_seconds' => 90,
    'visit_gap_minutes' => 30,
    'visitor_retention_days' => 90,
    // MaxMind-format city database (DB-IP Lite, CC BY 4.0). Missing file simply disables geography.
    'geoip_path' => env('GEOIP_DATABASE_PATH') ?: storage_path('app/geoip/dbip-city-lite.mmdb'),
];
