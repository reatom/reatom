## Design system

Gallery controls go through `src/design-system`. A new theme is a typed registry entry with complete resolved states for every control role, both modes, and both `app` and `viewer` surfaces.

- Feature components supply actions, selected/checked values, labels, size, and layout. They do not set hover, press, selected-hover, or focus colors.
- Theme decoration CSS may style paper, frames, halftone, glass materials, and other noninteractive chrome. It must not restyle `[data-ui]` control paint in any state, including rest. Layout (`width`, `height`, `padding`, position) may stay on the consumer `css` prop; the recipe uses `:where()` so those rules win.
- Themes change how the interface looks, never what it says. Decoration CSS adds no words, numbers or slogans, and the app name stays the same in every pack.
- Isolated stories wrap in `StoryWrapper`, which uses the same `ThemeRoot` as the app. Pass `pack` and `mode` for specimens so they do not mutate saved preferences.
- Add control checks to the registry matrix rather than copying state CSS into a feature story.

## Testing

Read the [Gallery Storybook guide](.storybook/README.md) for playback,
commands and the Kahraman vocabulary. The [test map](docs/testing.md)
links the scenarios to their Storybook and Reatom runners.

Treat the tests as the specification. Reproduce a bug before fixing it.
Use the same product vocabulary in model tests and playable stories.
Keep the reason for a surprising rule next to its check or in a typed
fixture. Link to the executable example wherever the rule needs explaining.
