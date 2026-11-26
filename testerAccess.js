export const TESTER_SETTINGS_PATH = ['blsettings', 'testers']
export const identityKeys = user => [user?.uid, user?.email?.endsWith('@users.gb-vex-build-lab.invalid') ? user.email.split('@')[0].toLowerCase() : null].filter(Boolean)
export const isTesterIdentity = (user, settings) => Array.isArray(settings?.testers) && identityKeys(user).some(key => settings.testers.includes(key))
export const isAdminAdminIdentity = (user, settings) => Array.isArray(settings?.adminAdmins) && identityKeys(user).some(key => settings.adminAdmins.includes(key))
export const normalizeTesters = text => [...new Set(text.split(/[\s,]+/).map(s => s.trim()).filter(Boolean))]
export const workerIsOnline = (worker, now = Date.now()) => worker?.online === true && now - (worker.lastSeen?.toMillis?.() ?? 0) < 75000
