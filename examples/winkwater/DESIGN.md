# Winkwater: the design

A puzzle game for a phone, for a child of about six. The player turns a garden in the sky with one finger. What touches in the picture is joined.

Two designers worked on this independently (A and B). One critic for each design judged it, first from the pictures alone, then with the text. This document is the combined result. The base is design A. All statements about children are guesses until a child has played.

The screen shows the name of the game and icons. It shows no other text.

## Lore

1. Wink is a watering can with one eye, and what touches in the picture touches for Wink.
2. All gardens were once one large flower, and dandelions carried its pieces into the sky.
3. The pieces are dry now, and their buds are closed and wait.
4. Wink waters each garden: it turns green, the dandelion lets go, and a small cloud leads to the next garden.
5. At sunrise the eleven gardens become one flower again. Each petal sings.

## Rules of the world

1. **What touches in the picture is joined,** for feet, for water and for the two halves of a butterfly.
2. **Water makes things grow, and grown things stay.** Nothing that has grown can be removed.
3. **Flowers look at the player.** The light comes from the side of the player.

| Object              | Rule                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| Cloud               | One cloud. It rains into the spring of the garden, and after the win it leads to the next one          |
| Stone path          | For feet. Flat gates                                                                                   |
| Channel             | For water. A bare gutter without stone, round gates. Too narrow for feet                               |
| Bud at a water gate | The joint works at once. Water that runs over it makes the bud grow, and the stem stays after the turn |
| Pool with a leaf    | Water that arrives lifts the leaf. When the water stops, the leaf sinks slowly                         |
| Cup flower          | Catches water and keeps it. It gives it away when its other side is joined                             |
| Fern                | Drinks once and becomes a floor                                                                        |
| Bamboo, lotus       | The finger pulls the bamboo and turns the lotus                                                        |
| Orange stripes      | Only on handles that the finger can move. Nothing else has them                                        |
| Sunflower           | Turns to the player in quarters. When Wink stands on it, it bends and stays                            |
| Butterfly           | Lives when its halves join. It opens the closed flower in the path, and the petals are a floor         |
| Dandelion           | Holds a dry garden. After the win it flies away                                                        |
| Bees and ladybirds  | Come only into green gardens                                                                           |
| Wind                | The speed of the finger. It bends grass and moves no part                                              |

Wink leaves wet footprints on stone. A print stays with its stone, even when the lift moves or the player turns two islands apart. The stone dries in a few seconds. Grass and flowers bend as Wink walks by, then spring back.

A tap on open water sends a ripple across the pond. Another ripple starts where the reflected wing leaves the water. The ripples change the light on the water. The reflection stays in place so the wings can still meet.

Dry gardens are pale, not yellow, so orange stays free for the handles.

## Mechanics

| #   | Mechanic                                                                   | From | New idea                            | Risk   |
| --- | -------------------------------------------------------------------------- | ---- | ----------------------------------- | ------ |
| 1   | Stem: water that crosses a joint leaves a stem, which stays after the turn | A    | Store a view                        | Middle |
| 2   | Stream: water runs over joints and lifts Wink                              | A    | Join a way for something else       | Low    |
| 3   | Reflection: the missing wing is in the water                               | A    | The partner is not a real object    | Middle |
| 4   | Cup and fern: water waits while the view changes                           | B    | Save now, use later                 | Middle |
| 5   | Butterfly: join a figure, not a road                                       | A    | Partly new                          | Low    |
| 6   | Sunflower: the turn moves a part, the weight of Wink stops it              | A    | The look is a tool                  | High   |
| 7   | Bamboo and lotus: lift and turn                                            | A    | None. They change which views exist | Low    |

Prototypes came first for 1, 4 and 6. Three new players tested them, each one mechanic, from pictures only. They are AI agents, not children.

| Prototype    | Solved    | Hints asked | Understood | Fun    | Decision |
| ------------ | --------- | ----------- | ---------- | ------ | -------- |
| Stem         | 6 actions | 0           | 4 of 5     | 5 of 5 | Stays    |
| Cup and fern | 8 actions | 0           | 5 of 5     | 4 of 5 | Stays    |
| Sunflower    | 8 actions | 0           | 4 of 5     | 5 of 5 | Stays    |

What changed after them: a grown stem is shown from the side for two seconds. A bud that finds no gate reaches out and comes back. The sunflower answers a touch and stands beside Wink. In each garden, both ends stay visible on the way into a view, and a test measures it.

## Levels

| #   | New idea                                                         | Moment                                                |
| --- | ---------------------------------------------------------------- | ----------------------------------------------------- |
| 1   | What touches in the picture joins                                | Two islands are one, and after the win they are apart |
| 2   | Stream                                                           | The water rises under Wink                            |
| 3   | Stem: one stream over two gaps that never close in the same view | After the turn the stem still carries the water       |
| 4   | Bamboo                                                           | Wink rides up through the picture                     |
| 5   | Cup and fern                                                     | The cup carries its water into another view           |
| 6   | A stem and a joint in one stream                                 | The water runs over three islands                     |
| 7   | Sunflower                                                        | It looks at the player                                |
| 8   | Butterfly of two halves                                          | Two halves become one living animal                   |
| 9   | Reflection                                                       | A wing leaves the water                               |
| 10  | The order: lift, grow, join                                      | The flower opens above the stream                     |
| 11  | Mega garden. One view joins the butterfly and the high path      | One walk crosses the petals and the last gap          |

Garden 11 opens after Garden 10. Wink rides a bamboo lift to cross the first gap. A stem carries water to the second channel. The stream lifts Wink three tiles on a lily. The last view joins the butterfly and the high path together. The butterfly opens a bridge of petals. If the player turns away, the petals stay open and the high path separates. Wink waters a flower with eleven outer petals in the colours of the menu.

The gardens with a long stream show the passage of a day. Garden 3 starts at dawn. The sun is high in Garden 6. Garden 10 goes from dusk to night. Garden 11 starts under the same moon. Water opens the outer petals first. A wave moves around the flower and in towards its centre. As it opens, the sky and the light on the islands return to dawn. The player can still turn the garden.

The last sunrise fades into a flower with one petal for each garden. A bell plays as each drop of dew lights up. The butterfly lands on the last note. The player can tap the drops or use Tab and Enter to play the melody in any order. The arrow repeats the song. After Garden 11, a music note in the menu opens the scene again. With reduced motion, the flower starts open and the butterfly rests on it.

Garden 1 is one island, cut in two, and one half is moved along the line of one view. From there the whole island closes: path, grass, earth and a flower arch. The title shows it whole and green. After "play" the garden turns, breaks and falls asleep.

## The turning gardens

The two drops on the title, menu and musical ending lead to a second map. Its progress is separate. The first eleven gardens and their song keep their original order.

In one view the two halves of the gutter meet. The spring fills Wink with two drops on the central island. In the other view the two halves of each level path meet. The water stays in the can when the gutter separates. Tap an unopened flower to walk there and give it one drop. Tap the centre to return. The two drops above the scene show what is left.

| Garden | What changes                                                       | What to try                                        |
| ------ | ------------------------------------------------------------------ | -------------------------------------------------- |
| Spring | One fill is enough for both buds.                                  | Swipe across the sky or tap the gutter.            |
| Stairs | The two staircases move in opposite directions.                    | Slide a striped handle or use the stair button.    |
| Wall   | A quarter turn makes the wall a floor. The spring tips and spills. | Tap the wall flower or use the corner button.      |
| Refill | Three flowers need two trips to the spring.                        | Return to the centre and set the spring upright.   |
| Crown  | Four flowers grow on two floors. The lower wall also has stairs.   | Carry the second drop through a change of gravity. |

All controls also take Tab and Enter. The hand shows the next step from the current position. The flower row gives an optional order. Tap it for a hint towards the star. In a different order the garden still blooms. A star brings a butterfly and stays on the map. A star in Stairs opens a path to Refill. A star in Wall opens a path to Crown. The ordinary arrow still leads to the next garden.

The camera turns continuously under a finger and settles in one of two views. The far halves of the paths and the aqueduct sit at different depths along the two sight lines. A walk crosses the depth change only in the aligned view. The camera and the steps stay still until Wink lands. The rules and hints use the same search. Run `node test/turns.mjs --url <game-url>` to check the controls, the projected joints, the walks and saved progress at 30 and 60 frames per second.

## What a person changed

A person played the prototype and asked: "Why grow something if it is already connected?" In that version, a joint with a bud was closed until Wink watered it. This broke the first rule of the game. Now every joint works at once. Growing is no task: it happens when water crosses the joint. Stems exist only for water, because feet do not need them.

A fourth new player tested this version, gardens 1 to 3, from pictures only. All three were solved without asking for a hint. Garden 3 got 4 of 5 for "understood" and 5 of 5 for "fun".

| What the player did not understand                     | Repair                                                     |
| ------------------------------------------------------ | ---------------------------------------------------------- |
| No sign of progress while turning                      | Both ends of a gap turn green as the look comes nearer     |
| The way is open, but nothing says that a tap is needed | Drops of water run to the flower, then the hand taps on it |
| A tap on the flower did not work in garden 2           | The whole flower can be tapped                             |
| The fountain rose before the water arrived             | It waits for the water                                     |
| Wink was lost behind islands                           | A soft shape shows Wink through them                       |

## What the critics changed

| Problem                                                        | Repair                                                                                                   |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Start views hide Wink or the first gates                       | A test: in the start view Wink, the goal and the first pair are visible                                  |
| A water drop as the help button looks like "pour"              | The help button is a hand. It also comes after repeated wrong tries                                      |
| A wrong try gets no clear answer                               | Each wrong try shows what is missing: the drop falls beside the gate, the wrong wing shows its pale back |
| Feet and water ways look the same                              | Different material, width and gate shape                                                                 |
| A tap on the root removes the bridge                           | Removed. Stems stay                                                                                      |
| The finale is made of ten equal pieces, and its stem has a gap | Each piece keeps the landmark of its garden. The stem is closed. Wink stands on it                       |
| Wink only watches                                              | Wink walks in every level and pours at the end of each                                                   |

## Checks for the picture

1. Water falls only where the player can use it: from an open gate of the puzzle. No waterfall for decoration.
2. On a phone of 320 pixels, the way that Wink can walk is clear in each view, also next to the large flower and the leaf on the pool.
3. Readability is judged in the dry state. The player looks at it most of the time.
4. The finale is a puzzle. The player turns the sky, and the camera does not help.

## Refused

| Idea                                    | From | Reason                                                                                                |
| --------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------- |
| Snail that moves when a house hides it  | A    | Action, cause and answer are all invisible. A chance solution is likely                               |
| Tap a stem to roll it up                | A    | A child who wants to cross removes the bridge                                                         |
| Empty can as the answer to a wrong try  | A    | It says "no water", but the direction is wrong                                                        |
| Hanging pots as the world               | B    | The big pots hide joints, and the ways are too short for walking                                      |
| Reflection in the eye as an explanation | B    | A cut of a film does not explain it. Playing does                                                     |
| Spring that sinks under a full cup      | B    | Its steps are the same as those of the cup alone. The leaf on the pool already shows weight and water |
| Arm with one lip                        | B    | The first natural tap turns it the wrong way, and the lotus already turns                             |
| Two rings at the same time, as a level  | B    | The views are too close to each other. Level 6 joins two gaps in one stream                           |
| Eight small clouds as a counter         | B    | Two kinds of clouds. The green gardens in the menu show the progress                                  |
