// Card tests. Transpiles the client card modules to a temp folder (they use extensionless imports),
// then renders every card type in both formats on a Node canvas and checks contrast and content rules.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { pathToFileURL } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
const require = createRequire(import.meta.url)
const ts = require('typescript')
const root = path.resolve(import.meta.dirname, '..')
const clientDir = path.join(root, 'src/client')
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'recap-cards-'))
const files = ['tokens.ts', 'genres.ts', 'types.ts', 'cards/layout.ts', 'cards/render.ts', 'cards/robot.ts', 'cards/post-text.ts', 'lib/card-input.ts', 'contract/taxonomy.js']
for (const file of files) {
    const source = fs.readFileSync(path.join(clientDir, file), 'utf8')
    let code = file.endsWith('.ts') ? ts.transpileModule(source, { compilerOptions: { module: 'ESNext', target: 'ES2022' } }).outputText : source
    code = code.replace(/from '(\.[^']*?)(\.js)?'/g, (m, spec) => `from '${spec}.js'`)
    const target = path.join(outDir, file.replace(/\.ts$/, '.js'))
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, code)
}
fs.symlinkSync(path.join(root, 'node_modules'), path.join(outDir, 'node_modules'))
fs.writeFileSync(path.join(outDir, 'package.json'), '{"type":"module"}')
const load = (name) => import(pathToFileURL(path.join(outDir, name)).href)
const { createCanvas, loadImage } = require('@napi-rs/canvas')
const robotModule = await load('cards/robot.js')
const robotImages = {}
for (const file of fs.readdirSync(path.join(clientDir, 'robot')).filter((name) => name.endsWith('.webp'))) robotImages[file.replace('.webp', '')] = await loadImage(path.join(clientDir, 'robot', file))
const robots = robotModule.createRobotAssets(robotImages, (w, h) => createCanvas(w, h))
const render = await load('cards/render.js')
const postText = await load('cards/post-text.js')
const genresModule = await load('genres.js')
const tokens = await load('tokens.js')

function luminance(hex) {
    const channel = (offset) => {
        const value = parseInt(hex.slice(offset, offset + 2), 16) / 255
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05)

const assembled = {
    topGenre: 'br_metal', secondGenre: 'flow_fi', topPlace: 'global_citizen', topGenreShare: 0.31,
    eras: [{ startMonth: 0, endMonth: 3, genre: 'br_metal' }, { startMonth: 5, endMonth: 8, genre: 'flow_fi' }], quietMonths: [4],
    archetype: { id: 'a', label: 'The Night Shift Purist', description: 'Builds when the room is quiet.', variant: 'Mostly business rules.', evidence: ['41% of activity after 20:00', '3 weekend streaks'] },
    buildProportions: { br_metal: 0.31, flow_fi: 0.2 }, placeProportions: { global_citizen: 0.7, custom_builder: 0.3 },
    hoursProportions: [0.05, 0.05, 0.3, 0.3, 0.2, 0.1], weekdaysProportions: [0.2, 0.2, 0.2, 0.2, 0.15, 0.03, 0.02], activityBucket: '100-499'
}
const constellation = {
    size: 4, truncated: false,
    nodes: [{ id: 'a', twinCode: 'NEON-OTTER-42', topBuildGenre: 'br_metal', isYou: true }, { id: 'b', twinCode: 'ACID-FOX-7', topBuildGenre: 'flow_fi', isYou: false }, { id: 'c', twinCode: null, topBuildGenre: 'cs_pop', isYou: false }],
    edges: [{ from: 'a', to: 'b', type: 'twinsies' }, { from: 'c', to: 'a', type: 'closest' }]
}
const genres = ['br_metal', 'flow_fi', 'cs_pop', 'si_jazz', 'ui_punk', 'schema_drone']
const bigConstellation = {
    size: 24, truncated: false,
    nodes: Array.from({ length: 24 }, (unused, index) => ({ id: `n${index}`, twinCode: index === 0 ? 'NEON-OTTER-42' : null, topBuildGenre: genres[index % genres.length], isYou: index === 0 })),
    edges: [{ from: 'n0', to: 'n1', type: 'twinsies' }, { from: 'n1', to: 'n0', type: 'closest' }].concat(
        Array.from({ length: 22 }, (unused, index) => ({ from: `n${index + 2}`, to: `n${(index * 7) % (index + 2)}`, type: 'closest' })),
        Array.from({ length: 30 }, (unused, index) => ({ from: `n${index % 24}`, to: `n${(index * 5 + 3) % 24}`, type: 'near' })).filter((edge) => edge.from !== edge.to)
    )
}
const match = {
    poolSize: 80, genreTribeCount: 6, closestMatch: { twinCode: 'ACID-FOX-7', similarityPercent: 91, topBuildGenre: 'flow_fi' }, closestMatchChanged: false,
    twinsies: { twinCode: 'ACID-FOX-7', lockedAt: '2026-12-01', partnerLeft: false }, twinsiesRule: { minSimilarityPercent: 75, minPoolSize: 50 }, crowd: { genre: 'br_metal', topPercent: 4 }
}
const results = { year: 2026, scan: { recordDays: 1234 }, codeHabits: { skipped: false, scriptsScanned: 120, capped: false, longestScriptChars: 4200, businessRuleUpdateCalls: 3, logCalls: 11 }, lowCode: { flowsCreated: 14, scriptsCreated: 30, averageStepsPerFlow: 6, subflowCallsPlaced: 4, decisionTablesCreated: 1, uiBuilderPagesCreated: 2, aiAgentsCreated: 0, atfTestsCreated: 0, playbooksCreated: 0 }, updateSets: { created: 22, testishNames: 5 }, assembled }
const base = { variant: 0, shareUrl: 'https://devlink.sn/builderrecap', results, year: 2026, twinCode: 'NEON-OTTER-42', recordDays: 1234, activityBucket: '100-499', assembled, match, constellation, topTrack: { genre: 'br_metal', saves: 87 } }
const types = ['intro', 'summary', 'genre', 'eras', 'place', 'rhythm', 'archetype', 'toptrack', 'code', 'lowcode', 'tests', 'sets', 'crowd', 'match', 'twinsies', 'constellation', 'outro']

test('every card type renders in both formats at the right size', () => {
    for (const type of types) {
        for (const format of ['story', 'square']) {
            const { width, height } = tokens.cardFormats[format]
            const canvas = createCanvas(width, height)
            render.drawCard(canvas.getContext('2d'), { ...base, type }, format, robots)
            assert.ok(canvas.toBuffer('image/png').length > 5000, `${type} ${format} produced a real image`)
        }
    }
})

test('a zero result never gets a celebrating robot, and neighbouring cards do not repeat a pose', () => {
    const zeroTests = { ...base, type: 'tests', results: { ...results, lowCode: { ...results.lowCode, atfTestsCreated: 0 } } }
    assert.ok(!render.cardPoses(zeroTests).includes('celebrate'), 'zero ATF tests')
    const noSets = { ...base, type: 'sets', results: { ...results, updateSets: { created: 0, testishNames: 0 } } }
    assert.ok(!render.cardPoses(noSets).includes('celebrate'), 'zero update sets')
    const story = ['intro', 'summary', 'genre', 'eras', 'place', 'rhythm', 'archetype', 'toptrack', 'code', 'lowcode', 'tests', 'sets', 'crowd', 'match', 'twinsies', 'outro']
    for (let variant = 0; variant < 3; variant += 1) {
        const shown = story.map((type) => render.cardPoses({ ...base, type })[variant])
        for (let position = 1; position < shown.length; position += 1) assert.notEqual(shown[position], shown[position - 1], `variant ${variant}: ${story[position - 1]} then ${story[position]} both show ${shown[position]}`)
    }
})

test('genre colors clear 4.5:1 contrast on the card background', () => {
    assert.equal(genresModule.genres.length, 18)
    for (const genre of genresModule.genres) assert.ok(contrast(genre.color, tokens.palette.black) >= 4.5, `${genre.id} ${genre.color}`)
})

test('post text: up to three variants, the five project hashtags, no em dashes', () => {
    for (const type of types) {
        const variants = postText.postVariants({ ...base, type })
        assert.ok(variants.length >= 1 && variants.length <= 3, type)
        for (const text of variants) {
            assert.deepEqual(text.match(/#\w+/g), ['#ServiceNow', '#BuilderRecap', '#ServiceNowDeveloper', '#ServiceNowDev', '#ServiceNowCommunity'], text)
            assert.ok(!text.includes(String.fromCharCode(0x2014)), text)
        }
    }
})

test('post text promotes the recap: names it, asks the reader something, links to the project', () => {
    for (const type of types) {
        for (const text of postText.postVariants({ ...base, type })) {
            assert.ok(/Builder Recap/i.test(text), `names the recap: ${text}`)
            assert.ok(text.includes('?'), `asks a question: ${text}`)
            assert.ok(text.includes('Check it here: https://devlink.sn/builderrecap'), `links: ${text}`)
        }
    }
    assert.ok(!postText.postVariants({ ...base, type: 'summary', shareUrl: '' }).some((text) => text.includes('Check it here')), 'no link when the property is empty')
})

test('optional cards are skipped when their data is missing', () => {
    assert.equal(render.cardAvailable('crowd', { ...base, match: { ...match, crowd: null } }), false)
    assert.equal(render.cardAvailable('twinsies', { ...base, match: { ...match, twinsies: null } }), false)
    assert.equal(render.cardAvailable('toptrack', { ...base, topTrack: null }), false)
    assert.equal(render.cardAvailable('summary', base), true)
    assert.equal(render.cardAvailable('code', { ...base, results: { ...results, codeHabits: { skipped: true } } }), false)
})

test('card input and post text never contain names that must stay on screen', () => {
    const input = { ...base, type: 'toptrack' }
    const serialized = JSON.stringify(input) + postText.postVariants(input).join(' ')
    assert.ok(!/"name"/.test(serialized))
})

// Optional visual dump for design review: RECAP_CARD_DUMP=<dir> node scripts/test-cards.mjs
if (process.env.RECAP_CARD_DUMP) {
    const { GlobalFonts } = require('@napi-rs/canvas')
    const fontsDir = path.join(clientDir, 'fonts')
    GlobalFonts.registerFromPath(path.join(fontsDir, 'unbounded-latin-700-normal.woff2'), 'Unbounded')
    GlobalFonts.registerFromPath(path.join(fontsDir, 'jetbrains-mono-latin-400-normal.woff2'), 'JetBrains Mono')
    GlobalFonts.registerFromPath(path.join(fontsDir, 'jetbrains-mono-latin-700-normal.woff2'), 'JetBrains Mono')
    fs.mkdirSync(process.env.RECAP_CARD_DUMP, { recursive: true })
    {
        const bigCanvas = createCanvas(1080, 1920)
        render.drawCard(bigCanvas.getContext('2d'), { ...base, type: 'constellation', constellation: bigConstellation }, 'story', robots)
        fs.writeFileSync(path.join(process.env.RECAP_CARD_DUMP, 'constellation-big.png'), bigCanvas.toBuffer('image/png'))
    }
    for (const type of types) {
        for (const format of ['square']) {
            const sq = createCanvas(1080, 1080)
            render.drawCard(sq.getContext('2d'), { ...base, type }, format, robots)
            fs.writeFileSync(path.join(process.env.RECAP_CARD_DUMP, `${type}-square.png`), sq.toBuffer('image/png'))
        }
        const canvas = createCanvas(1080, 1920)
        render.drawCard(canvas.getContext('2d'), { ...base, type, variant: Number(process.env.RECAP_VARIANT || 0) }, 'story', robots)
        fs.writeFileSync(path.join(process.env.RECAP_CARD_DUMP, `${type}.png`), canvas.toBuffer('image/png'))
    }
}
