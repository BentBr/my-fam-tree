/// <reference types="vite/client" />

interface ImportMetaEnv {
    readonly VITE_API_BASE_URL?: string
    readonly VITE_API_PROXY_TARGET?: string
    /** Build-time switch for the public content pages; only `false` turns them off. */
    readonly VITE_CONTENT_PAGES?: string
}

interface ImportMeta {
    readonly env: ImportMetaEnv
}
