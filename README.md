# Hourly SOL/USDC trend-gated momentum

[![make.fun](https://make.fun/badge/u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc.svg?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc)](https://make.fun/bounty/u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc)
[![rank](https://make.fun/badge/u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc/lisi359/hourly-sol-dec25/rank.svg?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc)](https://make.fun/bounty/u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc)
[![reward](https://make.fun/badge/u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc/lisi359/hourly-sol-dec25/reward.svg?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc)](https://make.fun/bounty/u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-hourly-sol-usdc-paper-ec0ccdcc)

Trend-gated momentum for hourly SOL/USDC paper trading, cash by
default. Every 4 bars after 36 bars of history, names above their 24h
mean are ranked by `(0.55 * 12h return + 0.45 * 36h return) / 18h
volatility`; at most two positive names are held inverse-volatility
weighted (each capped at 32%) with exposure
`0.52 * (0.28 + 0.72 * breadth)`. Nothing eligible means a 5% SOL
probe and the rest in cash. A 2.5% no-trade band limits turnover;
slippage capped at 50 bps.

## Run

```sh
node main.ts
```

Driven by the competition harness over stdin/stdout via the vendored
`vendor/makefun-bars.ts` shim.
