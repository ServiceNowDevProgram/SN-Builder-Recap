// The SDK typings demand a field for addAggregate and getAggregate, but COUNT on sys_id without a groupBy returns 1
// on the platform. The plain one-argument form returns the real count, so it goes through these two helpers.
interface PlainCountAggregate {
    addAggregate(type: string): void
    getAggregate(type: string): string
}

export function addPlainCount(aggregate: unknown): void {
    ;(aggregate as PlainCountAggregate).addAggregate('COUNT')
}

export function readPlainCount(aggregate: unknown): number {
    return parseInt((aggregate as PlainCountAggregate).getAggregate('COUNT'), 10) || 0
}
