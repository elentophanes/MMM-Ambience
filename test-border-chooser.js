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
	assert.equal(chooser.season(evening), "xmas");
	const birthday = new Date(2026, 11, 20, 12, 0);
	assert.equal(chooser.wanted(birthday).border, "railway");
	assert.equal(chooser.season(birthday), "xmas");
});

test("a message goes before the calendar, and a reset gives it back", () => {
	const { chooser } = make();
	let changes = 0;
	chooser.onChange = () => { changes++; };
	const day = new Date(2026, 11, 24, 12, 0);
	chooser.receive("SEASONAL_BORDER_SET", { border: "newyear" });
	assert.equal(chooser.wanted(day).border, "newyear");
	assert.equal(chooser.season(day), "xmas");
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

test("mistakes are reported, and the defaults are used", () => {
	const { chooser, errors } = make({ calendar: "martian", border: "tinsel", holidays: ["atlantis"], trainDays: ["today"], frost: { mode: "fast" }, daily: { bedtime: "late" } });
	assert.equal(errors.length, 6);
	assert.equal(chooser.config.border, null);
	assert.equal(chooser.growing.frost.mode, "regrow");
	assert.ok(errors.every((text) => !text.includes("today")));	// train days can be private
});
