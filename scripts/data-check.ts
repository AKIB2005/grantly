import { REAL } from '../src/data.real.ts'
import { SAMPLE } from '../src/data.sample.ts'
import { validateCatalogue } from '../src/lib/catalogue-validation.ts'

const errors = validateCatalogue([...REAL, ...SAMPLE])
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else console.log(`Data check passed: ${REAL.length} genuine, ${SAMPLE.length} demo records.`)
