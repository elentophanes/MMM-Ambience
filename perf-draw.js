/* Runs the module on a pretend page, to measure how much work it is. Nothing is painted, so this finds code that has become
   slower, but not pictures that are slow to paint. That only shows on the mirror itself, with the setting speedMeter.

     node perf-draw.js scenes    10 seconds of every scene, by day and at night, in the full quality
     node perf-draw.js light     the same in the light quality
     node perf-draw.js overlays  10 seconds of every overlay, in both qualities
     node perf-draw.js borders   10 seconds of every border
     node perf-draw.js mirror    goes on until it is stopped, at the speed of a mirror. Another scene, overlay and border every 5 seconds
     node --expose-gc perf-draw.js memory    fails if something stays in memory: an hour's worth of changes, played fast

   perf_check.json has the limits, for the author's own tool that measures the time, the processor and the memory. */
const { run, scenes, borders, overlays } = require("./pretend-mirror.js");

const size = [1080, 1920], pace = 30;	// pictures a second
const config = { display: "screen", lat: 51.48, lon: 0, daily: { during: "never" }, testDate: "2027-12-24T12:00", frost: { growTime: 5 }, spiderweb: { growTime: 5 }, blossom: { growTime: 5 } };

// One picture of every layer that is due, as the clock of the module does it
function picture (page, number) {
	for (const { fps, draw } of [...page.steps.values()]) if (number % Math.ceil(pace / fps - 0.01) === 0) draw(number / pace);
}

function play (page, seconds = 10) {
	page.work([]);	// build the layers
	if (!page.steps.size) throw new Error("Nothing is drawn");
	for (let number = 0; number < seconds * pace; number++) picture(page, number);
	page.work([]);	// stops if there was an error
}

function playScenes (quality) {
	for (const light of ["day", "night"]) {
		const page = run({ ...config, quality, light, border: "lights" }, size);
		for (const scene of Object.keys(scenes)) {
			page.send("AMBIENCE_SCENE_SET", { scene });
			play(page);
		}
	}
}

// After this many turns the scene, overlay and border are all back where they were. It follows the length of the three lists
const divisor = (a, b) => b ? divisor(b, a % b) : a;
const cycle = [Object.keys(scenes), overlays, borders].reduce((turns, { length }) => turns * length / divisor(turns, length), 1);

// Another scene, overlay and border
function change (page, turn) {
	const names = Object.keys(scenes);
	page.canvases.length = 0;	// the pretend page remembers every canvas, and a browser doesn't
	page.send("AMBIENCE_SCENE_SET", { scene: names[turn % names.length] });
	page.send("AMBIENCE_OVERLAY_SET", { overlay: overlays[turn % overlays.length] });
	page.send("SEASONAL_BORDER_SET", { border: borders[turn % borders.length] });
	page.work([]);
}

const kinds = {
	scenes: () => playScenes("full"),
	light: () => playScenes("light"),
	overlays () {
		for (const quality of ["full", "light"]) {
			const page = run({ ...config, quality, scene: "none", border: "none" }, size);
			for (const overlay of overlays) {
				page.send("AMBIENCE_OVERLAY_SET", { overlay });
				play(page);
			}
			play(run({ ...config, quality, scene: "none", border: "none", overlays: [{ show: "own", items: ["A", "B"], count: 100 }] }, size));
		}
	},
	borders () {
		const page = run({ ...config, quality: "full", scene: "none" }, size);
		for (const border of borders) {
			page.send("SEASONAL_BORDER_SET", { border });
			page.send("WEATHER_UPDATED", { currentWeather: { temperature: -5 } });
			play(page);
		}
	},
	mirror () {
		const page = run({ ...config, quality: "full" }, size);
		let number = 0;
		setInterval(() => {
			if (number % (5 * pace) === 0) change(page, number / (5 * pace));
			picture(page, number++);
		}, 1000 / pace);
	},
	// Only what is still in use after cleaning up. The memory of the whole program says little: Node reserves more and more
	// in the first half hour, and then stops
	memory () {
		if (!globalThis.gc) throw new Error("Start this one with: node --expose-gc");
		const page = run({ ...config, quality: "full" }, size), warmUp = 182, round = cycle * Math.ceil(500 / cycle), used = [];
		for (let turn = 0, number = 0; turn <= warmUp + round; turn++) {
			change(page, turn);
			for (let i = 0; i < 3; i++) picture(page, number++);
			if (turn !== warmUp && turn !== warmUp + round) continue;
			globalThis.gc();
			used.push(process.memoryUsage().heapUsed / 2 ** 20);
		}
		const growth = used[1] - used[0], text = `${used.map((mb) => mb.toFixed(1)).join(" to ")} MB in use, after ${round} changes`;
		if (growth > 2) throw new Error(`Something stays in memory: ${text}`);
		console.log(text);
	}
};

const kind = process.argv[2];
if (!Object.hasOwn(kinds, kind)) throw new Error(`Use one of: ${Object.keys(kinds).join(", ")}`);
kinds[kind]();
