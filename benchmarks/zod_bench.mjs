import { z } from "zod"

const userSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  age: z.number().int().min(18),
  bio: z.string().optional(),
  nickname: z.string().nullable(),
  tags: z.array(z.string().min(2)).min(2),
  address: z.object({
    city: z.string().min(2),
    zip: z.string().min(5),
  }),
})

const validPayload =
  '{"name":"Alice","email":"alice@example.com","age":25,"nickname":null,"tags":["blood","schema"],"address":{"city":"London","zip":"SW1A1"}}'

const invalidPayload =
  '{"name":"A","email":"bad","age":12,"nickname":null,"tags":["x"],"address":{"city":"L"}}'

function runBench(name, fn, warmup = 20_000, samples = 15, iterationsPerSample = 20_000) {
  let sink = 0
  for (let i = 0; i < warmup; i++) {
    sink += fn()
  }
  const timings = []
  for (let s = 0; s < samples; s++) {
    const start = process.hrtime.bigint()
    for (let i = 0; i < iterationsPerSample; i++) {
      sink += fn()
    }
    const elapsedNs = process.hrtime.bigint() - start
    timings.push(Number(elapsedNs) / iterationsPerSample)
  }
  timings.sort((a, b) => a - b)
  const median = timings[Math.floor(timings.length / 2)]
  const p95 = timings[Math.min(timings.length - 1, Math.ceil(timings.length * 0.95) - 1)]
  const opsPerSec = Math.round(1e9 / median)
  console.log(
    `${name}: median ${median.toFixed(1)} ns/op (p95: ${p95.toFixed(1)} ns, ~${opsPerSec.toLocaleString("en-US")} ops/sec, samples=${samples}, checksum=${sink})`,
  )
}

const validCheck = userSchema.safeParse(JSON.parse(validPayload))
if (!validCheck.success) {
  throw new Error("Expected validPayload to pass validation")
}
const invalidCheck = userSchema.safeParse(JSON.parse(invalidPayload))
if (invalidCheck.success || invalidCheck.error.issues.length !== 7) {
  throw new Error(`Expected 7 issues on invalidPayload, got ${invalidCheck.error?.issues.length}`)
}

console.log(`Node.js ${process.version}`)
runBench("zod valid user (JSON.parse + safeParse)", () => {
  const res = userSchema.safeParse(JSON.parse(validPayload))
  return res.success ? 1 : 0
})
runBench("zod invalid user (JSON.parse + safeParse, 7 errors)", () => {
  const res = userSchema.safeParse(JSON.parse(invalidPayload))
  return res.success ? 0 : res.error.issues.length
})
