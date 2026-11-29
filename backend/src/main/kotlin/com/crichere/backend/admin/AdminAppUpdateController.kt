package com.crichere.backend.admin

import com.crichere.backend.appupdate.AppPlatform
import com.crichere.backend.appupdate.AppUpdateRules
import com.crichere.backend.appupdate.AppUpdateSettingInvalidException
import com.crichere.backend.appupdate.AppUpdateSettingsService
import com.crichere.backend.common.ProblemDetails
import jakarta.servlet.http.HttpServletRequest
import jakarta.validation.Valid
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import org.springframework.http.HttpStatus
import org.springframework.http.ProblemDetail
import org.springframework.http.ResponseEntity
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.bind.annotation.RestControllerAdvice

/** Both values every time: blank [minVersion] turns the check off, blank [updateUrl] removes the link. */
data class AppUpdateSettingRequest(
    @field:Size(max = 50) val minVersion: String? = null,
    @field:Size(max = 1000) val updateUrl: String? = null,
    @field:NotBlank @field:Size(max = 1000) val note: String,
)

/** Minimum app versions and update links (docs/PHASE23.md "Admin setting"). Admin session only. */
@RestController
@RequestMapping("/api/v1/admin/app-update")
class AdminAppUpdateController(private val settings: AppUpdateSettingsService) {

    @GetMapping
    fun get(): AppUpdateRules = settings.current()

    @PutMapping("/{platform}")
    fun update(
        @PathVariable platform: String,
        @Valid @RequestBody body: AppUpdateSettingRequest,
        @AuthenticationPrincipal admin: AdminPrincipal,
    ): AppUpdateRules {
        val which = AppPlatform.fromHeader(platform) ?: throw AdminNotFoundException("Platform")
        return settings.update(which, body.minVersion, body.updateUrl, admin.email, body.note.trim())
    }
}

@RestControllerAdvice(basePackageClasses = [AdminAppUpdateController::class])
class AdminAppUpdateExceptionHandler {
    @ExceptionHandler(AppUpdateSettingInvalidException::class)
    fun invalid(e: AppUpdateSettingInvalidException, request: HttpServletRequest): ResponseEntity<ProblemDetail> =
        ResponseEntity.status(HttpStatus.BAD_REQUEST).body(
            ProblemDetails.of(HttpStatus.BAD_REQUEST, "app-update-setting-invalid", "Setting refused", e.code, e.detail, request.requestURI),
        )
}
