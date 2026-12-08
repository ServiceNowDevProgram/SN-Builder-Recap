// The robot character: pose images (bundled webp with alpha) and genre tinting.
// Poses are generated art, so they are plain assets. Tinting shifts only the green body parts, so eyes,
// joints and the chest mark stay as drawn.
export const POSES = ['wave', 'run', 'laptop', 'think', 'headphones', 'night', 'morning', 'weekend', 'hats', 'twins', 'telescope', 'vinyl', 'shield', 'lonely', 'crowd', 'celebrate', 'sleep', 'shrug', 'facepalm', 'thumbsup', 'magnifier', 'coffee', 'bug', 'puzzle', 'fistbump', 'boxes', 'pointing'] as const
export type Pose = (typeof POSES)[number]

export type MakeCanvas = (width: number, height: number) => any

export interface RobotAssets {
    // Returns a drawable for the pose, tinted toward the given hue, or null when it is not loaded.
    robot(pose: Pose, hue: number | null): any | null
}

export function hexToHue(hex: string): number {
    const value = hex.replace('#', '')
    const r = parseInt(value.slice(0, 2), 16) / 255
    const g = parseInt(value.slice(2, 4), 16) / 255
    const b = parseInt(value.slice(4, 6), 16) / 255
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const delta = max - min
    if (delta === 0) return 0
    let hue = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
    hue *= 60
    return hue < 0 ? hue + 360 : hue
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
    r /= 255
    g /= 255
    b /= 255
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const lightness = (max + min) / 2
    const delta = max - min
    if (delta === 0) return [0, 0, lightness]
    const saturation = delta / (1 - Math.abs(2 * lightness - 1))
    let hue = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
    hue *= 60
    return [hue < 0 ? hue + 360 : hue, saturation, lightness]
}

function hslToRgb(hue: number, saturation: number, lightness: number): [number, number, number] {
    const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation
    const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1))
    const m = lightness - chroma / 2
    const sector = Math.floor(hue / 60) % 6
    const [r, g, b] = [[chroma, x, 0], [x, chroma, 0], [0, chroma, x], [0, x, chroma], [x, 0, chroma], [chroma, 0, x]][sector]
    return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)]
}

const BASE_GREEN_MIN = 60
const BASE_GREEN_MAX = 170
const MIN_SATURATION = 0.16

// Builds the asset provider. `images` maps pose to a loaded image, `makeCanvas` creates an offscreen canvas.
export function createRobotAssets(images: { [pose: string]: any }, makeCanvas: MakeCanvas): RobotAssets {
    const cache: { [key: string]: any } = {}
    return {
        robot(pose, hue) {
            const source = images[pose]
            if (!source) return null
            if (hue === null) return source
            const key = `${pose}:${Math.round(hue)}`
            if (cache[key]) return cache[key]
            const canvas = makeCanvas(source.width, source.height)
            const ctx = canvas.getContext('2d')
            ctx.drawImage(source, 0, 0)
            const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
            const pixels = data.data
            for (let index = 0; index < pixels.length; index += 4) {
                if (pixels[index + 3] === 0) continue
                const [pixelHue, saturation, lightness] = rgbToHsl(pixels[index], pixels[index + 1], pixels[index + 2])
                if (saturation < MIN_SATURATION || pixelHue < BASE_GREEN_MIN || pixelHue > BASE_GREEN_MAX) continue
                const shifted = hslToRgb(hue, saturation, lightness)
                pixels[index] = shifted[0]
                pixels[index + 1] = shifted[1]
                pixels[index + 2] = shifted[2]
            }
            ctx.putImageData(data, 0, 0)
            cache[key] = canvas
            return canvas
        }
    }
}
