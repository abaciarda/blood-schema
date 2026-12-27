import { performance } from "node:perf_hooks"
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

function runBench(name, fn, warmup = 10_000, iterations = 200_000) {
  let sink = 0
  for (let i = 0; i < warmup; i++) {
    sink += fn()
  }
  const start = performance.now()
  for (let i = 0; i < iterations; i++) {
    sink += fn()
  }
  const elapsedMs = performance.now() - start
  const nsPerOp = (elapsedMs * 1e6) / iterations
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000)
  console.log(
    `${name}: ${opsPerSec.toLocaleString("en-US")} ops/sec (${nsPerOp.toFixed(1)} ns/op, checksum=${sink})`,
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
