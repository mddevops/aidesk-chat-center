<?php

return [
    'visitor_session_days' => 30,
    // Technical version marker; the production legal consent text must be agreed separately.
    'consent_version' => 'contact-v1',
    'max_upload_kb' => 10240,
    // Visitors section: a visitor is online if its page pinged within this many seconds; a new visit starts after the gap.
    'visitor_online_seconds' => 90,
    'visit_gap_minutes' => 30,
    'visitor_retention_days' => 90,
    // MaxMind-format city database (DB-IP Lite, CC BY 4.0). Missing file simply disables geography.
    'geoip_path' => env('GEOIP_DATABASE_PATH') ?: storage_path('app/geoip/dbip-city-lite.mmdb'),
];
