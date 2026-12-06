"use strict";

// Loaded with `node --require ./scripts/lib/record-detached-spawns.js` for every unit batch, and
// by node:test for each test file's process. See recordDetachedSpawns in test-process.js.

require("./test-process.js").recordDetachedSpawns();
