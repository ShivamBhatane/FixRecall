interface ImportMetaEnv {
  readonly WXT_PUBLIC_SUPABASE_URL?: string;
  readonly WXT_PUBLIC_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
