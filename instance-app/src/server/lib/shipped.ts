// Shipped content: records that arrived with the platform, a plugin or a Store app. They keep the author and
// timestamps of the XML they came in, and on a PDI that author is often "admin", so they would land in the
// admin's recap. Pure strings and logic, no platform imports, so it is unit-tested in Node.

export type ShippedFilterMode = 'admin' | 'always' | 'off'

// What one run applies, fixed when it starts.
// off: nothing extra. standard: drop plugin and Store app records. strict: also drop records with no package,
// which on an untouched PDI are out-of-box leftovers (Flow Designer child records and the like).
export type ShippedFilterLevel = 'off' | 'standard' | 'strict'

export const SHIPPED_FILTER_MODES: ShippedFilterMode[] = ['admin', 'always', 'off']

// The user name PDIs hand out. Mode "admin" filters only this account, and only this account gets "strict".
export const PDI_ADMIN_USER = 'admin'

// Installing Builder Recap is not building it, so its own records never count, for anyone.
export const OWN_SCOPE = 'x_snc_bldrecap'

const SHIPPED_PACKAGE_CLASSES = 'sys_plugins,sys_store_app'

// Every query condition below allows empty references explicitly: a dot-walked "!=" or "NOT IN" also drops
// rows whose reference is empty (verified on a PDI).
const NOT_OWN_SCOPE = `sys_scope.scope!=${OWN_SCOPE}^ORsys_scopeISEMPTY`
const NOT_STORE_SCOPE = 'sys_scope.sys_class_name!=sys_store_app^ORsys_scopeISEMPTY'
const NOT_SHIPPED_PACKAGE_OR_EMPTY = `sys_package.sys_class_nameNOT IN${SHIPPED_PACKAGE_CLASSES}^ORsys_packageISEMPTY`
const NOT_SHIPPED_PACKAGE_NOR_EMPTY = `sys_packageISNOTEMPTY^sys_package.sys_class_nameNOT IN${SHIPPED_PACKAGE_CLASSES}`

export function parseShippedFilterMode(value: string): ShippedFilterMode {
    const normalized = String(value || '').trim().toLowerCase() as ShippedFilterMode
    return SHIPPED_FILTER_MODES.indexOf(normalized) >= 0 ? normalized : 'admin'
}

export function resolveShippedFilterLevel(mode: ShippedFilterMode, userName: string): ShippedFilterLevel {
    const isAdmin = userName === PDI_ADMIN_USER
    if (mode === 'off') return 'off'
    if (isAdmin) return 'strict'
    return mode === 'always' ? 'standard' : 'off'
}

// Rows to read. Always leaves out Builder Recap's own records.
export function keepQuery(level: ShippedFilterLevel): string {
    if (level === 'off') return NOT_OWN_SCOPE
    const packageClause = level === 'strict' ? NOT_SHIPPED_PACKAGE_NOR_EMPTY : NOT_SHIPPED_PACKAGE_OR_EMPTY
    return [NOT_OWN_SCOPE, packageClause, NOT_STORE_SCOPE].join('^')
}

// The rows the filter left out, own scope aside, used only to count them for the story. Empty for "off".
export function leftOutQuery(level: ShippedFilterLevel): string {
    if (level === 'off') return ''
    const shipped = `sys_package.sys_class_nameIN${SHIPPED_PACKAGE_CLASSES}^ORsys_scope.sys_class_name=sys_store_app`
    const anyLeftOut = level === 'strict' ? `sys_packageISEMPTY^OR${shipped}` : shipped
    return `${anyLeftOut}^${NOT_OWN_SCOPE}`
}

// Update sets are not metadata: their scope field is "application". Builder Recap's own sets (installs and the
// platform's "Default" sets in its scope) never count; with the filter on, neither do Store app sets.
export function updateSetKeepQuery(level: ShippedFilterLevel): string {
    const notOwn = `application.scope!=${OWN_SCOPE}^ORapplicationISEMPTY`
    if (level === 'off') return notOwn
    return `${notOwn}^application.sys_class_name!=sys_store_app^ORapplicationISEMPTY`
}
