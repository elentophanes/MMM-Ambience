/* Draws every background, overlay and visitor on a pretend canvas, which stops at a wrong number, colour or name. See
   pretend-canvas.js. Whether it looks right can only be seen in preview.html. Run the tests with: node --run test */
const test = require("node:test");
const assert = require("node:assert");
const { openPage } = require("./pretend-canvas.js");

const sizes = [[1080, 1920], [1920, 1080], [800, 480]];	// upright, wide, and the small screen of a Raspberry Pi
let files;	// the ones that the module asks for on the mirror, without the clock
const Module = { register: (name, module) => { files = module.getScripts.call({ file: (file) => file }).filter((file) => file !== "layer-clock.js"); } };
const { backgrounds, overlays, scenes } = openPage(["MMM-Ambience.js"], { Module }).get("Ambience");

// Draw at these moments, in seconds, and look if the canvas is the same afterwards. The last one is after two weeks
function play (context, draw, moments = [0, 0.1, 1, 7.3, 60, 1209600]) {
	const before = context.settings();
	for (const t of moments) {
		draw(t);
		assert.deepEqual(context.settings(), before, `the canvas isn't as it was after the picture at ${t} s`);
	}
	assert.equal(before.saved, 0);
}

for (const name of Object.keys(backgrounds)) {
	test(`draws the background ${name}`, () => {
		for (const [width, height] of sizes) for (const display of ["mirror", "screen"]) for (const light of backgrounds[name].hasLight ? ["day", "dusk", "night"] : [undefined]) for (const isCalm of [false, true]) {
			const page = openPage(files), context = page.get("newCanvas")(width, height).getContext("2d");
			const painter = page.get("createBackground")(name, context, width, height, { display, light, isCalm });
			assert.ok(painter.fps > 0 && painter.fps <= 60);
			assert.ok(context.painted > 0, "nothing is drawn");
			play(context, painter.draw);
		}
	});
}

for (const name of overlays) {
	test(`draws the overlay ${name}`, () => {
		for (const [width, height] of sizes) for (const count of [0, 1, 100]) for (const speed of [1, 0.6]) {
			const page = openPage(files), context = page.get("newCanvas")(width, height).getContext("2d");
			const painter = page.get("createOverlay")(name, width, height, { count, speed });
			play(context, (t) => {
				context.painted = 0;
				painter.draw(context, t);
				assert.equal(context.painted, count);
			});
		}
	});
}

test("draws every visitor, from one side to the other", () => {
	for (const { visitor } of Object.values(backgrounds)) for (const [width, height] of visitor ? sizes : []) for (const display of ["mirror", "screen"]) for (const toLeft of [false, true]) {
		const page = openPage(files), { canvas, draw } = page.get("createVisitor")(visitor.name, width, height, { display, toLeft });
		let age = 0;
		play(canvas.getContext("2d"), () => { while (draw(age) && age < 300) age += 0.5; }, [0]);
		assert.ok(age > 5 && age < 300, `it is gone after ${age} s`);
		assert.ok(!canvas.style.transform.includes("NaN"));
	}
});

/* The whole module, on a pretend page where every layer is painted. It catches the errors of the drawing itself and writes
   them to the log, so the log has to stay empty */
function run (config, [width, height]) {
	const errors = [], waiting = [], steps = new Map();
	let definition;
	const page = openPage([...files, "MMM-Ambience.js"], {
		Module: { register: (name, module) => { definition = module; } },
		Log: { info () {}, warn () {}, error: (...words) => errors.push(words.join(" ")) },
		LayerClock: class {
			layers = steps;
			add (name, fps, draw) { steps.set(name, draw); }
			remove (name) { steps.delete(name); }
		},
		window: { innerWidth: width, innerHeight: height, addEventListener () {} },
		setInterval () {},
		clearInterval () {},
		clearTimeout () {},
		setTimeout: (job) => waiting.push(job)
	});
	const parts = ["fullscreen_below", "fullscreen_above"].map((position) => Object.assign(Object.create(definition), { data: { position }, config }));
	const work = () => {
		while (waiting.length) waiting.shift()();
		for (const part of parts) for (const canvas of Object.values(part.layers).flatMap(({ box }) => box.children)) if (canvas.getContext) canvas.getContext("2d").mayCopyNothing = true;	// "front" copies frost that still has to grow
		for (const time of [0, 0.5, 5]) for (const draw of [...steps.values()]) draw(time);
		assert.deepEqual(errors, []);
		for (const canvas of page.canvases) assert.equal(canvas.getContext("2d").saved.length, 0);
	};
	for (const part of parts) {
		part.start();
		part.getDom();
	}
	for (const part of parts) part.notificationReceived("DOM_OBJECTS_CREATED");
	work();
	const painted = (name) => parts[1].layers[name].box.children.reduce((sum, canvas) => sum + (canvas.getContext?.("2d").painted ?? 0), 0);
	const label = () => Object.values(parts[1].layers).map(({ box }) => box.querySelector(".ambience-label")?.textContent ?? "").join("");
	return { steps, work, parts, painted, label, send: (...message) => { for (const part of parts) part.notificationReceived(...message); } };
}

for (const quality of ["full", "light"]) {
	test(`the module draws every scene with every border, in the ${quality} quality`, () => {
		for (const display of ["mirror", "screen"]) {
			const page = run({ quality, display, lat: 51.48, lon: 0, testDate: "2027-12-24T23:00", scene: "christmas" }, sizes[2]);
			assert.deepEqual([...page.steps.keys()].sort(), quality === "full" ? ["background", "border", "overlay", "visitor"] : ["background", "front", "visitor"]);
			for (const scene of Object.keys(scenes)) {
				page.send("AMBIENCE_SCENE_SET", { scene });
				page.work();
			}
			page.send("SEASONAL_BORDER_SET", { border: "none" });
			page.send("AMBIENCE_SCENE_SET", { scene: "winter" });
			page.work();
			assert.ok(page.painted(quality === "full" ? "overlay" : "front") > 50, "it doesn't snow");
			for (const scene of ["none", "winter"]) {
				page.send("AMBIENCE_SCENE_SET", { scene });
				for (const border of [...openPage(files).get("BordersCalendar").names, "none"]) {
					page.send("SEASONAL_BORDER_SET", { border });
					page.work();
				}
			}
		}
	});
}

test("the module draws in every size, with less of everything, and after hiding and a new size", () => {
	for (const size of sizes) for (const quality of ["full", "light"]) {
		const page = run({ quality, testDate: "2027-07-10T23:30", borderBrightness: 0.5, backgroundBrightness: 0.5, renderScale: 0.25, snowflakes: 0 }, size);
		for (const part of page.parts) part.suspend();
		assert.equal(page.steps.size, 0);
		for (const part of page.parts) part.resume();
		for (const part of page.parts) part.rebuild();
		page.work();
		assert.ok(page.steps.size > 0);
	}
	assert.equal(run({ quality: "full", layers: [] }, sizes[0]).steps.size, 0);
	for (const quality of ["full", "light"]) assert.ok(run({ quality, demo: 10 }, sizes[0]).label().startsWith("1/"), "the demo has no label");
});
