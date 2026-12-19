# Car Case League — Game Design Document

- **Version:** Alpha 0.6 · Road to Glory
- **Platform:** Desktop and mobile web
- **Audience:** Casual browser players · English interface

## 1. Product direction

Open virtual car cases, build a varied garage, and compete in short tactical auto races. The right car and tactic for an event matter alongside rarity. The first session takes the player from a free case to a race and a second case.

Use a dark, premium automotive interface with large cards, restrained transitions, and semi-realistic three-quarter vehicle artwork. All vehicles and names are original fictional creations. Alpha uses generated placeholder artwork. Review artwork, names, and applicable platform and content requirements before a public launch.

Coins are earned in-game. The game has no coin purchases, real-money rewards, betting, transfers, or cash-out.

## 2. Vehicle catalog and garage

Alpha contains 70 base vehicles and six named, career-only editions. Each model has a name, artwork, resale value, class, rarity, and four integer stats from 1 to 100: Speed, Acceleration, Handling, and Reliability. Owned copies have their own identity and lock status.

| Rarity | Color |
|---|---|
| Common | Gray |
| Uncommon | Green |
| Rare | Blue |
| Epic | Purple |
| Legendary | Gold |
| Mythic | Red |
| Exotic | Teal |

Common covers older or budget vehicles. Mythic covers the most prestigious modern hypercars. Exotic rarity is reserved for exceptional collector rewards. It is independent of the Exotic vehicle class. All rarity tiers have text labels. The classes are Street, Sport, Muscle, Track, Exotic, Classic, and Collector. Collector uses black carbon styling and retains its rarity label and accent.

My Garage supports sorting and filters, inspection of all four stats, selection for races, locking, and sale. Locked cars and the last race-eligible car cannot be sold. If the selected car is sold, another owned car becomes selected. Duplicate models are allowed.

## 3. Case lineup and economy

Alpha offers eight cases. Every case has a separate vehicle pool. Roll for rarity using the selected case's table and then choose uniformly among its vehicles in that tier. The odds are visible before purchase. Junkyard is free on every opening and the first drop uses a starter-ready subset at the same rarity odds. Spare cars can be sold for coins. After resolving a pending result, the player can open Junkyard again immediately.

| Case | Price (coins) | Common | Uncommon | Rare | Epic | Legendary | Mythic | Exotic |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Junkyard | 0 | 95% | 5% | 0% | 0% | 0% | 0% | 0% |
| Rookie | 250 | 52% | 30% | 18% | 0% | 0% | 0% | 0% |
| Street | 700 | 18% | 37% | 32% | 13% | 0% | 0% | 0% |
| Sport | 2,000 | 0% | 16% | 52% | 29% | 3% | 0% | 0% |
| Performance | 5,500 | 0% | 0% | 25% | 50% | 25% | 0% | 0% |
| Heritage | 9,000 | 0% | 0% | 40% | 42% | 17% | 0% | 1% |
| Elite | 16,000 | 0% | 0% | 0% | 65% | 32% | 3% | 0% |
| Hyper | 30,000 | 0% | 0% | 0% | 50% | 42% | 8% | 0% |

Select and persist the reward before constructing the horizontal reel. Visual cards come from allowed tiers, favor common outcomes, and keep the rarest filler tiers away from the final marker. Skip reveals the same result immediately. The result offers Keep, Sell, and Go to Garage. Sale uses the garage's protection rules. The case soundtrack uses layered licensed recordings for selection, opening, reel movement and settling, and a distinct reveal for each rarity. The existing effects and master controls apply to case audio.

The starting wallet holds 60 coins. Race entry is free. Race payouts and the shared reward cooldown are described in the [Alpha 0.3 economy notes](docs/economy-alpha-0.3.md). Local development can waive the price of any case with Infinite Money.

### 3.1 Upgrader

The optional ×2 Resale mode consumes a single spare car at a fixed 50% chance. Eligible non-Collector targets have 1.5–2 times its resale value. Rare, Epic and Legendary targets require Street, Pro and Elite access respectively. Mythic targets require completing Elite. Boss editions are never targets.

For the two tier-based modes, select an unlocked owned car and a specific target from the next rarity. A chance upgrade consumes one car on either outcome. A guaranteed exchange consumes a group of unlocked cars of the same rarity. Both require at least one other car to remain in the garage. All inputs and rewards are fictional in-game vehicles. Neither operation changes the coin wallet.

Show upgrade values, resale values, the value ratio and exact chance before confirmation. Upgrade values use a separate tier scale. The provisional numbers and Junkyard farming impact are in the [Alpha 0.5 balance report](docs/upgrader-alpha-0.5.md).

Apply consumption, ownership and the history record in one saved transaction before the reveal. Reload restores the committed result. For chance upgrades the pointer lands at the saved roll on the same scale as the success arc. Guaranteed exchanges show a completion sweep. Reduced Motion skips both sequences.

## 4. Races

Select an owned car and a tactic before entering a one-on-one auto race. Safe favors reliability at a cost to speed, Balanced uses base performance, and Push increases speed and acceleration at the cost of handling and reliability.

| Event | Speed | Acceleration | Handling | Reliability |
|---|---:|---:|---:|---:|
| Drag Race | 20% | 60% | 15% | 5% |
| Circuit Race | 35% | 15% | 40% | 10% |
| Highway | 65% | 20% | 5% | 10% |
| Street Race | 23% | 28% | 32% | 17% |
| Wet Circuit | 15% | 10% | 50% | 25% |
| Endurance | 20% | 10% | 20% | 50% |

Drag Race defaults to automatic. With the optional manual gearbox, tap Shift up or press Space three times during the timed launch. Each shift within 72–90% of the rev range adds one point. Early, late and missed shifts cost one point each. Once all inputs are collected the result is committed before the skippable race replay. Reduced Motion bypasses the replay. Automatic mode requires no timed input.

Calculate the outcome and intermediate progress phases before the animation. In a free race, match a rival whose baseline score for the track differs by at most 2% of the pair's average score. The rival can use the same model if no distinct car offers a close match.

The score combines weighted stats and tactic effects with seeded variation of up to ±1% for Safe, ±2% for Balanced, and ±3% for Push. Free rivals use Balanced variation unless a discipline sets a wider range. Career rivals have event-specific variation. Equal rounded scores are settled by a seeded tie-break. The race view shows both cars and progress bars for roughly 9–17 seconds of driving. The player can skip to the same result at any time and see a breakdown of the outcome and the coin reward.

### 4.1 Career

Each of six leagues has nine open qualifiers followed by a boss. Win every qualifier in any order to challenge the boss. The first boss win unlocks the following league and grants its crest and a locked special edition of the rival's car. Editions use the original body with three additional reliability points. They cannot drop from cases or be selected as Upgrader targets. Unlocking and selling or consuming one is permanent. Replaying a boss never reissues the car.

Each event awards up to three stars across wins. Earn one for winning, one for winning with the displayed tactic and one for winning by at least one full score point. Objectives persist independently across retries. Stars are optional for promotion.

| League | Boss | Final | Garage edition | First win / replay coins |
|---|---|---|---|---:|
| Rookie | Juno Pike | Street Race | Merovar Sprint · Dockside | 190 / 48 |
| Street | Kira West | Drag Race | Thalven GT · Neon | 575 / 105 |
| Pro | Silas Reed | Circuit Race | Nivaro GTX · Summit | 1,700 / 190 |
| Elite | Vera Frost | Highway | Vantesso Corsa · Crown | 3,800 / 420 |
| Master | Rook Tan | Wet Circuit | Orvane Eclipse · Tempest | 4,200 / 420 |
| Legend | Ash Vega | Endurance | Nythera Rift · Eclipse | 4,600 / 420 |

Each competition uses a fixed rival model, pace multiplier and seeded variation independent of the player's vehicle. All owned cars remain eligible. The first win in each event pays immediately. Replays and free races retain the shared payout cooldown. Losses pay zero. See the [career simulation](docs/road-to-glory.md).

## 5. Progress, accessibility, and recovery

Store wallet, owned cars, selection, race results, and counters as a versioned localStorage snapshot. A case purchase records its cost and car together. A race records its result and reward together. Reload during either animation recovers the saved result without re-rolling, losing a car, or applying the reward twice.

Keep the career's cleared competitions and unlocked leagues in the same snapshot as the race outcome and wallet. A league crest is earned once. A pending result can show the same promotion after reload without granting a second reward. Saves from Alpha 0.1 retain their inventory, wallet, and race history and start in Rookie League. Version 4 rebuilds stars and unlocks from recorded wins, preserving existing race IDs, promotions, case inventory and v3 upgrades. A legacy Elite crest does not skip the new Master gate.

Support touch and keyboard interaction, readable rarity labels, and the browser's reduced-motion preference. A confirmed reset starts a fresh save. No account is required.

## 6. Implementation and validation

TypeScript owns game rules and state. Vite builds the static application, and HTML/CSS with browser animation APIs render the Alpha interface. Consider Phaser if future effects warrant a game renderer. No backend is required for Alpha.

- Vitest verifies economy, case odds, deterministic racing, save integrity, and promotion across all six leagues.
- Playwright checks the browser flow on desktop and at a mobile viewport, including interrupted reveals, promotions, and career replays.
- GitHub Actions builds the app and runs the tests. The production base for GitHub Pages is `/car-case-league/`. Public publication requires separate approval.

**Alpha acceptance:** Start with a clean save, open the free case, inspect the garage, complete a race, use the reward to buy a second case, and reload without losing or duplicating progress. Win nine Rookie qualifiers and defeat Juno Pike, confirm the Street unlock and Rookie Crest after reload, and replay a completed event without earning the crest again. Build and automated checks pass.

## 7. Deferred decisions

Complex tuning, multiplayer, ads, and payments are outside Alpha. Class-restricted events, and larger catalogs are candidates for later design review.

Session length, onboarding completion, and return rates remain design hypotheses. Validate release constraints and metrics before any CrazyGames submission. See the [Basic Launch guide](https://docs.crazygames.com/resources/basic-launch-metrics/) and [technical requirements](https://docs.crazygames.com/requirements/technical/).
