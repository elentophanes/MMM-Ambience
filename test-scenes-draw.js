/* Draws every background, overlay and visitor on a pretend canvas, which stops at a wrong number, colour or name. See
   pretend-canvas.js. Whether it looks right can only be seen in preview.html. Run the tests with: node --run test */
const test = require("node:test");
const assert = require("node:assert");
const { openPage } = require("./pretend-canvas.js");
const { files, backgrounds, overlays, scenes, borders, run } = require("./pretend-mirror.js");

const sizes = [[1080, 1920], [1920, 1080], [800, 480]];	// upright, wide, and the small screen of a Raspberry Pi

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

// How many things are drawn in every picture, when "count" is the setting. The fireworks have their own test
const pieces = { snow: (count) => count, petals: (count) => count, leaves: (count) => count, plumblossom: (count) => count, confetti: (count) => count, hearts: (count) => Math.ceil(count * 0.3), raindrops: (count) => Math.ceil(count * 1.6) };

for (const name of overlays) {
	test(`draws the overlay ${name}`, () => {
		for (const [width, height] of sizes) for (const count of [0, 1, 100]) for (const speed of [1, 0.6]) {
			const page = openPage(files), context = page.get("newCanvas")(width, height).getContext("2d");
			const painter = page.get("createOverlay")(name, width, height, { count, speed });
			play(context, (t) => {
				context.painted = 0;
				painter.draw(context, t);
				if (pieces[name]) assert.equal(context.painted, pieces[name](count));
				else if (count === 0) assert.equal(context.painted, 0);
			});
		}
	});
}

test("the fireworks keep coming, but never more than three in one second", () => {
	for (const [count, speed, atLeast] of [[1, 1, 11], [100, 1, 70], [60, 0.6, 28], [5000, 1, 110]]) {
		const page = openPage(files), context = page.get("newCanvas")(1080, 1920).getContext("2d");
		const { draw } = page.get("createOverlay")("fireworks", 1080, 1920, { count, speed });
		let now = 0;
		const bursts = new Map();	// the glow is only drawn from the burst on, and every burst has its own place
		context.drawImage = (image, x, y) => { if (!bursts.has(`${x} ${y}`)) bursts.set(`${x} ${y}`, now); };
		for (let i = 0; i < 60 * 30; i++) draw(context, now = i / 30);
		const times = [...bursts.values()].filter((time) => time > 0);	// some were already there at the start
		assert.ok(times.length >= atLeast, `${times.length} bursts in a minute, with ${count}`);
		for (const time of times) assert.ok(times.filter((other) => other >= time && other < time + 0.99).length <= 3, `more than three from ${time} s, with ${count}`);
	}
});

test("the module draws every overlay from the setting and from a message, in both qualities", () => {
	for (const quality of ["full", "light"]) {
		const layer = quality === "full" ? "overlay" : "front", quiet = { quality, scene: "none", border: "none" };
		for (const show of overlays) {
			const moments = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5];
			const set = run({ ...quiet, overlays: [{ show }] }, sizes[0]);
			set.work(moments);
			assert.ok(set.painted(layer) > 0, `${show} by the setting`);
			const asked = run(quiet, sizes[0]);
			assert.ok(!asked.steps.has(layer));
			asked.send("AMBIENCE_OVERLAY_SET", { overlay: show });
			asked.work(moments);
			assert.ok(asked.painted(layer) > 0, `${show} by a message`);
		}
	}
});

test("draws every visitor, from one side to the other", () => {
	for (const { visitor } of Object.values(backgrounds)) for (const [width, height] of visitor ? sizes : []) for (const display of ["mirror", "screen"]) for (const toLeft of [false, true]) {
		const page = openPage(files), { canvas, draw } = page.get("createVisitor")(visitor.name, width, height, { display, toLeft });
		let age = 0;
		play(canvas.getContext("2d"), () => { while (draw(age) && age < 300) age += 0.5; }, [0]);
		assert.ok(age > 5 && age < 300, `it is gone after ${age} s`);
		assert.ok(!canvas.style.transform.includes("NaN"));
	}
});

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
				for (const border of [...borders, "none"]) {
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

// The settings of the next tests: snow, a starry night and a border, with nothing on page 2 and only the border on page 3
const paged = { testDate: "2027-12-20T23:00", scene: "winter", border: "clover", pages: { 2: [], 3: ["border"] } };
const canvasesOf = ({ parts }) => parts.flatMap((part) => Object.values(part.layers).flatMap(({ box }) => [...box.children]));
const turn = (page, number) => {
	page.send("NEW_PAGE", number - 1);
	page.work();
};

test("a page without a layer hides it and lets it rest, and the next one has the same painting back", () => {
	const page = run({ ...paged, quality: "full", borderBrightness: 0.5 }, sizes[0]), all = ["background", "border", "overlay"], painting = canvasesOf(page);
	const seen = () => [...page.steps.keys()].sort();
	const looks = () => Object.fromEntries(page.parts.flatMap((part) => Object.entries(part.layers).map(([name, { box }]) => [name, box.style.visibility === "hidden" ? 0 : box.style.opacity])));
	for (const [number, expected] of [[1, all], [2, []], [1, all], [3, ["border"]], [2, []], [3, ["border"]], [1, all]]) {
		turn(page, number);
		assert.deepEqual(seen(), expected, `page ${number}`);
		assert.deepEqual(looks(), { background: expected.includes("background") ? 1 : 0, border: expected.includes("border") ? 0.5 : 0, overlay: expected.includes("overlay") ? 1 : 0 });
	}
	const now = canvasesOf(page);
	assert.equal(now.length, painting.length);
	assert.ok(now.every((canvas, i) => canvas === painting[i]), "something was painted again");
});

test("a page that comes back before its layers are gone keeps them", () => {
	for (const quality of ["full", "light"]) {
		const page = run({ ...paged, quality }, sizes[0]), before = [...page.steps.keys()].sort();
		page.send("NEW_PAGE", 1);
		page.send("NEW_PAGE", 0);
		page.work();
		assert.deepEqual([...page.steps.keys()].sort(), before);
	}
});

test("what changes behind a hidden page is painted when its page comes", () => {
	const page = run({ ...paged, quality: "full" }, sizes[0]);
	turn(page, 2);
	const before = canvasesOf(page);
	page.send("AMBIENCE_SCENE_SET", { scene: "autumn" });
	page.send("SEASONAL_BORDER_SET", { border: "none" });
	page.work();
	assert.deepEqual([page.steps.size, canvasesOf(page).length], [0, before.length]);
	turn(page, 1);
	assert.deepEqual([...page.steps.keys()].sort(), ["background", "overlay"]);
	assert.ok(canvasesOf(page).every((canvas) => !before.includes(canvas)));
});

test("a hidden page stays hidden after a new size, and after MagicMirror hides and shows the module", () => {
	for (const quality of ["full", "light"]) {
		const page = run({ ...paged, quality }, sizes[0]), before = [...page.steps.keys()].sort();
		turn(page, 2);
		for (const part of page.parts) part.suspend();
		for (const part of page.parts) part.resume();
		for (const part of page.parts) part.rebuild();
		page.work();
		assert.equal(page.steps.size, 0);
		assert.equal(page.parts[0].startVisit("sleigh"), false);
		turn(page, 1);
		assert.deepEqual([...page.steps.keys()].sort(), before);
	}
});

test("the light quality changes its one layer by page", () => {
	const page = run({ ...paged, quality: "light" }, sizes[0]);
	const pieces = () => {
		const [canvas] = page.parts[1].layers.front.box.children, context = canvas.getContext("2d"), before = context.painted;
		page.steps.get("front").draw(1);
		return context.painted - before;
	};
	const both = pieces();
	turn(page, 3);
	assert.deepEqual([...page.steps.keys()], ["front"]);
	assert.ok(pieces() < both, "it still snows");
	turn(page, 1);
	assert.equal(pieces(), both);
});

test("every border can be drawn on a page without a background, and with it again", () => {
	for (const border of borders) {
		const page = run({ ...paged, quality: "full", border }, sizes[2]);
		for (const number of [3, 1, 2, 3]) turn(page, number);
		assert.deepEqual([...page.steps.keys()], ["border"], border);
	}
});
