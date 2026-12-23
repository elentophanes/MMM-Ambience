/* Draws the overlays, in front of the text.

   createOverlay(name, W, H, { count }) returns { fps, draw(c, t) }. t is the time in seconds, and the canvas is empty.
   Uses seeded() and newCanvas() from borders-draw.js. */

function createOverlay(name, W, H, { count = 100 } = {}) {
	const rnd = seeded(1225), U = Math.min(W, H) / 1080;
	const between = (a, b) => a + (b - a) * rnd();

	function makeSnow() {
		// Every kind of flake is drawn once, and then only copied
		const SIZE = 48;
		const sprite = (paint) => {
			const canvas = newCanvas(SIZE, SIZE), c = canvas.getContext("2d");
			c.translate(SIZE / 2, SIZE / 2);
			paint(c);
			return canvas;
		};
		const dot = sprite((c) => {
			const g = c.createRadialGradient(0, 0, 0, 0, 0, SIZE / 2);
			g.addColorStop(0, "#fff"); g.addColorStop(.35, "rgba(240,247,255,.85)"); g.addColorStop(1, "rgba(225,238,255,0)");
			c.fillStyle = g; c.fillRect(-SIZE / 2, -SIZE / 2, SIZE, SIZE);
		});
		const crystal = (branches) => sprite((c) => {
			c.strokeStyle = "#e8f2ff"; c.lineWidth = 2.2; c.lineCap = "round";
			for (let i = 0; i < 6; i++) {
				c.rotate(TAU / 6);
				c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -21);
				for (const [at, length] of branches) for (const side of [-1, 1]) { c.moveTo(0, -at); c.lineTo(side * length * .8, -at - length * .6); }
				c.stroke();
			}
		});
		const crystals = [crystal([[8, 6], [14, 6]]), crystal([[11, 9]]), crystal([[6, 4], [11, 6], [16, 4]])];
		const flakes = Array.from({ length: count }, (_, i) => {
			const near = Math.pow(rnd(), 2), isCrystal = i % 6 === 0;		// near: 0 is far away, 1 is close
			return {
				image: isCrystal ? crystals[i % crystals.length] : dot,
				size: (isCrystal ? 14 + 14 * near : 5 + 11 * near) * U,
				alpha: isCrystal ? .75 : .4 + .5 * near,
				speed: (32 + 75 * near) * U, x: rnd() * W, y: rnd() * H,
				sway: between(8, 32) * U, v: between(.3, .9), p: rnd() * TAU, spin: isCrystal ? between(-.5, .5) : 0
			};
		});
		return { fps: 30, draw(c, t) {
			for (const f of flakes) {
				const room = H + 2 * f.size, y = (f.y + f.speed * t) % room - f.size, x = f.x + f.sway * Math.sin(t * f.v + f.p);
				c.globalAlpha = f.alpha;
				if (!f.spin) { c.drawImage(f.image, x - f.size / 2, y - f.size / 2, f.size, f.size); continue; }
				c.save(); c.translate(x, y); c.rotate(t * f.spin);
				c.drawImage(f.image, -f.size / 2, -f.size / 2, f.size, f.size);
				c.restore();
			}
			c.globalAlpha = 1;
		} };
	}

	return { snow: makeSnow }[name]();
}
