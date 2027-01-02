/* Checks what TESTING.md promises, and that the performance check itself works. Run the tests with: node --run test */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { files, backgrounds, scenes, overlays, borders } = require("./pretend-mirror.js");

const read = (file) => fs.readFileSync(path.join(__dirname, file), "utf8");

test("the module uses no internet, stores nothing, and never uses text as page code", () => {
	const mirror = [...files, "layer-clock.js", "MMM-Ambience.js"];
	assert.ok(mirror.length >= 10);
	const forbidden = /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|sendSocketNotification|localStorage|sessionStorage|indexedDB|cookie|innerHTML|outerHTML|insertAdjacentHTML|eval|Function|import)\b|document\.write|https?:/;
	for (const file of mirror) for (const [i, line] of read(file).split("\n").entries()) assert.doesNotMatch(line, forbidden, `${file}, line ${i + 1}`);
	assert.ok(!fs.existsSync(path.join(__dirname, "node_helper.js")), "there is a server part now: change TESTING.md");
	assert.equal(JSON.parse(read("package.json")).dependencies, undefined);
});

test("the preview page loads every file of the module, nothing from the internet, and uses names that exist", () => {
	const page = read("preview.html");
	const loaded = [...page.matchAll(/<script src="([^"]+)"/g)].map(([, file]) => file);
	const [, list] = (/getScripts \(\) \{\s+return \[([^\]]+)\]/).exec(read("MMM-Ambience.js"));
	assert.deepEqual(loaded, [...JSON.parse(`[${list}]`), "MMM-Ambience.js"]);
	assert.doesNotMatch(page, /https?:/);

	const [, pairs] = (/borderOf = \{([^}]+)\}/).exec(page);
	const borderOf = Object.fromEntries([...pairs.matchAll(/(\w+): "(\w+)"/g)].map(([, scene, border]) => [scene, border]));
	assert.deepEqual(Object.keys(borderOf).sort(), Object.keys(scenes).sort());
	for (const border of Object.values(borderOf)) assert.ok(border === "none" || borders.includes(border), border);
	const [, steps] = (/const tour = \[([\s\S]+?)\n\t\];/).exec(page.replaceAll("\r", ""));
	const tour = JSON.parse(`[${steps}]`);
	assert.ok(tour.length > 5);
	for (const [scene, light, overlay] of tour) {
		assert.ok(Object.hasOwn(scenes, scene), scene);
		assert.ok(["auto", "day", "dusk", "night"].includes(light), light);
		assert.ok(overlay === undefined || overlays.includes(overlay), overlay);
	}
});

test("the preview page reads the settings and the page from its address", () => {
	const [, source] = (/const readAddress = (\(hash\) => \{[\s\S]+?\n\t\});/).exec(read("preview.html").replaceAll("\r", ""));
	const errors = [], readAddress = new Function("Log", `return ${source}`)({ error: (...parts) => errors.push(parts.join(" ")) });
	const settings = { overlays: [{ show: "own", items: ["A&page=3"], pages: [2] }] }, text = encodeURIComponent(JSON.stringify(settings));
	assert.deepEqual(readAddress(`#settings=${text}`), { all: settings, page: null });
	assert.deepEqual(readAddress(`#settings=${text}&page=2`), { all: settings, page: 2 });
	assert.deepEqual(readAddress(`#settings=${JSON.stringify(settings)}&page=12`), { all: settings, page: 12 });	// typed by hand
	for (const hash of ["", "#", "#page=2", "#other"]) assert.deepEqual(readAddress(hash), { all: null, page: null }, hash);
	assert.deepEqual(errors, []);
	for (const wrong of ["{}&page=0", "{}&page=-1", "{}&page=1.5", "{}&page=two", "{}&page=", "[]", "null", "{", "%"]) {
		errors.length = 0;
		assert.deepEqual(readAddress(`#settings=${wrong}`), { all: null, page: null }, wrong);
		assert.equal(errors.length, 1, wrong);
	}
	assert.match(read("preview.html"), /if \(page\) send\("NEW_PAGE", page - 1\);[^\n]*\r?\n\tsend\("DOM_OBJECTS_CREATED"\);/);
});

test("the overview in the README has every background, border and overlay, and counts them right", () => {
	const [, section] = (/## What is in it\n([\s\S]+?)\n## /).exec(read("README.md").replaceAll("\r", ""));
	const rows = [...section.matchAll(/^\| (.+?) \| (\d+) \| (.+) \|$/gm)].map(([, part, number, names]) => ({ part, number: Number(number), names }));
	const named = (word) => rows.filter(({ part }) => part.startsWith(word)).flatMap(({ number, names }) => {
		const list = [...names.matchAll(/`(\w+)`/g)].map(([, name]) => name);
		assert.equal(list.length, number, names);
		return list;
	});
	assert.deepEqual(named("Background").sort(), Object.keys(backgrounds).sort());
	assert.deepEqual(named("Border").sort(), [...borders].sort());
	assert.deepEqual(named("Overlay").sort(), [...overlays].sort());

	const days = rows.filter(({ names }) => !names.includes("`"));
	assert.equal(days.length, 4);
	for (const { number, names } of days) assert.equal(names.replaceAll(/\(.*?\)/g, "").split(",").length, number, names);
	const total = days.reduce((sum, { number }) => sum + number, 0);
	assert.ok(section.includes(`${total} special days, ${Object.keys(backgrounds).length} backgrounds, ${borders.length} borders and ${overlays.length} overlays`));
});

test("the performance check runs,and stops at a wrong word", () => {
	const run = (word) => spawnSync(process.execPath, ["perf-draw.js", word], { cwd: __dirname, encoding: "utf8" });
	const good = run("light");
	assert.equal(good.status, 0, good.stderr);
	const wrong = run("lihgt");
	assert.notEqual(wrong.status, 0);
	assert.match(wrong.stderr, /Use one of: scenes, light, overlays, borders, mirror, memory/);
});
