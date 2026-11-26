import fs from 'node:fs/promises'
import path from 'node:path'
import { Worker } from 'node:worker_threads'
import parts from '../partsCatalog.js'

const root = process.cwd()
const modelRoot = path.join(root, 'public/models/catalog')
const outputFile = path.join(root, 'src/generated/snapPoints.json')
const reportFile = path.join(root, 'src/generated/snapPoints.audit.json')
const checkpointFile = path.join(root, 'src/generated/snapPoints.checkpoint.json')
// Increment whenever matching semantics change so stale partial catalogs are
// never silently reused by a newer detector.
const checkpointVersion = 7
const onlyArgument = process.argv.find(argument => argument.startsWith('--only='))?.slice('--only='.length)
const timeoutMs = Number(process.env.SNAP_MODEL_TIMEOUT_MS ?? 15_000)
const partByFile = new Map(parts.map(part => [path.basename(part.model), part]))
const expectedTopology = part => {
  if (!part) return null
  const doubleBeam = part.name.match(/^2[×x](\d+) Beam$/i)
  if (doubleBeam) { const count = 3 * Number(doubleBeam[1]) - 1; return { min: count, max: count, reason: 'two outer rows and a staggered center row' } }
  const grid = part.name.match(/^(\d+)[×x](\d+) (?:Center Lock )?(?:Beam|Plate)$/i)
  if (grid) return { min: Number(grid[1]) * Number(grid[2]), max: Number(grid[1]) * Number(grid[2]), reason: `${grid[1]}×${grid[2]} hole grid` }
  const line = part.name.match(/^1[×x](\d+) Beam$/i)
  if (line) return { min: Number(line[1]), max: Number(line[1]), reason: `${line[1]}-hole beam` }
  if (/\b(?:shaft spacer|shaft collar|washer)\b/i.test(part.name)) return { min: 1, max: 1, reason: 'single shaft receiver' }
  if (/\bshaft\b/i.test(part.name) && !/shaft spacer|shaft collar/i.test(part.name)) return { min: 0, max: 0, reason: 'male shaft' }
  if (/^(?:\d+(?:\.\d+)?x Pitch )?Standoff$/i.test(part.name) || /connector pin|idler pin/i.test(part.name)) return { min: 0, max: 0, reason: 'male connector' }
  if (/^(?:Supplied )?(?:Silicone )?Rubber Band(?: #\d+)?$/i.test(part.name) || /\bTire$/i.test(part.name)) return { min: 0, max: 0, reason: 'non-receiver part' }
  if (/^Chain$/i.test(part.name)) return { min: 0, max: 0, reason: 'generated attachment, not a placeable receiver' }
  return null
}

const filesWithSizes = await Promise.all((await fs.readdir(modelRoot)).filter(file => file.endsWith('.stl')).map(async file => ({ file, size: (await fs.stat(path.join(modelRoot, file))).size })))
// Finish the inexpensive parts first and checkpoint them immediately; dense
// assembled wheels can no longer block all 123 models behind part one.
const files = filesWithSizes.sort((a, b) => a.size - b.size || a.file.localeCompare(b.file)).map(entry => entry.file)
  .filter(file => !onlyArgument || file.includes(onlyArgument) || partByFile.get(file)?.name.toLowerCase().includes(onlyArgument.toLowerCase()))
await fs.mkdir(path.dirname(outputFile), { recursive: true })
let results = {}
try {
  const checkpoint = JSON.parse(await fs.readFile(checkpointFile, 'utf8'))
  if (checkpoint.version === checkpointVersion) results = checkpoint.results ?? {}
} catch {}

const analyze = file => new Promise((resolve, reject) => {
  const part = partByFile.get(file)
  const worker = new Worker(new URL('./snap-model-worker.mjs', import.meta.url), { workerData: { file: path.join(modelRoot, file), partName: part?.name ?? file, expected: expectedTopology(part) } })
  const timer = setTimeout(() => { worker.terminate(); reject(new Error(`Timed out after ${timeoutMs} ms`)) }, timeoutMs)
  worker.once('message', message => {
    clearTimeout(timer)
    worker.terminate()
    if (message.error) reject(new Error(message.error))
    else resolve(message)
  })
  worker.once('error', error => { clearTimeout(timer); reject(error) })
})

for (const [index, file] of files.entries()) {
  if (results[file] && !process.argv.includes('--retry')) continue
  process.stdout.write(`[${index + 1}/${files.length}] ${file} ... `)
  try {
    const analysis = await analyze(file)
    results[file] = { status: analysis.ambiguous ? 'ambiguous' : 'ok', ...analysis }
    console.log(analysis.ambiguous ? `REJECTED: ${analysis.ambiguityReason}` : `${analysis.points.length} snap points`)
  } catch (error) {
    results[file] = { status: 'error', error: error.message }
    console.log(`ERROR: ${error.message}`)
  }
  await fs.writeFile(checkpointFile, JSON.stringify({ version: checkpointVersion, results }, null, 2))
}

const selectedResults = Object.entries(results).filter(([file]) => files.includes(file))
const failures = selectedResults.filter(([, result]) => result.status === 'error')
const ambiguous = selectedResults.filter(([, result]) => result.status === 'ambiguous')
const catalog = Object.fromEntries(Object.entries(results).filter(([, result]) => result.status === 'ok').map(([file, result]) => [`/models/catalog/${file}`, result.points]))
await fs.writeFile(outputFile, JSON.stringify(catalog, null, 2))
await fs.writeFile(reportFile, JSON.stringify({ generatedAt: new Date().toISOString(), total: files.length, completed: Object.keys(catalog).length, failures, ambiguous }, null, 2))
const completedThisRun = selectedResults.filter(([, result]) => result.status === 'ok').length
console.log(`\nCompleted ${completedThisRun}/${files.length}. Audit: ${path.relative(root, reportFile)}`)
if (failures.length || ambiguous.length || completedThisRun !== files.length) process.exitCode = 1
