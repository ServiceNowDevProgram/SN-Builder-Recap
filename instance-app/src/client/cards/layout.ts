import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation } from 'd3-force'
import type { Constellation } from '../types'

export interface PlacedNode {
    id: string
    x: number
    y: number
    twinCode: string | null
    topBuildGenre: string
    isYou: boolean
}

// Deterministic force layout: nodes start on a ring in id order and the simulation is ticked a fixed number
// of times, so the same constellation always draws the same shape (needed for stable cards and tests).
export function layoutConstellation(constellation: Constellation, width: number, height: number): { nodes: PlacedNode[]; edges: { from: PlacedNode; to: PlacedNode; type: string }[] } {
    const count = constellation.nodes.length
    const nodes: any[] = constellation.nodes.map((node, index) => ({
        ...node,
        x: Math.cos((index / Math.max(count, 1)) * Math.PI * 2) * 100,
        y: Math.sin((index / Math.max(count, 1)) * Math.PI * 2) * 100
    }))
    const links: any[] = constellation.edges.map((edge) => ({ source: edge.from, target: edge.to, type: edge.type }))
    const simulation = forceSimulation(nodes)
        .force('charge', forceManyBody().strength(-120))
        .force('link', forceLink(links).id((node: any) => node.id).distance(70))
        .force('collide', forceCollide(16))
        .force('center', forceCenter(0, 0))
        .stop()
    for (let tick = 0; tick < 300; tick += 1) simulation.tick()
    const xs = nodes.map((node) => node.x)
    const ys = nodes.map((node) => node.y)
    const minX = Math.min(...xs, 0)
    const maxX = Math.max(...xs, 1)
    const minY = Math.min(...ys, 0)
    const maxY = Math.max(...ys, 1)
    const scale = Math.min((width * 0.82) / Math.max(maxX - minX, 1), (height * 0.82) / Math.max(maxY - minY, 1), 4)
    const placed: PlacedNode[] = nodes.map((node) => ({
        id: node.id,
        twinCode: node.twinCode,
        topBuildGenre: node.topBuildGenre,
        isYou: node.isYou,
        x: width / 2 + (node.x - (minX + maxX) / 2) * scale,
        y: height / 2 + (node.y - (minY + maxY) / 2) * scale
    }))
    const lookup: { [id: string]: PlacedNode } = {}
    placed.forEach((node) => {
        lookup[node.id] = node
    })
    return {
        nodes: placed,
        edges: constellation.edges.filter((edge) => lookup[edge.from] && lookup[edge.to]).map((edge) => ({ from: lookup[edge.from], to: lookup[edge.to], type: edge.type }))
    }
}
