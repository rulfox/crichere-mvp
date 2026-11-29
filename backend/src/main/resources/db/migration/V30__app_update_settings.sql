-- Minimum app versions and update links, set from the admin site (docs/PHASE23.md "Admin setting").
-- Replaces the MIN_ANDROID_VERSION / MIN_IOS_VERSION / ANDROID_UPDATE_URL / IOS_UPDATE_URL variables.
-- The backend keeps a copy in memory; requests never read this table.
CREATE TABLE app_update_settings (
    platform    VARCHAR(10) PRIMARY KEY CHECK (platform IN ('ANDROID', 'IOS')),
    -- Empty = no minimum, no build is blocked.
    min_version VARCHAR(20),
    -- Where the app's Update button goes. Required before a minimum can be set.
    update_url  VARCHAR(500),
    updated_at  TIMESTAMPTZ,
    -- Admin email of the last change; null until first changed.
    updated_by  VARCHAR(320)
);

INSERT INTO app_update_settings (platform, update_url)
VALUES ('ANDROID', 'https://play.google.com/store/apps/details?id=com.crichere.app'),
       ('IOS', NULL);
