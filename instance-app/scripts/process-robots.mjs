// Turns raw robot renders (opaque black background) into small transparent webp files for the client.
//   node scripts/process-robots.mjs <input-dir> [output-dir]
// The background is removed by flood fill from the image border, so black parts inside the character stay.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { createCanvas, loadImage } = require('@napi-rs/canvas')

const BACKGROUND_MAX_CHANNEL = 12
const FEATHER_GAIN = 7
const OUTPUT_SIZE = 560

const inputDir = path.resolve(process.argv[2] || '.')
const outputDir = path.resolve(process.argv[3] || path.join(import.meta.dirname, '../src/client/robot'))
fs.mkdirSync(outputDir, { recursive: true })

for (const file of fs.readdirSync(inputDir).filter((name) => name.endsWith('.png'))) {
    const image = await loadImage(path.join(inputDir, file))
    const canvas = createCanvas(image.width, image.height)
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0)
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const { width, height } = canvas
    const pixels = data.data
    const isBackground = (offset) => Math.max(pixels[offset], pixels[offset + 1], pixels[offset + 2]) <= BACKGROUND_MAX_CHANNEL || pixels[offset + 3] === 0
    const removed = new Uint8Array(width * height)
    const stack = []
    const push = (x, y) => {
        if (x < 0 || y < 0 || x >= width || y >= height) return
        const index = y * width + x
        if (removed[index] || !isBackground(index * 4)) return
        removed[index] = 1
        stack.push(index)
    }
    for (let x = 0; x < width; x += 1) { push(x, 0); push(x, height - 1) }
    for (let y = 0; y < height; y += 1) { push(0, y); push(width - 1, y) }
    while (stack.length) {
        const index = stack.pop()
        const x = index % width
        const y = (index - x) / width
        push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1)
    }
    for (let index = 0; index < removed.length; index += 1) {
        const offset = index * 4
        if (removed[index]) { pixels[offset + 3] = 0; continue }
        const x = index % width
        const y = (index - x) / width
        let nearBackground = false
        for (let dy = -2; dy <= 2 && !nearBackground; dy += 1) for (let dx = -2; dx <= 2; dx += 1) {
            const nx = x + dx, ny = y + dy
            if (nx >= 0 && ny >= 0 && nx < width && ny < height && removed[ny * width + nx]) { nearBackground = true; break }
        }
        if (nearBackground) pixels[offset + 3] = Math.min(255, Math.max(pixels[offset], pixels[offset + 1], pixels[offset + 2]) * FEATHER_GAIN)
    }
    ctx.putImageData(data, 0, 0)
    // Crop to the character, then scale so the longest side is OUTPUT_SIZE.
    let minX = width, minY = height, maxX = 0, maxY = 0
    for (let index = 0; index < removed.length; index += 1) {
        if (pixels[index * 4 + 3] > 40) {
            const x = index % width, y = (index - x) / width
            if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y
        }
    }
    const cropWidth = maxX - minX + 1, cropHeight = maxY - minY + 1
    const scale = OUTPUT_SIZE / Math.max(cropWidth, cropHeight)
    const out = createCanvas(Math.round(cropWidth * scale), Math.round(cropHeight * scale))
    out.getContext('2d').drawImage(canvas, minX, minY, cropWidth, cropHeight, 0, 0, out.width, out.height)
    fs.writeFileSync(path.join(outputDir, file.replace('.png', '.webp')), out.toBuffer('image/webp', 88))
    console.log(file, `${out.width}x${out.height}`)
}
