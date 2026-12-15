import {
  atom,
  type AtomLike,
  computed,
  effect,
  peek,
  reatomListMap,
  wrap,
} from '@reatom/core'

import {
  interactive,
  soft,
  truncate,
  Icon,
  tokens,
  type,
} from '../design-system'
import {
  collectionTagText,
  copyValueText,
  fieldPath,
  isExpandableValue,
  createInspectorFields,
  formatLeaf,
  type InspectorFieldModel,
  type InspectorHooks,
  INSPECTOR_PAGE_SIZE,
  type InspectorTone,
  collectionPreviewBody,
  readFieldPage,
} from './model'

export interface InspectorProps {
  /** Value to render. Pass an atom so later writes reuse this tree. */
  value: AtomLike<unknown>
  hooks?: InspectorHooks
  /** Root starts open. Nested values start closed until the caret is used. */
  defaultExpanded?: boolean
  /** Observable cell prefix, rendered as `name = `. */
  name?: string
}

let serial = 0

const nextName = (slot: string) => {
  serial += 1
  return `_Admin.inspector.${slot}.${serial}`
}

const toneColor: Record<InspectorTone, string> = {
  text: tokens.text1,
  string: tokens.info,
  number: tokens.success,
  boolean: tokens.warning,
  null: tokens.warning,
  undefined: tokens.warning,
  date: tokens.success,
  regexp: tokens.success,
  symbol: tokens.accent,
  function: tokens.accent,
  error: tokens.error,
  forbidden: tokens.accent,
  empty: tokens.text3,
  key: tokens.accent,
}

const buttonCss = `
  ${interactive}
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: var(--row-height);
  border: 0;
  border-radius: var(--admin-radius-4);
  padding: 0;
  margin: 0;
  font: inherit;
  color: ${tokens.text2};
  background: transparent;
  &:hover, &:focus-visible {
    color: ${tokens.text1};
    background: ${tokens.surface3};
    outline-offset: -2px;
  }
`

const inspectorCss = `
  ${type.data}
  --row-height: 24px;
  @media (pointer: coarse) { --row-height: 32px; }
  min-width: 0;
  overflow-x: auto;
  color: ${tokens.text1};
  line-height: 18px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  container-type: inline-size;
  /* Only siblings share the action track. A branch without links uses zero width. */
  & > [data-inspector-value], & [data-branch]:not([hidden]) {
    display: grid;
    grid-template-columns: var(--row-height) max-content minmax(0, 1fr) var(--row-height);
    min-width: calc(2 * var(--row-height) + 10ch);
  }
  & [data-branch] > [data-inspector-value], & [data-line] {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: subgrid;
    min-width: 0;
  }
  & [data-line] {
    position: relative;
    align-items: start;
    border-radius: var(--admin-radius-4);
  }
  & [data-line]:is(:hover, :focus-within) {
    background: ${soft(tokens.accent, 9)};
  }
  & [data-line] > [data-label], & [data-links] {
    grid-column: 2;
    display: flex;
  }
  & [data-content] {
    grid-column: 3;
    display: flex;
    align-items: start;
    min-width: 0;
  }
  & [data-label], & [data-inspector-leaf] {
    padding-block: calc((var(--row-height) - 18px) / 2);
    min-width: 0;
  }
  & [data-label] {
    box-sizing: border-box;
    flex: none;
    max-width: 33.333cqi;
    color: ${tokens.accent};
    padding-right: 1ch;
    display: flex;
    align-items: baseline;
  }
  & [data-label] > span:first-child { min-width: 0; ${truncate} }
  & [data-content]:has(> [data-summary]) > [data-label] {
    max-width: min(33.333cqi, max(4ch, 100% - 10ch));
  }
  & [data-summary] {
    container: inspector-summary / inline-size;
    flex: 1;
    display: flex;
    align-items: baseline;
    min-width: 0;
  }
  & [data-summary] > button {
    color: ${tokens.text1};
    flex-shrink: 0;
    max-width: calc(100% - 1ch);
  }
  & [data-summary]:has([data-inspector-preview]:not(:empty)) > button {
    max-width: calc(100% - 4ch);
  }
  & [data-tag] { ${truncate} }
  & [data-open] {
    white-space: pre;
    flex: none;
  }
  & [data-arrow] {
    position: absolute;
    inset: 0 auto auto 0;
    display: grid;
    place-items: center;
    width: var(--row-height);
    height: var(--row-height);
    color: ${tokens.text2};
    border-radius: var(--admin-radius-4);
  }
  & button:is(:hover, :focus-visible) [data-arrow] {
    background: ${tokens.surface3};
    color: ${tokens.accent};
  }
  & [data-inspector-preview]:not(:empty) {
    ${truncate}
    margin-inline: 1ch;
    min-width: 1ch;
  }
  @container inspector-summary (width < 16ch) {
    & [data-inspector-preview]:not(:empty)::before { content: '…'; }
    & [data-inspector-preview] > span { display: none; }
    & [data-summary]:has([data-inspector-preview]:not(:empty)) > button {
      max-width: calc(100% - 2ch);
    }
    & [data-inspector-preview]:not(:empty) { margin-inline: 0; }
  }
  & [data-branch] {
    container-type: inline-size;
    grid-column: 3 / -1;
    margin-left: calc(var(--row-height) / -2);
    border-left: 1px solid ${tokens.border2};
  }
  & [data-end] {
    color: ${tokens.text2};
    grid-column: 3 / -1;
    line-height: var(--row-height);
  }
  & [data-tools] {
    grid-column: 4;
    display: flex;
    position: relative;
    user-select: none;
  }
  & [data-tools] button, & [data-links] button {
    width: var(--row-height);
    vertical-align: middle;
  }
  & [data-strip] {
    position: absolute;
    inset: 0 100% auto auto;
    display: flex;
    border-radius: var(--admin-radius-4);
    background: ${tokens.surface2};
    box-shadow: 0 0 0 1px ${tokens.border2};
  }
  & [data-tools] > button[aria-pressed=true] {
    background: ${tokens.surface3};
    color: ${tokens.accent};
  }
  @media (hover: hover) {
    & [data-line]:not(:hover, :focus-within) [data-tools] > button[aria-pressed=false] {
      opacity: 0;
    }
  }
  & [role=status]:not(:empty) {
    ${type.ui}
    position: absolute;
    inset: 0 100% auto auto;
    height: var(--row-height);
    padding-inline: var(--admin-space-8);
    white-space: nowrap;
    display: grid;
    place-items: center;
    background: ${tokens.surface2};
    color: ${tokens.success};
    border-radius: var(--admin-radius-4);
    pointer-events: none;
  }
  & [role=status][data-error=true] { color: ${tokens.error}; }
`

const LeafView = ({ value }: { value: AtomLike<unknown> }) => {
  const full = atom(false, nextName('string'))
  return (
    <span data-inspector-leaf="">
      <span
        data-tone={() => formatLeaf(value()).tone}
        style:color={() =>
          toneColor[formatLeaf(value(), full() ? 'full' : 'shallow').tone]
        }
      >
        {() => formatLeaf(value(), full() ? 'full' : 'shallow').text}
      </span>
      {() => {
        const current = value()
        if (typeof current !== 'string' || current.length <= 100 || full()) {
          return null
        }
        return (
          <button
            type="button"
            css={`
              ${buttonCss} margin-left: var(--admin-space-4);
              text-decoration: underline;
            `}
            on:click={() => full.set(true)}
          >
            Show truncated
          </button>
        )
      }}
    </span>
  )
}

const PreviewLine = ({
  value,
  hooks,
}: {
  value: AtomLike<unknown>
  hooks: InspectorHooks
}) => (
  <span data-inspector-preview="">
    {() =>
      collectionPreviewBody(value(), hooks).map((part) => (
        <span
          data-tone={part.tone}
          style:color={toneColor[part.tone]}
          css={part.tone === 'empty' ? 'font-style: italic;' : ''}
        >
          {part.text}
        </span>
      ))
    }
  </span>
)

interface Tree {
  hooks: InspectorHooks
  remaining: number
}

interface NodeProps {
  tree: Tree
  value: AtomLike<unknown>
  path: () => string
  parents: AtomLike<unknown>[]
  name?: string
  row?: InspectorFieldModel
  defaultExpanded?: boolean
}

const Tools = ({ value, path, tree }: NodeProps) => {
  const status = atom('', nextName('status'))
  const open = atom(false, nextName('tools'))
  let trigger: HTMLButtonElement
  const close = () => {
    trigger.focus({ preventScroll: true })
    open.set(false)
  }
  let request = 0
  let timeout: ReturnType<typeof setTimeout>
  const run = async (action: 'value' | 'path' | 'log') => {
    close()
    const id = ++request
    clearTimeout(timeout)
    let message = ''
    try {
      if (action === 'log') {
        console.log(path(), value())
        message = 'Logged'
      } else {
        const text =
          action === 'path' ? path() : copyValueText(value(), tree.hooks)
        await wrap(navigator.clipboard.writeText(text))
        message = action === 'path' ? 'Path copied' : 'Copied'
      }
    } catch (error) {
      message = error instanceof RangeError ? 'Too large' : 'Copy failed'
    }
    if (request !== id) return
    status.set(message)
    timeout = setTimeout(
      wrap(() => status.set('')),
      1600,
    )
  }
  return (
    <div
      data-tools=""
      on:keydown={(event) => {
        if (event.key !== 'Escape' || !open()) return
        event.stopPropagation()
        event.preventDefault()
        close()
      }}
      on:focusout={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          open.set(false)
      }}
      ref={() => () => {
        request++
        clearTimeout(timeout)
      }}
    >
      <button
        type="button"
        css={buttonCss}
        ref={(element) => {
          trigger = element
        }}
        aria-label={() => `Actions for ${path()}`}
        title={() => `Copy or log · ${path()}`}
        aria-pressed={open}
        on:click={() => {
          ++request
          status.set('')
          trigger.focus({ preventScroll: true })
          open.set(!open())
        }}
      >
        <Icon name="more" />
      </button>
      {() =>
        open() ? (
          <div data-strip="" role="group" aria-label="Value actions">
            {(
              [
                ['value', 'Copy value', 'copy'],
                ['path', 'Copy path', 'route'],
                ['log', 'Log to console', 'log'],
              ] as const
            ).map(([action, label, icon]) => (
              <button
                type="button"
                css={buttonCss}
                aria-label={() => `${label} for ${path()}`}
                title={() => `${label} · ${path()}`}
                on:pointerdown={(event) =>
                  event.currentTarget.focus({ preventScroll: true })
                }
                on:click={() => void run(action)}
              >
                <Icon name={icon} />
              </button>
            ))}
          </div>
        ) : null
      }
      <span
        role="status"
        data-error={() =>
          String(status() === 'Too large' || status() === 'Copy failed')
        }
      >
        {status}
      </span>
    </div>
  )
}

const Line = (props: NodeProps & { children: Element }) => {
  const { row, name } = props
  return (
    <div data-line="">
      {row ? (
        <div data-links="">
          {() =>
            row.actions().map((action) => (
              <button
                type="button"
                aria-label={action.label}
                title={action.label}
                data-testid="inspector-atom-link"
                css={buttonCss}
                on:click={(event: MouseEvent) => {
                  event.stopPropagation()
                  action.onClick()
                }}
              >
                <Icon name="timeline" />
              </button>
            ))
          }
        </div>
      ) : name ? (
        <span data-label="">
          <span title={name}>{`${name} =`}</span>
        </span>
      ) : null}
      <div data-content="">
        {row ? (
          <div data-label="">
            <span title={row.label}>{row.label}</span>
            <span>:</span>
          </div>
        ) : null}
        {props.children}
      </div>
      <Tools {...props} />
    </div>
  )
}

const CollectionView = (props: NodeProps) => {
  const { value, tree, parents, path, defaultExpanded } = props
  const { hooks } = tree
  // Bound eager work even for recursively shared references in broad trees.
  const auto =
    parents.length < 10 &&
    tree.remaining > 0 &&
    hooks.initiallyExpanded?.(peek(value)) === true
  if (auto) tree.remaining--
  const open = atom(defaultExpanded || auto, nextName('open'))
  const shown = atom(INSPECTOR_PAGE_SIZE, nextName('shown'))
  const truncated = atom(false, nextName('truncated'))
  const fields = createInspectorFields(nextName('fields'))
  const ancestors = [...parents, value]
  const fieldViews = reatomListMap(
    fields.rows,
    (row) => (
      <ValueView
        row={row}
        value={row.value}
        tree={tree}
        parents={ancestors}
        path={computed(
          () =>
            row.id.startsWith('map:') && value() instanceof Map
              ? `${path()}.get(${row.fieldKey()})`
              : fieldPath(path(), row.fieldKey(), row.tone),
          nextName('path'),
        )}
      />
    ),
    nextName('rows'),
  )
  const hasChildren = () => open() && fields.rows().size > 0
  const tag = computed(() => collectionTagText(value(), hooks), nextName('tag'))
  const close = () => (tag()?.arrayish ? ']' : '}')
  return (
    <>
      <Line {...props}>
        <div data-summary="" data-inspector-collection="">
          <button
            type="button"
            data-testid="inspector-expand"
            css={buttonCss}
            aria-expanded={open}
            on:click={(event: MouseEvent) => {
              event.stopPropagation()
              open.set((current) => !current)
            }}
          >
            <span data-arrow="">
              {() => <Icon name={open() ? 'chevron-down' : 'chevron-right'} />}
            </span>
            <span data-tag="">{() => tag()?.tag}</span>
            <span data-open="">{() => (tag()?.arrayish ? ' [' : ' {')}</span>
          </button>
          {() => (open() ? null : <PreviewLine value={value} hooks={hooks} />)}
          {() => (hasChildren() ? null : <span data-close="">{close}</span>)}
        </div>
      </Line>
      <div
        data-branch=""
        prop:hidden={() => !hasChildren()}
        ref={() => {
          const stop = effect(() => {
            const page = open() ? readFieldPage(value(), hooks, shown()) : null
            if (page) fields.sync(page.entries)
            else fields.clear()
            truncated.set(!!page?.truncated)
          }, nextName('sync'))
          return () => stop.unsubscribe()
        }}
      >
        {fieldViews}
        {() =>
          truncated() ? (
            <button
              type="button"
              css={`
                ${buttonCss} grid-column: 3 / -1;
                justify-self: start;
              `}
              on:click={() => shown.set((count) => count + INSPECTOR_PAGE_SIZE)}
            >
              … more
            </button>
          ) : null
        }
      </div>
      {() => (hasChildren() ? <div data-end="">{close}</div> : null)}
    </>
  )
}

const ValueView = (props: NodeProps) => {
  const { row, value, parents, tree } = props
  const shape = computed(() => {
    const item = value()
    if (!isExpandableValue(item, tree.hooks)) return 'leaf'
    return parents.some((parent) => parent() === item) ? 'cycle' : 'collection'
  }, nextName('shape'))
  return (
    <div
      data-inspector-value=""
      data-inspector-key={row?.fieldKey}
      data-inspector-id={row?.id}
    >
      {() =>
        shape() === 'collection' ? (
          <CollectionView {...props} />
        ) : (
          <Line {...props}>
            {shape() === 'cycle' ? (
              <span data-inspector-leaf="">[Circular]</span>
            ) : (
              <LeafView value={value} />
            )}
          </Line>
        )
      }
    </div>
  )
}

export const Inspector = ({
  value,
  hooks = {},
  defaultExpanded = false,
  name,
}: InspectorProps) => (
  <div data-reatom-name="Inspector" css={inspectorCss}>
    <ValueView
      value={value}
      tree={{ hooks, remaining: 32 }}
      parents={[]}
      path={() => '$'}
      defaultExpanded={defaultExpanded}
      name={name}
    />
  </div>
)
