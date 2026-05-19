#!/usr/bin/env node
/**
 * Mini Kong — Cache Benchmark Script
 * Demonstrates before/after cache response time difference.
 * 
 * Usage: node benchmark.js [api-key] [url]
 */

const API_KEY = process.argv[2] || 'dev-test-key-12345';
const TARGET = process.argv[3] || 'http://localhost:3000/api/mock/users';
const REQUESTS = 20;

async function fetchWithTiming(url, headers) {
  const start = performance.now();
  const res = await fetch(url, { headers });
  const ms = performance.now() - start;
  const cacheHit = res.headers.get('x-cache') === 'HIT';
  return { ms: Math.round(ms), status: res.status, cacheHit };
}

async function run() {
  console.log('\n⚡ Mini Kong Cache Benchmark');
  console.log('─'.repeat(50));
  console.log(`Target: ${TARGET}`);
  console.log(`API Key: ${API_KEY.substring(0, 8)}...`);
  console.log(`Requests: ${REQUESTS}`);
  console.log('─'.repeat(50));

  const headers = { 'X-API-Key': API_KEY };
  const results = [];

  for (let i = 0; i < REQUESTS; i++) {
    try {
      const r = await fetchWithTiming(TARGET, headers);
      results.push(r);
      const icon = r.cacheHit ? '⚡ HIT' : '🌐 MISS';
      const color = r.cacheHit ? '\x1b[33m' : '\x1b[36m';
      console.log(`  ${color}[${String(i + 1).padStart(2, '0')}] ${icon}\x1b[0m  ${String(r.ms).padStart(5)}ms   HTTP ${r.status}`);
    } catch (e) {
      console.error(`  [${i + 1}] ERROR: ${e.message}`);
    }
    await new Promise(r => setTimeout(r, 50));
  }

  const misses = results.filter(r => !r.cacheHit);
  const hits = results.filter(r => r.cacheHit);
  const avg = arr => arr.length ? Math.round(arr.reduce((a, b) => a + b.ms, 0) / arr.length) : 'N/A';

  console.log('\n' + '─'.repeat(50));
  console.log('📊 Results:');
  console.log(`  Cache MISSes: ${misses.length}  avg ${avg(misses)}ms`);
  console.log(`  Cache HITs:   ${hits.length}  avg ${avg(hits)}ms`);
  if (misses.length && hits.length) {
    const speedup = ((avg(misses) - avg(hits)) / avg(misses) * 100).toFixed(0);
    console.log(`\n  🚀 Cache is \x1b[32m${speedup}% faster\x1b[0m than proxying upstream`);
  }
  console.log('─'.repeat(50) + '\n');
}

run().catch(console.error);
