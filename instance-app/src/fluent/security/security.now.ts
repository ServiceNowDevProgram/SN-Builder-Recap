import '@servicenow/sdk/global'
import { Role, Acl, CrossScopePrivilege } from '@servicenow/sdk/core'

export const userRole = Role({
    name: 'x_snc_bldrecap.user',
    description: 'Can use Builder Recap. Admins can use it without this role.'
})

const OWNER_SCRIPT = 'answer = current.user == gs.getUserID();'

Acl({
    $id: Now.ID['acl-run-read'],
    type: 'record',
    table: 'x_snc_bldrecap_run',
    operation: 'read',
    decisionType: 'allow',
    roles: [userRole],
    script: OWNER_SCRIPT,
    adminOverrides: true,
    description: 'Owners and admins can read run records. Admins can see the local aggregates; the app says so.'
})

Acl({
    $id: Now.ID['acl-run-write'],
    type: 'record',
    table: 'x_snc_bldrecap_run',
    operation: 'write',
    decisionType: 'allow',
    roles: [userRole],
    script: OWNER_SCRIPT,
    adminOverrides: false,
    description: 'Only the owner can change a run record.'
})

Acl({
    $id: Now.ID['acl-run-create'],
    type: 'record',
    table: 'x_snc_bldrecap_run',
    operation: 'create',
    decisionType: 'allow',
    roles: [userRole],
    script: OWNER_SCRIPT,
    adminOverrides: false,
    description: 'Only the owner can create their run record.'
})

Acl({
    $id: Now.ID['acl-run-delete'],
    type: 'record',
    table: 'x_snc_bldrecap_run',
    operation: 'delete',
    decisionType: 'allow',
    roles: [userRole],
    script: OWNER_SCRIPT,
    adminOverrides: true,
    description: 'Owners and admins can delete run records, for example during uninstall.'
})

Acl({
    $id: Now.ID['acl-run-token-read'],
    type: 'record',
    table: 'x_snc_bldrecap_run',
    field: 'share_token',
    operation: 'read',
    decisionType: 'allow',
    roles: [userRole],
    script: OWNER_SCRIPT,
    adminOverrides: false,
    description: 'Only the owner can read the share token.'
})

// Read access to the tables the analyzer touches. See docs/VERIFICATION.md (V5): sys_update_version cannot be
// read from a scoped app, so the analyzer reads sys_metadata instead. Written out one by one because Fluent
// evaluates these statically.
CrossScopePrivilege({ $id: Now.ID['read-sys_metadata'], operation: 'read', status: 'allowed', targetName: 'sys_metadata', targetScope: 'global', targetType: 'sys_db_object' })
CrossScopePrivilege({ $id: Now.ID['read-sys_scope'], operation: 'read', status: 'allowed', targetName: 'sys_scope', targetScope: 'global', targetType: 'sys_db_object' })
CrossScopePrivilege({ $id: Now.ID['read-sys_update_set'], operation: 'read', status: 'allowed', targetName: 'sys_update_set', targetScope: 'global', targetType: 'sys_db_object' })
CrossScopePrivilege({ $id: Now.ID['read-sys_script'], operation: 'read', status: 'allowed', targetName: 'sys_script', targetScope: 'global', targetType: 'sys_db_object' })
CrossScopePrivilege({ $id: Now.ID['read-sys_script_include'], operation: 'read', status: 'allowed', targetName: 'sys_script_include', targetScope: 'global', targetType: 'sys_db_object' })
CrossScopePrivilege({ $id: Now.ID['read-sys_script_client'], operation: 'read', status: 'allowed', targetName: 'sys_script_client', targetScope: 'global', targetType: 'sys_db_object' })
CrossScopePrivilege({ $id: Now.ID['read-sysauto_script'], operation: 'read', status: 'allowed', targetName: 'sysauto_script', targetScope: 'global', targetType: 'sys_db_object' })
CrossScopePrivilege({ $id: Now.ID['read-sys_ui_action'], operation: 'read', status: 'allowed', targetName: 'sys_ui_action', targetScope: 'global', targetType: 'sys_db_object' })
CrossScopePrivilege({ $id: Now.ID['read-sysevent_queue'], operation: 'read', status: 'allowed', targetName: 'sysevent_queue', targetScope: 'global', targetType: 'sys_db_object' })
// Only to find when the instance was set up, for the admin cutoff (lib/shipped.ts). Unreadable means no cutoff.
CrossScopePrivilege({ $id: Now.ID['read-sys_upgrade_history'], operation: 'read', status: 'allowed', targetName: 'sys_upgrade_history', targetScope: 'global', targetType: 'sys_db_object' })
CrossScopePrivilege({ $id: Now.ID['read-sysevent_register'], operation: 'read', status: 'allowed', targetName: 'sysevent_register', targetScope: 'global', targetType: 'sys_db_object' })
