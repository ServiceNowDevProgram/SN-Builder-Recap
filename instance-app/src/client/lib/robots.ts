import { robotDataUris } from './robot-data'
import { createRobotAssets } from '../cards/robot'
import type { RobotAssets } from '../cards/robot'

const urls = robotDataUris

let pending: Promise<RobotAssets> | null = null

function loadImage(url: string): Promise<HTMLImageElement | null> {
    return new Promise((resolve) => {
        const image = new Image()
        image.onload = () => resolve(image)
        image.onerror = () => resolve(null)
        image.src = url
    })
}

// Loads every pose once. A pose that fails to load is simply left out, and its card is drawn without it.
export function getRobots(): Promise<RobotAssets> {
    if (!pending) {
        pending = Promise.all(Object.keys(urls).map(async (pose) => [pose, await loadImage(urls[pose])] as const)).then((entries) => {
            const images: { [pose: string]: HTMLImageElement } = {}
            entries.forEach(([pose, image]) => {
                if (image) images[pose] = image
            })
            return createRobotAssets(images, (width, height) => {
                const canvas = document.createElement('canvas')
                canvas.width = width
                canvas.height = height
                return canvas
            })
        })
    }
    return pending
}
