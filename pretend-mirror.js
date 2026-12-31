/* Runs the whole module on a pretend page, for the tests and the performance check. The mirror doesn't use this file.
   See pretend-canvas.js for what the pretend canvas can and can't find. */
const assert = require("node:assert");
const { openPage } = require("./pretend-canvas.js");

let files;	// the ones that the module asks for on the mirror, without the clock
const Module = { register: (name, module) => { files = module.getScripts.call({ file: (file) => file }).filter((file) => file !== "layer-clock.js"); } };
const { backgrounds, overlays, scenes } = openPage(["MMM-Ambience.js"], { Module }).get("Ambience");
const borders = openPage(files).get("BordersCalendar").names;

/* Start the module with these settings. steps: the layers that are painted now, as name => { fps, draw }. work() paints them all
   a few times. The module catches the errors of the drawing itself and writes them to the log, so the log has to stay empty.
   pictures: the files that exist, as "custom/photo.jpg": [width, height]. asked: the files that the module wanted to load */
function run (config, [width, height], pictures = {}) {
	const errors = [], waiting = [], steps = new Map(), asked = [];
	let definition;
	const page = openPage([...files, "MMM-Ambience.js"], {
		Module: { register: (name, module) => { definition = module; } },
		Log: { info () {}, warn () {}, error: (...words) => errors.push(words.join(" ")) },
		LayerClock: class {
			layers = steps;
			constructor ({ maxFps }) { this.maxFps = maxFps; }
			add (name, fps, draw) { steps.set(name, { fps: Math.min(fps, this.maxFps), draw }); }
			remove (name) { steps.delete(name); }
		},
		Image: class {	// is there after the timers that already wait
			decode () {
				asked.push(this.src);
				const [naturalWidth, naturalHeight] = pictures[this.src] ?? [];
				return { then: (good, bad) => { waiting.push(() => pictures[this.src] ? good(Object.assign(this, { naturalWidth, naturalHeight })) : bad()); } };
			}
		},
		window: { innerWidth: width, innerHeight: height, addEventListener () {} },
		setInterval () {},
		clearInterval () {},
		clearTimeout: (job) => { if (waiting.includes(job)) waiting.splice(waiting.indexOf(job), 1); },
		setTimeout: (job) => { waiting.push(job); return job; }
	});
	const parts = ["fullscreen_below", "fullscreen_above"].map((position) => Object.assign(Object.create(definition), { data: { position }, config, file: (file) => file }));
	const work = (times = [0, 0.5, 5], expected = []) => {
		while (waiting.length) waiting.shift()();
		for (const part of parts) for (const canvas of Object.values(part.layers).flatMap(({ box }) => box.children)) if (canvas.getContext) canvas.getContext("2d").mayCopyNothing = true;	// "front" copies frost that still has to grow
		for (const time of times) for (const { draw } of [...steps.values()]) draw(time);
		assert.deepEqual(errors.splice(0).map((text) => expected.find((part) => text.includes(part)) ?? text), expected);
		for (const canvas of page.canvases) assert.equal(canvas.getContext("2d").saved.length, 0);
	};
	for (const part of parts) {
		part.start();
		part.getDom();
	}
	for (const part of parts) part.notificationReceived("DOM_OBJECTS_CREATED");
	work(undefined, Object.keys(pictures).filter((file) => !pictures[file]));	// null: a file that can't be loaded
	const painted = (name) => parts[1].layers[name].box.children.reduce((sum, canvas) => sum + (canvas.getContext?.("2d").painted ?? 0), 0);
	const label = () => Object.values(parts[1].layers).map(({ box }) => box.querySelector(".ambience-label")?.textContent ?? "").join("");
	return { Ambience: page.get("Ambience"), steps, work, parts, asked, painted, label, canvases: page.canvases, send: (...message) => { for (const part of parts) part.notificationReceived(...message); } };
}

module.exports = { files, backgrounds, overlays, scenes, borders, run };
