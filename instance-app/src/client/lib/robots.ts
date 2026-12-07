import waveUrl from '../robot/wave.webp'
import runUrl from '../robot/run.webp'
import laptopUrl from '../robot/laptop.webp'
import thinkUrl from '../robot/think.webp'
import headphonesUrl from '../robot/headphones.webp'
import nightUrl from '../robot/night.webp'
import morningUrl from '../robot/morning.webp'
import weekendUrl from '../robot/weekend.webp'
import hatsUrl from '../robot/hats.webp'
import twinsUrl from '../robot/twins.webp'
import telescopeUrl from '../robot/telescope.webp'
import vinylUrl from '../robot/vinyl.webp'
import shieldUrl from '../robot/shield.webp'
import lonelyUrl from '../robot/lonely.webp'
import crowdUrl from '../robot/crowd.webp'
import celebrateUrl from '../robot/celebrate.webp'
import sleepUrl from '../robot/sleep.webp'
import { createRobotAssets } from '../cards/robot'
import type { RobotAssets } from '../cards/robot'

const urls: { [pose: string]: string } = {
    wave: waveUrl,
    run: runUrl,
    laptop: laptopUrl,
    think: thinkUrl,
    headphones: headphonesUrl,
    night: nightUrl,
    morning: morningUrl,
    weekend: weekendUrl,
    hats: hatsUrl,
    twins: twinsUrl,
    telescope: telescopeUrl,
    vinyl: vinylUrl,
    shield: shieldUrl,
    lonely: lonelyUrl,
    crowd: crowdUrl,
    celebrate: celebrateUrl,
    sleep: sleepUrl
}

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
