import taxonomy from '../contract/taxonomy.js'
import payloadSchema from '../contract/payload-schema.js'
import { createClassifier } from '../contract/classify.js'

export { taxonomy, payloadSchema }
export const classifier = createClassifier(taxonomy)
export const GENRE_ORDER: string[] = taxonomy.genres.map((genre: { id: string }) => genre.id)
export const PLACE_ORDER: string[] = taxonomy.places.map((place: { id: string }) => place.id)
export const HOUR_BUCKET_IDS: string[] = taxonomy.hourBuckets.map((bucket: { id: string }) => bucket.id)

export function genreLabel(genreId: string): string {
    const genre = taxonomy.genres.find((entry: { id: string }) => entry.id === genreId)
    return genre ? genre.label : genreId
}
