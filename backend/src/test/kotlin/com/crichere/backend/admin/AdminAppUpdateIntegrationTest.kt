package com.crichere.backend.admin

import com.crichere.backend.appupdate.AppUpdateSettingsService
import com.crichere.backend.common.AbstractWebIntegrationTest
import com.nimbusds.jose.JWSAlgorithm
import com.nimbusds.jose.JWSHeader
import com.nimbusds.jose.crypto.RSASSASigner
import com.nimbusds.jwt.JWTClaimsSet
import com.nimbusds.jwt.SignedJWT
import jakarta.servlet.http.Cookie
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.context.annotation.Import
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.test.web.servlet.ResultActions
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import tools.jackson.databind.ObjectMapper
import java.util.Date
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** Setting minimum app versions from the admin site (docs/PHASE23.md "Admin setting"). */
@Import(TestGoogleJwksConfiguration::class)
class AdminAppUpdateIntegrationTest : AbstractWebIntegrationTest() {

    @Autowired private lateinit var jdbc: JdbcTemplate
    @Autowired private lateinit var objectMapper: ObjectMapper
    @Autowired private lateinit var signInLimiter: AdminSignInRateLimiter
    @Autowired private lateinit var settings: AppUpdateSettingsService

    private lateinit var admin: Cookie

    @BeforeEach
    fun signInAdmin() {
        resetSettings()
        signInLimiter.reset()
        admin = adminCookie()
    }

    @AfterEach
    fun resetSettings() {
        jdbc.update("update app_update_settings set min_version = null, update_url = ?, updated_at = null, updated_by = null where platform = 'ANDROID'", PLAY_URL)
        jdbc.update("update app_update_settings set min_version = null, update_url = null, updated_at = null, updated_by = null where platform = 'IOS'")
        settings.reload()
    }

    @Test
    fun `needs an admin session and the admin-site guard`() {
        mockMvc.perform(get(PATH)).andExpect(status().isUnauthorized)
        mockMvc.perform(
            put("$PATH/android").header("Origin", ORIGIN).header(ADMIN_HEADER, "1").contentType(MediaType.APPLICATION_JSON).content("""{"minVersion":"9.0.0","updateUrl":"$PLAY_URL","note":"x"}"""),
        ).andExpect(status().isUnauthorized)
        mockMvc.perform(
            put("$PATH/android").cookie(admin).contentType(MediaType.APPLICATION_JSON)
                .content("""{"minVersion":"9.0.0","updateUrl":"$PLAY_URL","note":"x"}"""),
        ).andExpect(status().isForbidden)
        assertEquals(null, settings.current().android.minVersion)
    }

    @Test
    fun `starts with the Play Store link and no minimums`() {
        mockMvc.perform(get(PATH).cookie(admin))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.android.minVersion").doesNotExist())
            .andExpect(jsonPath("$.android.updateUrl").value(PLAY_URL))
            .andExpect(jsonPath("$.ios.updateUrl").doesNotExist())
    }

    @Test
    fun `a saved minimum blocks older builds at once, clearing it unblocks them`() {
        appRequest("android", "1.0.0").andExpect(status().isUnauthorized)

        save("android", "1.1.0", PLAY_URL, "Bid steps need 1.1.0")
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.android.minVersion").value("1.1.0"))
            .andExpect(jsonPath("$.android.updatedBy").value(ADMIN_EMAIL))

        appRequest("android", "1.0.0")
            .andExpect(status().isUpgradeRequired)
            .andExpect(jsonPath("$.code").value("APP_UPDATE_REQUIRED"))
            .andExpect(jsonPath("$.minVersion").value("1.1.0"))
            .andExpect(jsonPath("$.updateUrl").value(PLAY_URL))
        appRequest("android", "1.1.0").andExpect(status().isUnauthorized)
        appRequest("ios", "1.0.0").andExpect(status().isUnauthorized)

        save("android", "", PLAY_URL, "Rolled back").andExpect(status().isOk)
        appRequest("android", "1.0.0").andExpect(status().isUnauthorized)

        val notes = jdbc.queryForList(
            "select note from moderation_actions where action = 'SET_APP_MIN_VERSION' and admin_email = ? order by created_at",
            String::class.java,
            ADMIN_EMAIL,
        ).takeLast(2)
        assertEquals("Android: minimum none -> 1.1.0; link unchanged. Bid steps need 1.1.0", notes[0])
        assertEquals("Android: minimum 1.1.0 -> none; link unchanged. Rolled back", notes[1])
    }

    @Test
    fun `refuses bad versions, links off the stores, a minimum with no link, and no change`() {
        expectRefused(save("android", "1.x", PLAY_URL), "BAD_VERSION")
        expectRefused(save("android", "1.2.3.4", PLAY_URL), "BAD_VERSION")
        expectRefused(save("android", "1.1.0", "http://play.google.com/store/apps/details?id=com.crichere.app"), "BAD_UPDATE_URL")
        expectRefused(save("android", "1.1.0", "https://evil.example.com/crichere.apk"), "BAD_UPDATE_URL")
        expectRefused(save("android", "1.1.0", "https://play.google.com.evil.example.com/x"), "BAD_UPDATE_URL")
        expectRefused(save("android", "1.1.0", "https://user@play.google.com/x"), "BAD_UPDATE_URL")
        expectRefused(save("android", "1.1.0", "https://play.google.com:8443/x"), "BAD_UPDATE_URL")
        expectRefused(save("ios", "1.1.0", PLAY_URL), "BAD_UPDATE_URL")
        expectRefused(save("ios", "1.1.0", ""), "UPDATE_URL_REQUIRED")
        expectRefused(save("android", "", PLAY_URL), "NO_CHANGE")
        save("android", "1.1.0", PLAY_URL, "   ").andExpect(status().isBadRequest)
        save("windows", "1.1.0", PLAY_URL).andExpect(status().isNotFound)

        assertEquals(null, settings.current().android.minVersion)
        assertEquals(null, settings.current().ios.minVersion)
    }

    @Test
    fun `iOS takes an App Store or TestFlight link, then a minimum`() {
        save("ios", "", TESTFLIGHT_URL).andExpect(status().isOk).andExpect(jsonPath("$.ios.minVersion").doesNotExist())
        save("ios", "1.1", TESTFLIGHT_URL).andExpect(status().isOk)
        appRequest("ios", "1.0.9").andExpect(status().isUpgradeRequired).andExpect(jsonPath("$.updateUrl").value(TESTFLIGHT_URL))
        save("ios", "1.1", "https://apps.apple.com/app/id123").andExpect(status().isOk)
        assertTrue(settings.current().ios.updateUrl!!.startsWith("https://apps.apple.com"))
    }

    // ------------------------------------------------------------------ helpers

    private fun expectRefused(result: ResultActions, code: String) {
        result.andExpect(status().isBadRequest).andExpect(jsonPath("$.code").value(code))
    }

    private fun save(platform: String, minVersion: String, updateUrl: String, note: String = "test"): ResultActions =
        mockMvc.perform(
            put("$PATH/$platform").cookie(admin).header("Origin", ORIGIN).header(ADMIN_HEADER, "1")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(mapOf("minVersion" to minVersion, "updateUrl" to updateUrl, "note" to note))),
        )

    /** An app request with no token: 401 when it gets past the version check, 426 when it doesn't. */
    private fun appRequest(platform: String, version: String): ResultActions =
        mockMvc.perform(get("/api/v1/me").header("X-App-Platform", platform).header("X-App-Version", version))

    private fun adminCookie(): Cookie {
        val claims = JWTClaimsSet.Builder()
            .issuer("https://accounts.google.com").audience(CLIENT_ID).subject("1234567890")
            .claim("email", ADMIN_EMAIL).claim("email_verified", true)
            .issueTime(Date()).expirationTime(Date(System.currentTimeMillis() + 600_000))
            .build()
        val token = SignedJWT(JWSHeader.Builder(JWSAlgorithm.RS256).keyID(TestGoogleKeys.key.keyID).build(), claims)
            .apply { sign(RSASSASigner(TestGoogleKeys.key)) }.serialize()
        val setCookie = mockMvc.perform(
            post("/api/v1/admin/session").header("Origin", ORIGIN).header(ADMIN_HEADER, "1")
                .contentType(MediaType.APPLICATION_JSON).content("""{"credential":"$token"}"""),
        ).andExpect(status().isOk).andReturn().response.getHeader(HttpHeaders.SET_COOKIE)!!
        return Cookie(ADMIN_COOKIE, setCookie.substringAfter("$ADMIN_COOKIE=").substringBefore(";"))
    }

    private companion object {
        const val PATH = "/api/v1/admin/app-update"
        const val ORIGIN = "https://admin.test"
        const val CLIENT_ID = "test-admin-client.apps.googleusercontent.com"
        const val ADMIN_EMAIL = "admin@example.com"
        const val PLAY_URL = "https://play.google.com/store/apps/details?id=com.crichere.app"
        const val TESTFLIGHT_URL = "https://testflight.apple.com/join/abc123"
    }
}
