/**
 * Test whether a string contains an integer number
 */
export function isInteger(value: string): boolean {
  return INTEGER_REGEX.test(value)
}

const INTEGER_REGEX = /^-?[0-9]+$/

/**
 * Test whether a string contains a number, following the number grammar of
 * the JSON specification (RFC 8259, section 6):
 *
 *   [ "-" ] ( "0" | nonzero-digit *digit ) [ "." 1*digit ] [ ( "e" | "E" ) [ "+" | "-" ] 1*digit ]
 */
export function isNumber(value: string): boolean {
  let index = 0

  if (value[index] === '-') {
    index++
  }

  // integer part: a single zero, or a nonzero digit followed by any digits
  if (value[index] === '0') {
    index++
  } else if (isDigit(value, index) && value[index] !== '0') {
    index = skipDigits(value, index)
  } else {
    return false
  }

  // optional fraction: a dot followed by at least one digit
  if (value[index] === '.') {
    const fractionStart = index + 1
    index = skipDigits(value, fractionStart)
    if (index === fractionStart) {
      return false
    }
  }

  // optional exponent: e or E, an optional sign, and at least one digit
  if (value[index] === 'e' || value[index] === 'E') {
    index++
    if (value[index] === '+' || value[index] === '-') {
      index++
    }
    const exponentStart = index
    index = skipDigits(value, exponentStart)
    if (index === exponentStart) {
      return false
    }
  }

  return index === value.length
}

function isDigit(value: string, index: number): boolean {
  const code = value.charCodeAt(index)
  return code >= 48 && code <= 57 // '0' to '9'
}

function skipDigits(value: string, index: number): number {
  while (isDigit(value, index)) {
    index++
  }
  return index
}

/**
 * Test whether a string can be safely represented with a number
 * without information loss.
 *
 * When approx is true, floating point numbers that lose a few digits but
 * are still approximately equal in value are considered safe too.
 * Integer numbers must still be exactly equal.
 */
export function isSafeNumber(
  value: string,
  config?: {
    approx: boolean
  }
): boolean {
  const num = parseFloat(value)
  const str = String(num)

  const v = extractSignificantDigits(value)
  const s = extractSignificantDigits(str)

  if (v === s) {
    return true
  }

  if (config?.approx === true) {
    // A value is approximately equal when:
    // 1. it is a floating point number, not an integer
    // 2. it has at least 14 digits
    // 3. the first 14 digits are equal
    const requiredDigits = 14
    if (
      !isInteger(value) &&
      s.length >= requiredDigits &&
      v.startsWith(s.substring(0, requiredDigits))
    ) {
      return true
    }
  }

  return false
}

export enum UnsafeNumberReason {
  underflow = 'underflow',
  overflow = 'overflow',
  truncate_integer = 'truncate_integer',
  truncate_float = 'truncate_float'
}

/**
 * When the provided value is an unsafe number, describe what the reason is:
 * overflow, underflow, truncate_integer, or truncate_float.
 * Returns undefined when the value is safe.
 */
export function getUnsafeNumberReason(value: string): UnsafeNumberReason | undefined {
  if (isSafeNumber(value, { approx: false })) {
    return undefined
  }

  if (isInteger(value)) {
    return UnsafeNumberReason.truncate_integer
  }

  const num = parseFloat(value)
  if (!isFinite(num)) {
    return UnsafeNumberReason.overflow
  }

  if (num === 0) {
    return UnsafeNumberReason.underflow
  }

  return UnsafeNumberReason.truncate_float
}

/**
 * Convert a string into a number when it is safe to do so.
 * Throws an error otherwise, explaining the reason.
 */
export function toSafeNumberOrThrow(
  value: string,
  config?: {
    approx: boolean
  }
): number {
  const number = parseFloat(value)

  const unsafeReason = getUnsafeNumberReason(value)
  if (
    config?.approx === true
      ? unsafeReason && unsafeReason !== UnsafeNumberReason.truncate_float
      : unsafeReason
  ) {
    const unsafeReasonText = unsafeReason.replace(/_\w+$/, '')
    throw new Error(
      'Cannot safely convert to number: ' +
        `the value '${value}' would ${unsafeReasonText} and become ${number}`
    )
  }

  return number
}

/**
 * Get the significant digits of a number.
 *
 * For example:
 *   '2.34' returns '234'
 *   '-77' returns '77'
 *   '0.003400' returns '34'
 *   '120.5e+30' returns '1205'
 **/
export function extractSignificantDigits(value: string): string {
  return (
    value
      // from "-0.250e+30" to "-0.250"
      .replace(EXPONENTIAL_PART_REGEX, '')

      // from "-0.250" to "-0250"
      .replace(DOT_REGEX, '')

      // from "-0250" to "-025"
      .replace(TRAILING_ZEROS_REGEX, '')

      // from "-025" to "25"
      .replace(LEADING_MINUS_AND_ZEROS_REGEX, '')
  )
}

const EXPONENTIAL_PART_REGEX = /[eE][+-]?\d+$/
const LEADING_MINUS_AND_ZEROS_REGEX = /^-?(0*)?/
const DOT_REGEX = /\./
const TRAILING_ZEROS_REGEX = /0+$/
