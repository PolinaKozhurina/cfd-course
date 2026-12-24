// clang.js writes compiler diagnostics and program output to the same channel.
// Isolate that channel from the page and discard the worker after each run.
const path = 'https://cdn.jsdelivr.net/npm/clang.js/dist';
let executing = false;
console.log = value => {
  const part = String(value).replace(/\x1b\[[0-9;]*m/g, '');
  if (!executing && /^> \d+\.wasm\s*$/.test(part)) {
    executing = true;
  } else if (executing) {
    if (part === '\n') postMessage({end:true});
    else postMessage({output:part});
  } else if (/error:|Error:|undefined symbol/.test(part)) {
    postMessage({error:part});
  }
};
self.onmessage = async ({data}) => {
  try {
    const clang = await import(path + '/clang.js');
    await clang.init({path});
    await clang.run(data);
  } catch (e) {
    postMessage({error:e.message});
  }
};