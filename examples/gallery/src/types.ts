import { RAW_IMAGE_FORMATS } from './image-engine/types'

export type ImageFileInfo = {
  name: string
  size: number
  type: string
  lastModified: number
}

export type ImageFile = {
  id: string
  name: string
  path: string
  relativePath: string
  rootName?: string
  /** Tells opened folders with the same name apart. */
  rootKey?: string
  fileHandle: FileSystemFileHandle
  fileInfo?: ImageFileInfo
}

export type FolderNode = {
  name: string
  path: string
  handle: FileSystemDirectoryHandle
  images: ImageFile[]
  children: FolderNode[]
  imageCount: number
  /**
   * False for directory-only shells whose images/children have not been
   * scanned.
   */
  loaded?: boolean
  childrenLoaded?: boolean
}

export const VIEW_MODES = ['grid', 'list', 'table'] as const

export type ViewMode = (typeof VIEW_MODES)[number]
export type SortField =
  'name' | 'size' | 'date' | 'taken' | 'type' | 'dimensions'
export type SortOrder = 'asc' | 'desc'
export type ImageFit = 'contain' | 'cover' | 'fill' | 'none'
export type GridGap = 'none' | 'small' | 'medium' | 'large' | 'xl'
export type ResolvedThemeMode = 'light' | 'dark'
export type ThemeMode = ResolvedThemeMode | 'system'
export type ThemePack =
  | 'blueprint'
  | 'terminal'
  | 'paper'
  | 'polaroid'
  | 'obsidian'
  | 'bauhaus'
  | 'glass'
  | 'minimal'
  | 'retroOs'
  | 'cartoon'
  | 'workbench'
  | 'plum'
  | 'grove'

const imageMimeTypes: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  jfif: 'image/jpeg',
  jpe: 'image/jpeg',
  png: 'image/png',
  apng: 'image/apng',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  avif: 'image/avif',
  bmp: 'image/bmp',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  heic: 'image/heic',
  heif: 'image/heif',
  jxl: 'image/jxl',
  ico: 'image/x-icon',
}

export const IMAGE_EXTENSIONS = [
  ...Object.keys(imageMimeTypes),
  ...RAW_IMAGE_FORMATS,
].map((ext) => '.' + ext)

export function imageExtension(name: string) {
  const dot = name.lastIndexOf('.')
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase()
}

export function imageMimeType(extension: string) {
  return imageMimeTypes[extension] ?? `image/x-${extension}`
}

export const GRID_GAP_VALUES: Record<GridGap, number> = {
  none: 0,
  small: 4,
  medium: 8,
  large: 16,
  xl: 24,
}

declare global {
  interface FileSystemDirectoryHandle {
    queryPermission?(descriptor: {
      mode: 'read' | 'readwrite'
    }): Promise<PermissionState>
    requestPermission?(descriptor: {
      mode: 'read' | 'readwrite'
    }): Promise<PermissionState>
  }
}

export {}
