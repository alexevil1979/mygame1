# Crowd Evolution: Eternal Legion

3D browser Hypercasual / Crowd Runner / Strategy Runner built with **TypeScript, Vite, Three.js, and Web Audio API**.

## Features

- **12 Thematic Worlds**: Medieval Kingdom, Ancient Rome, Fantasy Empire, Futuristic Megapolis, Space Station, Desert, Jungle, Ice Planet, Volcanic World, Post-Apocalypse, Underwater, and Giant Mechs — each with unique visuals, road textures, side scenery, hazards, enemies, and multi-phase bosses.
- **120+ Campaign Levels**: Handcrafted intro levels, mid-world fortresses, and world boss finales plus deterministic procedural generation extending beyond level 120.
- **10 Playable Game Modes**: Campaign, Endless, Boss Rush, Survival, Challenge Mode (daily seeded modifiers), Treasure Hunt, Army Builder, Time Attack, Tower Defense, and Endless Army Battle.
- **8 Articulated 3D Unit Classes**: Infantry, Marksman, Vanguard, Tank, Artillery, Rocketeer, Mech, and Air Support rendered via multi-part `InstancedMesh` rigs.
- **25+ Mechanics**: Additive/multiplicative/negative/shootable gates, risky gates, split/merge formations, prisoner cages, field buy pads, generators, resource converters, moving platforms, crumbling bridges, lava, ice, water currents, teleporters, magnets, rotating saws, destructible walls, secret vaults, speed/time-slow/shield/overdrive buffs, towers, and 3-phase bosses.
- **Full Economy & Progression**: 4 currencies, 9 global upgrades, unit unlocking/upgrading, rarity chests, 7-day daily rewards, weekly quests, 30 achievements, Prestige system, and automatic `localStorage` saving.
- **Procedural Web Audio**: Dynamic menu, world, and boss music plus rate-limited combat/UI sound effects with volume and mute controls.

## Development

```bash
npm install
npm run dev        # Start local dev server
npm run typecheck  # Strict TypeScript check
npm run verify     # Run automated game data/economy verification
npm run build      # Build production bundle to dist/
```
