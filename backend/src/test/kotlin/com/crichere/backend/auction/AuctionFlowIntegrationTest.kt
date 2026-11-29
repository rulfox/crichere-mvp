package com.crichere.backend.auction

import com.crichere.backend.auth.VerifiedFirebaseToken
import com.crichere.backend.common.AbstractWebIntegrationTest
import com.crichere.backend.league.LeagueRepository
import io.mockk.every
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MvcResult
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import tools.jackson.databind.ObjectMapper
import java.util.UUID
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import kotlin.test.assertEquals

/** The live auction engine over real HTTP -- see `LeagueFlowIntegrationTest`'s class doc for the shared testing posture. */
class AuctionFlowIntegrationTest : AbstractWebIntegrationTest {

    constructor() : super()

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var leagueRepository: LeagueRepository

    private lateinit var organizerToken: String

    @org.springframework.beans.factory.annotation.Autowired
    private lateinit var jdbcTemplate: org.springframework.jdbc.core.JdbcTemplate

    @BeforeEach
    fun signIn() {
        organizerToken = signInNewUser()
    }

    private fun signInNewUser(): String {
        val phone = uniquePhone()
        every { firebaseTokenVerifier.verify(any()) } returns VerifiedFirebaseToken(uid = "fb-$phone", phoneNumber = phone)
        val session = postJson("/api/v1/auth/session", mapOf("idToken" to "a-valid-firebase-id-token", "termsAccepted" to true))
            .andExpect(status().isOk)
            .andReturn()
            .body()
        return session["accessToken"] as String
    }

    private fun createGround(token: String): String =
        authedPost(
            token,
            "/api/v1/grounds",
            mapOf("name" to "Test Ground", "state" to "Karnataka", "district" to "Bengaluru Urban", "latitude" to 12.97, "longitude" to 77.59),
        ).andExpect(status().isOk).andReturn().body()["id"] as String

    private fun createLeague(token: String): String {
        val body = mapOf(
            "name" to "Weekend Box Cricket League",
            "state" to "Karnataka",
            "district" to "Bengaluru Urban",
            "groundId" to createGround(token),
            "startsOn" to "2026-10-12",
        )
        return authedPost(token, "/api/v1/leagues", body).andExpect(status().isOk).andReturn().body()["id"] as String
    }

    private fun configureAuction(token: String, leagueId: String, squadMax: Int = 5) {
        val body = mapOf("basePrice" to 100, "purse" to 1000, "squadMin" to 1, "squadMax" to squadMax, "bidIncrement" to 50)
        authedPut(token, "/api/v1/leagues/$leagueId/auction-settings", body).andExpect(status().isOk)
    }

    private fun joinAsPlayer(token: String, leagueId: String) {
        authedPost(token, "/api/v1/leagues/$leagueId/players", mapOf("paymentScreenshotUrl" to null)).andExpect(status().isOk)
    }

    private fun claimFranchise(token: String, leagueId: String, name: String = "Chennai Kings"): String =
        authedPost(token, "/api/v1/leagues/$leagueId/franchises", mapOf("name" to name, "paymentScreenshotUrl" to null))
            .andExpect(status().isOk)
            .andReturn()
            .body()["id"] as String

    @Test
    fun `full happy path -- start, bid, sell every player, auction auto-completes, results reflect it`() {
        val leagueId = createLeague(organizerToken)
        configureAuction(organizerToken, leagueId, squadMax = 2)
        val player1 = signInNewUser()
        val player2 = signInNewUser()
        joinAsPlayer(player1, leagueId)
        joinAsPlayer(player2, leagueId)
        val ownerToken = signInNewUser()
        val franchiseId = claimFranchise(ownerToken, leagueId)

        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/start")
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.auctionStatus").value("IN_PROGRESS"))

        // Player 1
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/next-player").andExpect(status().isOk)
        authedPost(ownerToken, "/api/v1/leagues/$leagueId/auction/bids", mapOf("franchiseId" to franchiseId, "amount" to 100))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.currentBidAmount").value(100))
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/sold")
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.auctionStatus").value("IN_PROGRESS"))

        // Player 2 -- last one, auction auto-completes on sale
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/next-player").andExpect(status().isOk)
        authedPost(ownerToken, "/api/v1/leagues/$leagueId/auction/bids", mapOf("franchiseId" to franchiseId, "amount" to 100))
            .andExpect(status().isOk)
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/sold")
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.auctionStatus").value("COMPLETED"))

        mockMvc.perform(get("/api/v1/leagues/$leagueId/auction/results"))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.franchises[0].playersWon.length()").value(2))
            .andExpect(jsonPath("$.franchises[0].purseSpent").value(200))
            .andExpect(jsonPath("$.franchises[0].purseRemaining").value(800))
            .andExpect(jsonPath("$.franchises[0].belowSquadMin").value(false))

        // Completion time for the admin history (docs/PHASE20.md Step 7); an undo reopening the auction clears it.
        val completedAt = "select auction_completed_at from leagues where id = ?::uuid"
        kotlin.test.assertNotNull(jdbcTemplate.queryForObject(completedAt, java.sql.Timestamp::class.java, leagueId))
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/undo").andExpect(status().isOk)
            .andExpect(jsonPath("$.auctionStatus").value("IN_PROGRESS"))
        kotlin.test.assertNull(jdbcTemplate.queryForObject(completedAt, java.sql.Timestamp::class.java, leagueId))
    }

    @Test
    fun `unsold requeues the player instead of ending the auction`() {
        val leagueId = createLeague(organizerToken)
        configureAuction(organizerToken, leagueId, squadMax = 1)
        val player1 = signInNewUser()
        joinAsPlayer(player1, leagueId)
        val ownerToken = signInNewUser()
        val franchiseId = claimFranchise(ownerToken, leagueId)
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/start").andExpect(status().isOk)

        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/next-player").andExpect(status().isOk)
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/unsold")
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.currentPlayerId").doesNotExist())

        // The player is back in the pool -- next-player opens it again rather than the auction being over.
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/next-player")
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.currentPlayerId").exists())

        authedPost(ownerToken, "/api/v1/leagues/$leagueId/auction/bids", mapOf("franchiseId" to franchiseId, "amount" to 100))
            .andExpect(status().isOk)
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/undo")
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.currentBidAmount").doesNotExist())
    }

    @Test
    fun `every opened player is a new lot, including an unsold player coming back round`() {
        val leagueId = createLeague(organizerToken)
        configureAuction(organizerToken, leagueId, squadMax = 1)
        joinAsPlayer(signInNewUser(), leagueId)
        claimFranchise(signInNewUser(), leagueId)
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/start")
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.currentLotNumber").doesNotExist())
            .andExpect(jsonPath("$.playersPending").value(1))

        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/next-player")
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.currentLotNumber").value(1))
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/unsold").andExpect(status().isOk)
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/next-player")
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.currentLotNumber").value(2))
    }

    @Test
    fun `live-now is public and picks the in-progress auction with the most recent bid`() {
        mockMvc.perform(get("/api/v1/auctions/live-now"))
            .andExpect { result -> assert(result.response.status in setOf(200, 204)) { "expected 200/204, got ${result.response.status}" } }

        val quietLeague = createLeague(organizerToken)
        configureAuction(organizerToken, quietLeague, squadMax = 1)
        joinAsPlayer(signInNewUser(), quietLeague)
        claimFranchise(signInNewUser(), quietLeague)
        authedPostNoBody(organizerToken, "/api/v1/leagues/$quietLeague/auction/start").andExpect(status().isOk)

        val busyLeague = createLeague(organizerToken)
        configureAuction(organizerToken, busyLeague, squadMax = 1)
        joinAsPlayer(signInNewUser(), busyLeague)
        val ownerToken = signInNewUser()
        val franchiseId = claimFranchise(ownerToken, busyLeague)
        authedPostNoBody(organizerToken, "/api/v1/leagues/$busyLeague/auction/start").andExpect(status().isOk)
        authedPostNoBody(organizerToken, "/api/v1/leagues/$busyLeague/auction/next-player").andExpect(status().isOk)
        authedPost(ownerToken, "/api/v1/leagues/$busyLeague/auction/bids", mapOf("franchiseId" to franchiseId, "amount" to 100))
            .andExpect(status().isOk)

        // The repository query itself, not the endpoint -- the service memoizes for 15s, so an
        // earlier test's answer could still be cached in this shared Spring context.
        assertEquals(UUID.fromString(busyLeague), leagueRepository.findLiveNow()?.id)
    }

    @Test
    fun `the bid ticker reflects recent bids newest-first, drops a reversed bid, and empties once the next player opens`() {
        val leagueId = createLeague(organizerToken)
        configureAuction(organizerToken, leagueId, squadMax = 1)
        val player1 = signInNewUser()
        val player2 = signInNewUser()
        joinAsPlayer(player1, leagueId)
        joinAsPlayer(player2, leagueId)
        val ownerToken = signInNewUser()
        val franchiseId = claimFranchise(ownerToken, leagueId)
        val owner2Token = signInNewUser()
        val franchise2Id = claimFranchise(owner2Token, leagueId, "Bengaluru Blasters")
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/start").andExpect(status().isOk)
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/next-player").andExpect(status().isOk)

        authedPost(ownerToken, "/api/v1/leagues/$leagueId/auction/bids", mapOf("franchiseId" to franchiseId, "amount" to 100))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.recentBids.length()").value(1))
            .andExpect(jsonPath("$.recentBids[0].amount").value(100))
            .andExpect(jsonPath("$.recentBids[0].franchiseName").value("Chennai Kings"))

        // A franchise cannot outbid itself, so the raise comes from the other franchise.
        authedPost(owner2Token, "/api/v1/leagues/$leagueId/auction/bids", mapOf("franchiseId" to franchise2Id, "amount" to 150))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.recentBids.length()").value(2))
            .andExpect(jsonPath("$.recentBids[0].amount").value(150))
            .andExpect(jsonPath("$.recentBids[1].amount").value(100))

        // Undo drops the reversed 150 bid from the ticker, falling back to the 100 bid.
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/undo")
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.recentBids.length()").value(1))
            .andExpect(jsonPath("$.recentBids[0].amount").value(100))

        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/sold").andExpect(status().isOk)

        // A fresh player opens with no bids yet -- the ticker is scoped to the current player only.
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/next-player")
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.recentBids.length()").value(0))
    }

    @Test
    fun `only the organizer can drive the auction, and only the franchise's own owner can bid`() {
        val leagueId = createLeague(organizerToken)
        configureAuction(organizerToken, leagueId, squadMax = 1)
        val player1 = signInNewUser()
        joinAsPlayer(player1, leagueId)
        val ownerToken = signInNewUser()
        val franchiseId = claimFranchise(ownerToken, leagueId)
        val stranger = signInNewUser()

        authedPostNoBody(stranger, "/api/v1/leagues/$leagueId/auction/start").andExpect(status().isForbidden)
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/start").andExpect(status().isOk)
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/next-player").andExpect(status().isOk)

        authedPost(stranger, "/api/v1/leagues/$leagueId/auction/bids", mapOf("franchiseId" to franchiseId, "amount" to 100))
            .andExpect(status().isForbidden)
        authedPost(ownerToken, "/api/v1/leagues/$leagueId/auction/bids", mapOf("franchiseId" to franchiseId, "amount" to 100))
            .andExpect(status().isOk)
    }

    @Test
    fun `starting is rejected when squad max would require more players than are in the pool`() {
        val leagueId = createLeague(organizerToken)
        configureAuction(organizerToken, leagueId, squadMax = 5)
        val player1 = signInNewUser()
        joinAsPlayer(player1, leagueId)
        val ownerToken = signInNewUser()
        claimFranchise(ownerToken, leagueId)

        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/start")
            .andExpect(status().isConflict)
            .andExpect(jsonPath("$.code").value("AUCTION_NOT_READY"))
    }

    @Test
    fun `settings, joining, claiming, roster removal, and completion all reject once the auction has started`() {
        val leagueId = createLeague(organizerToken)
        configureAuction(organizerToken, leagueId, squadMax = 1)
        val player1 = signInNewUser()
        joinAsPlayer(player1, leagueId)
        val ownerToken = signInNewUser()
        claimFranchise(ownerToken, leagueId)
        val latecomer = signInNewUser()

        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/start").andExpect(status().isOk)

        authedPut(organizerToken, "/api/v1/leagues/$leagueId/auction-settings", mapOf("basePrice" to 200, "purse" to 1000, "squadMin" to 1, "squadMax" to 2, "bidIncrement" to 50))
            .andExpect(status().isConflict)
            .andExpect(jsonPath("$.code").value("AUCTION_ALREADY_STARTED"))

        authedPost(latecomer, "/api/v1/leagues/$leagueId/players", mapOf("paymentScreenshotUrl" to null))
            .andExpect(status().isConflict)
            .andExpect(jsonPath("$.code").value("AUCTION_ALREADY_STARTED"))

        authedPost(latecomer, "/api/v1/leagues/$leagueId/franchises", mapOf("name" to "Late Franchise", "paymentScreenshotUrl" to null))
            .andExpect(status().isConflict)
            .andExpect(jsonPath("$.code").value("AUCTION_ALREADY_STARTED"))

        mockMvc.perform(
            put("/api/v1/leagues/$leagueId")
                .header(HttpHeaders.AUTHORIZATION, "Bearer $organizerToken")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"),
        )

        authedPatchNoBody(organizerToken, "/api/v1/leagues/$leagueId/complete")
            .andExpect(status().isConflict)
            .andExpect(jsonPath("$.code").value("AUCTION_IN_PROGRESS"))

        // The league page reads this to disable Mark completed while the auction runs (design update #5, E14).
        mockMvc.perform(get("/api/v1/leagues/$leagueId"))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.auctionStatus").value("IN_PROGRESS"))
    }

    @Test
    fun `a franchise that already leads cannot raise its own bid`() {
        val leagueId = createLeague(organizerToken)
        configureAuction(organizerToken, leagueId, squadMax = 1)
        joinAsPlayer(signInNewUser(), leagueId)
        val ownerToken = signInNewUser()
        val franchiseId = claimFranchise(ownerToken, leagueId)
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/start").andExpect(status().isOk)
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/next-player").andExpect(status().isOk)
        authedPost(ownerToken, "/api/v1/leagues/$leagueId/auction/bids", mapOf("franchiseId" to franchiseId, "amount" to 100))
            .andExpect(status().isOk)

        authedPost(ownerToken, "/api/v1/leagues/$leagueId/auction/bids", mapOf("franchiseId" to franchiseId, "amount" to 150))
            .andExpect(status().isConflict)
            .andExpect(jsonPath("$.code").value("ALREADY_LEADING"))
    }

    @Test
    fun `bids follow the saved bid steps -- ranges round-trip, off-ladder and below-minimum bids are rejected`() {
        val leagueId = createLeague(organizerToken)
        val settings = mapOf(
            "basePrice" to 100, "purse" to 100000, "squadMin" to 1, "squadMax" to 1, "bidIncrement" to 500,
            "bidRanges" to listOf(mapOf("upTo" to 500, "step" to 100), mapOf("upTo" to 1500, "step" to 250)),
        )
        authedPut(organizerToken, "/api/v1/leagues/$leagueId/auction-settings", settings)
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.auctionBidRanges.length()").value(2))
            .andExpect(jsonPath("$.auctionBidRanges[1].upTo").value(1500))
            .andExpect(jsonPath("$.auctionBidRanges[1].step").value(250))
        val bad = settings + ("bidRanges" to listOf(mapOf("upTo" to 500, "step" to 150)))
        authedPut(organizerToken, "/api/v1/leagues/$leagueId/auction-settings", bad)
            .andExpect(status().isBadRequest)
            .andExpect(jsonPath("$.code").value("BID_RANGES_INVALID"))
            .andExpect(jsonPath("$.rangeIndex").value(0))

        // Two franchises with squad max 1 need at least two players in the pool to start.
        joinAsPlayer(signInNewUser(), leagueId)
        joinAsPlayer(signInNewUser(), leagueId)
        val ownerA = signInNewUser()
        val franchiseA = claimFranchise(ownerA, leagueId, "Chennai Kings")
        val ownerB = signInNewUser()
        val franchiseB = claimFranchise(ownerB, leagueId, "Mumbai Mavericks")
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/start").andExpect(status().isOk)
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/next-player").andExpect(status().isOk)

        authedPost(ownerA, "/api/v1/leagues/$leagueId/auction/bids", mapOf("franchiseId" to franchiseA, "amount" to 500)).andExpect(status().isOk)
        authedPost(ownerB, "/api/v1/leagues/$leagueId/auction/bids", mapOf("franchiseId" to franchiseB, "amount" to 600))
            .andExpect(status().isBadRequest)
            .andExpect(jsonPath("$.code").value("BID_TOO_LOW"))
            .andExpect(jsonPath("$.minimumAmount").value(750))
        authedPost(ownerB, "/api/v1/leagues/$leagueId/auction/bids", mapOf("franchiseId" to franchiseB, "amount" to 900))
            .andExpect(status().isBadRequest)
            .andExpect(jsonPath("$.code").value("BID_NOT_ON_LADDER"))
            .andExpect(jsonPath("$.lower").value(750))
            .andExpect(jsonPath("$.upper").value(1000))
        authedPost(ownerB, "/api/v1/leagues/$leagueId/auction/bids", mapOf("franchiseId" to franchiseB, "amount" to 2000))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.currentBidAmount").value(2000))
    }

    @Test
    fun `canAnyoneBid turns false once the only franchise's squad is full with players still waiting`() {
        val leagueId = createLeague(organizerToken)
        configureAuction(organizerToken, leagueId, squadMax = 1)
        joinAsPlayer(signInNewUser(), leagueId)
        joinAsPlayer(signInNewUser(), leagueId)
        val ownerToken = signInNewUser()
        val franchiseId = claimFranchise(ownerToken, leagueId)
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/start")
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.canAnyoneBid").value(true))
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/next-player").andExpect(status().isOk)
        authedPost(ownerToken, "/api/v1/leagues/$leagueId/auction/bids", mapOf("franchiseId" to franchiseId, "amount" to 100))
            .andExpect(status().isOk)

        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/sold")
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.playersPending").value(1))
            .andExpect(jsonPath("$.canAnyoneBid").value(false))
    }

    @Test
    fun `two franchises bidding the same amount at once -- exactly one wins, the row lock serializes the rest`() {
        val leagueId = createLeague(organizerToken)
        configureAuction(organizerToken, leagueId, squadMax = 1)
        val player1 = signInNewUser()
        val player2 = signInNewUser()
        joinAsPlayer(player1, leagueId)
        joinAsPlayer(player2, leagueId)
        val owner1 = signInNewUser()
        val owner2 = signInNewUser()
        val franchise1 = claimFranchise(owner1, leagueId, "Chennai Kings")
        val franchise2 = claimFranchise(owner2, leagueId, "Bengaluru Blasters")
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/start").andExpect(status().isOk)
        authedPostNoBody(organizerToken, "/api/v1/leagues/$leagueId/auction/next-player").andExpect(status().isOk)

        val startLatch = CountDownLatch(1)
        val executor = Executors.newFixedThreadPool(2)
        val results = mutableListOf<Int>()
        val futures = listOf(
            executor.submit {
                startLatch.await()
                results.synchronizedAdd(bidStatus(owner1, leagueId, franchise1, 100))
            },
            executor.submit {
                startLatch.await()
                results.synchronizedAdd(bidStatus(owner2, leagueId, franchise2, 100))
            },
        )
        startLatch.countDown()
        futures.forEach { it.get(10, TimeUnit.SECONDS) }
        executor.shutdown()

        // Exactly one bid at the shared minimum (100) can win -- the loser's transaction always
        // observes the post-commit state (current bid already raised to 100, so its own 100 is
        // now below the required 100+increment), never the same stale null it started with. That
        // is the row lock (LeagueRepository.findByIdForUpdate) doing its job.
        assertEquals(listOf(HttpStatus.OK.value(), HttpStatus.BAD_REQUEST.value()), results.sorted())

        mockMvc.perform(get("/api/v1/leagues/$leagueId/auction/results"))
            .andExpect(status().isOk)
    }

    private fun MutableList<Int>.synchronizedAdd(value: Int) {
        synchronized(this) { add(value) }
    }

    private fun bidStatus(token: String, leagueId: String, franchiseId: String, amount: Int): Int =
        authedPost(token, "/api/v1/leagues/$leagueId/auction/bids", mapOf("franchiseId" to franchiseId, "amount" to amount))
            .andReturn()
            .response
            .status

    // ---------------------------------------------------------------- helpers

    private fun authedPost(token: String, path: String, body: Map<String, Any?>) =
        mockMvc.perform(
            post(path)
                .header(HttpHeaders.AUTHORIZATION, "Bearer $token")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)),
        )

    private fun authedPostNoBody(token: String, path: String) =
        mockMvc.perform(post(path).header(HttpHeaders.AUTHORIZATION, "Bearer $token"))

    private fun authedPatchNoBody(token: String, path: String) =
        mockMvc.perform(patch(path).header(HttpHeaders.AUTHORIZATION, "Bearer $token"))

    private fun authedPut(token: String, path: String, body: Map<String, Any?>) =
        mockMvc.perform(
            put(path)
                .header(HttpHeaders.AUTHORIZATION, "Bearer $token")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)),
        )

    private fun postJson(path: String, body: Map<String, Any?>) =
        mockMvc.perform(
            post(path)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)),
        )

    private fun MvcResult.body(): Map<String, Any?> = responseBodyOf(this)

    @Suppress("UNCHECKED_CAST")
    private fun responseBodyOf(result: MvcResult): Map<String, Any?> =
        objectMapper.readValue(result.response.contentAsString, Map::class.java) as Map<String, Any?>

    private fun uniquePhone(): String =
        "+9199" + UUID.randomUUID().mostSignificantBits.toString().filter { it.isDigit() }.take(8).padEnd(8, '7')
}
