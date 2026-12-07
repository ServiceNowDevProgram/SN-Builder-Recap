import '@servicenow/sdk/global'
import { ApplicationMenu, Record } from '@servicenow/sdk/core'

// Puts Builder Recap in the application navigator so people can find it without a link.
const recapMenu = ApplicationMenu({
    $id: Now.ID['app-menu-recap'],
    title: 'Builder Recap',
    hint: 'Your year of building on this instance, played back',
    description: 'Opens Builder Recap.',
    roles: ['x_snc_bldrecap.user'],
    active: true,
    order: 900
})

Record({
    $id: Now.ID['app-module-recap'],
    table: 'sys_app_module',
    data: {
        title: 'Open Builder Recap',
        application: recapMenu,
        link_type: 'DIRECT',
        query: 'x_snc_bldrecap_recap.do',
        hint: 'Open your recap',
        active: true,
        order: 100
    }
})
