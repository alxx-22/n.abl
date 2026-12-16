/* Answer shapes. One JSON Schema per agent answer does three jobs: it is
   shown to the model as a readable outline (every provider reads that), it is
   sent as a structured-output schema to the providers that accept one, and it
   checks the answer before anything is stored. */

/** A readable outline of a schema, for the prompt. */
export function describeShape(schema, depth = 0) {
  const pad = '  '.repeat(depth)
  const note = (s) => (s.description ? `  // ${s.description}` : '')
  if (schema.type === 'object') {
    const req = new Set(schema.required ?? [])
    const lines = Object.entries(schema.properties ?? {}).map(([k, s]) => {
      const opt = req.has(k) ? '' : ' (optional)'
      if (s.type === 'object' || (s.type === 'array' && s.items?.type === 'object')) {
        return `${pad}  "${k}"${opt}: ${describeShape(s, depth + 1).trimStart()}`
      }
      return `${pad}  "${k}"${opt}: ${leaf(s)}${note(s)}`
    })
    return `${pad}{\n${lines.join(',\n')}\n${pad}}`
  }
  if (schema.type === 'array') {
    const range = schema.minItems != null || schema.maxItems != null ? `  // ${schema.minItems ?? 0} to ${schema.maxItems ?? 'any'} items${schema.description ? `; ${schema.description}` : ''}` : note(schema)
    if (schema.items?.type === 'object') return `${pad}[${range}\n${describeShape(schema.items, depth + 1)}\n${pad}]`
    return `${pad}[${leaf(schema.items ?? {})}]${range}`
  }
  return `${pad}${leaf(schema)}${note(schema)}`
}

function leaf(s) {
  if (s.enum) return s.enum.map((e) => JSON.stringify(e)).join(' | ')
  if (s.type === 'array') return `[${leaf(s.items ?? {})}]`
  return s.type === 'integer' ? 'integer' : (s.type ?? 'any')
}

const typeOk = (s, v) => {
  switch (s.type) {
    case 'string': return typeof v === 'string'
    case 'number': return typeof v === 'number' && Number.isFinite(v)
    case 'integer': return Number.isInteger(v)
    case 'boolean': return typeof v === 'boolean'
    case 'array': return Array.isArray(v)
    case 'object': return v !== null && typeof v === 'object' && !Array.isArray(v)
    default: return true
  }
}

/** Check an answer against its schema and tidy it: strings trimmed, numbers
    given as strings read, an enum matched without regard to case, a list cut
    to its most allowed. Anything that cannot be made right is an error that
    names the field, so the next model in the chain is tried. */
export function conform(schema, value, path = 'answer') {
  let v = value
  if (schema.type === 'number' || schema.type === 'integer') {
    if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) v = Number(v)
    if (schema.type === 'integer' && typeof v === 'number') v = Math.round(v)
  }
  if (schema.type === 'string' && typeof v === 'string') v = v.trim()
  if (schema.type === 'boolean' && typeof v === 'string' && /^(true|false)$/i.test(v)) v = v.toLowerCase() === 'true'
  if (!typeOk(schema, v)) return { ok: false, error: `${path} should be ${schema.type}` }
  if (schema.enum) {
    const hit = schema.enum.find((e) => String(e).toLowerCase() === String(v).toLowerCase())
    if (hit === undefined) return { ok: false, error: `${path} should be one of ${schema.enum.join(', ')}` }
    v = hit
  }
  if (schema.type === 'string' && schema.minLength && v.length < schema.minLength) return { ok: false, error: `${path} is empty` }
  if (schema.type === 'number' || schema.type === 'integer') {
    if (schema.minimum != null && v < schema.minimum) v = schema.minimum
    if (schema.maximum != null && v > schema.maximum) v = schema.maximum
  }
  if (schema.type === 'array') {
    const out = []
    for (let i = 0; i < v.length; i++) {
      const r = conform(schema.items ?? {}, v[i], `${path}[${i}]`)
      if (!r.ok) return r
      out.push(r.value)
    }
    if (schema.minItems != null && out.length < schema.minItems) return { ok: false, error: `${path} needs at least ${schema.minItems}` }
    return { ok: true, value: schema.maxItems != null ? out.slice(0, schema.maxItems) : out }
  }
  if (schema.type === 'object') {
    const out = {}
    for (const k of schema.required ?? []) {
      if (v[k] === undefined || v[k] === null) return { ok: false, error: `${path}.${k} is missing` }
    }
    for (const [k, s] of Object.entries(schema.properties ?? {})) {
      if (v[k] === undefined || v[k] === null) continue
      const r = conform(s, v[k], `${path}.${k}`)
      if (!r.ok) return r
      out[k] = r.value
    }
    return { ok: true, value: out }
  }
  return { ok: true, value: v }
}
