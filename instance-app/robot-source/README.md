# Robot source renders

Raw renders behind the poses in `src/client/robot/`. They are not part of the app package or the build.

- `base-laptop.png`: the base robot (laptop pose, lightning chest mark), used as the reference for the ten poses below.
- `shrug`, `facepalm`, `thumbsup`, `magnifier`, `coffee`, `bug`, `puzzle`, `fistbump`, `boxes`, `pointing`: generated from the base with an image tool, each on a plain black background.

To turn a raw render into an app pose: `node scripts/process-robots.mjs <folder-with-pngs>`, then add the pose name to `POSES` in `src/client/cards/robot.ts` and to a card's list in `src/client/cards/render.ts`. `npm test` keeps neighbouring cards from repeating a pose.

The robot character and these images are the property of ServiceNow, Inc. and are not covered by the repository's MIT License. See `NOTICE.md` at the repository root.
