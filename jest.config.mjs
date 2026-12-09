export default {
  preset: 'ts-jest',

  // Source files import each other with a .js extension (as ESM output needs),
  // but Jest runs the .ts sources: strip the extension so it finds them.
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1'
  }
}
