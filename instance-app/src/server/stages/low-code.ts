import { GlideAggregate } from '@servicenow/glide'
import { keepQuery } from '../lib/shipped.ts'
import type { RunResults, StageOutcome } from '../lib/types.ts'
import { SCRIPT_TABLES } from './code-habits.ts'

function startsWithAny(className: string, prefixes: string[]): boolean {
    return prefixes.some((prefix) => className.indexOf(prefix) === 0)
}

// Counts what the user created, by class, one bounded aggregate per scan chunk. Shipped content is left out
// the same way as in the scan.
export function runLowCode(results: RunResults): StageOutcome {
    const { meta } = results
    const created: { [className: string]: number } = {}
    meta.chunks.forEach((chunk) => {
        const aggregate = new GlideAggregate('sys_metadata')
        aggregate.addAggregate('COUNT', 'sys_id')
        aggregate.groupBy('sys_class_name')
        aggregate.addQuery('sys_created_by', '=', meta.userName)
        aggregate.addQuery('sys_created_on', '>=', chunk[0])
        aggregate.addQuery('sys_created_on', '<', chunk[1])
        aggregate.addEncodedQuery(keepQuery(meta.shippedFilter || 'off'))
        if (meta.builtSince) aggregate.addQuery('sys_created_on', '>=', meta.builtSince)
        aggregate.query()
        while (aggregate.next()) {
            const className = aggregate.getValue('sys_class_name')
            created[className] = (created[className] || 0) + (parseInt(aggregate.getAggregate('COUNT', 'sys_id'), 10) || 0)
        }
    })
    const total = (names: string[]) => names.reduce((sum, name) => sum + (created[name] || 0), 0)
    const totalByPrefix = (prefixes: string[]) => Object.keys(created).filter((name) => startsWithAny(name, prefixes)).reduce((sum, name) => sum + created[name], 0)
    const flowsCreated = total(['sys_hub_flow'])
    const flowStepsCreated = totalByPrefix(['sys_hub_action_instance', 'sys_hub_flow_logic', 'sys_hub_sub_flow_instance'])
    const subflowCallsPlaced = totalByPrefix(['sys_hub_sub_flow_instance'])
    const scriptsCreated = total(SCRIPT_TABLES)
    results.lowCode = {
        flowsCreated,
        flowStepsCreated,
        averageStepsPerFlow: flowsCreated > 0 ? Math.round((flowStepsCreated / flowsCreated) * 10) / 10 : 0,
        subflowCallsPlaced,
        decisionTablesCreated: total(['sys_decision']),
        playbooksCreated: total(['sys_pd_process_definition']),
        uiBuilderPagesCreated: total(['sys_ux_page_registry']),
        aiAgentsCreated: total(['sn_aia_agent']),
        atfTestsCreated: total(['sys_atf_test']),
        scriptsCreated
    }
    const tests = results.lowCode.atfTestsCreated
    const teaser = tests === 0 ? 'Tests written: 0. Confidence: infinite.' : `Tests written: ${tests}. Someone here has a conscience.`
    return { done: true, teaser, progress: 82 }
}
