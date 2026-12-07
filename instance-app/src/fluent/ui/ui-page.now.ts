import '@servicenow/sdk/global'
import { UiPage } from '@servicenow/sdk/core'
import recapPage from '../../client/index.html'

UiPage({
    $id: Now.ID['ui-page-recap'],
    endpoint: 'x_snc_bldrecap_recap.do',
    description: 'Builder Recap: a year in review for ServiceNow builders',
    category: 'general',
    html: recapPage,
    direct: true
})
