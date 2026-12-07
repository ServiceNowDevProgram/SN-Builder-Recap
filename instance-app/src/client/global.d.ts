// handles importing scss as modules
declare module '*.scss' {
    const content: string
    export default content
}

declare module '*.webp' {
    const url: string
    export default url
}
