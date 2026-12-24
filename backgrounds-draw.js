/* global TAU, seeded, newCanvas, makeLake, makeSeason */
/* Draws the backgrounds, behind the text.

   createBackground(name, still, W, H, { display, light, isCalm }) paints the canvas "still" once, and returns { fps, draw(t) } for the
   few small parts that change. They are painted on the same canvas, so a background needs only one.
   display "screen": full colour. "mirror": only light on black, near the bottom, so the rest keeps reflecting.
   light: "day", "dusk" or "night". For "lake", which is in lake-draw.js, and
   "spring", "summer" and "autumn", which are in seasons-draw.js. "hills" is always at night.
   isCalm: the northern lights stand still, because painting them again takes a slow computer too long.
   Uses seeded() and newCanvas() from borders-draw.js. */

function createBackground(name, still, W, H, { display = "mirror", light = "night", isCalm = false } = {}) {
	const isMirror = display === "mirror";
	const c = still, rnd = seeded(2412), U = Math.min(W, H) / 1080;		// U: sizes grow with the screen
	const between = (a, b) => a + (b - a) * rnd();

	function makeHills() {
		const twinkles = [];

		/* ---------- Sky ---------- */
		if (isMirror) {
			c.fillStyle = "#000";
			c.fillRect(0, 0, W, H);
		} else {
			const sky = c.createLinearGradient(0, 0, 0, H * .72);
			for (const [k, colour] of [[0, "#030818"], [.45, "#0a1836"], [.8, "#17305a"], [1, "#2a4a74"]]) sky.addColorStop(k, colour);
			c.fillStyle = sky;
			c.fillRect(0, 0, W, H);
			for (let i = 0; i < 230; i++) {
				const y = H * .6 * Math.pow(rnd(), 1.4), r = between(.5, 1.5) * U;
				c.globalAlpha = between(.25, .85) * (1 - y / (H * .66));
				c.fillStyle = rnd() < .2 ? "#ffe9c8" : "#dfeaff";
				c.beginPath(); c.arc(rnd() * W, y, r, 0, TAU); c.fill();
			}
			c.globalAlpha = 1;
			// No moon: the real one has a phase, and many mirrors already show it
		}
		// Bright stars that twinkle. On a mirror only a few, along the top
		for (let i = 0; i < (isMirror ? 14 : 26); i++) {
			twinkles.push({ x: between(.04, .96) * W, y: between(.02, isMirror ? .07 : .4) * H, r: between(1.2, 2.2) * U, p: rnd() * TAU, v: between(.3, .9), colour: "255,255,255", low: .25, size: 9 * U });
		}

		/* ---------- Mountains and hills, from far to near ---------- */
		const wave = (base, height, length) => {
			const parts = [1, 2.3, 4.1].map((f, i) => ({ f: f * TAU / (length * W), p: rnd() * TAU, a: height * H / (1 + 1.7 * i) }));
			return (x) => base * H + parts.reduce((sum, { f, p, a }) => sum + a * Math.sin(x * f + p), 0);
		};
		const below = (line) => {
			c.beginPath(); c.moveTo(0, H);
			for (let x = 0; x <= W + 6; x += 6) c.lineTo(x, line(x));
			c.lineTo(W + 6, H); c.closePath();
		};
		function hill(line, [ridge, middle, foot], depth) {
			const top = Math.min(...Array.from({ length: 60 }, (_, i) => line(i * W / 59)));
			const g = c.createLinearGradient(0, top, 0, top + depth * H);
			if (isMirror) { ridge = "#0b1420"; middle = "#04070c"; foot = "#000"; }
			g.addColorStop(0, ridge); g.addColorStop(.4, middle); g.addColorStop(1, foot);
			c.fillStyle = g; below(line); c.fill();
			// Moonlight along the ridge
			c.strokeStyle = isMirror ? "rgba(150,185,225,.55)" : "rgba(190,215,250,.35)";
			c.lineWidth = (isMirror ? 1.6 : 2.2) * U;
			c.beginPath();
			for (let x = -6; x <= W + 6; x += 6) c.lineTo(x, line(x));
			c.stroke();
		}
		function mountains() {
			const points = [];
			for (let x = -60 * U; x < W + 160 * U; x += between(70, 130) * U) points.push([x, H * between(points.length % 2 ? .56 : .61, points.length % 2 ? .59 : .635)]);
			c.fillStyle = "#1b3154";
			c.beginPath(); c.moveTo(-60 * U, H);
			for (const [x, y] of points) c.lineTo(x, y);
			c.lineTo(W + 160 * U, H); c.fill();
			// Snow on the side of the moon
			c.fillStyle = "rgba(150,180,220,.28)";
			for (let i = 1; i < points.length - 1; i += 2) {
				const [x, y] = points[i], [x2, y2] = points[i + 1], k = .62;
				c.beginPath(); c.moveTo(x, y); c.lineTo(x + (x2 - x) * k, y + (y2 - y) * k);
				c.lineTo(x + (x2 - x) * .3, y + (y2 - y) * .5); c.lineTo(x + (x2 - x) * .12, y + (y2 - y) * .75); c.fill();
			}
		}
		function pine(x, y, size) {
			const w = size * .42;
			if (!isMirror) { c.fillStyle = "#0a1120"; c.fillRect(x - size * .03, y - size * .1, size * .06, size * .12); }
			for (let i = 0; i < 4; i++) {
				const top = y - size + i * size * .2, half = w * (.42 + .2 * i), h = size * .36;
				c.fillStyle = isMirror ? "#0a1510" : "#0d1f2b";
				c.beginPath(); c.moveTo(x, top); c.lineTo(x + half, top + h); c.lineTo(x - half, top + h); c.fill();
				c.fillStyle = isMirror ? "rgba(130,165,200,.24)" : "rgba(150,180,220,.34)";		// snow on the branches
				c.beginPath(); c.moveTo(x, top); c.lineTo(x + half, top + h); c.lineTo(x + half * .45, top + h * .8); c.lineTo(x + half * .1, top + h * .95); c.lineTo(x - half * .25, top + h * .5); c.fill();
			}
		}
		const forest = (line, count, from, to, small, large) => {
			const trees = Array.from({ length: count }, () => ({ x: between(from, to) * W, s: between(small, large) * U }));
			for (const { x, s } of trees.sort((a, b) => a.s - b.s)) pine(x, line(x) + s * .06, s);
		};
		function house(x, y, s) {
			const w = 1.5 * s, h = .8 * s, wall = isMirror ? "#120c08" : "#3a2420", roof = isMirror ? "#26313f" : "#9fb4d2";
			// The warm light that falls on the snow
			const g = c.createRadialGradient(x, y, 0, x, y, s * 2.4);
			g.addColorStop(0, `rgba(255,180,90,${isMirror ? .16 : .32})`); g.addColorStop(1, "rgba(255,180,90,0)");
			c.save(); c.translate(0, y * .65); c.scale(1, .35); c.fillStyle = g; c.fillRect(x - 2.4 * s, y - 2.4 * s, 4.8 * s, 4.8 * s); c.restore();
			c.fillStyle = wall;
			c.fillRect(x - w / 2, y - h, w, h);
			c.fillRect(x + w * .2, y - h - s * .85, s * .17, s * .6);
			c.beginPath(); c.moveTo(x - w * .5, y - h); c.lineTo(x, y - h - s * .7); c.lineTo(x + w * .5, y - h); c.fill();
			c.strokeStyle = roof; c.lineWidth = s * .13; c.lineCap = c.lineJoin = "round";
			c.beginPath(); c.moveTo(x - w * .6, y - h + s * .08); c.lineTo(x, y - h - s * .72); c.lineTo(x + w * .6, y - h + s * .08); c.stroke();
			c.fillStyle = isMirror ? "#1c110b" : "#241512"; c.fillRect(x - s * .13, y - s * .5, s * .26, s * .5);
			for (const wx of [-.5, .5]) {
				const px = x + wx * s, py = y - h * .55, q = s * .15;
				c.fillStyle = "#ffc46b"; c.fillRect(px - q, py - q, 2 * q, 2 * q);
				c.fillStyle = wall; c.fillRect(px - q * .1, py - q, q * .2, 2 * q); c.fillRect(px - q, py - q * .1, 2 * q, q * .2);
				twinkles.push({ x: px, y: py, r: 0, p: rnd() * TAU, v: 1.1, colour: "255,180,90", low: .3, size: s * .5, isGlow: true });
			}
			if (isMirror) return;
			for (let i = 0; i < 9; i++) {		// smoke
				c.fillStyle = `rgba(190,205,228,${.13 - i * .013})`;
				c.beginPath(); c.arc(x + w * .2 + s * (.08 + i * .07 + .05 * Math.sin(i)), y - h - s * (1 + i * .22), s * (.1 + i * .035), 0, TAU); c.fill();
			}
		}

		if (isMirror) {
			const far = wave(.865, .010, 1.3), near = wave(.955, .006, 1.7);
			hill(far, [], .05);
			forest(far, 9, .04, .34, 40, 80);
			forest(far, 6, .8, .97, 40, 70);
			hill(near, [], .05);
			house(W * .73, near(W * .73) + 6 * U, 40 * U);
			forest(near, 5, .82, .96, 80, 130);
			forest(near, 4, .05, .2, 80, 140);
		} else {
			mountains();
			const a = wave(.665, .012, 1.1), b = wave(.735, .014, 1.5), d = wave(.82, .013, 1.3), e = wave(.93, .010, 1.8);
			hill(a, ["#304a72", "#213759", "#182b4a"], .13);
			forest(a, 34, 0, 1, 26, 52);
			hill(b, ["#38537d", "#233b5f", "#162744"], .15);
			forest(b, 13, 0, .34, 60, 105);
			forest(b, 9, .8, 1, 60, 100);
			hill(d, ["#4d6b9a", "#2a446c", "#152744"], .17);
			house(W * .64, d(W * .64) + 14 * U, 78 * U);
			forest(d, 6, .78, 1, 110, 190);
			forest(d, 5, 0, .2, 110, 180);
			hill(e, ["#40597f", "#22385a", "#101e35"], .1);
		}

		// Keep what is under each twinkle, to put it back before the next one is drawn
		const box = Math.ceil(Math.max(...twinkles.map(({ size }) => size))) * 2 + 2;
		const saved = newCanvas(box * twinkles.length, box), sc = saved.getContext("2d");
		for (const [i, s] of twinkles.entries()) {
			s.left = Math.round(s.x - box / 2); s.top = Math.round(s.y - box / 2);
			sc.drawImage(still.canvas, s.left, s.top, box, box, i * box, 0, box, box);
		}
		return { fps: 3, draw(t) {
			for (const [i, s] of twinkles.entries()) c.drawImage(saved, i * box, 0, box, box, s.left, s.top, box, box);
			for (const s of twinkles) {
				const a = s.low + (1 - s.low) * (.5 + .5 * Math.sin(t * s.v + s.p));
				const g = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.size);
				g.addColorStop(0, `rgba(${s.colour},${a * (s.isGlow ? .4 : .35)})`); g.addColorStop(1, `rgba(${s.colour},0)`);
				c.fillStyle = g; c.fillRect(s.x - s.size, s.y - s.size, 2 * s.size, 2 * s.size);
				if (s.r) { c.fillStyle = `rgba(${s.colour},${a})`; c.beginPath(); c.arc(s.x, s.y, s.r, 0, TAU); c.fill(); }
			}
		} };
	}

	const season = () => makeSeason(still, W, H, name, { isMirror, light });
	return { hills: makeHills, lake: () => makeLake(still, W, H, { isMirror, light, isCalm }), spring: season, summer: season, autumn: season }[name]();
}

// Used by another file on the page. This line is for tools that load the file with require()
if (typeof module !== "undefined") module.exports = createBackground;
