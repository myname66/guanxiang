import { createReadStream, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { join } from 'node:path';

const [datasetDirectory, outputPath] = process.argv.slice(2);
if (!datasetDirectory || !outputPath) {
  throw new Error('Usage: node train-v4.mjs EXTRACTED_SHARDS OUTPUT_JSON');
}
const years = [1965, 2005, 2007, 2008, 2009];
const topics = 'overview personality love career wealth health family children move friends home spirit parents'.split(' ');
const buckets = 8192;
const holdoutFirstYear = 2009;
const counts = topics.map(() => new Uint32Array(buckets));
const totals = topics.map(() => 0);
const accepted = topics.map(() => 0);
const correct = topics.map(() => 0);
const tested = topics.map(() => 0);
const seen = [];
let logWeights;

function features(markdown) {
  const clean = markdown.split('\n').filter(line => {
    const text = line.trimStart();
    return text && !/^(?:[#>*]|\[)|天[纪紀]|倪(?:[师師]|海[厦廈])|[「」『』“”"‘’]/.test(text);
  }).join('').replace(/[^一-鿿]/g, '');
  if (clean.length < 2) return [];
  const size = Math.min(64, clean.length - 1);
  const result = [];
  for (let i = 0; i < size; i++) {
    const offset = Math.floor(i * (clean.length - 1) / size);
    result.push((clean.charCodeAt(offset) * 127 + clean.charCodeAt(offset + 1)) % buckets);
  }
  return result;
}

function classify(tokens) {
  let bestTopic = 0;
  let bestScore = -Infinity;
  for (let topic = 0; topic < topics.length; topic++) {
    let score = 0;
    for (const token of tokens) score += logWeights[topic][token];
    if (score > bestScore) {
      bestTopic = topic;
      bestScore = score;
    }
  }
  return bestTopic;
}

for (const year of years) {
  const file = {year};
  const training = file.year < holdoutFirstYear;
  if (!training && !logWeights) {
    logWeights = counts.map((row, i) => Array.from(row, count =>
      Math.log((count + 1) / (totals[i] + buckets))));
  }
  const name = `year-${file.year}.jsonl.zst`;
  const path = join(datasetDirectory, name);
  const hash = createHash('sha256');
  for await (const block of createReadStream(path)) hash.update(block);
  const sha256 = hash.digest('hex');

  const unpacker = spawn('zstd', ['--long=27','-f', '-dc', '--', path], {
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const exit = once(unpacker, 'close');
  let charts = 0;
  let readings = 0;
  let bytes = 0;
  unpacker.stdout.on('data', block => { bytes += block.length; });
  const lines = createInterface({ input: unpacker.stdout, crlfDelay: Infinity });
  for await (const line of lines) {
    const chart = JSON.parse(line);
    if (chart.y !== file.year) throw new Error(`Unexpected chart year: ${chart.y}`);
    charts++;
    for (let topic = 0; topic < topics.length; topic++) {
      const text = chart.c[topics[topic]];
      if (typeof text !== 'string') throw new Error(`Missing topic in ${chart.k}`);
      readings++;
      const tokens = features(text);
      if (!tokens.length) continue;
      if (training) {
        accepted[topic]++;
        totals[topic] += tokens.length;
        for (const token of tokens) counts[topic][token]++;
      } else {
        tested[topic]++;
        if (classify(tokens) === topic) correct[topic]++;
      }
    }
  }
  const [code] = await exit;
  if (code || charts !== (Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/86400000*24 || readings !== charts*13) {
    throw new Error(`Shard failed manifest checks: ${name} (${code}, ${charts}, ${readings}, ${bytes})`);
  }
  seen.push({ sha256, year: file.year, charts, readings, bytes, usage: training ? 'training' : 'holdout' });
  console.log(`${file.year} ${training ? 'train' : 'holdout'} ${charts} charts ${readings} readings ${bytes} bytes checked`);
}
const model = {
  source: '紫微斗数开源解读数据集 v4.0，王多鱼AI，CC BY 4.0',
  datasetUrl: 'https://github.com/Renhuai123/ziwei-doushu/releases/tag/v4.0-13d',
  contentVersion: 'user-supplied-five-shards',
  topics, buckets, weights: logWeights.map(row => row.map(x => Math.round(x * 1000))),
  evaluation: { shards: seen, accepted, tested, correct },
};
writeFileSync(outputPath + '.tmp', JSON.stringify(model) + '\n');
renameSync(outputPath + '.tmp', outputPath);
console.log(JSON.stringify({ accepted, tested, correct }));
