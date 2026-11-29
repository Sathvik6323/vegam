// Client-only WASM loader (browser). Do not import on server.
let wasm: any = null;
let loading: Promise<any> | null = null;

export async function getWasm(): Promise<any> {
  if (wasm) return wasm;
  if (loading) return loading;
  loading = (async () => {
    const wasmUrl = '/wasm/vyuha_engine.js';
    const mod: any = await import(/* webpackIgnore: true */ wasmUrl);
    await mod.default('/wasm/vyuha_engine_bg.wasm');
    wasm = mod;
    return mod;
  })();
  try {
    return await loading;
  } finally {
    // keep loading cached
  }
}

export function isBrowser(): boolean {
  return typeof window !== 'undefined';
}
