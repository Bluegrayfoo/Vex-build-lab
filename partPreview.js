import versions from './generated/previewVersions.json' with { type: 'json' }

// Saved builds can retain legacy SVG URLs. Resolve them at display time too.
export function partPreviewUrl(url) {
  if (!url) return url
  return versions[url.split('?')[0]] || url
}
