const fs = require('node:fs');
const path = require('node:path');
const subsetFont = require('subset-font');
const glyphs = require('react-native-vector-icons/glyphmaps/Ionicons.json');

async function generate(output) {
  // Include literal names in data arrays and conditional expressions as well as JSX props.
  const codes = new Set();
  for (const file of fs.readdirSync('src', {recursive: true})) {
    if (!/\.[jt]sx?$/.test(file)) continue;
    const source = fs.readFileSync(path.join('src', file), 'utf8');
    for (const [, name] of source.matchAll(/['"`]([a-z0-9-]+)['"`]/g)) {
      if (Object.hasOwn(glyphs, name)) codes.add(glyphs[name]);
    }
  }
  if (!codes.size) throw new Error('No Ionicons found in app sources');
  const font = fs.readFileSync(require.resolve('react-native-vector-icons/Fonts/Ionicons.ttf'));
  const subset = await subsetFont(font, String.fromCodePoint(...codes), {targetFormat: 'sfnt'});
  fs.mkdirSync(path.join(output, 'fonts'), {recursive: true});
  fs.writeFileSync(path.join(output, 'fonts', 'Ionicons.ttf'), subset);
}

generate(process.argv[2]).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
