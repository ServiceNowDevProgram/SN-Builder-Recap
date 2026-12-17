import { GlideAggregate } from '@servicenow/glide'
import { keepQuery } from '../lib/shipped.ts'
import type { RunResults, StageOutcome } from '../lib/types.ts'
import { SCRIPT_TABLES } from './code-habits.ts'

// Flow Designer steps live in child tables that extend sys_hub_flow_component, not sys_metadata, so the
// class aggregate below never sees them. They are counted from their own tables, current and legacy names.
// A table missing on an older release is skipped.
const FLOW_STEP_TABLES = ['sys_hub_action_instance_v2', 'sys_hub_action_instance', 'sys_hub_flow_logic_instance_v2', 'sys_hub_flow_logic', 'sys_hub_sub_flow_instance_v2', 'sys_hub_sub_flow_instance']
const SUBFLOW_CALL_TABLES = ['sys_hub_sub_flow_instance_v2', 'sys_hub_sub_flow_instance']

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
    // One bounded aggregate per chunk and table. Counting is per table, so a legacy and a v2 table never overlap.
    const countStepTable = (tableName: string): number => {
        let tableTotal = 0
        try {
            meta.chunks.forEach((chunk) => {
                const stepAggregate = new GlideAggregate(tableName)
                // Plain COUNT: COUNT on sys_id without a groupBy returned 1 on the verification instance.
                stepAggregate.addAggregate('COUNT')
                stepAggregate.addQuery('sys_created_by', '=', meta.userName)
                stepAggregate.addQuery('sys_created_on', '>=', chunk[0])
                stepAggregate.addQuery('sys_created_on', '<', chunk[1])
                stepAggregate.addEncodedQuery(keepQuery(meta.shippedFilter || 'off'))
                if (meta.builtSince) stepAggregate.addQuery('sys_created_on', '>=', meta.builtSince)
                stepAggregate.query()
                if (stepAggregate.next()) tableTotal += parseInt(stepAggregate.getAggregate('COUNT'), 10) || 0
            })
        } catch (tableError) {
            return 0
        }
        return tableTotal
    }
    const total = (names: string[]) => names.reduce((sum, name) => sum + (created[name] || 0), 0)
    const flowsCreated = total(['sys_hub_flow'])
    const stepCounts: { [tableName: string]: number } = {}
    FLOW_STEP_TABLES.forEach((tableName) => {
        stepCounts[tableName] = countStepTable(tableName)
    })
    const flowStepsCreated = FLOW_STEP_TABLES.reduce((sum, tableName) => sum + stepCounts[tableName], 0)
    const subflowCallsPlaced = SUBFLOW_CALL_TABLES.reduce((sum, tableName) => sum + stepCounts[tableName], 0)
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
