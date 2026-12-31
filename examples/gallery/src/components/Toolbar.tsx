import { atom, onEvent } from '@reatom/core'

import { Button, ChoiceButton, IconButton } from '../design-system'
import { registerGlassSurface } from '../glassSurfaces'
import { isFileSystemAccessSupported } from '../filesystem'
import {
  canUndoPaste,
  clearSelection,
  copiedLook,
  copyEdits,
  hasOpenFolder,
  pasteEdits,
  pasteStatus,
  pickAndOpenFolder,
  resetOpenedFolder,
  searchQuery,
  selectAllImages,
  selectedCount,
  setViewMode,
  viewMode,
  themePack,
  undoPaste,
} from '../model'
import { pack } from '../themeVars'
import {
  CopyEditsIcon,
  FilterIcon,
  FullscreenIcon,
  GalleryMarkIcon,
  GridIcon,
  InstantCameraIcon,
  ListIcon,
  PasteEditsIcon,
  SearchIcon,
  SettingsIcon,
  TableIcon,
  UndoIcon,
} from './Icons'
import { ThemeToggle } from './ThemeToggle'
import { packChromeEndInset, shellEndInset } from './panelLayout'
import {
  activeFilterCount,
  filterPanelOpen,
  settingsPanelOpen,
  toggleFilterPanel,
  toggleSettingsPanel,
} from './panelState'

const FullscreenToggle = () => {
  const isFullscreen = atom(false, 'toolbar.isFullscreen')
  let pending = false

  return (
    <IconButton
      label={() => (isFullscreen() ? 'Exit Full Screen' : 'Full Screen')}
      selected={isFullscreen}
      disabled={!document.fullscreenEnabled}
      ref={() => {
        const syncFullscreen = () => {
          isFullscreen.set(
            document.fullscreenElement === document.documentElement,
          )
        }
        syncFullscreen()
        return onEvent(document, 'fullscreenchange', syncFullscreen)
      }}
      onClick={() => {
        if (pending) return
        pending = true
        const transition = document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
        transition
          .catch((error) => console.warn('Unable to toggle full screen', error))
          .finally(() => {
            pending = false
          })
      }}
    >
      <FullscreenIcon />
    </IconButton>
  )
}

export const Toolbar = () => (
  <header
    id="gallery-toolbar"
    ref={registerGlassSurface('panel')}
    style:margin-right={() =>
      shellEndInset(
        settingsPanelOpen(),
        filterPanelOpen(),
        packChromeEndInset(themePack()),
      )
    }
    css={`
      display: flex;
      align-items: center;
      gap: calc(12px + var(--shadow-clearance, 0px));
      padding: 10px
        calc(var(--header-inline-pad, 18px) + var(--shadow-clearance, 0px))
        calc(10px + var(--shadow-clearance, 0px)) var(--header-inline-pad, 18px);
      margin-right: calc(
        var(--chrome-end-inset, 0px) + var(--app-panel-inset, 0px)
      );
      background: var(--toolbar-bg);
      background-image: var(--surface-bg-image);
      background-size: var(--surface-bg-size);
      border-bottom: var(--border-width) var(--border-style) var(--card-border);
      backdrop-filter: var(--toolbar-backdrop-filter);
      box-shadow:
        var(--glow),
        0 12px 32px var(--shadow);
      clip-path: var(--surface-clip-path);
      flex-shrink: 0;
      min-height: 56px;
      z-index: 100;
      flex-wrap: wrap;

      @media (max-width: 900px) {
        & > div:empty {
          display: none;
        }

        /* Keep search and the utility buttons together on the second row. */
        &#gallery-toolbar > div:has(input) {
          flex: 1 0 calc(100% - 190px);
          min-width: 0;
          width: 100%;

          & > div,
          & input[type='search'] {
            min-width: 0;
            width: 100%;
          }
        }
      }

      @media (max-width: 600px) {
        &#gallery-toolbar {
          display: grid;
          grid-template-columns: auto minmax(0, 1fr);
          grid-template-areas:
            'folder folder'
            'view tools'
            'selection search';
          padding-inline: 12px;
          gap: 8px;
        }

        & > div:first-child {
          grid-area: folder;
          column-gap: 4px;
        }

        & > [role='group'] {
          grid-area: view;
          justify-self: start;
        }

        & > div:last-child {
          grid-area: tools;
          justify-self: end;
        }

        & > [data-selection] {
          grid-area: selection;
        }

        & > div:has(input) {
          grid-area: search;
        }

        @media (min-width: 500px) and (max-height: 500px) {
          &#gallery-toolbar {
            grid-template-columns: auto minmax(0, 1fr) auto;
            grid-template-areas:
              'folder folder view'
              'selection search tools';
          }
        }

        &#gallery-toolbar:has([data-selection='true']) {
          grid-template-columns: auto minmax(0, 1fr);
          grid-template-areas:
            'folder folder'
            'view tools'
            'selection selection'
            'search search';
        }
      }

      @media (max-height: 500px) {
        &#gallery-toolbar:has(#gallery-brand) {
          min-height: 0;
          max-height: 32dvh;
          overflow: auto;
          align-content: start;
          padding-block: 6px;
          row-gap: 4px;
        }
      }
    `}
  >
    <div
      css={`
        display: flex;
        align-items: center;
        gap: 10px;
        flex-shrink: 0;
        flex-wrap: wrap;
        max-width: 100%;
      `}
    >
      <span
        id="gallery-brand"
        css={`
          font-size: 18px;
          font-weight: 700;
          color: var(--text-primary);
          letter-spacing: -0.3px;
          user-select: none;
          display: inline-flex;
          align-items: center;
          gap: 8px;
        `}
      >
        <span
          css={`
            width: 28px;
            height: 28px;
            border-radius: var(--radius-md);
            background:
              radial-gradient(
                circle at 30% 20%,
                var(--hero-glow-1),
                transparent 52%
              ),
              linear-gradient(135deg, var(--accent), var(--accent-hover));
            color: var(--accent-contrast);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            box-shadow:
              var(--glow),
              0 10px 24px var(--shadow);
          `}
        >
          <span
            css={`
              display: none;
              ${pack.container('polaroid')} {
                display: inline-flex;
              }
            `}
          >
            <InstantCameraIcon />
          </span>
          <span
            css={`
              display: inline-flex;
              ${pack.container('polaroid')} {
                display: none;
              }
            `}
          >
            <GalleryMarkIcon />
          </span>
        </span>
        <span
          css={`
            display: none;
            ${pack.container('polaroid')} {
              display: inline;
            }
          `}
        >
          Instant
        </span>
        <span
          css={`
            display: none;
            ${pack.container('blueprint')} {
              display: inline;
            }
          `}
        >
          Blueprint
        </span>
        <span
          css={`
            display: none;
            ${pack.container('obsidian')} {
              display: inline;
            }
          `}
        >
          Obsidian
        </span>
        <span
          css={`
            display: none;
            ${pack.container('minimal')} {
              display: inline;
            }
          `}
        >
          Minimal
        </span>
        <span
          css={`
            display: inline;
            ${pack.container('polaroid', 'blueprint', 'obsidian', 'minimal')} {
              display: none;
            }
          `}
        >
          Gallery
        </span>
      </span>

      <Button
        label="Open"
        onClick={() => pickAndOpenFolder()}
        disabled={!isFileSystemAccessSupported()}
        bracket
        title={
          isFileSystemAccessSupported()
            ? 'Open a local image folder'
            : 'File System Access is unavailable in this browser'
        }
      />

      {() => {
        if (!hasOpenFolder()) return null
        return (
          <Button
            appearance="quiet"
            label="Reset"
            onClick={() => resetOpenedFolder()}
            bracket
            title="Unload the current folder"
          />
        )
      }}
    </div>

    <div
      css={`
        width: 1px;
        height: 24px;
        background: var(--border);
        flex-shrink: 0;
      `}
    />

    <div
      role="group"
      aria-label="View mode"
      css={`
        display: flex;
        align-items: center;
        gap: calc(4px + var(--shadow-clearance, 0px));
        flex-shrink: 0;
      `}
    >
      <ChoiceButton
        label="grid view"
        selected={() => viewMode() === 'grid'}
        onClick={() => setViewMode('grid')}
        size="icon"
      >
        <GridIcon />
      </ChoiceButton>
      <ChoiceButton
        label="list view"
        selected={() => viewMode() === 'list'}
        onClick={() => setViewMode('list')}
        size="icon"
      >
        <ListIcon />
      </ChoiceButton>
      <ChoiceButton
        label="table view"
        selected={() => viewMode() === 'table'}
        onClick={() => setViewMode('table')}
        size="icon"
      >
        <TableIcon />
      </ChoiceButton>
    </div>

    <div
      css={`
        width: 1px;
        height: 24px;
        background: var(--border);
        flex-shrink: 0;
      `}
    />

    <div
      data-selection={() => selectedCount() > 0}
      css={`
        flex-wrap: wrap;
        max-width: 100%;
        display: flex;
        align-items: center;
        gap: calc(8px + var(--shadow-clearance, 0px));
        flex-shrink: 0;
      `}
    >
      {() => {
        const count = selectedCount()
        const status = pasteStatus() || (count ? `${count} selected` : '')
        if (!status) return null
        return (
          <span
            role="status"
            css={`
              font-size: 13px;
              color: var(--text-primary);
              font-weight: 500;
              white-space: nowrap;
              background: var(--accent-soft);
              border: var(--border-width) var(--control-border-style)
                var(--card-border);
              border-radius: var(--radius-round);
              padding: 4px 9px;
            `}
          >
            {status}
          </span>
        )
      }}
      <Button
        appearance="quiet"
        label="Select all"
        onClick={() => selectAllImages()}
        bracket
      />
      <span style:display={() => (selectedCount() > 0 ? 'contents' : 'none')}>
        <Button
          appearance="quiet"
          label="Clear selection"
          onClick={() => clearSelection()}
          bracket
        />
        <IconButton
          label="Copy edits"
          title="Copy light and colour of the selected photo"
          disabled={() => selectedCount() !== 1}
          onClick={copyEdits}
        >
          <CopyEditsIcon />
        </IconButton>
        <IconButton
          label="Paste edits"
          title="Paste light and colour to the selected photos"
          disabled={() => !copiedLook() || pasteEdits.pending() > 0}
          onClick={() => void pasteEdits().catch(() => {})}
        >
          <PasteEditsIcon />
        </IconButton>
      </span>
      <span style:display={() => (canUndoPaste() ? 'contents' : 'none')}>
        <IconButton label="Undo paste" onClick={undoPaste}>
          <UndoIcon />
        </IconButton>
      </span>
    </div>

    <div css="flex: 1;" />

    <div
      css={`
        display: flex;
        align-items: center;
        gap: calc(8px + var(--shadow-clearance, 0px));
        flex-shrink: 0;
      `}
    >
      <div css="position: relative; display: flex; align-items: center;">
        <span
          css={`
            position: absolute;
            left: 10px;
            display: inline-flex;
            font-size: 16px;
            color: var(--text-muted);
            pointer-events: none;
          `}
        >
          <SearchIcon />
        </span>
        <input
          type="search"
          placeholder="Search images..."
          aria-label="Search images"
          model:value={searchQuery}
          css={`
            width: 190px;
            height: 32px;
            padding: 0 11px 0 32px;
            font-size: 13px;
            background: var(--input-bg);
            border: var(--border-width) var(--control-border-style)
              var(--input-border);
            border-radius: var(--radius-round);
            color: var(--text-primary);
            outline: none;
            transition: all 0.15s ease;

            &::placeholder {
              color: var(--text-muted);
            }
            &:focus {
              border-color: var(--accent);
              box-shadow:
                0 0 0 3px var(--focus-ring),
                var(--glow);
            }
          `}
        />
      </div>
    </div>

    <div
      css={`
        width: 1px;
        height: 24px;
        background: var(--border);
        flex-shrink: 0;
      `}
    />

    <div css="display: flex; align-items: center; gap: calc(4px + var(--shadow-clearance, 0px)); flex-shrink: 0;">
      <IconButton
        label={() => {
          const count = activeFilterCount()
          return count > 0 ? `Filters, ${count} active` : 'Filters'
        }}
        title="Filters"
        expanded={filterPanelOpen}
        onClick={() => toggleFilterPanel()}
        css="position: relative;"
      >
        <FilterIcon />
        <span
          aria-hidden="true"
          data-visible={() => activeFilterCount() > 0}
          css={`
            &[data-visible='false'] {
              display: none;
            }
            position: absolute;
            top: 2px;
            right: 2px;
            width: 14px;
            height: 14px;
            font-size: 9px;
            background: var(--accent);
            color: var(--accent-contrast);
            border-radius: var(--radius-round);
            display: flex;
            align-items: center;
            justify-content: center;
          `}
        >
          {activeFilterCount}
        </span>
      </IconButton>

      <IconButton
        label="Settings"
        expanded={settingsPanelOpen}
        onClick={() => toggleSettingsPanel()}
      >
        <SettingsIcon />
      </IconButton>

      <FullscreenToggle />
      <ThemeToggle />
    </div>
  </header>
)
