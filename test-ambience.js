/* Tests for what MMM-Ambience.js decides: the schedules, the messages, the quality and the visitor.
   The drawing, and what the browser says about its graphics chip, are not tested here. Run them with: node --run test */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const BordersCalendar = require("./borders-calendar.js");

const scripts = ["border-chooser.js", "own-images.js", "MMM-Ambience.js"].map((name) => new vm.Script(fs.readFileSync(path.join(__dirname, name), "utf8")));
const plain = (value) => JSON.parse(JSON.stringify(value));	// objects from another context are never deepEqual
const north = { lat: 51.48, lon: 0 }, south = { lat: -33.9, lon: 18.4 };
const longestTimer = 2 ** 31 - 1;	// ms, almost 25 days. The browser can't hold more, and then calls the function at once

/* Start the module on a pretend page, where time only passes with wait(). Every call has its own copy of everything.
   hasChip: what the pretend browser says about graphics acceleration. positions: where the module is in the config.
   early: messages that come before MagicMirror says that everything is on the page. modules: the names of all modules in the config */
function start (config = {}, { hasChip = true, positions = ["fullscreen_below", "fullscreen_above"], early = [], modules } = {}) {
	const log = { info: [], warn: [], error: [] }, timers = new Map(), visits = [], asked = [], clocks = [];
	let definition, time = 0, id = 0;
	const element = () => ({
		style: {},
		append () {},
		getContext (...question) {
			asked.push(question);
			return hasChip ? { getExtension: () => null } : null;
		}
	});
	const context = vm.createContext({
		BordersCalendar,
		...(modules && { MM: { getModules: () => modules.map((name) => ({ name })) } }),
		LayerClock: class { constructor (options) { clocks.push(options); } },
		Module: { register: (name, module) => { definition = module; } },
		Log: Object.fromEntries(Object.entries(log).map(([kind, lines]) => [kind, (...words) => lines.push(words.join(" "))])),
		document: { createElement: element },
		window: { addEventListener () {} },
		performance: { now: () => time },
		setInterval () {},	// the look at every minute. The tests call refresh() themselves
		clearInterval () {},
		setTimeout: (run, ms) => { timers.set(++id, { run, at: time + (ms > longestTimer ? 0 : ms) }); return id; },
		clearTimeout: (number) => timers.delete(number)
	});
	for (const script of scripts) script.runInContext(context);
	const Ambience = vm.runInContext("Ambience", context);
	const parts = positions.map((position, i) => {
		const part = Object.assign(Object.create(definition), {
			data: { position },
			config: i === 0 ? config : {},
			changeLayers (wanted, shown) { Object.assign(this, { wanted: plain(wanted), shown: plain(shown), changes: (this.changes ?? 0) + 1 }); },	// remember it, instead of drawing it
			startVisit (name) { return position === "fullscreen_below" && Boolean(visits.push(name)); }
		});
		part.start();
		part.getDom();
		return part;
	});
	const send = (notification, payload) => { for (const part of parts) part.notificationReceived(notification, payload); };
	for (const message of early) send(...message);
	send("DOM_OBJECTS_CREATED");
	return {
		Ambience, parts, log, timers, visits, asked, clocks, send, context,
		now: () => {	// "background overlay border"
			const { background, overlay, border } = parts[0].wanted;
			return [background, overlay, border].map((layer) => layer ? layer.name : "none").join(" ");
		},
		scene () { return this.now().split(" ").slice(0, 2).join(" "); },
		goTo (date) { Ambience.chooser.config.testDate = date; Ambience.refresh(); },
		wait (minutes) {
			const end = time + minutes * 60000;
			const next = () => [...timers].filter(([, { at }]) => at <= end).sort(([, a], [, b]) => a.at - b.at)[0];
			for (let timer = next(); timer; timer = next()) {
				const [number, { run, at }] = timer;
				timers.delete(number);
				time = at;
				run();
			}
			time = end;
		}
	};
}

// The first day of every scene in a year
function year (number, config) {
	const page = start({ testDate: `${number}-01-01`, ...config }), found = {};
	let last = null;
	for (let day = new Date(Date.UTC(number, 0, 1)); day.getUTCFullYear() === number; day.setUTCDate(day.getUTCDate() + 1)) {
		const date = day.toISOString().slice(0, 10);
		page.goTo(date);
		if (page.scene() !== last) found[date.slice(5)] = last = page.scene();
	}
	assert.deepEqual(page.log.error, []);
	return found;
}

test("the scenes of a year, in the north", () => {
	const expected = { "01-01": "hills snow", "01-07": "lake snow", "03-01": "spring petals", "06-01": "summer none", "09-01": "autumn leaves", "12-01": "hills snow" };
	assert.deepEqual(year(2027, north), expected);
	assert.deepEqual(year(2028, north), expected);	// has a 29 February
	assert.deepEqual(year(2027, {}), expected);	// without a place
	const nordic = { ...expected, "01-14": "lake snow" };
	delete nordic["01-07"];
	assert.deepEqual(year(2027, { ...north, calendar: "swedish" }), nordic);
});

test("the scenes of a year, half a year later in the south", () => {
	const expected = { "01-01": "hills snow", "01-07": "summer none", "03-01": "autumn leaves", "06-01": "lake snow", "09-01": "spring petals", "12-01": "hills snow" };
	assert.deepEqual(year(2027, south), expected);
	assert.deepEqual(year(2028, south), expected);
});

test("the Christmas scene stays when another border takes over", () => {
	const page = start({ ...north, daily: { during: "all" }, trainDays: ["12-10"], testDate: "2027-12-05T23:30" });
	assert.equal(page.now(), "hills snow stars");
	page.goTo("2027-12-10");
	assert.equal(page.now(), "hills snow railway");
	assert.equal(start({ ...north, border: "frost", testDate: "2027-12-05" }).now(), "hills snow frost");
});

test("no scene on a day without a border in someone's own calendar", () => {
	const page = start({ ...north, schedule: [{ border: "none", from: "07-01", to: "07-02" }], daily: { during: "never" }, testDate: "2027-07-01" });
	assert.equal(page.now(), "none none none");
	page.goTo("2027-07-03");
	assert.equal(page.now(), "summer none none");
});

test("the setting scene goes before the calendar", () => {
	for (const [scene, expected] of Object.entries({ christmas: "hills snow", winter: "lake snow", spring: "spring petals", summer: "summer none", autumn: "autumn leaves", none: "none none" })) {
		assert.equal(start({ ...north, scene, testDate: "2027-12-20" }).scene(), expected);
	}
	const page = start({ ...north, scene: "wrong", testDate: "2027-12-20" });	// a mistake is reported, and the calendar is used
	assert.equal(page.scene(), "hills snow");
	assert.equal(page.log.error.length, 1);
});

test("the amount of snow, petals and leaves", () => {
	const page = start({ ...north });
	for (const [date, amount] of [["2027-12-20", 1], ["2027-02-01", 0.6], ["2027-04-01", 0.35], ["2027-10-01", 0.35]]) {
		page.goTo(date);
		assert.equal(page.parts[0].wanted.overlay.amount, amount, date);
	}
});

test("plum blossom instead of snow at Lunar New Year, and only when that holiday is chosen", () => {
	const holidays = ["lunar-new-year"], quiet = { ...north, holidays, daily: { during: "never" } }, page = start(quiet);
	for (const [date, expected] of [["2027-02-04", "lake snow"], ["2027-02-05", "lake plumblossom"], ["2027-02-08", "lake plumblossom"], ["2027-02-09", "lake snow"], ["2028-01-26", "lake plumblossom"]]) {
		page.goTo(date);
		assert.equal(page.scene(), expected, date);
	}
	page.goTo("2027-02-06");
	assert.equal(page.now(), "lake plumblossom lunarnewyear");
	assert.equal(page.parts[0].wanted.overlay.amount, 0.35);
	assert.equal(start({ ...quiet, ...south, testDate: "2027-02-06" }).scene(), "summer plumblossom");
	assert.equal(start({ ...quiet, trainDays: ["02-06"], testDate: "2027-02-06" }).now(), "lake plumblossom railway");	// stays when another border takes over
	assert.equal(start({ ...quiet, overlays: [{ show: "fireworks" }], testDate: "2027-02-06" }).scene(), "lake fireworks");	// someone's own goes first
	assert.equal(start({ ...quiet, scene: "winter", testDate: "2027-02-06" }).scene(), "lake snow");
	assert.equal(start({ ...quiet, holidays: [], testDate: "2027-02-06" }).scene(), "lake snow");
});

test("someone's own overlays go before the scene, on their own dates", () => {
	const overlays = [{ show: "fireworks", from: "12-31", to: "01-01" }, { show: "hearts", amount: 0.5, from: "02-14", to: "02-14" }, { show: "confetti", from: "easter", to: "easter+1" }, { show: "none", from: "10-05", to: "10-06" }];
	const page = start({ ...north, overlays, testDate: "2027-12-30" });
	for (const [date, expected] of [["2027-12-30", "hills snow"], ["2027-12-31", "hills fireworks"], ["2028-01-01", "hills fireworks"], ["2028-01-02", "hills snow"], ["2028-02-14", "lake hearts"],
		["2028-02-15", "lake snow"], ["2027-03-28", "spring confetti"], ["2027-03-29", "spring confetti"], ["2027-03-30", "spring petals"], ["2027-10-05", "autumn none"], ["2027-10-07", "autumn leaves"]]) {
		page.goTo(date);
		assert.equal(page.scene(), expected, date);
	}
	page.goTo("2028-02-14");
	assert.equal(page.parts[0].wanted.overlay.amount, 0.5);
	assert.deepEqual([page.log.warn, page.log.error], [[], []]);
	assert.equal(start({ ...south, overlays, testDate: "2027-12-31" }).scene(), "hills fireworks");	// a date of someone's own is not moved for the south
	assert.equal(start({ ...north, scene: "winter", overlays: [{ show: "raindrops" }] }).scene(), "lake raindrops");	// without dates: all year, also in a chosen scene
	assert.equal(start({ ...north, overlays: [{ show: "raindrops" }, { show: "hearts" }] }).scene().split(" ")[1], "raindrops");	// the first line
});

test("an overlay for after dark, by the sun or else by the clock", () => {
	for (const place of [north, {}]) {
		const page = start({ ...place, overlays: [{ show: "fireworks", dark: true }], testDate: "2027-12-31T12:00" });
		assert.equal(page.scene(), "hills snow");
		page.goTo("2027-12-31T22:00");
		assert.equal(page.scene(), "hills fireworks");
	}
});

test("a message goes before someone's own overlays, and they come back afterwards", () => {
	const page = start({ ...north, overlays: [{ show: "confetti" }], testDate: "2027-12-20" });
	page.send("AMBIENCE_OVERLAY_SET", { overlay: "hearts", amount: 2, minutes: 10 });
	assert.equal(page.scene(), "hills hearts");
	assert.equal(page.parts[0].wanted.overlay.amount, 2);
	page.wait(10);
	assert.equal(page.scene(), "hills confetti");
	page.send("AMBIENCE_SCENE_SET", { scene: "autumn" });
	assert.equal(page.scene(), "autumn leaves");
	page.send("AMBIENCE_SCENE_RESET");
	assert.equal(page.scene(), "hills confetti");
});

test("a wrong line of overlays is skipped and reported, and the others still count", () => {
	const wrong = [null, "confetti", 3, {}, { show: "rain" }, { show: "constructor" }, { show: "confetti", from: "12-31" }, { show: "confetti", to: "12-31" }, { show: "confetti", from: "31-12", to: "31-12" },
		{ show: "confetti", from: null, to: null }, { show: "confetti", amount: -1 }, { show: "confetti", amount: 6 }, { show: "confetti", amount: "1" }, { show: "confetti", amount: NaN }, { show: "confetti", dark: "yes" }, { show: "confetti", form: "12-31" }];
	for (const line of wrong) {
		const page = start({ ...north, overlays: [line, { show: "hearts" }], testDate: "2027-12-20" });
		assert.equal(page.scene(), "hills hearts", JSON.stringify(line));
		assert.equal(page.log.error.length, 1, JSON.stringify(line));
		assert.ok(page.log.error[0].includes("number 1 of overlays"));
	}
	for (const overlays of ["confetti", { show: "confetti" }, null, 3]) {
		const page = start({ ...north, overlays, testDate: "2027-12-20" });
		assert.equal(page.scene(), "hills snow", JSON.stringify(overlays));
		assert.equal(page.log.error.length, 1);
	}
});

const weather = (weatherType) => ["WEATHER_UPDATED", { currentWeather: { temperature: 3, weatherType } }];

test("with the setting weather, the overlay follows the weather, and the background doesn't", () => {
	const page = start({ ...north, weather: true, testDate: "2027-01-20" });
	assert.equal(page.scene(), "lake snow");	// no news yet: the calendar
	for (const [type, overlay, amount] of [
		["day-rain", "raindrops", 1], ["night-alt-rain", "raindrops", 1], ["rain", "raindrops", 1], ["thunderstorm", "raindrops", 1], ["day-hail", "raindrops", 1],
		["day-showers", "raindrops", 0.7], ["night-alt-storm-showers", "raindrops", 0.7], ["day-sprinkle", "raindrops", 0.4],
		["day-snow", "snow", 1], ["night-snow-wind", "snow", 1], ["snowflake-cold", "snow", 1], ["day-snow-thunderstorm", "snow", 1],
		["sleet", "snow", 0.5], ["night-alt-rain-mix", "snow", 0.5], ["day-sleet-storm", "raindrops", 1],
		["day-sunny", "none"], ["night-clear", "none"], ["cloudy", "none"], ["day-fog", "none"], ["strong-wind", "none"], ["sandstorm", "none"], ["something-new", "none"]
	]) {
		page.send(...weather(type));
		assert.equal(page.scene(), `lake ${overlay}`, type);
		if (amount) assert.equal(page.parts[0].wanted.overlay.amount, amount, type);
	}
	assert.deepEqual([page.log.warn, page.log.error], [[], []]);
});

test("sleet is snow and rain together, and only sleet", () => {
	const page = start({ ...north, weather: true, testDate: "2027-01-20" }), { parts: [part] } = page;
	const overlay = (type) => { page.send(...weather(type)); return part.wanted.overlay; };
	const dry = overlay("day-snow");
	for (const type of ["sleet", "day-sleet", "night-alt-rain-mix"]) assert.deepEqual(overlay(type).also, { show: "raindrops", amount: 0.4 }, type);
	for (const type of ["rain", "day-snow", "day-sleet-storm", "day-sprinkle"]) assert.equal(overlay(type).also, undefined, type);
	assert.notEqual(overlay("sleet").key, dry.key);	// or the layer wouldn't be painted again
	// The same snow without the rain, from a message, is another picture too
	const { key } = overlay("sleet");
	page.send("AMBIENCE_OVERLAY_SET", { overlay: "snow", amount: 0.5 });
	assert.notEqual(part.wanted.overlay.key, key);
});

test("the snow and the rain of sleet are both painted, also in the light quality", () => {
	for (const quality of ["full", "light"]) {
		const page = start({ ...north, weather: true, quality, testDate: "2027-01-20" }), { Ambience, parts: [part] } = page, made = [], drawn = [];
		page.context.createOverlay = (name, width, height, { count }) => { made.push([name, count]); return { fps: name === "snow" ? 20 : 30, draw: () => drawn.push(name) }; };
		page.send(...weather("sleet"));
		part.size = { width: 1080, height: 1920 };
		const painter = part.overlayPainter(part.wanted.overlay, quality === "light" ? { part: Ambience.light.snowflakes } : {});
		assert.deepEqual(made, quality === "light" ? [["snow", 30], ["raindrops", 24]] : [["snow", 50], ["raindrops", 40]]);
		assert.equal(painter.fps, 30);	// of the fastest one
		painter.draw({}, 1);
		assert.deepEqual(drawn, ["snow", "raindrops"]);
	}
});

test("light and heavy snow, by the amount of a provider that gives it for an hour", () => {
	const amountOf = (providerName, precipitationAmount, { type = "day-snow", units } = {}) => {
		const page = start({ ...north, weather: true, testDate: "2027-01-20" });
		if (units) page.context.config = { units };
		page.send("WEATHER_UPDATED", { providerName, currentWeather: { weatherType: type, precipitationAmount } });
		assert.deepEqual(page.log.error, []);
		return page.parts[0].wanted.overlay.amount;
	};
	for (const provider of ["openmeteo", "openweathermap", "smhi", "yr"]) {
		assert.deepEqual([0, 0.49, 0.5, 1.99, 2, 30].map((mm) => amountOf(provider, mm)), [0.4, 0.4, 1, 1, 1.6, 1.6], provider);
	}
	assert.equal(amountOf("openmeteo", 5, { type: "night-snow-wind" }), 1.6);
	// An amount that isn't there, is no number, or is of a whole day
	for (const wrong of [undefined, null, "5", -1, NaN, Infinity]) assert.equal(amountOf("openmeteo", wrong), 1, String(wrong));
	for (const provider of ["weatherflow", "weatherapi", undefined]) assert.equal(amountOf(provider, 5), 1, provider);
	// Open-Meteo's amount is of the hour before, so it can still be 0 when heavy snow begins. Its name "snow" is only for heavy snow
	for (const amount of [0, 0.6, 5, undefined]) assert.equal(amountOf("openmeteo", amount, { type: "snow" }), 1.6, String(amount));
	assert.deepEqual(["openweathermap", "smhi", "yr"].map((provider) => amountOf(provider, 0, { type: "snow" })), [0.4, 0.4, 0.4]);
	// In inches: 0.01 is 0.25 mm, and 0.1 is 2.54 mm
	assert.deepEqual([0.01, 0.04, 0.1].map((inch) => amountOf("openmeteo", inch, { units: "imperial" })), [0.4, 1, 1.6]);
	// Rain and sleet keep the amount of their name
	assert.deepEqual(["rain", "day-sprinkle", "sleet"].map((type) => amountOf("openmeteo", 5, { type })), [1, 0.4, 0.5]);
});

test("dry weather only takes the snow away", () => {
	const page = start({ ...north, weather: true, holidays: ["lunar-new-year"], daily: { during: "never" } });
	for (const [date, expected] of [["2027-12-25", "hills none"], ["2027-01-20", "lake none"], ["2027-02-06", "lake plumblossom"], ["2027-04-10", "spring petals"], ["2027-07-10", "summer none"], ["2027-10-10", "autumn leaves"]]) {
		page.goTo(date);
		page.send(...weather("day-sunny"));
		assert.equal(page.scene(), expected, date);
		page.send(...weather("rain"));
		assert.equal(page.scene(), `${expected.split(" ")[0]} raindrops`, date);
	}
	for (const scene of ["winter", "none"]) {
		const other = start({ ...north, weather: true, scene });
		other.send(...weather("day-sunny"));
		assert.equal(other.scene().split(" ")[1], "none");
		other.send(...weather("snow"));
		assert.equal(other.scene().split(" ")[1], "snow");
	}
});

test("messages and someone's own overlays go before the weather", () => {
	const page = start({ ...north, weather: true, overlays: [{ show: "confetti", from: "03-07", to: "03-07" }, { show: "snow", from: "12-24", to: "12-25" }], testDate: "2027-03-07" });
	page.send(...weather("rain"));
	assert.equal(page.scene(), "spring confetti");
	page.goTo("2027-03-08");
	assert.equal(page.scene(), "spring raindrops");
	page.send("AMBIENCE_OVERLAY_SET", { overlay: "hearts", minutes: 10 });
	assert.equal(page.scene(), "spring hearts");
	page.wait(10);
	assert.equal(page.scene(), "spring raindrops");
	page.goTo("2027-12-24");
	page.send(...weather("day-sunny"));
	assert.equal(page.scene(), "hills snow");	// asked for on this day
});

test("without news for 3 hours, or with news that says nothing, the calendar counts again", () => {
	const page = start({ ...north, weather: true, testDate: "2027-01-20" });
	page.send(...weather("rain"));
	page.wait(179);
	page.Ambience.refresh();
	assert.equal(page.scene(), "lake raindrops");
	page.send("WEATHER_UPDATED", { currentWeather: null, hourlyArray: [] });	// the entry for the hours knows nothing of this moment
	page.send("WEATHER_UPDATED");
	page.send("WEATHER_UPDATED", null);
	assert.equal(page.scene(), "lake raindrops");
	page.wait(2);
	page.Ambience.refresh();
	assert.equal(page.scene(), "lake snow");
	for (const wrong of [null, undefined, "", 3, {}]) {
		page.send(...weather("rain"));
		assert.equal(page.scene(), "lake raindrops");
		page.send(...weather(wrong));
		assert.equal(page.scene(), "lake snow", String(wrong));
	}
});

test("the weather can come before the module has started, and does nothing without the setting", () => {
	const early = [weather("rain")], testDate = "2027-01-20";
	assert.equal(start({ ...north, weather: true, testDate }, { early }).scene(), "lake raindrops");
	const without = start({ ...north, testDate }, { early });
	without.send(...weather("day-sunny"));
	assert.equal(without.scene(), "lake snow");
	assert.equal(without.parts[0].changes, 1);
	const wrong = start({ ...north, weather: "yes", testDate }, { early });
	assert.deepEqual([wrong.scene(), wrong.log.error.length], ["lake snow", 1]);
});

test("the setting weather without a weather module is reported", () => {
	const warnings = (weather, modules) => start({ ...north, weather }, { modules }).log.warn.length;
	assert.equal(warnings(true, ["clock", "MMM-Ambience"]), 1);
	assert.equal(warnings(true, ["clock", "weather"]), 0);
	assert.equal(warnings(true, ["MMM-OpenWeatherForecast"]), 0);
	assert.equal(warnings(false, ["clock"]), 0);
});

test("the temperature still reaches the border", () => {
	const page = start({ ...north, weather: true });
	page.send(...weather("rain"));
	assert.equal(page.Ambience.chooser.temperature, 3);
});

test("the light follows the sun, unless it is chosen, and Christmas has none", () => {
	const page = start({ ...north, testDate: "2027-07-10T12:00" }), light = () => page.parts[0].wanted.background.light;
	assert.equal(light(), "day");
	page.goTo("2027-07-10T00:30");
	assert.equal(light(), "night");
	page.goTo("2027-12-20T12:00");
	assert.equal(light(), undefined);
	assert.equal(start({ ...north, light: "dusk", testDate: "2027-07-10T12:00" }).parts[0].wanted.background.light, "dusk");
});

test("fireflies wait for the dusk, unless they are chosen or there is no background", () => {
	const quiet = { ...north, daily: { during: "never" }, testDate: "2027-07-10T12:00" };
	const page = start(quiet);
	assert.notEqual(page.now(), "summer none fireflies");
	page.goTo("2027-07-10T23:30");
	assert.equal(page.now(), "summer none fireflies");
	page.goTo("2027-07-10T12:00");
	page.send("SEASONAL_BORDER_SET", { border: "fireflies" });
	assert.equal(page.now(), "summer none fireflies");
	assert.equal(start({ ...quiet, border: "fireflies" }).now(), "summer none fireflies");
	assert.equal(start({ ...quiet, layers: ["border"] }).now(), "none none fireflies");
});

test("a message changes one layer or both, until its reset", () => {
	const page = start({ ...north, testDate: "2027-12-20" });
	page.send("AMBIENCE_BACKGROUND_SET", { background: "summer" });
	assert.equal(page.scene(), "summer snow");
	page.send("AMBIENCE_OVERLAY_SET", { overlay: "leaves" });
	assert.equal(page.scene(), "summer leaves");
	page.send("AMBIENCE_BACKGROUND_RESET");
	assert.equal(page.scene(), "hills leaves");	// the other one stays
	page.send("AMBIENCE_OVERLAY_RESET");
	assert.equal(page.scene(), "hills snow");
	page.send("AMBIENCE_SCENE_SET", { scene: "spring" });
	assert.equal(page.scene(), "spring petals");
	page.send("AMBIENCE_OVERLAY_SET", { overlay: "none" });
	assert.equal(page.scene(), "spring none");
	page.send("AMBIENCE_SCENE_RESET");
	assert.equal(page.scene(), "hills snow");
	page.wait(60 * 24 * 365);
	assert.equal(page.scene(), "hills snow");
});

test("every scene, background and overlay can be asked for, also when a scene is set", () => {
	const page = start({ ...north, scene: "autumn" }), { scenes, backgrounds, overlays } = page.Ambience;
	for (const [scene, { background, overlay }] of Object.entries(scenes)) {
		page.send("AMBIENCE_SCENE_SET", { scene });
		assert.equal(page.scene(), `${background.show} ${overlay.show}`);
	}
	for (const background of [...Object.keys(backgrounds), "none"]) {
		page.send("AMBIENCE_BACKGROUND_SET", { background });
		assert.equal(page.scene().split(" ")[0], background);
	}
	for (const overlay of [...overlays, "none"]) {
		page.send("AMBIENCE_OVERLAY_SET", { overlay });
		assert.equal(page.scene().split(" ")[1], overlay);
	}
	assert.deepEqual([page.log.warn, page.log.error], [[], []]);
});

test("a message with minutes ends by itself, and a new message starts its own time", () => {
	const page = start({ ...north, testDate: "2027-12-20" });
	page.send("AMBIENCE_SCENE_SET", { scene: "summer", minutes: 30 });
	page.wait(29);
	assert.equal(page.scene(), "summer none");
	page.wait(1);
	assert.equal(page.scene(), "hills snow");

	page.send("AMBIENCE_BACKGROUND_SET", { background: "lake", minutes: 10 });
	page.wait(5);
	page.send("AMBIENCE_BACKGROUND_SET", { background: "autumn", minutes: 10 });
	page.wait(6);	// the time of the first message is over
	assert.equal(page.scene(), "autumn snow");
	page.send("AMBIENCE_BACKGROUND_SET", { background: "spring" });	// no minutes: it stays
	page.wait(100);
	assert.equal(page.scene(), "spring snow");

	page.send("AMBIENCE_SCENE_SET", { scene: "summer", minutes: 10 });
	page.send("AMBIENCE_BACKGROUND_SET", { background: "lake", minutes: 20 });
	page.wait(10);
	assert.equal(page.scene(), "lake snow");	// each layer has its own time
	page.wait(10);
	assert.equal(page.scene(), "hills snow");
	assert.equal(page.timers.size, 0);
});

test("a wrong message changes nothing, and is reported", () => {
	const page = start({ ...north, testDate: "2027-12-20" });
	const wrong = [
		["AMBIENCE_SCENE_SET", { scene: "hills" }], ["AMBIENCE_SCENE_SET", { background: "lake" }], ["AMBIENCE_SCENE_SET", undefined], ["AMBIENCE_SCENE_SET", null],
		["AMBIENCE_SCENE_SET", { scene: "constructor" }], ["AMBIENCE_BACKGROUND_SET", { background: "snow" }], ["AMBIENCE_BACKGROUND_SET", "lake"], ["AMBIENCE_OVERLAY_SET", { overlay: 3 }]
	];
	for (const [i, message] of wrong.entries()) {
		page.send(...message);
		assert.equal(page.scene(), "hills snow", JSON.stringify(message));
		assert.equal(page.log.warn.length, i + 1, "once, although both copies of the module get the message");
	}
	for (const name of ["AMBIENCE_SCENE", "AMBIENCE_SCENE_SET_NOW", "MY_AMBIENCE_SCENE_SET", "AMBIENCE_BORDER_SET", "CLOCK_MINUTE"]) page.send(name, { scene: "summer" });	// not ours
	assert.equal(page.scene(), "hills snow");
	assert.equal(page.log.warn.length, wrong.length);
});

test("the amount in a message, where a mistake counts as left out", () => {
	const page = start({ ...north });
	for (const [amount, expected] of [[0.35, 0.35], [0, 0], [5, 5], ["0.5", 0.5], [undefined, 1], [null, 1], ["", 1], [-1, 1], [6, 1], ["much", 1]]) {
		page.send("AMBIENCE_OVERLAY_SET", { overlay: "leaves", amount });
		assert.equal(page.parts[0].wanted.overlay.amount, expected, String(amount));
	}
});

test("a message can last longer than a timer of the browser", () => {
	const page = start({ ...north, testDate: "2027-12-20" }), day = 60 * 24;
	const before = page.now();
	for (const days of [24, 25, 30, 100]) {
		page.send("AMBIENCE_SCENE_SET", { scene: "summer", minutes: days * day });
		page.send("SEASONAL_BORDER_SET", { border: "clover", minutes: days * day });
		page.wait(days * day - 1);
		assert.equal(page.now(), "summer none clover", `${days} days`);
		page.wait(1);
		assert.equal(page.now(), before, `${days} days`);
	}
	page.send("AMBIENCE_SCENE_SET", { scene: "summer", minutes: 100 * day });
	page.send("SEASONAL_BORDER_SET", { border: "clover", minutes: 100 * day });
	page.wait(60 * day);	// in a later part of the time a new message or a reset still stops it
	page.send("AMBIENCE_SCENE_SET", { scene: "autumn" });
	page.send("SEASONAL_BORDER_RESET");
	assert.equal(page.timers.size, 0);
	page.wait(60 * day);
	assert.equal(page.scene(), "autumn leaves");
});

test("the messages for the border arrive, and leave the scene alone", () => {
	const page = start({ ...north, testDate: "2027-12-20" });
	const border = page.now().split(" ")[2];
	page.send("SEASONAL_BORDER_SET", { border: "clover" });
	assert.equal(page.now(), "hills snow clover");
	page.send("AMBIENCE_SCENE_SET", { scene: "summer" });
	assert.equal(page.now(), "summer none clover");
	page.send("SEASONAL_BORDER_RESET");
	assert.equal(page.now(), `summer none ${border}`);
});

test("quality auto asks the browser, and the others don't", () => {
	const isLight = (quality, hasChip) => {
		const page = start({ quality }, { hasChip });
		assert.equal(page.asked.length, quality === "auto" ? 1 : 0, quality);
		assert.equal(page.log.info.some((line) => line.includes("light quality")), quality === "auto" && !hasChip);
		return page.Ambience.isLight;
	};
	assert.equal(isLight("auto", true), false);
	assert.equal(isLight("auto", false), true);
	assert.equal(isLight("full", false), false);
	assert.equal(isLight("light", true), true);
	const page = start({}, { hasChip: false });	// auto is the default
	assert.equal(page.Ambience.isLight, true);
	assert.deepEqual(plain(page.asked), [["webgl", { failIfMajorPerformanceCaveat: true }]]);	// a slow imitation doesn't count
	const wrong = start({ quality: "best" }, { hasChip: false });	// a mistake is reported, and auto is used
	assert.equal(wrong.Ambience.isLight, true);
	assert.equal(wrong.log.error.length, 1);
});

test("the light quality is slower, with the border and the overlay in one layer", () => {
	const page = (config) => start({ ...north, testDate: "2027-12-20", ...config });
	const speed = (config) => page(config).clocks[0].maxFps;
	assert.deepEqual([speed({ quality: "full" }), speed({ quality: "light" }), speed({ quality: "light", maxFps: 10 }), speed({ quality: "full", maxFps: 60 })], [30, 15, 10, 60]);
	const layers = (config) => page(config).parts.map((part) => Object.keys(part.layers));
	assert.deepEqual(layers({ quality: "full" }), [["background"], ["border", "overlay"]]);	// the last one is in front
	assert.deepEqual(layers({ quality: "light" }), [["background"], ["front"]]);
	assert.deepEqual(layers({ quality: "light", layers: ["background"] }), [["background"], []]);

	const front = (config) => page({ quality: "light", ...config }).parts[1].wanted.front;
	const { name, overlay, key } = front();
	assert.notEqual(name, "none");
	assert.equal(overlay.name, "snow");
	assert.notEqual(front({ border: "clover" }).key, key);	// another border or overlay is painted again
	assert.notEqual(front({ scene: "autumn" }).key, key);
	assert.equal(front({ layers: ["border"] }).overlay, false);
	assert.equal(front({ layers: ["overlay"] }).name, "none");
	assert.equal(front({ border: "none", scene: "none" }), false);
	assert.equal(page({ quality: "full" }).parts[1].wanted.front, undefined);
});

test("the sleigh comes on 24 and 25 December only, every visitorMinutes", () => {
	const visits = (config) => start({ ...north, ...config }).visits.length;
	for (const [testDate, expected] of [["2027-12-23", 0], ["2027-12-24", 1], ["2027-12-25", 1], ["2027-12-26", 0]]) assert.equal(visits({ testDate }), expected, testDate);
	assert.equal(visits({ testDate: "2027-12-24", visitorMinutes: 0 }), 0);
	assert.equal(visits({ testDate: "2027-12-24", scene: "winter" }), 0);	// it belongs to the hills
	const page = start({ ...north, testDate: "2027-12-24" });
	for (let minute = 1; minute <= 12; minute++) {
		page.wait(1);
		page.Ambience.refresh();
	}
	assert.deepEqual(page.visits, ["sleigh", "sleigh", "sleigh", "sleigh"]);	// at 0, 4, 8 and 12 minutes
});

test("pages choose their own layers, and the others show everything", () => {
	const page = start({ ...north, testDate: "2027-12-20", pages: { 2: ["border"], 3: [], 4: ["overlay", "background"] } });
	const all = ["background", "overlay", "border", "front"], shown = () => page.parts[1].shown;
	assert.deepEqual(shown(), all);	// no page is known yet
	for (const [index, expected] of [[0, all], [1, ["border", "front"]], [2, []], [3, ["overlay", "background", "front"]], [4, all], [1, ["border", "front"]]]) {
		page.send("NEW_PAGE", index);
		assert.deepEqual(shown(), expected, `page ${index + 1}`);
		assert.deepEqual(page.parts[0].shown, expected);
		assert.equal(page.now().split(" ").slice(0, 2).join(" "), "hills snow");	// what belongs to the day doesn't change
	}
	assert.deepEqual([page.log.warn, page.log.error], [[], []]);
});

test("the first page can come before the module has started", () => {
	const config = { ...north, pages: { 1: ["border"] } };
	assert.deepEqual(start(config, { early: [["NEW_PAGE", 0]] }).parts[1].shown, ["border", "front"]);
	assert.deepEqual(start(config).parts[1].shown.length, 4);
});

test("a wrong or repeated page number changes nothing, and neither does any page without the setting", () => {
	const page = start({ ...north, pages: { 2: [] } });
	page.send("NEW_PAGE", 1);
	const before = page.parts[0].changes;
	for (const wrong of [1, -1, 0.5, "0", null, undefined, NaN, {}]) page.send("NEW_PAGE", wrong);
	assert.equal(page.parts[0].changes, before);
	assert.deepEqual(page.parts[0].shown, []);
	const without = start(north);
	for (const index of [0, 1, 2]) without.send("NEW_PAGE", index);
	assert.equal(without.parts[0].changes, 1);
});

test("a wrong page in the setting is skipped and reported, and the others still count", () => {
	for (const [name, layers] of [["0", []], ["-1", []], ["1.5", []], ["first", []], ["01", []], ["1", "border"], ["1", null], ["1", ["borders"]], ["1", { border: true }]]) {
		const page = start({ ...north, pages: { [name]: layers, 2: ["border"] } }, { early: [["NEW_PAGE", 0]] });
		assert.equal(page.log.error.length, 1, `${name}: ${JSON.stringify(layers)}`);
		assert.ok(page.log.error[0].includes(`page ${name} of pages`));
		assert.equal(page.parts[0].shown.length, 4);
		page.send("NEW_PAGE", 1);
		assert.deepEqual(page.parts[0].shown, ["border", "front"]);
	}
	for (const pages of [[["border"]], "border", null, 3]) {
		const page = start({ ...north, pages }, { early: [["NEW_PAGE", 0]] });
		assert.equal(page.log.error.length, 1, JSON.stringify(pages));
		assert.equal(page.parts[0].shown.length, 4);
	}
});

test("the starry border has its whole sky on a page without a background", () => {
	const page = start({ ...north, border: "stars", testDate: "2027-07-10T23:30", pages: { 2: ["border"] } });
	assert.ok(page.parts[1].wanted.border.skyline > 0);
	page.send("NEW_PAGE", 1);
	assert.equal(page.parts[1].wanted.border.skyline, null);
});

test("the light quality leaves the border or the overlay of its one layer out, by page", () => {
	const page = start({ ...north, quality: "light", testDate: "2027-12-20", pages: { 1: ["border"], 2: ["overlay"], 3: ["background"] } }), front = () => page.parts[1].wanted.front;
	page.send("NEW_PAGE", 0);
	assert.ok(front().name !== "none" && !front().overlay);
	page.send("NEW_PAGE", 1);
	assert.ok(front().name === "none" && front().overlay.name === "snow");
	page.send("NEW_PAGE", 2);
	assert.deepEqual(page.parts[1].shown, ["background"]);
});

// Everything that can be chosen by page, with the scene on page 2
const byPage = {
	...north, testDate: "2027-01-20", weather: [1, 4],
	backgrounds: [{ show: "summer", pages: [3] }, { show: "autumn", pages: [3, 4] }],
	overlays: [{ show: "confetti", pages: [3] }, { show: "hearts", pages: [4], from: "02-14", to: "02-14" }]
};

test("a line of overlays or backgrounds, and the weather, can be for some pages", () => {
	const page = start(byPage);
	page.send(...weather("rain"));
	assert.equal(page.scene(), "lake snow");	// no page is known yet, so only what is for all pages
	for (const [index, expected] of [[0, "lake raindrops"], [1, "lake snow"], [2, "summer confetti"], [3, "autumn raindrops"], [8, "lake snow"], [0, "lake raindrops"]]) {
		page.send("NEW_PAGE", index);
		assert.equal(page.scene(), expected, `page ${index + 1}`);
	}
	page.send("NEW_PAGE", 3);
	page.goTo("2027-02-14");	// the dates count too
	assert.equal(page.scene(), "autumn hearts");
	page.goTo("2027-01-20");
	page.send(...weather("day-sunny"));
	assert.equal(page.scene(), "autumn none");
	page.send("NEW_PAGE", 1);
	assert.equal(page.scene(), "lake snow");	// here the calendar counts, and not the dry weather
	page.send("AMBIENCE_OVERLAY_SET", { overlay: "petals" });	// a message is for all pages
	for (const index of [0, 1, 2, 3]) {
		page.send("NEW_PAGE", index);
		assert.equal(page.scene().split(" ")[1], "petals");
	}
	assert.deepEqual([page.log.warn, page.log.error], [[], []]);
});

test("a line for a page goes before a line for all pages only when it comes first", () => {
	const all = { show: "confetti" }, second = { show: "hearts", pages: [2] };
	for (const [overlays, expected] of [[[second, all], "hearts"], [[all, second], "confetti"]]) {
		const page = start({ ...north, overlays });
		page.send("NEW_PAGE", 1);
		assert.equal(page.scene().split(" ")[1], expected);
		page.send("NEW_PAGE", 0);
		assert.equal(page.scene().split(" ")[1], "confetti");
	}
});

test("one setting for a page is enough to follow the pages, also together with the setting pages", () => {
	for (const config of [{ overlays: [{ show: "hearts", pages: [2] }] }, { backgrounds: [{ show: "summer", pages: [2] }] }, { weather: [2] }]) {
		const page = start({ ...north, ...config, testDate: "2027-01-20" });
		page.send(...weather("rain"));
		const before = page.scene();
		page.send("NEW_PAGE", 1);
		assert.notEqual(page.scene(), before, JSON.stringify(config));
		page.send("NEW_PAGE", 0);
		assert.equal(page.scene(), before);
	}
	const both = start({ ...byPage, pages: { 3: ["overlay"] } });
	both.send("NEW_PAGE", 2);
	assert.deepEqual([both.scene(), both.parts[0].shown], ["summer confetti", ["overlay", "front"]]);
});

test("the light quality has the overlay of the page too", () => {
	const page = start({ ...byPage, quality: "light" }), front = () => page.parts[1].wanted.front.overlay.name;
	page.send("NEW_PAGE", 1);
	assert.equal(front(), "snow");
	page.send("NEW_PAGE", 2);
	assert.equal(front(), "confetti");
});

test("a wrong list of pages is reported, and its line is skipped", () => {
	for (const pages of [[], [0], [-1], [1.5], ["1"], [1, null], 1, "1", null, {}, true]) {
		for (const [name, line] of [["overlays", { show: "hearts", pages }], ["backgrounds", { show: "summer", pages }]]) {
			const page = start({ ...north, [name]: [line], testDate: "2027-01-20" }, { early: [["NEW_PAGE", 0]] });
			assert.deepEqual([page.scene(), page.log.error.length], ["lake snow", 1], `${name}: ${JSON.stringify(pages)}`);
			assert.ok(page.log.error[0].includes("pages has to be"));
		}
		if (pages === true) continue;	// that is all pages
		const page = start({ ...north, weather: pages, testDate: "2027-01-20" }, { early: [["NEW_PAGE", 0], weather("rain")] });
		assert.deepEqual([page.scene(), page.log.error.length], ["lake snow", 1], `weather: ${JSON.stringify(pages)}`);
	}
});

test("something for a page without MMM-pages is reported", () => {
	const warnings = (config, modules) => start({ ...north, ...config }, { modules }).log.warn.length;
	for (const config of [{ overlays: [{ show: "hearts", pages: [2] }] }, { backgrounds: [{ show: "summer", pages: [2] }] }, { weather: [1] }]) {
		assert.equal(warnings(config, ["weather", "MMM-Ambience"]), 1);
		assert.equal(warnings(config, ["weather", "MMM-pages"]), 0);
	}
	assert.equal(warnings({ overlays: [{ show: "hearts" }], weather: true }, ["weather"]), 0);
});

test("a wrong place in the config is reported", () => {
	assert.deepEqual(start(north).log, { info: [], warn: [], error: [] });
	assert.equal(start({}, { positions: ["fullscreen_below", "top_left"] }).log.error.length, 1);
	assert.equal(start({}, { positions: ["fullscreen_below", "fullscreen_above", "fullscreen_above"] }).log.error.length, 1);
	assert.equal(start({}, { positions: ["fullscreen_below"] }).log.warn.length, 1);	// no border and overlay
	assert.equal(start({ layers: ["background"] }, { positions: ["fullscreen_below"] }).log.warn.length, 0);
});
