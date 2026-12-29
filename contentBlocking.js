// Deliberately narrower than review flags: ordinary educational wording is allowed.
export const BLOCKED_TEXT_PATTERN = '(^|[^a-z])(suck[ _.-]+my[ _.-]+(dick|cock)|kill[ _.-]+yourself|kys|i[ _.-]+will[ _.-]+kill[ _.-]+you|fuck(ing|er|ers|ed)?|shit|bitch|asshole)([^a-z]|$)'
const prohibited = new RegExp(BLOCKED_TEXT_PATTERN, 'i')
export function blockedText(value) {
  return typeof value === 'string' && prohibited.test(value.normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, ''))
}
export function privateEvidencePath(path) {
  return /^(moderationReports|moderationRequests|issues)(\/|$)/.test(path) || /^admins\/[^/]+\/issues\//.test(path)
}
export function assertPublishable(path, data) {
  if (privateEvidencePath(path)) return
  const seen = new WeakSet()
  function walk(value, key = '') {
    if (/password|token|secret|credential|email|phone/i.test(key)) return
    if (typeof value === 'string') {
      if (/^(data:|https?:\/\/|\/models\/|\/previews\/)/i.test(value)) return
      if (blockedText(value)) {
        const error = new Error('This content contains prohibited language. Please revise it before saving. To report abuse, use Report content; you can quote the original there.')
        error.code = 'moderation/blocked'
        throw error
      }
    } else if (value && typeof value === 'object' && !seen.has(value)) {
      if (!Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) return
      seen.add(value)
      for (const [k, v] of Object.entries(value)) walk(v, k)
    }
  }
  walk(data)
}
