# Lanternturn

A small puzzle game for a phone. The roads fell apart, and Pim, a robot, wants to light the lanterns. The player turns the world with one finger until the pieces meet on the screen. The rule is the same as in [Lanternfold](../lanternfold): **if two floors look connected, they are connected**.

**[Play it](https://htmlpreview.github.io/?https://github.com/reatom/reatom/blob/t3/lanternturn-find-the-view/examples/lanternturn/live.html)**, best on a phone.

- **Swipe** to look from another side. Close to the right view, a line of light shows how far the two ends are apart, and then the picture goes there by itself.
- **Tap** a place to go there.
- **Drag** a wheel to turn a boat, or a lift to pull it up and down. Pim can ride on both.
- **The lamp button** shows the next move. It also comes when nobody plays for a while.

```sh
pnpm install
pnpm dev
```

The game has no server and no files to load. Progress stays in `localStorage`. **There is no text on the screen**, only the name of the game and icons. The buttons have names for a screen reader, in English and Russian.

## Seven levels

| Level | File     | Idea                                                                   |
| ----- | -------- | ---------------------------------------------------------------------- |
| 1     | `look`   | One view makes the whole road.                                         |
| 2     | `two`    | The road needs two views, one after the other.                         |
| 3     | `rise`   | From below the island is too steep. A lift changes which views exist.  |
| 4     | `ferry`  | A boat takes Pim in through one view and lets Pim out through another. |
| 5     | `behind` | A tower hides the road. Down, it opens the view; up, it carries Pim.   |
| 6     | `pair`   | A boat and a lift can meet only when both are in the right place.      |
| 7     | `finale` | All of this, with four views.                                          |

After a win the camera swings to the side, and a line of light shows how far apart the gates really are.

## How it works

The camera is parallel. So two open ends of a path land on the same place of the screen in **exactly one direction**: along the line between them. Nobody has to try all angles. [`src/views.ts`](src/views.ts) takes every pair of ends, gets that direction, and checks that nothing hides the two floors. The result is the complete list of views for one pose of the parts.

- **Only ends can join.** They have a gate, and every other side has a low wall. So a floor that only lies behind another one never looks like a way.
- **The pull.** The picture holds some degrees around a view and pulls a little before that. Long gaps need a better aim, but it is never a hunt for a pixel.
- **The model.** A level is the pose of the parts, the direction of the camera and the place of Pim. Everything else is computed:

```ts
const scene = computed(() => scenes(state())) // views that exist for this pose
const seen = computed(() => pull(look(), scene().views)) // what the camera shows
const graph = computed(() => scene().graphs[seen().view] ?? scene().still) // where Pim can go
```

The engine, the robot, the sounds and the menus come from [Lanternfold](../lanternfold). Only what is new for free views lives here.

## Tests

```sh
pnpm test            # the rules of every level
pnpm dev --port 5299 # then, in another terminal:
pnpm test:play       # real touches, clumsy fingers, and finished pictures from all sides
```

[`test/rules.ts`](test/rules.ts) searches everything a player can do. It fails when a level works without a view or without one of its parts, when somebody can get stuck, when a joint exists that the level does not name, when a floor is half hidden at a joint, or when a part cuts into something on its way.

## The public link

The link above always opens the newest tested version. [`live.html`](live.html) names the commit that starts. After a change: push it, open the link with `#commit=` and the new commit at the end, play, and then write this commit into `tested` in `live.html`.

## Build on it

This part is for a developer who wants other levels, or another look, on the same engine. [NOTES.md](NOTES.md) says what went wrong, what no check finds, and what a new rule would touch.

### How a level is described

A level is a file in [`src/levels`](src/levels). [`ferry.ts`](src/levels/ferry.ts) is a good first one to read. All numbers are tiles: a cube at `[x, y, z]` has its floor at `y + 0.5`.

- **A part** is a rigid group of blocks. `groups[0]` is the land and never moves. A part with a `mover` moves:
  - `{ kind: 'turn', axis: 'y', pivot, start }` has four poses, 0 to 3. Each one is a quarter turn, and `+x` goes to `-z` first.
  - `{ kind: 'slide', dir: '+y', min, max, start, pace }` goes up and down. `pace` is the number of floors for one notch. Slides to the side are not supported: seen along their way, they would not move on the screen.
  - `boatAt` and `liftAt` in [`build.ts`](src/levels/build.ts) make the two usual ones.
- **A gate** is an entry in `ends`: `{ at, out, group }`. `at` and `out` say where the gate is in **pose 0** of its part, also when the part begins in another pose. Only gates can join. All other sides get a low wall by themselves.
- **A joint** is an entry in `wanted`: `{ state, ends: [i, k] }`, with the poses of the parts and two gates by index. A part that is not in `state` does not matter. The list does not create joints. It says which ones you expect, and the test compares it with what really exists. `covered` does the same for joints that a part hides completely.
- **The camera** has `look` (where it begins) and `pitch` (how low and how high it can go). A joint outside of `pitch` does not exist. `rise` is built on this. With `opening` the level begins from another side, and the camera moves to `look`.

The gap between two gates decides everything. Its direction is the view, so `(1, 2, 2)` always means yaw 27° and pitch 42°. Short gaps forgive more: the picture holds for 0.45 tiles on the screen, but never less than 4° and never more than 8°.

### What the solver knows

A position is the poses of the parts, the view, and the place of Pim. Walking is free. A turn to a view and one notch of a part cost one move each. Two rules are easy to forget:

- A part can always move, except during a step of Pim. If Pim stands on it, Pim rides.
- A joint opens only when the parts **and** the camera have come to rest.

`inspect(level)` in [`test/rules.ts`](test/rules.ts) gives the solution, all positions, all joints, and the rules. A level is right when every rule returns an empty list.

### How to find a layout

Do not place islands by hand and hope for a view. Go the other way: choose the gaps, and build the chain from joint to joint. Then every wanted joint exists from the beginning, and only the accidents are left to check. [`tools/layout.ts`](tools/layout.ts) does this:

```sh
node tools/layout.ts search 40 1   # 40 seconds, seed 1: the best layouts with a boat and a lift
node tools/layout.ts joints ferry  # every joint of a level, and what is wrong with it
node tools/layout.ts free ferry    # where a garden (1), a tree (2) or a tower (3 to 5) can stand
```

For another idea, write another `chain()`. Most layouts fail because a floor is half hidden, so expect one good layout in some thousand. The order that worked: search, write the bare level, copy the joints into `wanted`, ask for the free places, and only then build houses and trees.

### Another look

- **No text.** No sentence, no level name, no thanks. If something is not clear, change the picture, the light, the camera or the sound. [`quiet.mjs`](../lanternfold/test/quiet.mjs) reads every screen and fails when it finds a word.
- Colours are a `Mood` in [`moods.ts`](src/levels/moods.ts). **Tone 2 is only for parts that move.** It blinks until the first pull, and a roof in this tone looks like a handle.
- Trees, houses and other shapes are `Decor` in [`mesh.ts`](../lanternfold/src/view/mesh.ts). The rules know only blocks. A shape that is wider than its tile can hide a joint, and only the picture check sees that.
- High things belong behind the lantern, seen from the **last** view. Otherwise the goal is hidden in the best moment.
- The robot is [`robot.ts`](../lanternfold/src/view/robot.ts). The stage needs only `root`, `material`, `update`, and the short gestures `joy`, `no` and `wave`.

### The checks in a browser

They need a running server, `pnpm dev --port 5299`, or any other address.

```sh
node test/picture.mjs [url]                       # finished pictures from all sides, in all poses
node test/touch.mjs [url]                         # one finger with three jobs
node ../lanternfold/test/quiet.mjs [url] lanternturn # no text on any screen
node test/play.mjs [--url …] [--levels 1,5] [--log] [--shots dir] [--video dir]
```

`picture.mjs` draws every picture twice, the second time in the opposite order. A difference means two faces at the same depth, which flicker on a phone. It also reads the colours on both sides of every joint. `play.mjs` follows the same way that the hand shows to the player, with a finger that aims badly.

### Traps

- **Half hidden joints.** Two edges meet, but a tower hides a part of the floor. A player sees "almost connected", and any answer of the game is wrong. The test forbids it. Hidden completely is fine.
- **Floors that only overlap.** A floor that slides behind another one looks like a crossing. This is why gates and low walls exist.
- **Stairs from behind** are a row of teeth and look like a drawing fault. They have side walls, 0.012 tiles in front of the steps. With the walls at the same depth, 92 of 99 pictures flickered.
- **A part lands inside a view.** The camera then has to move some degrees. Until it is there, the way must stay closed, or Pim walks over a visible gap.
- **A swipe that begins on a part.** A tall tower catches many fingers. A swipe to the side on a lift turns the scene, and the hand never begins on a part.
- **The cache of the public link.** The file host can give out the old `live.html` for some minutes after a push. Test with `#commit=`, and check the version in the console before somebody plays.
- **`@keyframes` in the `css` prop.** Browsers drop them inside of a rule. They live in a global `<style>`.
