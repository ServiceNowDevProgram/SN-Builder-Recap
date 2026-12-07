// Archetype rules. The first matching rule wins; steady_builder is the fallback.
// Thresholds live here, not in code. Copy follows the voice rules: observational, a little sarcastic,
// never mean about the user's code, no em dashes.

export type ArchetypeRule =
    | { type: 'hours'; buckets: string[]; min: number }
    | { type: 'weekdays'; days: number[]; min: number }
    | { type: 'topGenre'; min: number }
    | { type: 'family'; family: 'lowCode' | 'proCode'; min: number }
    | { type: 'genreCount'; count: number; share: number }
    | { type: 'office'; hourBuckets: string[]; minHours: number; minWeekdays: number }
    | { type: 'fallback' }

export interface ArchetypeConfig {
    id: string
    label: string
    description: string
    variants: string[]
    rule: ArchetypeRule
}

export const archetypes: ArchetypeConfig[] = [
    {
        id: 'night_owl',
        label: 'Night Owl',
        description: 'Your best work happens when the change advisory board is asleep.',
        variants: ['The instance was quiet. You were not.', 'Saves after dark. Coffee was involved, we assume.', 'Late night, small hours. Somebody has to keep the lights on.'],
        rule: { type: 'hours', buckets: ['20-24', '00-04'], min: 0.35 }
    },
    {
        id: 'early_bird',
        label: 'Early Bird',
        description: 'You were building before the stand-up had a chance to schedule itself.',
        variants: ['Before eight, already shipping.', 'Sunrise commits. Impressive, mildly suspicious.', 'The early shift, voluntarily.'],
        rule: { type: 'hours', buckets: ['04-08'], min: 0.2 }
    },
    {
        id: 'weekend_warrior',
        label: 'Weekend Warrior',
        description: 'Saturday and Sunday are working days if the backlog is brave enough.',
        variants: ['The weekend called. You let it ring.', 'Weekends, but make it a sprint.', 'Rest is a feature on the roadmap.'],
        rule: { type: 'weekdays', days: [5, 6], min: 0.2 }
    },
    {
        id: 'one_genre_wonder',
        label: 'One-Genre Wonder',
        description: 'You found your sound and you are not changing the record.',
        variants: ['Specialist. Some would say loyal.', 'One genre, deeply explored.', 'Why diversify when the first thing works?'],
        rule: { type: 'topGenre', min: 0.6 }
    },
    {
        id: 'low_code_maestro',
        label: 'Low-Code Maestro',
        description: 'Flows, forms and policies are your instruments, and the orchestra listens.',
        variants: ['Fewer lines, same results. Mostly.', 'You make the platform do the typing.', 'Drag, drop, deploy, repeat.'],
        rule: { type: 'family', family: 'lowCode', min: 0.6 }
    },
    {
        id: 'script_purist',
        label: 'Script Purist',
        description: 'If it cannot be written in a script, you will write a script to prove otherwise.',
        variants: ['Curly braces all the way down.', 'You read the API docs for fun.', 'The platform is a runtime and you respect it.'],
        rule: { type: 'family', family: 'proCode', min: 0.7 }
    },
    {
        id: 'genre_hopper',
        label: 'Genre Hopper',
        description: 'Business rules on Monday, flows on Tuesday, a portal widget by Friday.',
        variants: ['Six genres at least. Commitment issues, productively.', 'A bit of everything, a lot of range.', 'Your playlist has no theme and that is the theme.'],
        rule: { type: 'genreCount', count: 6, share: 0.05 }
    },
    {
        id: 'nine_to_fiver',
        label: 'Nine-to-Fiver',
        description: 'Working hours, working days, healthy boundaries. Rare in this industry.',
        variants: ['You clock out. Respect.', 'Business hours only. The backlog can wait until Monday.', 'Calendar-compatible building.'],
        rule: { type: 'office', hourBuckets: ['08-12', '12-16'], minHours: 0.7, minWeekdays: 0.95 }
    },
    {
        id: 'steady_builder',
        label: 'Steady Builder',
        description: 'No gimmicks, no extremes. You build, things work, the year goes by.',
        variants: ['Consistency is underrated.', 'Not flashy. Reliable.', 'The backbone of the sprint.'],
        rule: { type: 'fallback' }
    }
]
