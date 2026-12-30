/* Tests for the choice of the border: node --test test-border-chooser.js */
const test = require("node:test");
const assert = require("node:assert");
globalThis.BordersCalendar = require("./borders-calendar.js");
const BorderChooser = require("./border-chooser.js");

const PLACE = { lat: 51.48, lon: 0 };	// Greenwich
function make (config = {}) {
	const errors = [];
	const chooser = new BorderChooser({ calendar: "auto", ...PLACE, ...config }, { log: { info () {}, error: (text) => errors.push(text) } });
	return { chooser, errors };
}

test("the season stays the same while a daily border or the train is shown", () => {
	const { chooser } = make({ calendar: "nordic", daily: { during: "all" }, trainDays: ["12-20"] });
	const evening = new Date(2026, 11, 23, 22, 0);
	assert.equal(chooser.wanted(evening).border, "lanterns");
	assert.equal(chooser.seasons(evening)[0], "xmas");
	const birthday = new Date(2026, 11, 20, 12, 0);
	assert.equal(chooser.wanted(birthday).border, "railway");
	assert.equal(chooser.seasons(birthday)[0], "xmas");
});

test("the clock follows Date.now, so MagicMirror can be tested on another day, and testDate goes first", (t) => {
	t.mock.method(Date, "now", () => Date.UTC(2027, 9, 31, 12));
	assert.equal(make().chooser.now().toISOString(), "2027-10-31T12:00:00.000Z");
	const { chooser } = make({ testDate: "2027-02-14" });
	assert.deepEqual([chooser.now().getFullYear(), chooser.now().getMonth(), chooser.now().getDate()], [2027, 1, 14]);
});

test("a message goes before the calendar, and a reset gives it back", () => {
	const { chooser } = make();
	let changes = 0;
	chooser.onChange = () => { changes++; };
	const day = new Date(2026, 11, 24, 12, 0);
	chooser.receive("SEASONAL_BORDER_SET", { border: "newyear" });
	assert.equal(chooser.wanted(day).border, "newyear");
	assert.equal(chooser.seasons(day)[0], "xmas");
	chooser.receive("SEASONAL_BORDER_RESET");
	assert.equal(chooser.wanted(day).border, "xmas");
	assert.equal(changes, 2);
});

test("a message with an unknown border changes nothing", () => {
	const { chooser, errors } = make();
	chooser.receive("SEASONAL_BORDER_SET", { border: "tinsel" });
	assert.equal(chooser.override, null);
	assert.equal(errors.length, 1);
});

test("the temperature comes from the current weather only", () => {
	const { chooser } = make();
	chooser.receive("WEATHER_UPDATED", { currentWeather: { temperature: -4 } });
	chooser.receive("WEATHER_UPDATED", { currentWeather: null });
	assert.equal(chooser.temperature, -4);
});

test("the demo shows a name, and the growing borders fit in one turn", () => {
	const { chooser } = make({ demo: 12 });
	const shown = chooser.wanted();
	assert.match(chooser.label(shown), /^1\/\d+ aurora$/);
	assert.ok(chooser.options(shown).frost.growTime <= 4.5);
	chooser.startDemo(0);
	assert.equal(chooser.label(chooser.wanted()), "");
});

test("the holidays of many countries only come when they are chosen", () => {
	const on = (holidays, ...date) => make({ holidays }).chooser.wanted(new Date(...date, 12)).border;
	const days = { advent: [2027, 11, 5], diwali: [2027, 9, 29], holi: [2027, 2, 21], "lunar-new-year": [2027, 1, 6] };
	const without = { advent: "garland", diwali: "halloween", holi: "weather", "lunar-new-year": "frost" };
	for (const [name, day] of Object.entries(days)) {
		assert.equal(on([], ...day), without[name]);
		assert.equal(on(name, ...day), name.replaceAll("-", ""));
		assert.equal(on(["sweden", ` ${name.toUpperCase()} `], ...day), name.replaceAll("-", ""));
	}
});

test("Advent is drawn again when a candle is added, and other borders are not", () => {
	const { chooser } = make({ schedule: [{ border: "advent" }] });
	const look = (day, border = "advent") => {
		chooser.now = () => new Date(2027, 11, day, 12);
		return [chooser.key({ border }), chooser.options({ border }).candles];
	};
	assert.equal(look(4)[1], 1);
	assert.equal(look(5)[1], 2);
	assert.notEqual(look(4)[0], look(5)[0]);
	assert.equal(look(5)[0], look(6)[0]);
	assert.equal(look(4, "xmas")[0], look(5, "xmas")[0]);
});

test("mistakes are reported, and the defaults are used", () => {
	const { chooser, errors } = make({ calendar: "martian", border: "tinsel", holidays: ["atlantis"], trainDays: ["today"], frost: { mode: "fast" }, daily: { bedtime: "late" } });
	assert.equal(errors.length, 6);
	assert.equal(chooser.config.border, null);
	assert.equal(chooser.growing.frost.mode, "regrow");
	assert.ok(errors.every((text) => !text.includes("today")));	// train days can be private
});

test("all seasons that fit are listed, and \"none\" ends the list", () => {
	const valentine = new Date(2027, 1, 12, 12, 0);
	assert.deepEqual(make().chooser.seasons(valentine), ["valentine", "frost", "weather"]);
	assert.ok(!make({ lat: -34, lon: 151 }).chooser.seasons(valentine).includes("frost"));	// summer there
	assert.deepEqual(make({ schedule: [{ border: "clover" }, { border: "none" }, { border: "frost" }] }).chooser.seasons(valentine), ["clover", "none"]);
	assert.deepEqual([make(), make({ lat: -34, lon: 151 }), make({ lat: null, lon: null, calendar: "southern" })].map(({ chooser }) => chooser.isSouth), [false, true, true]);
});

test("the light follows the sun, or the clock without a place", () => {
	const light = (config, ...time) => make(config).chooser.light(new Date(Date.UTC(2027, 0, 20, ...time)));
	const edinburgh = { lat: 55.95, lon: -3.19 };
	assert.equal(light(edinburgh, 12), "day");
	assert.equal(light(edinburgh, 16, 20), "dusk");	// the sun sets at about 16:20 UTC
	assert.equal(light(edinburgh, 8, 30), "dusk");
	assert.equal(light(edinburgh, 20), "night");
	assert.equal(light({ lat: 78, lon: 15 }, 11), "night");	// the polar night on Svalbard
	const clock = make({ lat: null, lon: null }).chooser;
	assert.deepEqual([3, 8, 12, 16, 21].map((hour) => clock.light(new Date(2027, 0, 20, hour))), ["night", "dusk", "day", "dusk", "night"]);
});
