# AeroFling

AeroFling is an original all-ages slingshot flight game for the web, with a Capacitor wrapper ready for later iOS and Android packaging.

Stretch the ramp bands, launch a plane that starts as a bare fuselage, and evolve it piece by piece: left wing, right wing, tail, then propeller or jet engine. Clear the finish arch to unlock the next scenic course.

## Play

```bash
npm install
npm run dev
```

Open the local URL on desktop or a phone browser. Drag to aim and steer. Use WASD or arrow keys on desktop. Hold Space or the Rocket button to boost when a rocket is armed.

## Scripts

- `npm run dev` — local Vite server
- `npm test` — unit tests for physics, upgrades, plane parts, and saves
- `npm run build` — typecheck and production web build
- `npm run cap:sync` — copy the web build into Capacitor projects after those platforms are added

This repository is configured for Capacitor (`appName: AeroFling`, `appId: com.aerofling.game`) but does not include compiled `.apk`, `.aab`, or `.ipa` binaries.

## Controls

- Launch: drag back on the ramp, then release
- Flight: drag or swipe to pitch and bank
- Boost: Rocket button or Space, after a simulated rewarded ad
- Progress, coins, upgrades, and settings persist in `localStorage`
