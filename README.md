# blood-schema

![Blood](https://img.shields.io/badge/blood-v0.0.28-crimson)
![License](https://img.shields.io/badge/license-MIT-blue)
![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
[![CI](https://github.com/abaciarda/blood-schema/actions/workflows/ci.yml/badge.svg)](https://github.com/abaciarda/blood-schema/actions/workflows/ci.yml)

Zero-dependency, Zod-inspired schema validation library for the **Blood** programming language.

`blood-schema` parses raw JSON strings via `std.json.Doc`, validates payloads against composable schemas, and collects **every** error across nested objects and arrays in a single pass.

## Features

- **Primitives & containers:** `string()`, `int()`, `safe_int()`, `math_int()`, `float()`, `bool()`, `literal_str()`, `literal_int()`, `literal_float()`, `literal_bool()`, `enum_str()`, `any()`, `null_only()`, `never()`, `array(item)`, `tuple()`, `object()`, `record(key, value)`, `union()` (arbitrarily nested)
- **Built-in rules & modifiers:** `min`, `max`, `email`, `uuid`, `datetime`, `one_of`, `safe`, `math`, `strict`, `refine`, `refine_field`, `optional`, `nullable`, and custom messages (`min_msg`, `max_msg`, `email_msg`, `uuid_msg`, `datetime_msg`, `one_of_msg`, `safe_msg`, `strict_msg`, `literal_msg`, `type_msg`)
- **Full multi-error collection:** Never aborts on the first failure; returns all violations with display `path`, structured `path_segments`, `code`, and `message` fields
- **JSON-ready output:** `ErrorCode`, `ValidationError`, and `ValidationResult` derive `std.Json` (`res.to_json()`)
- **Strict integer checks:** Rejects floating-point tokens (`3.14`) and scientific notation (`1e2`) for `int()`
- **Unicode-aware string lengths:** Counts Unicode scalar values (`s.chars()`), not raw UTF-8 byte lengths
- **Reusable schemas:** `.validate(raw)` borrows the schema so it can be validated against any number of payloads
- **Zero external dependencies:** Uses only Blood's standard library (`std.json`, `Vec`, `Box`, `Option`)
- **Property-based tested:** Includes built-in `std.Tape` property tests alongside unit and integration tests

## Installation

Add `blood-schema` directly from GitHub:

```sh
blood pkg add github:abaciarda/blood-schema@v0.3.2
```

Or declare it manually in your `package.blood`:

```blood
Package {
    name: "my_app"
    deps: [
        Dep {
            name: "schema"
            source: .Git {
                url: "https://github.com/abaciarda/blood-schema"
                tag: "v0.3.2"
            }
        }
    ]
}
```

`blood-schema` declares `caps: []` in `package.blood` — it requires zero host capabilities (no filesystem, network, environment, process, or FFI access).

## Quick Start

```blood
let user_schema = schema.object()
    .field("name", schema.string().min_msg(2, "name must be at least 2 chars"))
    .field("email", schema.string().email())
    .field("age", schema.int().min(18))
    .field("bio", schema.string().optional())
    .field("nickname", schema.string().nullable())
    .field("tags", schema.array(schema.string().min(2)).min(2))
    .field(
        "address",
        schema.object()
            .field("city", schema.string().min(2))
            .field("zip", schema.string().min(5)),
    )

let res = user_schema.validate(raw_json)
if res.is_err() {
    let body = res.to_json()
}
```

Example error JSON returned by `res.to_json()`:

```json
{
  "ok": false,
  "errors": [
    { "path": "name", "code": "TooSmall", "message": "name must be at least 2 chars" },
    { "path": "email", "code": "InvalidEmail", "message": "Invalid email address" },
    { "path": "age", "code": "TooSmall", "message": "Integer must be at least 18" },
    { "path": "tags", "code": "TooSmall", "message": "Array must contain at least 2 items" },
    { "path": "tags[0]", "code": "TooSmall", "message": "String must be at least 2 characters" },
    { "path": "address.city", "code": "TooSmall", "message": "String must be at least 2 characters" },
    { "path": "address.zip", "code": "Required", "message": "Field is required" }
  ]
}
```

## API Reference

### Schema Constructors

| Function | Description |
|---|---|
| `schema.string()` | Matches JSON strings |
| `schema.int()` | Matches strict JSON integers (`i64`; rejects decimals and exponents) |
| `schema.safe_int()` | Shorthand for `schema.int().safe()` (JS safe range `[-9007199254740991, 9007199254740991]`) |
| `schema.math_int()` | Shorthand for `schema.int().math()` (accepts mathematically integral tokens like `1.0` and `1e2`) |
| `schema.float()` | Matches JSON numbers (`f64`) |
| `schema.bool()` | Matches JSON booleans |
| `schema.literal_str(v)` | Matches an exact JSON string scalar (no coercion) |
| `schema.literal_int(v)` | Matches an exact strict JSON integer (`i64`, no coercion) |
| `schema.literal_float(v)` | Matches an exact JSON number (`f64`, no coercion) |
| `schema.literal_bool(v)` | Matches an exact JSON boolean (no coercion) |
| `schema.enum_str(values)` | Shorthand for `schema.string().one_of(values)` |
| `schema.any()` | Matches any valid JSON value (`null`, scalar, array, or object); still requires key presence unless `.optional()` |
| `schema.null_only()` | Matches only JSON `null` (useful standalone, in arrays, and in unions) |
| `schema.never()` | Rejects every present JSON value including `null` |
| `schema.array(item)` | Matches JSON arrays whose elements conform to `item` |
| `schema.tuple()` / `schema.tuple_of(items)` | Matches fixed-length heterogeneous JSON arrays added via `.item(schema)` (no trailing optional/rest items) |
| `schema.object()` | Matches JSON objects with ordered `.field(name, schema)` definitions |
| `schema.record(key, value)` | Matches JSON objects with dynamic keys validated by `StringSchema` (`InvalidKey`) and values by `value` |
| `schema.union()` / `schema.union_of(variants)` | Matches any alternative schema added with `.or(schema)` without leaking failed branch errors |
| `schema.validate(s, raw)` | Validates a raw JSON string against any `IntoSchema` value |
| `s.validate(raw)` | Method form that borrows `s` for reuse across payloads |

### Rules & Modifiers

| Method | Applies To | Description |
|---|---|---|
| `.min(n)` / `.min_msg(n, msg)` | `string`, `int`, `float`, `array` | Inclusive lower bound (character count for strings, item count for arrays) |
| `.max(n)` / `.max_msg(n, msg)` | `string`, `int`, `float`, `array` | Inclusive upper bound |
| `.email()` / `.email_msg(msg)` | `string` | Validates email format without external dependencies |
| `.uuid()` / `.uuid_msg(msg)` | `string` | Validates RFC UUIDs (versions 1–8, plus nil/max UUIDs) (`InvalidFormat`) |
| `.datetime()` / `.datetime_msg(msg)` | `string` | Validates UTC ISO 8601 datetimes (`YYYY-MM-DDTHH:MM:SS(.f+)?Z`) including leap years (`InvalidFormat`) |
| `.refine(check, msg)` | `string` | Runs a custom string predicate (`fn(str) -> bool`) and emits `Custom` on failure (works with external regex matchers) |
| `.one_of(values)` / `.one_of_msg(values, msg)` | `string` | Validates case-sensitive membership in an allowed string list |
| `.safe()` / `.safe_msg(msg)` | `int` | Enforces JS safe integer bounds (`[-9007199254740991, 9007199254740991]`), composable with `min`/`max` |
| `.math()` | `int` | Opt-in mathematical integer mode accepting integral tokens (`1.0`, `1e2`) while rejecting fractions (`1.5`, `1e-2`) |
| `.literal_msg(msg)` | `literal` | Overrides the error message when a scalar value does not match the expected literal |
| `.strict()` / `.strict_msg(msg)` | `object` | Rejects unknown keys on the object (reports `UnrecognizedKey` at each extra key path) |
| `.refine(check, msg)` | `object` | Runs a cross-field predicate (`fn(std.json.DocNode) -> bool`) and emits `Custom` at the object path on failure |
| `.refine_field(field, check, msg)` | `object` | Runs a cross-field predicate and attaches a `Custom` error at the named child field path while keeping unrelated field errors |
| `.or(schema)` | `union` | Appends an alternative schema variant to the union |
| `.item(schema)` | `tuple` | Appends a positional schema item to the tuple |
| `.optional()` | All schemas | Allows the field key to be omitted from its parent object |
| `.nullable()` | All schemas except `any`, `null_only`, `never` | Allows the JSON value to be `null` |
| `.type_msg(msg)` | All schemas except `any` | Overrides the error message for type mismatches and unexpected `null` |
| `.field(name, schema)` | `object` | Adds a named field definition to the object schema |

### Result & Error Types

- `ErrorCode`: `InvalidJson`, `InvalidType`, `Required`, `TooSmall`, `TooBig`, `InvalidEmail`, `InvalidFormat`, `UnrecognizedKey`, `InvalidKey`, `InvalidLiteral`, `InvalidEnum`, `InvalidUnion`, `Custom`
- `PathSegment`: `Key(str)` | `Index(u64)`
- `ValidationError`: `{ path: str, path_segments: Vec<PathSegment>, code: ErrorCode, message: str }`
  - `.segments() -> Vec<PathSegment>`
- `ValidationResult`: `{ ok: bool, errors: Vec<ValidationError> }`
  - `.is_ok() -> bool`
  - `.is_err() -> bool`
  - `.error_count() -> u64`
  - `.errors_for_path(path: str) -> Vec<ValidationError>`
  - `.to_json() -> str`

## Benchmarks

Both [src/schema_bench.blood](src/schema_bench.blood) and [benchmarks/zod_bench.mjs](benchmarks/zod_bench.mjs) validate the exact same nested user schema (`name`, `email`, `age`, optional `bio`, nullable `nickname`, `tags[]`, nested `address { city, zip }`) against identical valid and invalid (7-error) JSON payloads, including full JSON parsing on every iteration, using the same **15-sample median** methodology.

Measured on the same GitHub Actions `ubuntu-latest` runner ([CI run #52932958700](https://github.com/abaciarda/blood-schema/actions/runs/52932958700)):

| Implementation | Runtime | Valid User | Invalid User (7 errors) | Peak RSS |
|---|---|---|---|---|
| **blood-schema `0.3.2`** | Blood `0.0.28` (native `-O3`, 15-sample median) | **540.1 ns/op** median (`p95: 794.1 ns`, ~1,851,509 ops/sec) | **1,084.6 ns/op** median (`p95: 1,095.1 ns`, ~921,999 ops/sec) | 2.2 MiB |
| **Zod `3.25.76`** | Node.js `v22.24.0` (`JSON.parse` + `safeParse`, 15-sample median) | 3,023.7 ns/op median (`p95: 3,311.9 ns`, ~330,722 ops/sec) | 12,561.0 ns/op median (`p95: 13,544.0 ns`, ~79,611 ops/sec) | — |
| **Speedup** | Same `ubuntu-latest` CPU | **5.6x faster** | **11.6x faster** | — |

Run the Zod baseline locally:

```sh
cd benchmarks
npm install
npm run bench:zod
```

Run the Blood benchmark locally (requires Clang 16+):

```sh
blood bench --samples 15
```

## Development

```sh
blood check
blood lint
blood test
```

On Windows without Clang 16+ / MSVC Build Tools installed, run the test suite on Blood's built-in VM:

```powershell
blood test --engine vm
```

## Project Layout

```text
blood-schema/
├── .github/workflows/ci.yml   # Check, lint, test, and benchmark CI
├── benchmarks/
│   ├── package.json
│   └── zod_bench.mjs          # Zod comparison baseline
├── src/
│   ├── schema.blood           # Public constructors and .validate() methods
│   ├── error.blood            # ErrorCode, ValidationError, ValidationResult, path helpers
│   ├── rules.blood            # Bound checks, UTF-8 char counting, email validator
│   ├── primitives.blood       # StringSchema, IntSchema, FloatSchema, BoolSchema
│   ├── containers.blood       # ArraySchema, ObjectSchema, Schema enum, IntoSchema trait
│   ├── json_adapter.blood     # std.json.Doc parser and recursive multi-error validator
│   ├── schema_bench.blood     # Native std.perf.Bencher suite
│   └── schema_tests.blood     # Unit, edge-case, roundtrip, and std.Tape property tests
├── .gitignore
├── LICENSE
├── package.blood
└── README.md
```

## License

MIT
