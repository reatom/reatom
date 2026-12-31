import { Button } from '../design-system'
import { isFileSystemAccessSupported } from '../filesystem'
import { registerGlassSurface } from '../glassSurfaces'
import { pickAndOpenFolder } from '../model'
import { BauhausEmptyArt } from './BauhausArtwork'
import { GalleryMarkIcon } from './Icons'

export const EmptyState = () => {
  const fileSystemAccessSupported = isFileSystemAccessSupported()
  const emptyStateDescriptionIds = fileSystemAccessSupported
    ? 'empty-gallery-description'
    : 'empty-gallery-description empty-gallery-browser-support'

  return (
    <div
      id="gallery-empty"
      css={`
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 100%;
        padding: clamp(20px, 5vw, 48px);
        color: var(--text-secondary);
      `}
    >
      <div
        role="region"
        ref={registerGlassSurface('panel')}
        attr:aria-labelledby="empty-gallery-title"
        attr:aria-describedby={emptyStateDescriptionIds}
        css={`
          width: min(560px, 100%);
          flex-shrink: 0;
          padding: clamp(28px, 6vw, 48px);
          border: max(var(--border-width), 1px) var(--border-style)
            var(--border-strong);
          border-radius: var(--radius-xl);
          background-color: var(--surface-strong);
          box-shadow:
            var(--glow),
            0 20px 56px var(--shadow);
          backdrop-filter: var(--panel-backdrop-filter);
          clip-path: var(--surface-clip-path);
          display: grid;
          justify-items: center;
          gap: 20px;
          position: relative;
          overflow: hidden;

          > * {
            position: relative;
            z-index: 1;
          }
        `}
      >
        <BauhausEmptyArt />
        <div
          id="empty-gallery-mark"
          attr:aria-hidden="true"
          css={`
            width: 72px;
            height: 72px;
            border-radius: var(--radius-lg);
            background: var(--accent);
            color: var(--accent-contrast);
            display: grid;
            place-items: center;
            font-size: 34px;
            box-shadow: var(--glow);
            user-select: none;
          `}
        >
          <GalleryMarkIcon />
        </div>
        <h2
          id="empty-gallery-title"
          css={`
            font-size: clamp(28px, 5vw, 38px);
            line-height: 1.1;
            font-weight: 700;
            letter-spacing: -0.03em;
            color: var(--text-primary);
            margin: 0;
            text-align: center;
            text-wrap: balance;
          `}
        >
          No folder open
        </h2>
        <p
          id="empty-gallery-description"
          css={`
            font-size: 16px;
            margin: 0;
            text-align: center;
            max-width: 440px;
            line-height: 1.6;
            color: var(--text-secondary);
            text-wrap: pretty;
          `}
        >
          Choose a folder to browse its images.
        </p>
        {fileSystemAccessSupported ? null : (
          <div
            id="empty-gallery-browser-support"
            role="alert"
            css={`
              max-width: 440px;
              padding: 12px 14px;
              border: var(--border-width) var(--control-border-style)
                var(--accent);
              border-radius: var(--radius-md);
              background: var(--accent-soft);
              color: var(--text-primary);
              font-size: 13px;
              line-height: 1.5;
              text-align: center;
            `}
          >
            File System Access is unavailable in this browser. Open the gallery
            in Chrome, Edge, or another Chromium-based browser to choose local
            folders.
          </div>
        )}
        <Button
          label="Open Folder"
          onClick={() => pickAndOpenFolder()}
          disabled={!fileSystemAccessSupported}
          size="lg"
          title={
            fileSystemAccessSupported
              ? 'Open a local image folder'
              : 'File System Access is unavailable in this browser'
          }
          describedBy={emptyStateDescriptionIds}
          css="min-width: 152px;"
        />
      </div>
    </div>
  )
}
