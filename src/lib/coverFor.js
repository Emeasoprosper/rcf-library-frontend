// student-dashboard/src/lib/coverFor.js
// Small helpers for <ResourceCover>: which cover set a file uses, and the
// category names a resource row carries. Video never uses ResourceCover.
import { getMediaKind } from './mediaKind'

export const isVideoFile = (fileType) => getMediaKind(fileType) === 'video'

// 'audio' for audio files, 'book' for everything else that isn't video.
export const coverType = (fileType) => (getMediaKind(fileType) === 'audio' ? 'audio' : 'book')

// All category names when the row has them, else the main one, else
// whatever the caller knows (e.g. the name of the rail it sits in).
export function categoriesOf(row, extra = null) {
  const list = Array.isArray(row?.categories) ? row.categories.filter(Boolean) : []
  if (list.length) return list
  if (row?.category) return row.category
  return extra
}
