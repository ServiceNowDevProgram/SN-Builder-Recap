import '@servicenow/sdk/global'
import { RestApi } from '@servicenow/sdk/core'
import { getState, getPreflight, postStart, postCancel, postResume, postShare, postMatch, getConstellation, postVisibility, deleteShared, deleteLocal, getToken, postTwinsiesSeen } from '../../server/api'

// The browser talks only to this API. It never calls the matching service directly.
RestApi({
    $id: Now.ID['rest-api-recap'],
    name: 'Builder Recap',
    serviceId: 'recap',
    active: true,
    consumes: 'application/json',
    produces: 'application/json',
    versions: [{ $id: Now.ID['rest-api-version-1'], version: 1, active: true, isDefault: true }],
    routes: [
        { $id: Now.ID['route-state'], name: 'state', method: 'GET', path: '/state', version: 1, active: true, authentication: true, authorization: false, script: getState },
        { $id: Now.ID['route-preflight'], name: 'preflight', method: 'GET', path: '/preflight', version: 1, active: true, authentication: true, authorization: false, script: getPreflight },
        { $id: Now.ID['route-start'], name: 'start', method: 'POST', path: '/start', version: 1, active: true, authentication: true, authorization: false, script: postStart },
        { $id: Now.ID['route-cancel'], name: 'cancel', method: 'POST', path: '/cancel', version: 1, active: true, authentication: true, authorization: false, script: postCancel },
        { $id: Now.ID['route-resume'], name: 'resume', method: 'POST', path: '/resume', version: 1, active: true, authentication: true, authorization: false, script: postResume },
        { $id: Now.ID['route-share'], name: 'share', method: 'POST', path: '/share', version: 1, active: true, authentication: true, authorization: false, script: postShare },
        { $id: Now.ID['route-match'], name: 'match', method: 'POST', path: '/match', version: 1, active: true, authentication: true, authorization: false, script: postMatch },
        { $id: Now.ID['route-constellation'], name: 'constellation', method: 'GET', path: '/constellation', version: 1, active: true, authentication: true, authorization: false, script: getConstellation },
        { $id: Now.ID['route-visibility'], name: 'visibility', method: 'POST', path: '/visibility', version: 1, active: true, authentication: true, authorization: false, script: postVisibility },
        { $id: Now.ID['route-delete-shared'], name: 'delete shared', method: 'DELETE', path: '/shared', version: 1, active: true, authentication: true, authorization: false, script: deleteShared },
        { $id: Now.ID['route-delete-local'], name: 'delete local', method: 'DELETE', path: '/local', version: 1, active: true, authentication: true, authorization: false, script: deleteLocal },
        { $id: Now.ID['route-token'], name: 'token', method: 'GET', path: '/token', version: 1, active: true, authentication: true, authorization: false, script: getToken },
        { $id: Now.ID['route-twinsies-seen'], name: 'twinsies seen', method: 'POST', path: '/twinsies-seen', version: 1, active: true, authentication: true, authorization: false, script: postTwinsiesSeen }
    ]
})
