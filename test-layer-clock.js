/* Tests for the clock, on a simulated screen of 60 pictures a second: node --test shared/test-layer-clock.js */
const test = require("node:test");
const assert = require("node:assert");
const LayerClock = require("./layer-clock.js");

// Stand-ins for the browser's clock and timers. run() plays a number of seconds in one go
function simulate () {
	const FRAME = 1000 / 60, real = { performance: globalThis.performance, setTimeout: globalThis.setTimeout };
	let now = 0, timers = [], frames = [];
	Object.defineProperty(globalThis, "performance", { value: { now: () => now }, configurable: true, writable: true });
	globalThis.setTimeout = (work, ms) => timers.push({ at: now + ms, work });
	globalThis.requestAnimationFrame = (work) => frames.push(work);
	return {
		run (seconds) {
			const first = Math.round(now / FRAME);
			for (let i = first + 1; i <= first + seconds * 60; i++) {
				for (;;) {
					const next = timers.filter(({ at }) => at <= i * FRAME).sort((a, b) => a.at - b.at)[0];
					if (!next) break;
					timers = timers.filter((timer) => timer !== next);
					now = Math.max(now, next.at);
					next.work();
				}
				now = i * FRAME;
				const work = frames;
				frames = [];
				for (const frame of work) frame(now);
			}
		},
		stop () { Object.assign(globalThis, real); }
	};
}

function play (isShared, layers, options) {
	const screen = simulate();
	try {
		const clock = new LayerClock(options);
		for (const [name, fps, draw = () => {}] of layers) clock.add(name, fps, draw);
		clock.restart(isShared);
		screen.run(10);
		return { ...clock.measure(), left: [...clock.layers.keys()] };
	} finally {
		screen.stop();
	}
}
const near = (value, wanted, margin) => assert.ok(Math.abs(value - wanted) <= margin, `${value} instead of ${wanted}`);
const three = [["overlay", 30], ["border", 10], ["background", 3]];

test("with a shared clock the screen is never updated more often than the fastest layer", () => {
	const m = play(true, three);
	near(m.screen, 30, 1);
	near(m.layers.overlay.fps, 30, 1);
	near(m.layers.border.fps, 10, 0.5);
	near(m.layers.background.fps, 3, 0.3);
});

test("separate clocks reach the same speeds, but update the screen more often", () => {
	const m = play(false, three);
	near(m.layers.overlay.fps, 30, 1);
	near(m.layers.border.fps, 10, 0.5);
	near(m.layers.background.fps, 3, 0.3);
	console.log(`separate clocks: ${m.screen.toFixed(1)} screen updates per second`);
	assert.ok(m.screen > 35);
});

test("a layer never goes faster than it asked for, or than maxFps", () => {
	const m = play(true, [["overlay", 60], ["border", 20]], { maxFps: 30 });
	assert.equal(m.layers.overlay.wanted, 30);
	assert.equal(m.layers.border.wanted, 15);
});

for (const isShared of [true, false]) {
	test(`a layer that fails is switched off, and the pace follows the others (${isShared ? "shared" : "separate"})`, () => {
		const failed = [];
		let count = 0;
		const fail = () => { if (++count > 5) throw new Error("broken"); };
		const m = play(isShared, [["overlay", 30, fail], ["border", 10]], { onError: (name) => failed.push(name) });
		assert.deepEqual(failed, ["overlay"]);
		assert.deepEqual(m.left, ["border"]);
		near(m.screen, 10, 0.5);
		near(m.layers.border.fps, 10, 0.5);
	});
}
