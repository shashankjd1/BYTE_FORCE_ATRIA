/// <reference types="vite/client" />

declare module "*?url" {
  const src: string;
  export default src;
}

interface ImportMetaEnv {
  readonly VITE_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
