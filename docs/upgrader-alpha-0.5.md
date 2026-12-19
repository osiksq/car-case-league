# Alpha 0.5 Upgrader balance

The Upgrader gives spare cars a second use. Chance consumes one unlocked car and awards the chosen model one tier higher on success. Guaranteed Trade consumes an exact batch of unlocked cars from the immediately preceding tier and gives the chosen model. Each operation reserves at least one other car for racing. Upgrade value is an independent points scale. Resale still pays the model's existing value in coins.

## Catalog and proposed calibration

The resale audit includes all 50 models. Every model of a given rarity has the same Upgrade value. A Chance attempt uses `floor(8000 × source points / target points)` basis points. There are 10,000 equally likely roll positions, so hundredths of a percent on the Upgrader are exact.

| Rarity | Models | Resale min / mean / max | Upgrade value |
| --- | ---: | ---: | ---: |
| Common | 11 | 16 / 22 / 28 | 10 |
| Uncommon | 10 | 34 / 41.3 / 47 | 40 |
| Rare | 10 | 70 / 82.4 / 98 | 160 |
| Epic | 8 | 110 / 141.6 / 169 | 600 |
| Legendary | 6 | 200 / 231.5 / 260 | 2,400 |
| Mythic | 4 | 360 / 398.8 / 430 | 10,500 |
| Exotic | 1 | 520 / 520 / 520 | 45,000 |

| From → To | Target value for one source | Chance | Cars for Guaranteed Trade | Best expected resale per Chance input | Best guaranteed resale per Trade input |
| --- | ---: | ---: | ---: | ---: | ---: |
| Common → Uncommon | 4.00× | 20.00% | 5 | 9.4 | 9.4 |
| Uncommon → Rare | 4.00× | 20.00% | 6 | 19.6 | 16.3 |
| Rare → Epic | 3.75× | 21.33% | 7 | 36.0 | 24.1 |
| Epic → Legendary | 4.00× | 20.00% | 8 | 52.0 | 32.5 |
| Legendary → Mythic | 4.38× | 18.28% | 9 | 78.6 | 47.8 |
| Mythic → Exotic | 4.29× | 18.66% | 10 | 97.0 | 52.0 |

The last two columns assume immediate sale of the highest-resale target. Every figure is below the lowest resale value in the input tier. For example, one Common sells for at least 16 coins. Converting it through Chance yields at most 9.4 coins on average per input, and Guaranteed Trade returns at most 9.4 coins per input. Junkyard's 95% Common and 5% Uncommon pool pays **22.95 coins per drop** on average when cars are sold directly. The steep points scale limits how quickly unlimited free drops can feed higher tiers.

## Junkyard-only progression

Run `node scripts/upgrader-balance.mjs` from the repository root. The model uses 2,048 fixed seeds for each tier and route, actual case odds and live Upgrader quotes. It keeps the first Junkyard car as a racing spare. Every subsequent Common feeds the first upgrade tier and every direct Uncommon feeds the next tier. The Uncommon row measures time to any Uncommon. A specific Uncommon absent from Junkyard requires an average of about 6.3 openings including the first spare, through either route. For Rare and above, the modeled finish is the first Upgrader award of the chosen tier, which also picks the exact model.

Chance uses exact geometric waiting times derived from the rounded game probabilities. Guaranteed Trade groups same-tier cars and uses the same cooldown-free case odds to generate incoming Common and Uncommon cars. Both routes use 8 seconds per full opening or 4 seconds with Skip. The timing model also counts an estimated 5 seconds for an animated Chance attempt, 3 seconds with Skip, and 4 seconds plus 0.35 seconds per input for selecting and confirming a trade. These are uninterrupted play estimates. P90 is the number of openings by which 90% of simulated sessions had reached the tier.

### Chance

| Target tier | Mean openings | P90 openings | Mean minutes, full | Mean minutes, Skip |
| --- | ---: | ---: | ---: | ---: |
| Uncommon | 5.1 | 10 | 1.0 | 0.5 |
| Rare | 21.4 | 47 | 4.9 | 2.6 |
| Epic | 97.9 | 222 | 23.0 | 12.5 |
| Legendary | 492.8 | 1,139 | 116.8 | 63.5 |
| Mythic | 2,590.6 | 5,808 | 615.2 | 334.6 |
| Exotic | 14,516.5 | 33,687 | 3,448.2 | 1,875.4 |

### Guaranteed Trade

| Target tier | Mean openings | P90 openings | Mean minutes, full | Mean minutes, Skip |
| --- | ---: | ---: | ---: | ---: |
| Uncommon | 5.5 | 6 | 0.8 | 0.4 |
| Rare | 26.3 | 31 | 4.1 | 2.3 |
| Epic | 176.2 | 187 | 27.5 | 15.7 |
| Legendary | 1,402.3 | 1,437 | 219.2 | 125.7 |
| Mythic | 12,600.2 | 12,705 | 1,969.5 | 1,129.5 |
| Exotic | 126,004.1 | 126,337 | 19,696.2 | 11,295.9 |

## Paid-case comparison

Gross mean coin cost divides a case's price by the tier probability. For an exact model, it divides the tier odds among eligible models of that tier first. Funding uses the 22.95-coin Junkyard resale average and omits the starting wallet, race payouts, sale value from paid-case extras and paid-case opening time.

| Target | Lowest gross mean cost among existing paid cases | Odds per opening | Mean coins | Mean Junkyard sales to fund |
| --- | --- | ---: | ---: | ---: |
| Any Rare | Rookie Case | 18% | 1,389 | 61 |
| Any Epic | Street Case | 13% | 5,385 | 235 |
| Any Legendary | Performance Case | 25% | 22,000 | 959 |
| Any Mythic | Hyper Case | 8% | 375,000 | 16,340 |
| Bramlock 900 | Street Case | 4.33% | 16,154 | 704 |
| Calderon LM64 | Heritage Case | 1% | 900,000 | 39,216 |

The Upgrader offers an inexpensive targeted path through Rare and Epic using free inputs. Existing cases supply garage depth, including high-tier inputs that bypass most of the free-case ladder. A player with one spare Legendary has an 18.28% chance at a chosen Mythic immediately. A player starting only with Junkyard averages about 5.6 hours to a chosen Mythic with Skip using the full Chance ladder. This distinction matters more than the coin resale alone.

## Review points before final tuning

- **Trial calibration.** Start with the proposed 18.28–21.33% Chance odds and trade batches of 5–10. The next-tier rule limits free inputs to incremental upgrades. Observe whether players still buy Rookie and Street after their first selected Rare and Epic.
- **If early targeted upgrades crowd out paid cases.** Reduce the Chance multiplier from 0.80 to 0.70 or increase the Uncommon-to-Rare Trade from six inputs to seven. The first changes the entire Chance ladder and raises the expected free-only Exotic input volume by about 2.2×. The second affects Rare and its downstream trade routes only.
- **If late Guaranteed Trade sees too little use.** Consider eight Mythics for an Exotic instead of ten. The free-only trade input volume falls by about 20%, and the player still commits more Mythics than the Chance route consumes on average. Evaluate this against the actual number of players entering with spare Mythics.

This is a proposal for playtesting. The simulated times assume continuous play and deliberately exclude mixed case, career and Upgrader strategies.
