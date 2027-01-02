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

// On a Raspberry Pi 4 with MagicMirror 2.39.0, a copy to the page can be made after the next change of the canvas it comes from. Then the moose
// and the boathouse were missing, without an error. So a helper canvas is painted, copied, and then left alone
test("a helper canvas of a background isn't changed any more after it was copied", () => {
	for (const name of Object.keys(backgrounds)) for (const display of ["mirror", "screen"]) for (const light of backgrounds[name].hasLight ? ["day", "dusk", "night"] : [undefined]) {
		const page = openPage(files), canvas = page.get("newCanvas")(1080, 1920);
		page.get("createBackground")(name, canvas.getContext("2d"), 1080, 1920, { display, light, isCalm: false });
		const wrong = page.canvases.filter((helper) => helper !== canvas && helper.getContext("2d").isChangedAfterCopy());
		assert.equal(wrong.length, 0, `${name}, ${display}, ${light}`);
	}
});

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

// A fault in the graphics can leave a canvas black. It has to be gone with the next picture, and not stay in the middle
test("everything that moves in front of the text is wiped completely for every picture", () => {
	for (const quality of ["full", "light"]) for (const size of sizes) for (const border of borders) {
		const page = run({ scene: "winter", border, quality, testDate: "2027-01-20T22:00" }, size);
		for (const name of quality === "full" ? ["border", "overlay"] : ["front"]) {
			const context = page.parts[1].layers[name].box.children.filter((child) => child.getContext).at(-1).getContext("2d");
			for (const time of [6, 7]) {
				const before = context.wiped;
				page.steps.get(name).draw(time);
				assert.ok(context.wiped > before, `${name} with ${border}, ${quality}, ${size}`);
			}
		}
	}
});

/* ---------- Your own pictures ---------- */
const plain = { scene: "winter", border: "none", testDate: "2027-01-20T12:00" };
const photo = "custom/photo.jpg", logo = "custom/logo.svg", files2 = { [photo]: [4000, 3000], [logo]: [300, 100] };
const only = (page) => page.parts[0].layers.background.box.children.at(-1);
const keyOf = (page, part, name) => page.parts[part].layers[name].painted;

test("a photo is drawn over the whole screen, and keeps its shape", () => {
	for (const [width, height] of sizes) for (const [w, h] of [[4000, 3000], [3000, 4000], [100, 100], [5000, 10]]) for (const fit of ["cover", "contain"]) {
		const page = openPage(files), context = page.get("newCanvas")(width, height).getContext("2d"), found = [];
		context.drawImage = (image, ...values) => found.push(values);
		const before = context.settings();
		page.get("drawPhoto")(context, { naturalWidth: w, naturalHeight: h }, width, height, fit);
		assert.deepEqual(context.settings(), before);
		const [[x, y, wide, high]] = found, near = (a, b) => assert.ok(Math.abs(a - b) < 0.001, `${a} and ${b}`);
		near(wide / high, w / h);
		near(x + wide / 2, width / 2);
		near(y + high / 2, height / 2);
		if (fit === "cover") assert.ok(wide > width - 0.001 && high > height - 0.001);
		else assert.ok(wide < width + 0.001 && high < height + 0.001);
		near(Math.min(Math.abs(wide - width), Math.abs(high - height)), 0);
	}
});

test("the chosen side of a photo stays at that side of the screen", () => {
	const place = (position, fit, w, h) => {
		const [width, height] = [1080, 1920], page = openPage(files), context = page.get("newCanvas")(width, height).getContext("2d");
		let found;
		context.drawImage = (image, ...values) => { found = values; };
		page.get("drawPhoto")(context, { naturalWidth: w, naturalHeight: h }, width, height, fit, position);
		const [x, y, wide, high] = found.map(Math.round), side = (start, size, all) => size === all ? "fits" : start === 0 ? "start" : start + size === all ? "end" : "middle";
		return `${side(x, wide, width)} ${side(y, high, height)}`;
	};
	// A wide photo on a high screen sticks out to the left and right with "cover", and leaves room above and below with "contain"
	for (const [position, wide, high] of [[undefined, "middle", "middle"], ["center", "middle", "middle"], ["left", "start", "middle"], ["right", "end", "middle"], ["top", "middle", "start"], ["bottom", "middle", "end"]]) {
		assert.equal(place(position, "cover", 4000, 3000), `${wide} fits`, position);
		assert.equal(place(position, "contain", 4000, 3000), `fits ${high}`, position);
		assert.equal(place(position, "cover", 1000, 9000), `fits ${high}`, position);
		assert.equal(place(position, "contain", 1000, 9000), `${wide} fits`, position);
	}
});

test("your own photo is painted with its fit and position from the settings", () => {
	const places = (line) => {
		const mirror = run({ quality: "full", backgrounds: [{ show: "custom/a.jpg", ...line }] }, [1080, 1920], { "custom/a.jpg": [4000, 3000] });
		return mirror.parts[0].layers.background.painted;
	};
	const keys = [{}, { position: "left" }, { position: "right" }, { position: "left", fit: "contain" }].map(places);
	assert.equal(new Set(keys).size, keys.length);	// each of them is painted again when it changes
});

test("your own items fall or rise over the whole screen, and stay upright when they should", () => {
	for (const [width, height] of sizes) for (const move of ["fall", "rise"]) for (const turn of ["sway", "spin", "none"]) for (const count of [0, 1, 25]) {
		const page = openPage(files), context = page.get("newCanvas")(width, height).getContext("2d");
		const { draw, fps } = page.get("createOwnItems")(["A", "a long text", { naturalWidth: 300, naturalHeight: 100 }], width, height, { count, move, turn });
		assert.ok(fps > 0);
		play(context, (t) => {
			context.painted = 0;
			draw(context, t);
			assert.equal(context.painted, count);
		});
		if (count !== 1) continue;
		// Follow one item for a while, and look where it is and how far it is turned
		const places = [];
		context.drawImage = (image, x, y, size) => {
			const [a, b, c, d, e, f] = context.matrix, m = [x + size / 2, y + size / 2];
			places.push({ y: b * m[0] + d * m[1] + f, x: a * m[0] + c * m[1] + e, angle: Math.abs(Math.atan2(b, a)) });
		};
		for (let i = 0; i < 6000; i++) draw(context, i / 10);
		const steps = places.slice(1).map(({ y }, i) => y - places[i].y);
		assert.ok(steps.filter((step) => move === "fall" ? step > 0 : step < 0).length > 0.98 * steps.length, move);
		assert.ok(Math.min(...places.map(({ y }) => y)) < 0 && Math.max(...places.map(({ y }) => y)) > height, "it appears or disappears on the screen");
		const turned = Math.max(...places.map(({ angle }) => angle));
		assert.ok(turn === "none" ? turned === 0 : turn === "sway" ? turned > 0.1 && turned < 0.3 : turned > 3, `${turn}: ${turned}`);
	}
});

test("your own photo and items come from the settings, in both qualities, and with a new size", () => {
	for (const quality of ["full", "light"]) for (const show of ["own", "snow"]) {
		const layer = quality === "full" ? "overlay" : "front";
		const page = run({ ...plain, quality, backgrounds: [{ show: photo }], overlays: [{ show, items: [logo, "A"], count: 10 }], backgroundBrightness: 0.5 }, sizes[0], files2);
		assert.deepEqual(page.asked, [photo, logo]);
		const look = () => {
			assert.equal(only(page).style.opacity, "0.3");	// half of 0.6
			const [canvas] = page.parts[1].layers[layer].box.children, context = canvas.getContext("2d"), before = context.painted;
			page.steps.get(layer).draw(1);
			const count = context.painted - before;
			assert.equal(count, (quality === "full" ? 10 : 6) + (show === "own" ? 0 : quality === "full" ? 100 : 60));
		};
		look();
		for (const part of page.parts) part.rebuild();
		page.work();
		look();
		assert.equal(page.asked.length, 2, "loaded again");
	}
});

test("nothing changes until the file is there, and then only once", () => {
	const page = run({ ...plain, quality: "full" }, sizes[0], files2), before = only(page), { Ambience } = page;
	Ambience.override("background", { show: photo });
	assert.equal(only(page), before);
	assert.ok(keyOf(page, 0, "background").startsWith("lake"));
	page.work();
	assert.notEqual(only(page), before);
	assert.ok(keyOf(page, 0, "background").startsWith(photo));
	const painting = only(page);
	Ambience.refresh();
	page.work();
	assert.equal(only(page), painting);
});

test("a file that comes too late is not shown any more, and a file that isn't needed is let go", () => {
	const page = run({ ...plain, quality: "full" }, sizes[0], files2), { Ambience } = page;
	Ambience.override("background", { show: photo });
	Ambience.override("background", null);
	page.work();
	assert.ok(keyOf(page, 0, "background").startsWith("lake"));
	assert.equal(Ambience.images.files.size, 0);
	Ambience.override("background", { show: photo });
	page.work();
	assert.equal(Ambience.images.files.size, 1);
	Ambience.override("background", null);
	page.work();
	assert.equal(Ambience.images.files.size, 0);
});

test("a file that can't be loaded is skipped, with one error, and the next line or the scene is there", () => {
	const missing = "custom/missing.png";
	for (const quality of ["full", "light"]) {
		const layer = quality === "full" ? "overlay" : "front";
		const start = (config) => run({ ...plain, quality, ...config }, sizes[0], { ...files2, [missing]: null });
		const scene = start({ backgrounds: [{ show: missing }] });
		assert.ok(keyOf(scene, 0, "background").startsWith("lake"));
		scene.Ambience.refresh();
		scene.work();	// no second error, and not tried again
		assert.equal(scene.asked.length, 1);
		assert.ok(keyOf(start({ backgrounds: [{ show: missing }, { show: photo }] }), 0, "background").startsWith(photo));
		const some = start({ overlays: [{ show: "own", items: [missing, logo] }] });
		assert.equal(some.Ambience.ownItems(some.Ambience.choose("overlay")).items.length, 1);
		assert.ok(some.painted(layer) > 0);
		for (const show of ["own", "snow"]) {
			const none = start({ overlays: [{ show, items: [missing] }] });
			assert.deepEqual([none.Ambience.choose("overlay").show, none.Ambience.ownItems(none.Ambience.choose("overlay"))], ["snow", null]);
			assert.ok(none.painted(layer) > 50, "it doesn't snow");
		}
	}
});

test("your own backgrounds follow their dates, go before the scene, and make way for a message", () => {
	const page = run({ ...plain, quality: "full", scene: "summer", backgrounds: [{ show: photo, from: "01-20", to: "01-20" }, { show: "hills", from: "01-19", to: "01-21", brightness: 0.4 }] }, sizes[0], files2);
	const { Ambience } = page, now = () => keyOf(page, 0, "background").split("|")[0];
	assert.equal(now(), photo);
	page.send("AMBIENCE_BACKGROUND_SET", { background: "lake" });
	page.work();
	assert.equal(now(), "lake");
	page.send("AMBIENCE_BACKGROUND_RESET");
	page.work();
	assert.equal(now(), photo);
	for (const [date, name, opacity] of [["2027-01-21", "hills", "0.4"], ["2027-01-22", "summer", "1"]]) {
		Ambience.chooser.config.testDate = date;
		Ambience.refresh();
		page.work();
		assert.deepEqual([now(), only(page).style.opacity], [name, opacity]);
	}
});

test("your own photo stays away from a black page, and is back at once", () => {
	const page = run({ ...plain, quality: "full", backgrounds: [{ show: photo }], pages: { 2: [] } }, sizes[0], files2), painting = only(page);
	turn(page, 2);
	assert.equal(page.parts[0].layers.background.box.style.visibility, "hidden");
	turn(page, 1);
	assert.deepEqual([page.parts[0].layers.background.box.style.visibility, only(page) === painting, page.asked.length], ["", true, 1]);
	const late = run({ ...plain, quality: "full", pages: { 2: [] } }, sizes[0], files2);	// a photo that comes while the page is black
	turn(late, 2);
	late.Ambience.override("background", { show: photo });
	late.work();
	assert.equal(late.steps.size, 0);
	turn(late, 1);
	assert.ok(keyOf(late, 0, "background").startsWith(photo));
});

test("photos and items of other pages are loaded once, and a page with the same picture paints nothing", () => {
	const second = "custom/second.jpg", pictures = { ...files2, [second]: [3000, 4000] };
	for (const quality of ["full", "light"]) {
		const layer = quality === "full" ? "overlay" : "front";
		const page = run({ ...plain, quality, backgrounds: [{ show: photo, pages: [1, 2] }, { show: second, pages: [3] }], overlays: [{ show: "own", items: [logo], pages: [3] }] }, sizes[0], pictures);
		assert.deepEqual([...page.asked].sort(), [logo, photo, second], "at the start, also for the pages that come later");
		const now = () => [keyOf(page, 0, "background").split("|")[0], keyOf(page, 1, layer).includes(logo)];
		for (let round = 0; round < 3; round++) {
			for (const [number, expected] of [[1, [photo, false]], [2, [photo, false]], [3, [second, true]], [4, ["lake", false]]]) {
				const before = canvasesOf(page);
				turn(page, number);
				assert.deepEqual(now(), expected, `page ${number}`);
				if (number === 2) assert.deepEqual(canvasesOf(page).map((canvas, i) => canvas === before[i]), before.map(() => true), "the same picture was painted again");
			}
		}
		assert.equal(page.asked.length, 3, "loaded again");
		assert.equal(page.parts[0].layers.background.box.children.length, 1, "an old background is still there");
	}
});

test("the old background fades out under a dimmed one, and stays under a full one", () => {
	const page = run({ ...plain, quality: "full", backgrounds: [{ show: photo, pages: [1] }, { show: "summer", pages: [2] }, { show: "hills", pages: [3], brightness: 0.4 }] }, sizes[0], files2);
	for (const [number, isDimmed] of [[1, true], [2, false], [3, true], [1, true], [2, false]]) {
		const old = only(page), before = old.style.opacity;
		turn(page, number);
		assert.notEqual(only(page), old);
		assert.equal(Number(old.style.opacity), isDimmed ? 0 : Number(before), `page ${number}`);
	}
});

test("fast page changes end with the right picture,and nothing of the pages in between", () => {
	for (const quality of ["full", "light"]) {
		const page = run({ ...plain, quality, backgrounds: [{ show: photo, pages: [1] }, { show: "none", pages: [2] }, { show: "summer", pages: [3] }], overlays: [{ show: "hearts", pages: [2] }] }, sizes[0], files2);
		for (const index of [0, 1, 2, 1, 0, 2, 0, 1, 2, 0]) page.send("NEW_PAGE", index);
		page.work();
		assert.ok(keyOf(page, 0, "background").startsWith(photo));
		assert.equal(page.parts[0].layers.background.box.children.length, 1);
		turn(page, 2);
		assert.equal(page.parts[0].layers.background.painted, null);
	}
});

test("a layer that is off loads no files", () => {
	const page = run({ ...plain, quality: "full", layers: ["border"], backgrounds: [{ show: photo }], overlays: [{ show: "own", items: [logo] }] }, sizes[0], files2);
	assert.deepEqual(page.asked, []);
	const paged = run({ ...plain, quality: "full", layers: ["border"], backgrounds: [{ show: photo, pages: [2] }] }, sizes[0], files2);
	assert.deepEqual(paged.asked, []);
});

test("text gets the lighter colours on a photo, also on a mirror", () => {
	const page = run({ ...plain, quality: "full", display: "mirror" }, sizes[0], files2), seen = [];
	page.parts[0].setTextColours = function (hasBackground) { seen.push(hasBackground && Boolean(this.layers.background.wanted?.photo)); };
	page.Ambience.override("background", { show: photo });
	page.work();
	assert.equal(seen.at(-1), true);
	page.Ambience.override("background", null);
	page.work();
	assert.equal(seen.at(-1), false);
});
