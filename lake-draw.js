/* global TAU, seeded, newCanvas */
/* The background "lake": a frozen lake in winter, in the light of the day, the dusk or the night.

   makeLake(still, W, H, { isMirror, light, isCalm }) works like createBackground() in backgrounds-draw.js, which calls it.
   Uses TAU, seeded() and newCanvas() from borders-draw.js. */

const LAKE_LIGHT = {
	night: {
		sky: ["#02050e", "#06122a", "#0c2744", "#17455c"], stars: 1, aurora: 1, sun: null,
		far: "#17324a", near: "#10263c", lit: "160,200,225", litAlpha: .3, haze: "60,130,140",
		tree: "#07141f", treeSnow: "rgba(145,180,215,.30)", shore: ["#5f86a8", "#2d4c6c"],
		ice: ["#1c4a5c", "#102c44", "#0a1b30"], bank: ["#54749f", "#26406a", "#101d35"], ridge: "rgba(200,225,250,.45)", lamp: 1
	},
	dusk: {
		sky: ["#090d2a", "#1d2052", "#553a70", "#b56a78"], stars: .5, aurora: 0, sun: { x: .3, colour: "255,170,120", alpha: .55 },
		far: "#5a4470", near: "#38335f", lit: "255,180,165", litAlpha: .38, haze: "225,140,130",
		tree: "#17162f", treeSnow: "rgba(205,175,215,.32)", shore: ["#b48fae", "#5b527f"],
		ice: ["#a0647c", "#4a3f70", "#20234b"], bank: ["#7f79ac", "#434678", "#1d2147"], ridge: "rgba(255,205,205,.45)", lamp: .8
	},
	day: {
		sky: ["#1a3049", "#2f506d", "#4c708a", "#7690a0"], stars: 0, aurora: 0, sun: { x: .3, colour: "255,236,200", alpha: .42 },
		far: "#5d7c94", near: "#43627b", lit: "240,247,252", litAlpha: .5, haze: "200,215,222",
		tree: "#1c3440", treeSnow: "rgba(225,238,248,.55)", shore: ["#c3d2dc", "#7f9bb0"],
		ice: ["#88a4b1", "#4d6d83", "#2c4a61"], bank: ["#a5bccd", "#64829b", "#34506a"], ridge: "rgba(255,255,255,.55)", lamp: .25
	}
};

function makeLake(still, W, H, { isMirror = false, light = "night", isCalm = false } = {}) {
	// On a mirror everything is dark and close to the bottom, and only the colour of the light changes
	const look = isMirror ? "night" : light, P = { ...LAKE_LIGHT[look] };
	if (isMirror) Object.assign(P, { sky: ["#000", "#000"], stars: 0, aurora: 0, lit: LAKE_LIGHT[light].lit, lamp: LAKE_LIGHT[light].lamp });
	let c = still;
	const rnd = seeded(114), U = Math.min(W, H) / 1080;
	const between = (a, b) => a + (b - a) * rnd();
	const S = H * (isMirror ? .845 : .672), E = H * (isMirror ? .975 : .9);		// where the ice begins, at the far shore, and ends
	const R = H * (isMirror ? .1 : .22);		// how far the reflection reaches
	const gradient = (y0, y1, colours) => {
		const g = c.createLinearGradient(0, y0, 0, y1);
		colours.forEach((colour, i) => g.addColorStop(i / (colours.length - 1), colour));
		return g;
	};
	const glow = (x, y, r, colour, alpha, flat = 1) => {
		c.save(); c.translate(x, y); c.scale(1, flat);
		const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
		g.addColorStop(0, `rgba(${colour},${alpha})`); g.addColorStop(.4, `rgba(${colour},${alpha * .4})`); g.addColorStop(1, `rgba(${colour},0)`);
		c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore();
	};

	/* ---------- Sky ---------- */
	c.fillStyle = gradient(0, H * .62, P.sky); c.fillRect(0, 0, W, S + 2);
	for (let i = 0; i < 260; i++) {
		const y = H * .56 * Math.pow(rnd(), 1.3), x = rnd() * W, r = between(.5, 1.7) * U, a = between(.25, .9) * (1 - y / (H * .6));
		c.fillStyle = `rgba(225,235,255,${a * P.stars})`; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
	}
	// The northern lights: curtains of thin upright stripes that follow a slow curve, drawn small to make them soft
	const top = Math.round(H * .565), clearSky = P.aurora && !isCalm ? newCanvas(W, top) : null;		// for lights that move
	const curtains = !P.aurora ? [] : [[.45, .25, "60,225,150", "110,90,220", .30, 0], [.36, .2, "50,200,160", "150,80,200", .17, 2.1], [.50, .13, "90,235,150", "60,170,200", .22, 4]].map(([base, height, colour, high, power, phase]) => {
		const k = 6, small = newCanvas(Math.ceil(W * 1.2 / k), Math.ceil(H * .6 / k)), g2 = small.getContext("2d");
		for (let x = 0; x < small.width; x++) {
			const u = x / small.width, y = (base + .045 * Math.sin(u * 6 + phase) + .018 * Math.sin(u * 15 + phase * 2)) * H / k;
			const h = height * H / k * (.7 + .3 * Math.sin(u * 11 + phase)), a = power * (.45 + .3 * Math.sin(u * 27 + phase) + .25 * Math.sin(u * 73 + phase * 3));
			const g = g2.createLinearGradient(0, y - h, 0, y + h * .08);
			g.addColorStop(0, `rgba(${high},0)`); g.addColorStop(.45, `rgba(${high},${Math.max(0, a * .35)})`); g.addColorStop(.88, `rgba(${colour},${Math.max(0, a)})`); g.addColorStop(1, `rgba(${colour},0)`);
			g2.fillStyle = g; g2.fillRect(x, y - h, 1, h * 1.08);
		}
		return { small, phase };
	});
	const drawCurtains = (t) => {
		c.save(); c.globalCompositeOperation = "lighter"; c.imageSmoothingQuality = "high";
		for (const { small, phase } of curtains) {		// each one drifts and glows at its own pace
			c.globalAlpha = .72 + .28 * Math.sin(t * .11 + phase * 2);
			c.drawImage(small, W * (-.1 + .08 * Math.sin(t * .035 + phase)), 0, W * 1.2, H * .6);
		}
		c.restore();
	};
	clearSky?.getContext("2d").drawImage(c.canvas, 0, 0, W, top, 0, 0, W, top);
	if (P.aurora) drawCurtains(0);
	if (P.sun) glow(P.sun.x * W, H * .605, 620 * U, P.sun.colour, P.sun.alpha, .62);

	/* ---------- Mountains ---------- */
	const jagged = (x0, y0, x1, y1, rough, steps) => Array.from({ length: steps + 1 }, (_, i) => {
		const u = i / steps, off = i && i < steps ? (rnd() - .5) * rough : 0;
		return [x0 + (x1 - x0) * u + off, y0 + (y1 - y0) * u + off * .6];
	});
	const shape = (points) => { c.beginPath(); for (const [x, y] of points) c.lineTo(x, y); c.closePath(); c.fill(); };
	function peak(x, top, half, colour, alpha) {
		const base = S + 4, left = jagged(x, top, x - half, base, half * .09, 9), right = jagged(x, top, x + half * between(.85, 1.2), base, half * .09, 9);
		c.fillStyle = colour; shape([...left.slice().reverse(), ...right]);
		// The side of the light, with a ragged ridge down the middle, fading out to the valley
		const ridge = jagged(x, top, x + half * between(-.05, .22), base, half * .22, 8);
		const g = c.createLinearGradient(0, top, 0, base);
		g.addColorStop(0, `rgba(${P.lit},${alpha})`); g.addColorStop(.55, `rgba(${P.lit},${alpha * .45})`); g.addColorStop(1, `rgba(${P.lit},0)`);
		c.fillStyle = g; shape([...left.slice().reverse(), ...ridge]);
		c.fillStyle = `rgba(${P.lit},${alpha * .28})`;		// snow in the gullies of the dark side
		for (let i = 0; i < 4; i++) {
			const u = between(.08, .45), x1 = x + half * u * between(.35, .9), y1 = top + (base - top) * u;
			shape([[x1, y1], [x1 + half * .06, y1 + half * .16], [x1 + half * .16, y1 + half * .3], [x1 + half * .05, y1 + half * .2]]);
		}
	}
	if (!isMirror) {
		for (const [x, top, half] of [[.08, .585, .2], [.47, .578, .22], [.8, .57, .24], [1.02, .59, .16]]) peak(x * W, top * H, half * W, P.far, P.litAlpha * .75);
		c.fillStyle = gradient(H * .58, S, [`rgba(${P.haze},0)`, `rgba(${P.haze},.28)`]); c.fillRect(0, H * .58, W, S - H * .58);
		for (const [x, top, half] of [[.24, .597, .2], [.64, .606, .19], [.95, .612, .15], [-.02, .615, .15]]) peak(x * W, top * H, half * W, P.near, P.litAlpha);
		c.fillStyle = gradient(H * .62, S, [`rgba(${P.haze},0)`, `rgba(${P.haze},.30)`]); c.fillRect(0, H * .62, W, S - H * .62);
	}

	/* ---------- The far shore ---------- */
	function pine(x, y, size) {
		const w = size * .4;
		c.fillStyle = P.tree; c.fillRect(x - size * .025, y - size * .1, size * .05, size * .12);
		for (let i = 0; i < 5; i++) {
			const top = y - size + i * size * .165, half = w * (.32 + .17 * i), h = size * .3;
			c.fillStyle = P.tree;
			c.beginPath(); c.moveTo(x, top); c.quadraticCurveTo(x + half * .35, top + h * .7, x + half, top + h); c.quadraticCurveTo(x, top + h * .8, x - half, top + h); c.quadraticCurveTo(x - half * .35, top + h * .7, x, top); c.fill();
			c.fillStyle = P.treeSnow;		// on the side of the light
			c.beginPath(); c.moveTo(x, top); c.quadraticCurveTo(x - half * .35, top + h * .7, x - half, top + h); c.quadraticCurveTo(x - half * .4, top + h * .74, x + half * .12, top + h * .62); c.fill();
		}
	}
	const forest = (count, from, to, small, large, line) => {
		const trees = Array.from({ length: count }, () => ({ x: between(from, to) * W, s: between(small, large) * U }));
		for (const { x, s } of trees.sort((a, b) => a.s - b.s)) pine(x, line(x) + s * .05, s);
	};
	const shore = (x) => S - (9 + 5 * Math.sin(x / W * 9 + 1) + 3 * Math.sin(x / W * 23)) * U;
	forest(80, -.02, .58, 34, 74, (x) => shore(x) + 2 * U);
	forest(46, .76, 1.02, 34, 78, (x) => shore(x) + 2 * U);
	forest(9, .58, .76, 24, 40, (x) => shore(x));
	c.fillStyle = gradient(S - 16 * U, S + 2, P.shore);
	c.beginPath(); c.moveTo(0, S + 2); for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, shore(x)); c.lineTo(W, S + 2); c.fill();

	/* ---------- The ice, with everything above it upside down ---------- */
	c.fillStyle = gradient(S, E, P.ice); c.fillRect(0, S, W, H - S);
	c.save(); c.beginPath(); c.rect(0, S, W, R); c.clip();
	const mirror = newCanvas(W / 2, R / 2), m = mirror.getContext("2d");
	m.scale(.5, -.5); m.translate(0, -R); m.drawImage(c.canvas, 0, S - R, W, R, 0, 0, W, R);
	m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = "destination-in";
	const fade = m.createLinearGradient(0, 0, 0, mirror.height); fade.addColorStop(0, "rgba(0,0,0,.5)"); fade.addColorStop(.5, "rgba(0,0,0,.2)"); fade.addColorStop(1, "rgba(0,0,0,0)");
	m.fillStyle = fade; m.fillRect(0, 0, mirror.width, mirror.height);
	for (const [dx, a] of [[-3, .4], [0, .6], [3, .4]]) { c.globalAlpha = a; c.drawImage(mirror, dx * U, S, W, R); }		// a little blurred
	c.globalAlpha = 1; c.restore();
	if (P.aurora) glow(W * .45, S + H * .03, 560 * U, "70,220,160", .16, .28);
	if (P.sun) glow(P.sun.x * W, S + H * .02, 430 * U, P.sun.colour, P.sun.alpha * .5, .34);
	const depth = (u) => S + (E - S) * Math.pow(u, 1.7);		// u: 0 at the far shore, 1 close by
	for (let i = 0; i < 46; i++) {		// blown snow
		const u = rnd(), y = depth(u), r = (30 + 190 * u) * U * between(.6, 1.3);
		glow(rnd() * W, y, r, P.lit, between(.05, .15), .035 + .05 * u);
	}
	c.lineCap = "round";
	for (let i = 0; i < 9; i++) {		// cracks
		let x = rnd() * W, u = between(.12, .7); const way = rnd() < .5 ? -1 : 1;
		c.strokeStyle = `rgba(${P.lit},${between(.12, .28)})`;
		for (let n = 0; n < 11; n++) {
			const x2 = x + way * (10 + 60 * u) * between(.5, 1.4) * U, u2 = u + between(-.012, .035);
			c.lineWidth = (.5 + 1.3 * u) * U; c.beginPath(); c.moveTo(x, depth(u)); c.lineTo(x2, depth(u2)); c.stroke();
			x = x2; u = Math.max(.05, u2);
		}
	}
	/* ---------- An island with a red cabin, where the text leaves room ---------- */
	const cx = W * .515, cy = H * (isMirror ? .905 : .772), s = (isMirror ? 46 : 62) * U, foot = cy + s * .3;
	function island() {
		const ground = (x) => cy + s * (.02 + .27 * Math.pow(Math.abs(x - cx - s * .2) / (3.1 * s), 2.4));
		for (const [dx, size] of [[-2.1, 2.3], [-1.55, 1.7], [2.2, 2.5], [2.75, 1.6], [1.75, 1.5]]) pine(cx + dx * s, ground(cx + dx * s) + s * .06, size * s);
		const wall = { night: "#4a1a1b", dusk: "#6e2a30", day: "#8f3a33" }[look], trim = { night: "#7d8ea6", dusk: "#c3a5b8", day: "#e3e9ec" }[look], roof = { night: "#8aa9c8", dusk: "#cbb0cc", day: "#e9f0f5" }[look];
		c.fillStyle = "#2b2028"; c.fillRect(cx + s * .42, cy - s * 1.55, s * .18, s * .5);		// chimney
		for (let i = 0; i < 12; i++) { c.fillStyle = `rgba(205,215,230,${.17 - i * .013})`; c.beginPath(); c.arc(cx + s * (.51 + i * .06 + .05 * Math.sin(i)), cy - s * (1.68 + i * .2), s * (.09 + i * .035), 0, TAU); c.fill(); }
		c.fillStyle = wall; c.fillRect(cx - s, cy - s * .85, 2 * s, s * .87);
		c.fillStyle = trim; for (const x of [-1, .94]) c.fillRect(cx + x * s, cy - s * .85, s * .06, s * .87);
		c.fillStyle = roof; c.beginPath(); c.moveTo(cx - s * 1.14, cy - s * .8); c.lineTo(cx - s * .8, cy - s * 1.36); c.lineTo(cx + s * .8, cy - s * 1.36); c.lineTo(cx + s * 1.14, cy - s * .8); c.closePath(); c.fill();
		for (const x of [-.6, .6]) {
			const px = cx + x * s, py = cy - s * .46, q = s * .17;
			c.fillStyle = trim; c.fillRect(px - q * 1.25, py - q * 1.25, 2.5 * q, 2.5 * q);
			c.fillStyle = P.lamp > .5 ? "#ffc873" : "#5c6a72"; c.fillRect(px - q, py - q, 2 * q, 2 * q);
			c.fillStyle = trim; c.fillRect(px - q * .12, py - q, q * .24, 2 * q); c.fillRect(px - q, py - q * .12, 2 * q, q * .24);
		}
		c.fillStyle = trim; c.fillRect(cx - s * .19, cy - s * .62, s * .38, s * .64); c.fillStyle = { night: "#1b2a35", dusk: "#33304a", day: "#3e5a55" }[look]; c.fillRect(cx - s * .14, cy - s * .57, s * .28, s * .59);
		if (P.lamp > .5) glow(cx, cy - s * .4, 200 * U, "255,180,95", .34 * P.lamp);
		c.fillStyle = gradient(cy, foot, P.shore);
		c.beginPath(); for (let i = 0; i <= 40; i++) { const x = cx + s * (.2 + 3.1 * (i / 20 - 1)); c.lineTo(x, Math.min(foot, ground(x))); } c.closePath(); c.fill();
	}
	const page = c, layer = newCanvas(W, H);
	c = layer.getContext("2d"); island();
	c = page;
	const flipped = newCanvas(W, Math.ceil(s * 2.6)), f = flipped.getContext("2d");
	f.scale(1, -1); f.drawImage(layer, 0, -foot);
	f.setTransform(1, 0, 0, 1, 0, 0); f.globalCompositeOperation = "destination-in";
	const out = f.createLinearGradient(0, 0, 0, flipped.height); out.addColorStop(0, "rgba(0,0,0,.5)"); out.addColorStop(1, "rgba(0,0,0,0)");
	f.fillStyle = out; f.fillRect(0, 0, W, flipped.height);
	c.drawImage(flipped, 0, foot - 1);
	if (P.lamp > .5) for (const x of [-.6, .6]) {		// the windows, long and soft on the ice
		const g = c.createLinearGradient(0, foot, 0, foot + 170 * U); g.addColorStop(0, `rgba(255,190,105,${.4 * P.lamp})`); g.addColorStop(1, "rgba(255,190,105,0)");
		c.fillStyle = g; c.beginPath(); c.moveTo(cx + x * s - 10 * U, foot); c.lineTo(cx + x * s + 10 * U, foot); c.lineTo(cx + x * s + 20 * U, foot + 170 * U); c.lineTo(cx + x * s - 20 * U, foot + 170 * U); c.fill();
	}
	c.drawImage(layer, 0, 0);

	c.strokeStyle = `rgba(${P.lit},.34)`;		// the tracks of a skater
	for (const shift of [0, 1]) {
		c.beginPath();
		for (let i = 0; i <= 120; i++) {
			const v = i / 120, u = .74 + .24 * v;
			c.lineTo(W * (.57 - .06 * v) + Math.sin(v * 13) * (30 + 120 * v) * U + shift * (3 + 10 * v) * U, depth(u));
		}
		c.lineWidth = 1.3 * U; c.stroke();
	}

	/* ---------- The bank on this side ---------- */
	const bank = (x) => { const u = x / W; return H * ((isMirror ? .978 : .898) - (isMirror ? .02 : .042) * Math.pow(Math.abs(u - .47) * 2, 2.2)) + (6 * Math.sin(u * 11) + 3 * Math.sin(u * 27 + 2)) * U; };
	for (let i = 0; i < 34; i++) {		// dry reeds along the edge
		const x = (rnd() < .5 ? between(.2, .4) : between(.62, .78)) * W, h = between(26, 62) * U, lean = between(-8, 12) * U;
		c.strokeStyle = look === "day" ? "#6d6a58" : look === "dusk" ? "#2c2443" : "#14283a"; c.lineWidth = 1.7 * U;
		c.beginPath(); c.moveTo(x, bank(x) + 6 * U); c.quadraticCurveTo(x, bank(x) - h * .6, x + lean, bank(x) - h); c.stroke();
		c.lineWidth = 4 * U; c.beginPath(); c.moveTo(x + lean, bank(x) - h); c.lineTo(x + lean * .8, bank(x) - h * .84); c.stroke();
	}
	c.fillStyle = gradient(H * (isMirror ? .955 : .85), H, P.bank);
	c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, bank(x)); c.lineTo(W + 8, H); c.fill();
	c.strokeStyle = P.ridge; c.lineWidth = 2.2 * U;
	c.beginPath(); for (let x = -8; x <= W + 8; x += 8) c.lineTo(x, bank(x)); c.stroke();
	const big = isMirror ? .55 : 1;
	forest(4, -.02, .15, 210 * big, 330 * big, (x) => bank(x) + 14 * U);
	forest(5, .86, 1.03, 200 * big, 320 * big, (x) => bank(x) + 14 * U);
	forest(2, .16, .22, 90 * big, 130 * big, (x) => bank(x) + 12 * U);
	for (let i = 0; i < (isMirror ? 0 : 14); i++) {		// the trail of a hare
		const v = i / 13, x = W * (.36 + .2 * v + .02 * Math.sin(v * 8)), y = H * (.995 - .085 * v), r = (5 - 2.6 * v) * U;
		c.fillStyle = look === "day" ? "rgba(50,75,100,.4)" : "rgba(8,16,36,.4)";
		for (const [dx, dy, k] of [[-1.6, 0, 1.25], [1.6, 0, 1.25], [-.5, 3, .8], [.7, 4.6, .8]]) { c.beginPath(); c.ellipse(x + dx * r, y + dy * r, r * .55 * k, r * .8 * k, 0, 0, TAU); c.fill(); }
	}
	if (isMirror) {		// multiplied by itself, dark becomes almost black, and the light stays
		const copy = newCanvas(W, H);
		copy.getContext("2d").drawImage(c.canvas, 0, 0, W, H);
		c.save(); c.globalCompositeOperation = "multiply"; c.drawImage(copy, 0, 0, W, H); c.restore();
	}

	/* ---------- What moves: the northern lights, some stars and the windows ---------- */
	const spark = (x, y, r, size, colour, power, v) => ({ x, y, r, size, colour, power, v, p: rnd() * TAU });
	const stars = light === "day" ? [] : Array.from({ length: isMirror ? 14 : 24 }, () => spark(between(.04, .96) * W, between(.02, isMirror ? .07 : .4) * H, between(1.2, 2.2) * U, 9 * U, "255,255,255", .35, between(.3, .9)));
	const lamps = P.lamp > .5 ? [-.6, .6].map((x) => spark(cx + x * s, cy - s * .46, 0, s * .6, "255,180,90", .4, 1.1)) : [];
	// Keep what is under each of them, to put it back. The sky with northern lights is painted again anyway
	const boxes = [...lamps, ...(clearSky ? [] : stars)].map((q) => {
		const side = Math.ceil(q.size) * 2 + 2, left = Math.round(q.x - side / 2), above = Math.round(q.y - side / 2), kept = newCanvas(side, side);
		kept.getContext("2d").drawImage(c.canvas, left, above, side, side, 0, 0, side, side);
		return [kept, left, above];
	});
	return { fps: stars.length ? 3 : 1, draw(t) {
		if (clearSky) {
			c.save(); c.beginPath(); c.rect(0, 0, W, top); c.clip();
			c.drawImage(clearSky, 0, 0); drawCurtains(t);
			c.restore();
		}
		for (const [kept, left, above] of boxes) c.drawImage(kept, left, above);
		for (const q of [...stars, ...lamps]) {
			const a = .28 + .72 * (.5 + .5 * Math.sin(t * q.v + q.p));
			glow(q.x, q.y, q.size, q.colour, a * q.power);
			if (q.r) { c.fillStyle = `rgba(${q.colour},${a})`; c.beginPath(); c.arc(q.x, q.y, q.r, 0, TAU); c.fill(); }
		}
	} };
}

// Used by another file on the page. This line is for tools that load the file with require()
if (typeof module !== "undefined") module.exports = makeLake;
