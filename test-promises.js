/* Checks what TESTING.md promises, and that the performance check itself works. Run the tests with: node --run test */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { files } = require("./pretend-mirror.js");

const read = (file) => fs.readFileSync(path.join(__dirname, file), "utf8");

test("the module uses no internet, stores nothing, and never uses text as page code", () => {
	const mirror = [...files, "layer-clock.js", "MMM-Ambience.js"];
	assert.ok(mirror.length >= 10);
	const forbidden = /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|sendSocketNotification|localStorage|sessionStorage|indexedDB|cookie|innerHTML|outerHTML|insertAdjacentHTML|eval|Function|import)\b|document\.write|https?:/;
	for (const file of mirror) for (const [i, line] of read(file).split("\n").entries()) assert.doesNotMatch(line, forbidden, `${file}, line ${i + 1}`);
	assert.ok(!fs.existsSync(path.join(__dirname, "node_helper.js")), "there is a server part now: change TESTING.md");
	assert.equal(JSON.parse(read("package.json")).dependencies, undefined);
});

test("the performance check runs, and stops at a wrong word", () => {
	const run = (word) => spawnSync(process.execPath, ["perf-draw.js", word], { cwd: __dirname, encoding: "utf8" });
	const good = run("light");
	assert.equal(good.status, 0, good.stderr);
	const wrong = run("lihgt");
	assert.notEqual(wrong.status, 0);
	assert.match(wrong.stderr, /Use one of: scenes, light, overlays, borders, mirror, memory/);
});
