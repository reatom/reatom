# Drizzlewink

Drizzlewink is a perspective puzzle for children, made for phones first. Wink, a watering-can robot, walks through eight small gardens and waters a flower in each one. The game uses `@reatom/core` for the rules and progress, `@reatom/jsx` for the interface and three.js for the picture. All shapes and sounds are made in code.

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/reatom/reatom/tree/v1001/examples/drizzlewink)

## Run

From the repository root:

```bash
pnpm install
pnpm --filter @reatom/jsx build
pnpm --filter drizzlewink dev
pnpm --filter drizzlewink test
pnpm --filter drizzlewink build
```

The second command is necessary because the workspace links the local `@reatom/jsx`, and `pnpm install` builds only `@reatom/core`.

In a copy of this directory outside the repository, the packages come from npm:

```bash
pnpm install
pnpm dev
pnpm test
pnpm build
```

`build` also checks the types. `pnpm preview` serves the result. The browser must support WebGL 2. Without it, the game shows a sleeping Wink and a button to try again.

## Play

| Action            | Touch or mouse            | Keyboard                                     |
| ----------------- | ------------------------- | -------------------------------------------- |
| Walk              | Tap a tile or the pot     | Tab to a tile, then Enter or Space           |
| Move a part       | Tap its handle or drag it | Tab to the part, then an arrow key, or Enter |
| Undo, restart     | Tap the button            | Tab to the button, then Enter or Space       |
| Ask for a hint    | Tap the water drop        | Tab to the button, then Enter or Space       |
| Turn sound on/off | Tap the speaker           | Tab to the button, then Enter or Space       |

- **No text is necessary to play.** Icons, movement and sound explain the game. You cannot lose, and there is no timer.
- **Pads.** Some parts move only while Wink stands on their pad. A part does not move while Wink stands on it.
- **Keyboard and assistive technology.** [BoardKeys.tsx](src/ui/BoardKeys.tsx) puts a labelled button over each part and each tile that Wink can reach.
- **Reduced motion.** With `prefers-reduced-motion`, idle animation stops, Wink glides without steps, and parts move faster.
- **Mute.** The game remembers the sound setting.

## The one rule

If two path edges are joined in the picture, they are joined for Wink. The camera never turns. It looks along `(1, 1, 1)`:

```ts
export function project([x, y, z]: Point) {
  return [(x - z) / Math.SQRT2, (2 * y - x - z) / Math.sqrt(6)] as const
}
```

A move by `(1, 1, 1)` does not change the result. Thus `[1, 0, 0]` and `[3, 2, 2]` have the same place in the picture, and both join a tile at `[0, 0, 0]`. Coordinates are integers, so the rules compare `x - y` and `z - y` exactly and do not need a tolerance. The full edges must meet, and both tiles must be visible.

Stairs must climb toward `-X` or `-Z`. A stair that climbs toward `+X` or `+Z` has a slope parallel to the view direction. Its top becomes a line in the picture, so the rules hide it.

## How the code is divided

| Part         | Job                                                                    | Read first                                                               |
| ------------ | ---------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Pure logic   | Geometry, legal moves, solver. No DOM, three.js or Reatom.             | [logic/board.ts](src/logic/board.ts), [logic/game.ts](src/logic/game.ts) |
| Reatom model | One game, the screens, progress and settings.                          | [model.ts](src/model.ts)                                                 |
| View         | Draws the model and changes pointer input into actions.                | [view/index.ts](src/view/index.ts)                                       |
| Interface    | Screens, buttons and keyboard access.                                  | [App.tsx](src/App.tsx)                                                   |
| Audio        | Makes all sounds with Web Audio. It gets cues and does not read atoms. | [audio.ts](src/audio.ts)                                                 |

The game and the solver use the same `legalMoves` function, so a hint is always a legal move.

### State comes from history

The model stores the list of committed states. It computes the current state, the board and the legal moves:

```ts
const history = atom([initial(level)], 'game.history')
const state = computed(() => history().at(-1)!, 'game.state')
```

```ts
const scene = computed(() => board(level, state().poses), 'game.board')
const moves = computed(() => legalMoves(level, state(), scene()), 'game.moves')
```

Undo cancels a move in progress or a drag that has not reached the next stop. Otherwise, it removes the last move from history.

### A late completion does nothing

A walk takes time, but the model has no timer. An action puts the move in `motion` with a new `id`. The view plays the animation and then calls `finishMotion` with that `id`:

```ts
const finishMotion = action((id: number) => {
  const active = motion()
  if (active?.id !== id) return
  history.set([...history(), active.after])
  motion.set(null)
  if (complete()) onComplete()
}, 'game.finishMotion')
```

If the player presses undo or restart, or opens another level, the `id` no longer matches. The late call has no effect. The tests call `finishMotion` directly, so they do not wait for animation.

### No atom writes per frame

The view has one `computed` that reads all that it draws. A change requests a frame:

```ts
const snapshot = computed(() => {
  const game = app.game()
  // The stage reads these again in its frame.
  game.state()
  game.motion()
  game.hint()
  game.feedback()
  game.drag()
  return { screen: app.screen(), game }
}, 'view.snapshot')
```

```ts
const unsubscribe = snapshot.subscribe(invalidate)
```

Positions between two states are plain variables in [view/stage.ts](src/view/stage.ts). The model changes when a move starts and when it ends, not on each frame. When nothing moves and motion is reduced, or when the page is hidden, no frames are scheduled.

## Add a level

A level is one `Level` object in the `gardens` array of [levels.ts](src/levels.ts). [logic/board.ts](src/logic/board.ts) has the full type. This small level is complete:

```ts
{
  n: 9,
  name: 'Stepping stone',
  start: 0,
  startFacing: [1, 0, 0],
  goal: 2,
  goalFacing: [0, 0, -1],
  pot: [4, 2, 1],
  flower: { petals: 6, color: '#ffd34d' },
  extent: [-1.4142, 2.8284, -2.4495, 2.2861],
  tiles: [
    [-1, 0, 0],
    [0, 0, 0],
    [4, 2, 2],
  ],
  mechanisms: [
    {
      id: 'drawer',
      kind: 'slide',
      axis: [0, 0, 1],
      detents: [0, 2],
      start: 1,
      wrap: false,
      tiles: [[1, 0, 0]],
      solids: [],
      handle: { p: [1, 0, 0], face: 'z' },
    },
  ],
  solids: [],
  props: [],
},
```

The drawer starts two cells away. Pull it back, and it joins the start to a goal that is two cells higher. The solution is `[{ move: 'drawer', delta: -1 }, { walk: 2 }]`.

- **Points** are `[x, y, z]` with Y up. A point is the center of the top of a unit cube.
- **Node numbers** count the static tiles, then the static stairs, then the tiles and stairs of each mechanism. `start`, `goal`, `pad`, `water` and `trail` use them. Here the drawer tile is node 3.
- **Mechanisms** slide along `axis` or turn around `pivot`. `detents` are the stops, in cells or quarter turns. `start` is an index in `detents`. Write `tiles`, `stairs`, `solids` and `handle` for value 0.
- **Stairs** are `{ p, dir }`. The low edge is at the height of `p`, and `dir` points to the high edge, one cell up.
- **Solids** hide what is behind them. Wink cannot walk on them. The file adds the solid below the pot.
- **`extent`** is `[left, right, bottom, top]` in `project` units, for all poses. Leave space above the pot for the flower: 3.3 cells in this example.

Then complete these steps:

1. Set `n` to the position in the array. Add a palette at the same position in [palettes.ts](src/palettes.ts).
2. Add the solution length and the number of reachable states to `expected` in [logic/game.test.ts](src/logic/game.test.ts). For this level they are `[2, 6]`.
3. If the solved garden has an impossible loop, add its route to `proofs` in [logic/loop.test.ts](src/logic/loop.test.ts).
4. Run the tests, then look at each pose in the browser.

The start tile must have a neighbor in the start pose, because the model tests begin a walk there. The title screen uses the first level, and the finale uses the last one.

For each level, the tests prove that:

- the goal can be reached, and the shortest solution has the expected length;
- the goal cannot be reached if any one mechanism is frozen, or if Wink can use only edges that touch in 3D;
- there are no dead ends: the goal can be reached from every reachable state;
- hints lead to the goal from every reachable state, through the public actions;
- the start pose has no impossible loop, and the solved pose has one only if `proofs` lists it.

The [reward test](src/logic/reward.test.ts) proves that Wink cannot win a level with a water or trail figure without closing it.

An impossible loop is a closed line in the picture that does not close in 3D. The test adds the 3D steps along the route. For a real loop the sum is zero. For an impossible loop it is `[d, d, d]`, a move along the view direction. Levels 3 to 8 have such loops.

## Limits

- The game is tested only in headless desktop Chromium. It is not yet tested on a real phone, in Safari or with a screen reader.
- There is no service worker. A loaded game continues offline, but it cannot start offline.
- Progress and the sound setting are in `localStorage`, for one browser only. If storage is not available, they last until the page closes.
