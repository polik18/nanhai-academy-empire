# Battle sound effect sources

The files in this folder are bundled locally. Gameplay does not fetch sounds from a third party at runtime.

- `sword-clash-*.wav`: CC0 files from [Fantasy Sound Effects (Tinysized SFX)](https://opengameart.org/content/fantasy-sound-effects-tinysized-sfx), by Vehicle. The pack states CC0 1.0; these four variants are from its `sfx-cc0` folder.
- `bow-release.wav`: `Bow.wav` from [Battle Sound Effects](https://opengameart.org/content/battle-sound-effects), by artisticdude / Ogrebane. The source offers its assets under CC0; this project uses its CC0 option.
- `horse-hooves-ground.mp3`: `ground.mp3` from [Horse gallop on different surfaces](https://opengameart.org/content/horse-gallop-on-different-surfaces), by congusbongus. Its included `credits.txt` identifies this sample as derived from D4XX's “Single Horse Galopp,” licensed CC0 1.0.
- `horse-hooves-grass.mp3`: `grass.mp3` from the same pack; its `credits.txt` identifies it as derived from StephenSaldanha's “SRS_Foley_Horse_Galloping,” licensed CC0 1.0.
- `naval-cannon-fire.ogg` and `naval-cannon-hit-ship.ogg`: `cannon_fire.ogg` and `cannon_hit_ship_short.ogg` from [Battle at sea](https://opengameart.org/content/battle-at-sea), by Thimras, CC0. Files are kept locally in Ogg/Vorbis format; the cannon-fire recording is shared by heavy naval weapons and the land cannon, while the ship-hit recording is used when heavy cannon fire hits a sea target. The game rate-limits their use during crowded battles.
- `explosion-crunch-002.ogg`: `explosionCrunch_002.ogg` from Kenney's [Sci-Fi Sounds](https://kenney.nl/assets/sci-fi-sounds), CC0 1.0. Used for bomber and carrier bomb impacts. SHA-256: `be2b8ddc62e4a24c91e2e77793de98549ce216faf2f323a917e7d6f34321ff97`.
- `low-frequency-explosion-000.ogg`: `lowFrequency_explosion_000.ogg` from the same CC0 pack. Used for nuclear detonation. SHA-256: `3cb48d86dab63140cfb9aaeea4d4a6846abaca5831d157d8adbec0490da26343`.
- `heavy-metal-impact-000.ogg`: `impactMetal_heavy_000.ogg` from Kenney's [Impact Sounds](https://kenney.nl/assets/impact-sounds), CC0 1.0. Used for giant-mech and land-cannon impacts. SHA-256: `e07045693e4a2b3d165c424e3dab4c781d9ff8880a386880ac89a51315d7f831`.
- `vehicle-engine-loop-000.ogg`: `engineCircular_000.ogg` from Kenney's [Sci-Fi Sounds](https://kenney.nl/assets/sci-fi-sounds), CC0 1.0. Used as throttled engine feedback on vehicle and ship movement commands. Acquired from the [CC0 Sounds Kenney mirror](https://cc0-sounds.exi.software/download/sci-fi-sounds/); SHA-256: `8ab85f9fa85e9e692287f98acb36b9ac3ba15313b007c039055e286b736f4e3a`.
- `aircraft-engine-loop-000.ogg`: `spaceEngineSmall_000.ogg` from the same Kenney CC0 1.0 pack. Used as throttled engine feedback on aircraft movement commands. Acquired from the same CC0 Sounds mirror; SHA-256: `2bec8ff75d81f0c37a6b78bd63beea6c70375e49ee30b0bbe7f38d654d576831`.
- The upstream Kenney CC0 license text and asset paths were verified from a public mirror because the official Kenney asset page disallowed automated fetch under its robots rules. No blocked source was bypassed; source files are bundled locally and never fetched at runtime.

CC0 terms and source records are kept for provenance even though CC0 does not require attribution. The user supplied and authorized the separate background music track; it is not part of these sound effect sources.
