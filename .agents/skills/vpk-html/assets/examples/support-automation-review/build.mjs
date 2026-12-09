// Builds support-automation-review.html from content.mjs with the story kit:
//   node .agents/skills/vpk-html/assets/examples/support-automation-review/build.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStory } from '../../../scripts/story/build-story.mjs';
import { story } from './content.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const { file, bytes } = await buildStory({ ...story, output: path.join(dir, 'support-automation-review.html') });
console.log(`Built ${path.relative(process.cwd(), file)} (${Math.round(bytes / 1024)} KB)`);
