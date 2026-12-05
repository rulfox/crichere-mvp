package com.crichere.backend.common

import jakarta.servlet.Filter
import jakarta.servlet.FilterChain
import jakarta.servlet.ServletRequest
import jakarta.servlet.ServletResponse
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletRequestWrapper
import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.boot.web.servlet.FilterRegistrationBean
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.core.Ordered
import java.security.MessageDigest

/**
 * The web app's server (crichere.com, Next.js, docs/WEB-W1.md) calls this API for the browser, so
 * every web request arrives from that one server. Without this, every per-IP limit (OTP send 20/hr,
 * verify 60/hr, session 20/hr) would be shared by all web users at once.
 *
 * Railway's edge X-Real-IP is only trusted from 100.64.0.0/10 (application.yml), which does not cover
 * calls over the private network. So the web server proves itself with a shared secret instead:
 * when `X-Crichere-Web-Key` equals `crichere.web-app.bff-secret`, the IP in `X-Crichere-Client-Ip`
 * becomes `remoteAddr` for the rest of the request. Wrong or missing key: both headers are ignored
 * and the socket / edge address stays, so a caller cannot pick its own rate-limit bucket.
 */
@ConfigurationProperties(prefix = "crichere.web-app")
data class WebAppProperties(
    /** Shared with the web server (`WEB_BFF_SECRET`). Blank turns the override off entirely. */
    val bffSecret: String = "",
)

class WebClientIpFilter(private val properties: WebAppProperties) : Filter {

    override fun doFilter(request: ServletRequest, response: ServletResponse, chain: FilterChain) {
        val http = request as? HttpServletRequest
        val clientIp = http?.let(::trustedClientIp)
        chain.doFilter(if (clientIp != null) ClientIpRequest(http, clientIp) else request, response)
    }

    private fun trustedClientIp(request: HttpServletRequest): String? {
        val secret = properties.bffSecret
        if (secret.isBlank()) return null
        val key = request.getHeader(KEY_HEADER) ?: return null
        if (!MessageDigest.isEqual(key.toByteArray(), secret.toByteArray())) return null
        return request.getHeader(IP_HEADER)?.trim()?.takeIf(::isIpLiteral)
    }

    private class ClientIpRequest(request: HttpServletRequest, private val ip: String) :
        HttpServletRequestWrapper(request) {
        override fun getRemoteAddr(): String = ip
        override fun getRemoteHost(): String = ip
    }

    companion object {
        const val KEY_HEADER = "X-Crichere-Web-Key"
        const val IP_HEADER = "X-Crichere-Client-Ip"

        private val IPV4 = Regex("""^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$""")
        private val IPV6 = Regex("""^[0-9A-Fa-f:.]{2,45}$""")

        /** Text check only: never resolves a name, so a header can't trigger a DNS lookup. */
        fun isIpLiteral(value: String): Boolean =
            IPV4.matches(value) || (value.contains(':') && IPV6.matches(value) && value.count { it == ':' } in 2..7)
    }
}

@Configuration
@EnableConfigurationProperties(WebAppProperties::class)
class WebClientIpConfiguration {

    /** Runs before Spring Security, so the rate-limit filters already see the client's address. */
    @Bean
    fun webClientIpFilter(properties: WebAppProperties): FilterRegistrationBean<WebClientIpFilter> =
        FilterRegistrationBean(WebClientIpFilter(properties)).apply {
            order = Ordered.HIGHEST_PRECEDENCE + 10
            addUrlPatterns("/api/*")
        }
}
