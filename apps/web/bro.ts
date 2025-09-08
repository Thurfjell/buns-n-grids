function extractPathname(url: string): string {
  const protocolEnd = url.indexOf('://') + 3;
  const pathStart = url.indexOf('/', protocolEnd);
  if (pathStart === -1) return '/';

  const queryIndex = url.indexOf('?', pathStart);
  const hashIndex = url.indexOf('#', pathStart);

  let pathEnd = url.length;
  if (queryIndex !== -1 && queryIndex < pathEnd) pathEnd = queryIndex;
  if (hashIndex !== -1 && hashIndex < pathEnd) pathEnd = hashIndex;

  return url.slice(pathStart, pathEnd);
}

function measureMemory() {
  const mem = process.memoryUsage();
  return mem.heapUsed;
}

function formatBytes(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

const URLS_COUNT = 1_000_000;
const baseUrl = "https://example.com/path/to/resource?query=param#fragment";

// Prepare array of URLs
const urls: string[] = [];
for (let i = 0; i < URLS_COUNT; i++) {
  urls.push(`${baseUrl}${i}`);
}

global.gc?.();
let startMem = measureMemory();
let startTime = performance.now();

const paths1 = urls.map(extractPathname);

let endTime = performance.now();
let endMem = measureMemory();

console.log(`extractPathname time: ${(endTime - startTime).toFixed(2)} ms`);
console.log(`extractPathname memory: ${formatBytes(endMem - startMem)}`);

global.gc?.();
startMem = measureMemory();
startTime = performance.now();

const paths2 = urls.map(url => new URL(url).pathname);

endTime = performance.now();
endMem = measureMemory();

console.log(`new URL().pathname time: ${(endTime - startTime).toFixed(2)} ms`);
console.log(`new URL().pathname memory: ${formatBytes(endMem - startMem)}`);

console.log('First 5 outputs equal:', 
  paths1.slice(0, 5).every((v, i) => v === paths2[i]));
