# Upgrader ×2

Give extra garage cars a second use. This vertical slice implements the selected chance upgrade only; guaranteed exchange remains separate. It uses fictional, earned cars with no payments, transferable items or cash-out.

## Approaches
- Fixed 50% chance for targets worth 1.5–2× the input resale value: a transparent ×2 ceiling and no positive expected resale value. Selected for the ×2 slice. The UI shows the actual ratio.
- Variable percentage across all targets: more choice, but no longer a focused ×2 mode and easier to skip collection progression.
- Guaranteed exchange: useful as a separate path, not part of this PR.

Use a separate Upgrader screen and the existing desktop/mobile style, catalog artwork, and audio. Show both vehicles, the chance, and the loss consequence before the action. Never consume a locked or last car. A win replaces the input; a loss removes it; coins, cases and race rules are unchanged. Collector vehicles are not targets, protecting the Heritage collection. Rare, Epic, Legendary and Mythic targets require Street League, Pro League, Elite League and Elite Crest respectively. These rules read the existing Career state and do not change race progression. Store the result and garage update together before animating. Skip, reduced motion and reload all show the same outcome. Keep the 20 most recent attempts.

Target main without including the open catalog/audio changes. Do not merge or publish. Record valuation and collection-bypass estimates before choosing release balance.
