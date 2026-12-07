import taxonomy from './contract/taxonomy.js'

export interface GenreInfo {
    id: string
    label: string
    codeWord: string
    color: string
}

function hslToHex(hue: number, saturation: number, lightness: number): string {
    const s = saturation / 100
    const l = lightness / 100
    const k = (n: number) => (n + hue / 30) % 12
    const a = s * Math.min(l, 1 - l)
    const channel = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))))
    return '#' + [channel(0), channel(8), channel(4)].map((value) => value.toString(16).padStart(2, '0')).join('')
}

// Genre colors walk from acid green through teal and violet to magenta, with alternating lightness so
// neighbours stay apart. All of them clear 4.5:1 contrast on the black background (asserted in a test).
export const genres: GenreInfo[] = taxonomy.genres.map((genre: { id: string; label: string; codeWord: string }, index: number) => ({
    id: genre.id,
    label: genre.label,
    codeWord: genre.codeWord,
    color: hslToHex(75 + (index * 265) / (taxonomy.genres.length - 1), 92, index % 2 === 0 ? 66 : 74)
}))

const byId: { [id: string]: GenreInfo } = {}
genres.forEach((genre) => {
    byId[genre.id] = genre
})

export function genreInfo(id: string): GenreInfo {
    return byId[id] || { id, label: id, codeWord: id.toUpperCase(), color: '#C6FF3A' }
}

export function placeLabel(id: string): string {
    const place = taxonomy.places.find((entry: { id: string; label: string }) => entry.id === id)
    return place ? place.label : id
}

export const hourLabels = ['00-04', '04-08', '08-12', '12-16', '16-20', '20-24']
export const weekdayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
