// One isolated WebAssembly instance per application window.
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const ready = WebAssembly.instantiateStreaming(fetch('app.wasm'), {});
self.onmessage = async ({ data }) => {
  try {
    const {
      instance: { exports: api },
    } = await ready;
    const bytes = encoder.encode(JSON.stringify(data));
    const ptr = api.floe_buffer(bytes.length);
    if (!ptr) throw Error('Input exceeds the exchange limit');
    new Uint8Array(api.memory.buffer, ptr, bytes.length).set(bytes);
    const n = api.floe_dispatch() >>> 0;
    if (n === 0xffffffff) throw Error('Invalid event');
    const start = api.floe_buffer(0);
    const frame = n
      ? JSON.parse(decoder.decode(new Uint8Array(api.memory.buffer, start, n)))
      : null;
    if (frame && frame.version !== 1) throw Error('Incompatible display list');
    self.postMessage({ frame });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
