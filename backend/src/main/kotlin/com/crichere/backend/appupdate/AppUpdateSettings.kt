package com.crichere.backend.appupdate

import com.crichere.backend.admin.AdminAuditWriter
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Service
import org.springframework.transaction.support.TransactionTemplate
import java.net.URI
import java.sql.Timestamp
import java.time.Instant
import java.util.concurrent.atomic.AtomicReference

enum class AppPlatform(val label: String, private val allowedHosts: Set<String>) {
    ANDROID("Android", setOf("play.google.com")),
    IOS("iOS", setOf("apps.apple.com", "testflight.apple.com"));

    fun allowsHost(host: String): Boolean = host.lowercase() in allowedHosts

    companion object {
        /** The `X-App-Platform` header or an admin path segment: `android` / `ios`, any case. */
        fun fromHeader(value: String?): AppPlatform? = when (value?.trim()?.lowercase()) {
            "android" -> ANDROID
            "ios" -> IOS
            else -> null
        }
    }
}

/** One platform's setting. Empty [minVersion] = no build is blocked. */
data class AppUpdateRule(
    val minVersion: String?,
    val updateUrl: String?,
    val updatedAt: Instant?,
    val updatedBy: String?,
)

data class AppUpdateRules(val android: AppUpdateRule, val ios: AppUpdateRule) {
    fun of(platform: AppPlatform): AppUpdateRule = when (platform) {
        AppPlatform.ANDROID -> android
        AppPlatform.IOS -> ios
    }

    companion object {
        val NONE = AppUpdateRule(null, null, null, null).let { AppUpdateRules(it, it) }
    }
}

/** A refused change; [code] goes to the admin site, which shows [detail] next to the field. */
class AppUpdateSettingInvalidException(val code: String, val detail: String) : RuntimeException(code)

/**
 * Minimum app versions and update links (docs/PHASE23.md "Admin setting"). The table is read at startup,
 * after every save, and every minute (a break-glass SQL edit, or a save on another instance);
 * [AppUpdateFilter] only ever reads the copy in memory.
 */
@Service
class AppUpdateSettingsService(
    private val jdbc: JdbcTemplate,
    private val transactions: TransactionTemplate,
    private val audit: AdminAuditWriter,
) {
    private val rules = AtomicReference(AppUpdateRules.NONE)

    init {
        reload()
    }

    fun current(): AppUpdateRules = rules.get()

    @Scheduled(fixedDelayString = "PT1M", initialDelayString = "PT1M")
    fun reload() {
        val rows = jdbc.query("select platform, min_version, update_url, updated_at, updated_by from app_update_settings") { rs, _ ->
            AppPlatform.valueOf(rs.getString("platform")) to AppUpdateRule(
                minVersion = rs.getString("min_version"),
                updateUrl = rs.getString("update_url"),
                updatedAt = rs.getTimestamp("updated_at")?.toInstant(),
                updatedBy = rs.getString("updated_by"),
            )
        }.toMap()
        val none = AppUpdateRules.NONE.android
        rules.set(AppUpdateRules(rows[AppPlatform.ANDROID] ?: none, rows[AppPlatform.IOS] ?: none))
    }

    /**
     * Replaces one platform's minimum and link. The admin form always sends both; blank means none.
     * Audited with the old and new values and the admin's note.
     */
    fun update(platform: AppPlatform, minVersion: String?, updateUrl: String?, adminEmail: String, note: String): AppUpdateRules {
        val newMin = minVersion?.trim()?.takeIf { it.isNotEmpty() }
        val newUrl = updateUrl?.trim()?.takeIf { it.isNotEmpty() }
        if (newMin != null && (newMin.length > MAX_VERSION_LENGTH || AppVersion.parse(newMin) == null)) {
            throw AppUpdateSettingInvalidException("BAD_VERSION", "Use numbers like 1.2.0.")
        }
        if (newUrl != null && !isAllowedUrl(platform, newUrl)) {
            val detail = when (platform) {
                AppPlatform.ANDROID -> "Use a Play Store link (https://play.google.com/...)."
                AppPlatform.IOS -> "Use an App Store or TestFlight link."
            }
            throw AppUpdateSettingInvalidException("BAD_UPDATE_URL", detail)
        }
        if (newMin != null && newUrl == null) {
            throw AppUpdateSettingInvalidException("UPDATE_URL_REQUIRED", "Add an update link before setting a minimum.")
        }

        transactions.executeWithoutResult {
            val (oldMin, oldUrl) = jdbc.query(
                "select min_version, update_url from app_update_settings where platform = ? for update",
                { rs, _ -> rs.getString("min_version") to rs.getString("update_url") },
                platform.name,
            ).single()
            if (oldMin == newMin && oldUrl == newUrl) {
                throw AppUpdateSettingInvalidException("NO_CHANGE", "Nothing changed.")
            }
            jdbc.update(
                "update app_update_settings set min_version = ?, update_url = ?, updated_at = ?, updated_by = ? where platform = ?",
                newMin, newUrl, Timestamp.from(Instant.now()), adminEmail, platform.name,
            )
            val link = if (oldUrl == newUrl) "unchanged" else "${oldUrl ?: "none"} -> ${newUrl ?: "none"}"
            audit.record(
                action = AUDIT_ACTION,
                adminEmail = adminEmail,
                note = "${platform.label}: minimum ${oldMin ?: "none"} -> ${newMin ?: "none"}; link $link. $note",
            )
        }
        reload()
        return current()
    }

    private fun isAllowedUrl(platform: AppPlatform, url: String): Boolean {
        if (url.length > MAX_URL_LENGTH) return false
        val uri = runCatching { URI(url) }.getOrNull() ?: return false
        return uri.scheme.equals("https", ignoreCase = true) &&
            uri.rawUserInfo == null &&
            uri.port == -1 &&
            uri.host?.let(platform::allowsHost) == true
    }

    companion object {
        const val AUDIT_ACTION = "SET_APP_MIN_VERSION"
        private const val MAX_URL_LENGTH = 500
        private const val MAX_VERSION_LENGTH = 20
    }
}
