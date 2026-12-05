# AuctionPanel

The live auction is always dark, whatever the rest of the app does: `auction-bg` page, `auction-surface` cards with an `auction-hairline` border and 20px corners, `auction-dock` for the bottom panel, `auction-muted` / `auction-ink-dim` / `auction-ink-soft` for secondary text.

- The current bid is JetBrains Mono 700 36px, **white**, tabular, in ₹ (`₹15,000`).
- `auction-gold` marks the live state: the Live chip (gold at 14% behind it), ON THE BLOCK, Place Bid and Sold buttons, the leading tile, the current bid step, the top recent-bid amount.
- `auction-alert-ink` (#FF8B70) is for outbid, bid errors, Connection lost, End Auction and over purse.

Source: `AuctionLiveScreen.kt`. The full screen (block card, dock, organizer controls, results) is on the W6 Auction canvas.
