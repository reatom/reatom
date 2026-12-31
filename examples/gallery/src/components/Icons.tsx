const iconSizeCss = `
  width: 1em;
  height: 1em;
`

export const GalleryMarkIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:rect x="4" y="5" width="16" height="14" rx="2" />
    <svg:path d="M8 13l2.5-2.5 3 3 1.5-1.5 3 3" />
    <svg:circle cx="15.5" cy="8.5" r="1.2" />
  </svg:svg>
)

export const GridIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:rect x="4" y="4" width="6" height="6" rx="1" />
    <svg:rect x="14" y="4" width="6" height="6" rx="1" />
    <svg:rect x="4" y="14" width="6" height="6" rx="1" />
    <svg:rect x="14" y="14" width="6" height="6" rx="1" />
  </svg:svg>
)

export const ListIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:line x1="9" y1="6" x2="20" y2="6" />
    <svg:line x1="9" y1="12" x2="20" y2="12" />
    <svg:line x1="9" y1="18" x2="20" y2="18" />
    <svg:circle cx="5" cy="6" r="1" />
    <svg:circle cx="5" cy="12" r="1" />
    <svg:circle cx="5" cy="18" r="1" />
  </svg:svg>
)

export const TableIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:rect x="4" y="5" width="16" height="14" rx="1.5" />
    <svg:line x1="4" y1="10" x2="20" y2="10" />
    <svg:line x1="4" y1="15" x2="20" y2="15" />
    <svg:line x1="10" y1="5" x2="10" y2="19" />
    <svg:line x1="15" y1="5" x2="15" y2="19" />
  </svg:svg>
)

export const ImageFrameIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:rect x="4" y="5" width="16" height="14" rx="2" />
    <svg:path d="M7.5 15.5l3-3 2.5 2.5 2-2 1.5 1.5" />
  </svg:svg>
)

export const InfoIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.9"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:circle cx="12" cy="12" r="8.5" />
    <svg:line x1="12" y1="11" x2="12" y2="16" />
    <svg:circle cx="12" cy="8" r="0.6" fill="currentColor" stroke="none" />
  </svg:svg>
)

export const PlayIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="currentColor"
    attr:aria-hidden="true"
  >
    <svg:path d="M8 5.5v13l10-6.5z" />
  </svg:svg>
)

export const PauseIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="currentColor"
    attr:aria-hidden="true"
  >
    <svg:path d="M7 5h4v14H7zM13 5h4v14h-4z" />
  </svg:svg>
)

export const SearchIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.9"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:circle cx="10.5" cy="10.5" r="5.5" />
    <svg:line x1="15" y1="15" x2="20" y2="20" />
  </svg:svg>
)

export const FilterIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M4 6h16" />
    <svg:path d="M7 12h10" />
    <svg:path d="M10 18h4" />
  </svg:svg>
)

export const SettingsIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.7"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M9.6 3.9c.1-.5.6-.9 1.1-.9h2.6c.5 0 1 .4 1.1.9l.2 1.3c.1.4.3.7.6.9l.3.2c.3.2.7.3 1.1.1l1.2-.5c.5-.2 1.1 0 1.4.5l1.3 2.2c.3.5.2 1.1-.3 1.4l-1 .8c-.3.2-.4.6-.4 1v.4c0 .4.1.7.4 1l1 .8c.4.4.6 1 .3 1.4l-1.3 2.2c-.3.5-.9.7-1.4.5l-1.2-.5c-.4-.1-.8-.1-1.1.1l-.3.2c-.3.2-.6.5-.6.9l-.2 1.3c-.1.5-.6.9-1.1.9h-2.6c-.5 0-1-.4-1.1-.9l-.2-1.3c-.1-.4-.3-.7-.6-.9l-.3-.2c-.3-.2-.7-.3-1.1-.1l-1.2.5c-.5.2-1.1 0-1.4-.5l-1.3-2.2c-.3-.5-.2-1.1.3-1.4l1-.8c.3-.2.4-.6.4-1v-.4c0-.4-.1-.7-.4-1l-1-.8c-.4-.4-.6-1-.3-1.4l1.3-2.2c.3-.5.9-.7 1.4-.5l1.2.5c.4.1.8.1 1.1-.1l.3-.2c.3-.2.6-.5.6-.9l.2-1.3z" />
    <svg:circle cx="12" cy="12" r="3" />
  </svg:svg>
)

export const SunIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:circle cx="12" cy="12" r="4.5" />
    <svg:line x1="12" y1="3" x2="12" y2="5" />
    <svg:line x1="12" y1="19" x2="12" y2="21" />
    <svg:line x1="4.2" y1="4.2" x2="5.6" y2="5.6" />
    <svg:line x1="18.4" y1="18.4" x2="19.8" y2="19.8" />
    <svg:line x1="3" y1="12" x2="5" y2="12" />
    <svg:line x1="19" y1="12" x2="21" y2="12" />
    <svg:line x1="4.2" y1="19.8" x2="5.6" y2="18.4" />
    <svg:line x1="18.4" y1="5.6" x2="19.8" y2="4.2" />
  </svg:svg>
)

export const MoonIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M20.5 14.5A7.7 7.7 0 0 1 9.5 3.5 8.8 8.8 0 1 0 20.5 14.5z" />
  </svg:svg>
)

export const FolderIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M3.5 7.5h6l2 2h9v8.5a2 2 0 0 1-2 2h-15z" />
    <svg:path d="M3.5 7.5v-2h5.5l2 2" />
  </svg:svg>
)

export const FolderRootIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M3.5 7.5h6l2 2h9v8.5a2 2 0 0 1-2 2h-15z" />
    <svg:path d="M3.5 7.5v-2h5.5l2 2" />
    <svg:path d="M8 15h8" />
  </svg:svg>
)

export const ChevronRightIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="2"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M9 6l6 6-6 6" />
  </svg:svg>
)

export const ChevronLeftIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="2"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M15 6l-6 6 6 6" />
  </svg:svg>
)

export const SidebarIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:rect x="4" y="5" width="16" height="14" rx="2" />
    <svg:line x1="9.5" y1="5" x2="9.5" y2="19" />
  </svg:svg>
)

export const CloseIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="2"
    attr:stroke-linecap="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M6 6l12 12" />
    <svg:path d="M18 6L6 18" />
  </svg:svg>
)

export const HeartIcon = ({ filled }: { filled: boolean }) => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M20.4 5.8a5.1 5.1 0 0 0-7.2 0L12 7l-1.2-1.2a5.1 5.1 0 0 0-7.2 7.2L12 21l8.4-8a5.1 5.1 0 0 0 0-7.2z" />
  </svg:svg>
)

export const CheckIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="2.2"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M5 12.5l4.3 4.3L19 7" />
  </svg:svg>
)

export const CheckboxIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:rect x="4.5" y="4.5" width="15" height="15" rx="3" />
  </svg:svg>
)

export const DownloadIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.9"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M12 4v10" />
    <svg:path d="M8 10l4 4 4-4" />
    <svg:path d="M5 19h14" />
  </svg:svg>
)

export const CopyImageIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:rect x="5" y="5" width="11" height="11" rx="1.5" />
    <svg:rect x="8" y="8" width="11" height="11" rx="1.5" />
    <svg:path d="M8.5 14.5l2-2 1.5 1.5 2.5-2.5 1.5 1.5" />
  </svg:svg>
)

export const MinusIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="2.2"
    attr:stroke-linecap="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M6 12h12" />
  </svg:svg>
)

export const PlusIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="2.2"
    attr:stroke-linecap="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M12 6v12" />
    <svg:path d="M6 12h12" />
  </svg:svg>
)

export const FitIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M8 4H4v4" />
    <svg:path d="M16 4h4v4" />
    <svg:path d="M20 16v4h-4" />
    <svg:path d="M4 16v4h4" />
    <svg:rect x="8" y="8" width="8" height="8" rx="1" />
  </svg:svg>
)

export const FullscreenIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.9"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M8 4H4v4" />
    <svg:path d="M16 4h4v4" />
    <svg:path d="M20 16v4h-4" />
    <svg:path d="M4 16v4h4" />
  </svg:svg>
)

export const SortAscIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.9"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M8 18V6" />
    <svg:path d="M4 10l4-4 4 4" />
    <svg:path d="M15 8h5" />
    <svg:path d="M15 13h4" />
    <svg:path d="M15 18h2" />
  </svg:svg>
)

export const SortDescIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.9"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M8 6v12" />
    <svg:path d="M4 14l4 4 4-4" />
    <svg:path d="M15 8h2" />
    <svg:path d="M15 13h4" />
    <svg:path d="M15 18h5" />
  </svg:svg>
)

export const InstantCameraIcon = () => (
  <svg:svg
    viewBox="0 0 40 40"
    width="40"
    height="40"
    fill="none"
    attr:aria-hidden="true"
  >
    <svg:path d="M8 6h24l4 22H4L8 6Z" fill="#f5eedb" stroke="#b9ad93" />
    <svg:rect x="9" y="9" width="22" height="15" rx="2" fill="#30332f" />
    <svg:rect x="11" y="11" width="5" height="3" rx="0.5" fill="#c6d5ce" />
    <svg:circle cx="23" cy="17" r="6" fill="#171d1d" stroke="#929a90" />
    <svg:circle cx="23" cy="17" r="3.2" fill="#426269" />
    <svg:circle cx="22" cy="16" r="1" fill="#c6ded6" />
    <svg:circle cx="12" cy="20" r="2" fill="#d95445" />
    <svg:path d="M17 24v5" stroke="#df654b" attr:stroke-width="2" />
    <svg:path d="M19 24v5" stroke="#e8b546" attr:stroke-width="2" />
    <svg:path d="M21 24v5" stroke="#77a089" attr:stroke-width="2" />
    <svg:path d="M23 24v5" stroke="#6598b5" attr:stroke-width="2" />
    <svg:rect x="4" y="28" width="32" height="5" rx="1.5" fill="#30332f" />
    <svg:path d="M12 30h16l2 8H10l2-8Z" fill="#fff9ed" stroke="#b9ad93" />
    <svg:path d="M14 31h12l1 4H13l1-4Z" fill="#88a49a" />
  </svg:svg>
)

export const StreetIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.6"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M2 21h20M3 21V10h6v11M9 21V5l7-3v19M16 9h5v12M6 13v1m0 3v1M12.5 8v1m0 3v1m0 3v1M18.5 12v1m0 3v1" />
  </svg:svg>
)

export const PortraitIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.6"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:rect x="4" y="2.5" width="16" height="19" rx="2.5" />
    <svg:circle cx="12" cy="9.5" r="3.2" />
    <svg:path d="M6.5 21v-1a5.5 5.5 0 0 1 11 0v1" />
  </svg:svg>
)

export const EditIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
    <svg:circle cx="16" cy="7" r="2.6" />
    <svg:circle cx="8" cy="17" r="2.6" />
  </svg:svg>
)

export const UndoIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M8 5L4 9l4 4" />
    <svg:path d="M4 9h10a5 5 0 0 1 0 10h-4" />
  </svg:svg>
)

export const RedoIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M16 5l4 4-4 4" />
    <svg:path d="M20 9H10a5 5 0 0 0 0 10h4" />
  </svg:svg>
)

export const RotateLeftIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:rect x="4" y="11" width="11" height="9" rx="1.5" />
    <svg:path d="M8 4L5 7l3 3" />
    <svg:path d="M5 7h9a6 6 0 0 1 6 6v2" />
  </svg:svg>
)

export const RotateRightIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:rect x="9" y="11" width="11" height="9" rx="1.5" />
    <svg:path d="M16 4l3 3-3 3" />
    <svg:path d="M19 7h-9a6 6 0 0 0-6 6v2" />
  </svg:svg>
)

export const FlipIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M12 3v18" attr:stroke-dasharray="2 3" />
    <svg:path d="M9 6v12H3z" />
    <svg:path d="M15 6v12h6z" />
  </svg:svg>
)

export const SwapSidesIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:rect x="3" y="4" width="8" height="13" rx="1.5" />
    <svg:path d="M14 12h5.5a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5H9" />
    <svg:path d="M15 4h2a3 3 0 0 1 3 3v1" />
  </svg:svg>
)

export const CopyEditsIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M16 5V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h1" />
    <svg:rect x="8" y="8" width="13" height="13" rx="1.5" />
    <svg:path d="M11 12.500h7M11 16.500h7M13 11v3M16 15v3" />
  </svg:svg>
)

export const PasteEditsIcon = () => (
  <svg:svg
    viewBox="0 0 24 24"
    css={iconSizeCss}
    fill="none"
    stroke="currentColor"
    attr:stroke-width="1.8"
    attr:stroke-linecap="round"
    attr:stroke-linejoin="round"
    attr:aria-hidden="true"
  >
    <svg:path d="M8 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2" />
    <svg:rect x="8" y="3" width="8" height="4" rx="1" />
    <svg:path d="M8.500 12h7M8.500 16.500h7M10.500 10.500v3M13.500 15v3" />
  </svg:svg>
)
