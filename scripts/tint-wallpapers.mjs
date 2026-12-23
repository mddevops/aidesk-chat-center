import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = process.argv[2] || 'C:/Users/User/Downloads/doodles';
const outDir = join(root, 'public', 'wallpapers');

/** Native tile is halved so the conversation pattern matches the requested scale. Plotcaster tiles crop the 2-unit cutter margin so repeats meet without a gap. */
const files = [
    {src: 'background-pattern-doodles-plotcaster.svg', dest: 'doodles.svg', size: 196, crop: true},
    {src: 'background-pattern-clouds-plotcaster.svg', dest: 'clouds.svg', size: 196, crop: true},
    {src: 'background-pattern-leaves-plotcaster.svg', dest: 'leaves.svg', size: 196, crop: true},
    {src: 'floral-pattern-ditsy-plotcaster.svg', dest: 'ditsy.svg', size: 196, crop: true},
    {src: 'floral-pattern-line-plotcaster.svg', dest: 'floral.svg', size: 196, crop: true},
    {src: 'background-pattern-liquid-plotcaster.svg', dest: 'liquid.svg', size: 196, crop: true},
    {src: 'background-pattern-topographic-plotcaster.svg', dest: 'topographic.svg', size: 196, crop: true},
    {src: 'background-pattern-bricks-plotcaster.svg', dest: 'bricks.svg', size: 196, crop: true},
    {src: 'glamorous.svg', dest: 'glamorous.svg', size: 90, crop: false},
    {src: 'skulls.svg', dest: 'skulls.svg', size: 90, crop: false},
];

mkdirSync(outDir, {recursive: true});

for (const file of files) {
    let svg = readFileSync(join(sourceDir, file.src), 'utf8');
    svg = svg.replace(/width="[^"]+"/, `width="${file.size}"`).replace(/height="[^"]+"/, `height="${file.size}"`);
    if (file.crop) svg = svg.replace(/viewBox="0 0 104 104"/, 'viewBox="2 2 100 100"');
    svg = svg.replaceAll('fill="#000000"', 'fill="#000000" fill-opacity="1"');
    svg = svg.replaceAll("fill='#000000'", 'fill="#000000" fill-opacity="1"');
    svg = svg.replace(/fill="#000000" fill-opacity="1" fill-opacity="[^"]+"/g, 'fill="#000000" fill-opacity="1"');
    svg = svg.replace(/fill="#[0-9a-fA-F]{3,8}" fill-opacity="[^"]+"/g, 'fill="#000000" fill-opacity="1"');
    svg = svg.replace(/fill="#[0-9a-fA-F]{6}"/g, 'fill="#000000"');
    writeFileSync(join(outDir, file.dest), svg);
    console.log(`${file.dest} ${file.size}px`);
}
