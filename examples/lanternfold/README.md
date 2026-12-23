# Lanternfold

A small puzzle game for a phone. The moon went out. Pim, a robot with magnet feet, lights the lanterns one by one. The buildings are impossible, and one rule holds everywhere: **if two floors look connected, they are connected**.

**[Play it](https://htmlpreview.github.io/?https://github.com/reatom/reatom/blob/t3/perspective-puzzle-game-self-organised/examples/lanternfold/live.html)**, best on a phone.

- **Tap** a place to go there.
- **Drag** a coloured part to turn or pull it. A tap on a wheel moves it by one notch.
- **The eye** moves the camera and shows how the trick really works.
- **The lamp button** shows the next move. It also comes when nobody plays for a while.

```sh
pnpm install
pnpm dev
```

The game has no server and no files to load: the shapes, the pictures on the walls and the sounds are all made in code. Progress stays in `localStorage`. **There is no text on the screen**, only the name of the game and icons: the picture has to tell everything. The buttons have names for a screen reader, in English and Russian.

## How it works

The camera looks along `(1, 1, 1)`, so points that differ by a multiple of this vector are the same pixel. [`src/engine/world.ts`](src/engine/world.ts) uses this in two ways:

- **The graph.** Two tiles are neighbours when their edges meet _on the screen_ and nothing covers them. The depth does not matter. The graph is a pure function of the poses of the parts.
- **The fold.** A closed impossible figure has no correct order of "in front" and "behind". Each part of it can move along the view by a different amount. This is invisible, and then every corner covers the right things.

Reatom keeps the state in [`src/model.ts`](src/model.ts). Each part has an atom with its pose, and everything else follows:

```ts
const state = computed(() => settle(level, poses()))
const graph = computed(() => graphOf(compiled, state()))
```

The model does not know about pixels. [`src/view/stage.ts`](src/view/stage.ts) draws it with three.js, and `@reatom/jsx` draws the buttons and the texts.

[`src/engine/solver.ts`](src/engine/solver.ts) searches everything a player can do. The hint uses it, and so do the tests.

## Tests

```sh
pnpm test            # every level can be solved, only with an illusion, from anywhere
pnpm dev --port 5199 # then, in another terminal:
pnpm test:play       # plays all levels with real touches, then clumsy ones, and looks for texts
```

## The public link

The link above always opens the newest tested version. [`live.html`](live.html) names the commit that starts. After a change: push it, open the link with `#commit=` and the new commit at the end, play, and then write this commit into `tested` in `live.html`.

## A new level

A level is a file in [`src/levels`](src/levels). `PartBuilder` puts blocks into rigid parts, and a part with a `mover` can turn or slide. Add the level to `index.ts` and run `pnpm test`: it prints the shortest solution, and it fails when the level can be solved without an illusion or when parts cut into each other.
