// Pre-written post text for each card. Up to three variants, at most two hashtags, no em dashes.
// Only facts the card already shows go into the text.
import { genreInfo } from '../genres'
import type { CardInput } from './render'

const TAGS = '#ServiceNow #BuilderRecap'

export function postVariants(input: CardInput): string[] {
    const genre = genreInfo(input.assembled.topGenre)
    const year = input.year
    const code = input.twinCode ? ` My twin code is ${input.twinCode}.` : ''
    switch (input.type) {
        case 'summary':
            return [
                `My Builder Recap ${year}: ${input.recordDays.toLocaleString('en-US')} record-days on the platform, mostly ${genre.label}. ${TAGS}`,
                `${input.recordDays.toLocaleString('en-US')} record-days in ${year}. The platform knows what I did. ${TAGS}`,
                `Builder Recap ${year} says I live in ${genre.label} territory. Hard to argue. #BuilderRecap`
            ]
        case 'genre':
            return [
                `My top genre this year is ${genre.label}, ${Math.round(input.assembled.topGenreShare * 100)}% of my record-days. ${TAGS}`,
                `Apparently I am a ${genre.label} person. Builder Recap ${year}. #BuilderRecap`,
                `${genre.label} all year. No notes. ${TAGS}`
            ]
        case 'archetype':
            return [
                `Builder Recap ${year} calls me ${input.assembled.archetype.label}. ${input.assembled.archetype.description} ${TAGS}`,
                `Archetype unlocked: ${input.assembled.archetype.label}. Fair enough. #BuilderRecap`,
                `I got ${input.assembled.archetype.label} in Builder Recap ${year}. What did you get? ${TAGS}`
            ]
        case 'eras':
            return [
                `My ${year} on the platform came in eras. ${input.assembled.eras.length} of them. ${TAGS}`,
                `Builder Recap ${year} split my year into eras. Some of them I would like to forget. #BuilderRecap`,
                `Every build year has its eras. Here are mine. ${TAGS}`
            ]
        case 'crowd':
            return [
                input.match && input.match.crowd ? `Top ${input.match.crowd.topPercent}% of ${genreInfo(input.match.crowd.genre).codeWord} listeners in Builder Recap ${year}. ${TAGS}` : `Builder Recap ${year}. ${TAGS}`,
                `Turns out I am not the only one. Crowd comparison, Builder Recap ${year}. #BuilderRecap`
            ]
        case 'toptrack':
            return [
                `One record got ${input.topTrack ? input.topTrack.saves.toLocaleString('en-US') : 'a lot of'} saves from me this year. Builder Recap ${year}. ${TAGS}`,
                `My most-edited record of ${year}. It knows what it did. #BuilderRecap`
            ]
        case 'match':
            return [
                `Builder Recap found my closest match: ${input.match && input.match.closestMatch ? input.match.closestMatch.similarityPercent : ''}% alike.${code} ${TAGS}`,
                `Somewhere there is a builder who works like me. Builder Recap says so.${code} #BuilderRecap`
            ]
        case 'constellation':
            return [
                `My Builder Recap constellation.${code} Find your people. ${TAGS}`,
                `Builders who work alike end up in the same constellation. Mine is above.${code} #BuilderRecap`
            ]
        case 'twinsies':
            return [
                `Twinsies! Builder Recap says we are each other's closest match.${code} ${TAGS}`,
                `Mutual closest match locked in.${code} Twinsies! #BuilderRecap`
            ]
    }
}
