// Pre-written post text for each card. Up to three variants, the five project hashtags, no em dashes.
// Each one opens with a fact the card already shows, asks the reader something, and links to the project.
import { genreInfo, placeLabel } from '../genres'
import type { CardInput } from './render'

const TAGS = '#ServiceNow #BuilderRecap #ServiceNowDeveloper #ServiceNowDev #ServiceNowCommunity'

function post(body: string, question: string, shareUrl: string): string {
    const link = shareUrl ? ` Check it here: ${shareUrl}` : ''
    return `${body}\n\n${question}${link}\n\n${TAGS}`
}

export function postVariants(input: CardInput): string[] {
    const genre = genreInfo(input.assembled.topGenre)
    const year = input.year
    const url = input.shareUrl
    const days = input.recordDays.toLocaleString('en-US')
    const code = input.twinCode ? ` My twin code is ${input.twinCode}.` : ''
    const opener = `I looked at my ${year} ServiceNow Builder Recap`
    switch (input.type) {
        case 'intro':
        case 'outro':
        case 'summary':
            return [
                post(`${opener} and it counted ${days} record-days on the platform, mostly ${genre.label}.`, 'What does your build year look like?', url),
                post(`${opener}: ${days} record-days, and my top genre is ${genre.label}. The platform remembers more than I do.`, 'Have you tried yours yet?', url),
                post(`Builder Recap ${year} played my year on ServiceNow back to me, like a music wrap but for builders. ${genre.label} won.`, 'What is your genre?', url)
            ]
        case 'genre':
            return [
                post(`${opener} and my top genre is ${genre.label}, ${Math.round(input.assembled.topGenreShare * 100)}% of my record-days.`, 'What is your top genre?', url),
                post(`Apparently I am a ${genre.label} builder. ${opener} says so.`, 'Which genre are you?', url),
                post(`${genre.label} all year. ${opener} had no notes.`, 'Have you tried it? What did you get?', url)
            ]
        case 'archetype':
            return [
                post(`${opener} and I am "${input.assembled.archetype.label}". ${input.assembled.archetype.description}`, 'What is your builder archetype?', url),
                post(`Archetype unlocked in my ${year} ServiceNow Builder Recap: ${input.assembled.archetype.label}. Fair enough.`, 'Have you tried yours yet?', url),
                post(`I got ${input.assembled.archetype.label} in the ${year} ServiceNow Builder Recap.`, 'What did you get?', url)
            ]
        case 'eras':
            return [
                post(`${opener} split my year into ${input.assembled.eras.length} eras. Some of them I would like to forget.`, 'What were your eras?', url),
                post(`Every build year has its eras. ${opener} found mine.`, 'Have you tried yours yet?', url)
            ]
        case 'crowd':
            return [
                post(input.match && input.match.crowd ? `${opener}: I am in the top ${input.match.crowd.topPercent}% for ${genreInfo(input.match.crowd.genre).label}, by share of my record-days.` : `${opener}.`, 'Where do you land?', url),
                post(`Turns out I am not the only one who builds like this. ${opener} compared me to the crowd.`, 'What is your spot?', url)
            ]
        case 'toptrack':
            return [
                post(`One record got ${input.topTrack ? input.topTrack.saves.toLocaleString('en-US') : 'a lot of'} saves from me this year. ${opener} knows exactly which one.`, 'What was your most-saved record?', url),
                post(`My most-edited record of ${year}, according to the ServiceNow Builder Recap. It knows what it did.`, 'Have you looked at yours?', url)
            ]
        case 'match':
            return [
                post(`${opener} found my closest match: a builder ${input.match && input.match.closestMatch ? input.match.closestMatch.similarityPercent : ''}% like me.${code}`, 'Who is your closest match?', url),
                post(`Somewhere there is a builder who works almost exactly like me, says my ServiceNow Builder Recap.${code}`, 'Want to find yours?', url)
            ]
        case 'constellation':
            return [
                post(`My ${year} ServiceNow Builder Recap constellation: builders who work alike end up in the same cluster.${code}`, 'Which cluster are you in?', url),
                post(`Found my people in the ${year} ServiceNow Builder Recap.${code}`, 'Have you found yours?', url)
            ]
        case 'place':
            return [
                post(`My home turf in ${year}: ${placeLabel(input.assembled.topPlace)}. ${opener} knows where I build.`, 'Where is yours?', url),
                post(`${opener} says I spend most of my year in ${placeLabel(input.assembled.topPlace)}.`, 'Where do you spend yours?', url)
            ]
        case 'rhythm':
            return [
                post(`${opener} has my build rhythm figured out. It is not wrong.`, 'When do you build?', url),
                post(`Apparently I build on a schedule. Who knew. That is my ${year} ServiceNow Builder Recap talking.`, 'What is your rhythm?', url)
            ]
        case 'code':
            return [
                post(`${opener} looked at ${input.results && input.results.codeHabits ? input.results.codeHabits.scriptsScanned : 'a lot of'} of my scripts. I am fine.`, 'What do your code habits say?', url),
                post(`My code habits, ${year} edition, from the ServiceNow Builder Recap.`, 'Brave enough to check yours?', url)
            ]
        case 'lowcode':
            return [
                post(`Low-code in ${year}: ${input.results && input.results.lowCode ? input.results.lowCode.flowsCreated : 'a few'} flows built, according to my ServiceNow Builder Recap.`, 'Flows or scripts, which are you?', url),
                post(`Flows versus scripts, ${year} edition, courtesy of the ServiceNow Builder Recap.`, 'What is your split?', url)
            ]
        case 'tests':
            return [
                post(`${opener} on my ATF habits. No comment.`, 'How are yours?', url),
                post(`Tests: the year in review, according to my ${year} ServiceNow Builder Recap.`, 'Have you checked yours?', url)
            ]
        case 'sets':
            return [
                post(`${opener} counted my update sets. Rude.`, 'How many did you create?', url),
                post(`Update set naming, ${year}. The ServiceNow Builder Recap noticed. We do not talk about it.`, 'Do you dare check yours?', url)
            ]
        case 'twinsies':
            return [
                post(`Twinsies! My ${year} ServiceNow Builder Recap matched me with a builder who is my closest match, and I am theirs.${code}`, 'Who is your twin?', url),
                post(`Mutual closest match locked in by the ServiceNow Builder Recap.${code}`, 'Have you tried it? Who will you find?', url)
            ]
        default:
            return [post(`I looked at my ${year} ServiceNow Builder Recap.`, 'Have you tried yours yet?', url)]
    }
}
