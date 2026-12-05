package com.crichere.backend.common

import jakarta.servlet.ServletRequest
import org.junit.jupiter.api.Test
import org.springframework.mock.web.MockFilterChain
import org.springframework.mock.web.MockHttpServletRequest
import org.springframework.mock.web.MockHttpServletResponse
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class WebClientIpFilterTest {

    private val secret = "test-web-secret"

    private fun remoteAddrSeen(properties: WebAppProperties, configure: MockHttpServletRequest.() -> Unit): String {
        val request = MockHttpServletRequest("POST", "/api/v1/auth/otp/send").apply {
            remoteAddr = "10.0.0.5"
            configure()
        }
        var seen: ServletRequest? = null
        val chain = object : MockFilterChain() {
            override fun doFilter(request: ServletRequest, response: jakarta.servlet.ServletResponse) {
                seen = request
            }
        }
        WebClientIpFilter(properties).doFilter(request, MockHttpServletResponse(), chain)
        return seen!!.remoteAddr
    }

    @Test
    fun `right key - client ip becomes remoteAddr`() {
        val ip = remoteAddrSeen(WebAppProperties(secret)) {
            addHeader(WebClientIpFilter.KEY_HEADER, secret)
            addHeader(WebClientIpFilter.IP_HEADER, "49.37.12.8")
        }
        assertEquals("49.37.12.8", ip)
    }

    @Test
    fun `ipv6 client ip is accepted`() {
        val ip = remoteAddrSeen(WebAppProperties(secret)) {
            addHeader(WebClientIpFilter.KEY_HEADER, secret)
            addHeader(WebClientIpFilter.IP_HEADER, "2401:4900:1c2a::17")
        }
        assertEquals("2401:4900:1c2a::17", ip)
    }

    @Test
    fun `wrong key - headers ignored`() {
        val ip = remoteAddrSeen(WebAppProperties(secret)) {
            addHeader(WebClientIpFilter.KEY_HEADER, "guess")
            addHeader(WebClientIpFilter.IP_HEADER, "1.2.3.4")
        }
        assertEquals("10.0.0.5", ip)
    }

    @Test
    fun `missing key - headers ignored`() {
        val ip = remoteAddrSeen(WebAppProperties(secret)) { addHeader(WebClientIpFilter.IP_HEADER, "1.2.3.4") }
        assertEquals("10.0.0.5", ip)
    }

    @Test
    fun `blank secret turns the override off even when the header is blank too`() {
        val ip = remoteAddrSeen(WebAppProperties("")) {
            addHeader(WebClientIpFilter.KEY_HEADER, "")
            addHeader(WebClientIpFilter.IP_HEADER, "1.2.3.4")
        }
        assertEquals("10.0.0.5", ip)
    }

    @Test
    fun `right key but a host name instead of an ip - ignored`() {
        val ip = remoteAddrSeen(WebAppProperties(secret)) {
            addHeader(WebClientIpFilter.KEY_HEADER, secret)
            addHeader(WebClientIpFilter.IP_HEADER, "evil.example.com")
        }
        assertEquals("10.0.0.5", ip)
    }

    @Test
    fun `ip literal check`() {
        assertTrue(WebClientIpFilter.isIpLiteral("127.0.0.1"))
        assertTrue(WebClientIpFilter.isIpLiteral("::1"))
        assertTrue(WebClientIpFilter.isIpLiteral("fd12:3456::1"))
        assertFalse(WebClientIpFilter.isIpLiteral("256.1.1.1"))
        assertFalse(WebClientIpFilter.isIpLiteral("beef"))
        assertFalse(WebClientIpFilter.isIpLiteral("1.2.3.4, 5.6.7.8"))
        assertFalse(WebClientIpFilter.isIpLiteral(""))
    }
}
