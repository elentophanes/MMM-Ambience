/* global TAU, newCanvas */
/* Draws the visitors: something small that crosses the background now and then, behind the text.

   createVisitor(name, W, H, { display }) returns { canvas, fps, draw(age) }. The canvas is only as big as the visitor, and
   it is moved over the screen, which costs much less than painting the whole background again.
   draw(age) moves it to where it is after so many seconds, and returns false when it has left the screen.
   Uses TAU and newCanvas() from borders-draw.js. */

function createVisitor(name, W, H, { display = "mirror", toLeft = Math.random() < .5, height = Math.random() } = {}) {
	const isMirror = display === "mirror", U = Math.min(W, H) / 1080;		// U: sizes grow with the screen

	function makeSleigh() {
		const w = 520, h = 170, DEER = 4;		// in units of U
		const canvas = newCanvas(Math.ceil(w * U), Math.ceil(h * U)), c = canvas.getContext("2d");
		Object.assign(canvas.style, { width: `${w * U}px`, height: `${h * U}px`, willChange: "transform" });
		c.scale(U, U);
		// On a mirror only the lit edges, on a screen soft colours of the night
		const colours = isMirror
			? { deer: "#15100c", edge: "rgba(200,215,240,.75)", antler: "#b9a68c", sleigh: "#3a0d10", trim: "#d9ae5c", suit: "#5c1418", sack: "#2b1f14" }
			: { deer: "#5b4133", edge: "rgba(200,220,250,.5)", antler: "#c4ab8a", sleigh: "#8e2329", trim: "#e2b45f", suit: "#b3262c", sack: "#6b4c30" };
		const speed = 62 * U, length = w * U;
		// In the free sky above the mountains, or on a mirror just above the hills
		const y = H * (isMirror ? .775 : .37 + .13 * height) - h * U / 2;
		const line = (width, colour, ...points) => {
			c.strokeStyle = colour; c.lineWidth = width;
			c.beginPath();
			for (const [px, py] of points) c.lineTo(px, py);
			c.stroke();
		};

		function deer(x, y0, phase, isFirst) {
			c.save(); c.translate(x, y0 + 3 * Math.sin(phase)); c.rotate(-.07 + .05 * Math.sin(phase + 1));
			// Two pairs of legs that stretch and fold, the far ones a little later
			for (const [offset, shade] of [[.7, .55], [0, 1]]) {
				c.globalAlpha = shade;
				for (const [hip, direction] of [[-13, -1], [12, 1]]) {
					const swing = Math.sin(phase + offset + (direction > 0 ? 0 : 2.4));
					const kneeX = hip + direction * 3 + swing * 8, kneeY = 14;
					line(3, colours.deer, [hip, 4], [kneeX, kneeY], [kneeX - 4 + swing * 7, kneeY + 11 - Math.abs(swing) * 2]);
				}
			}
			c.globalAlpha = 1;
			c.fillStyle = colours.deer;
			c.beginPath();		// body, neck and head in one line
			c.moveTo(-19, -1); c.quadraticCurveTo(-18, -9, -6, -8); c.quadraticCurveTo(8, -8, 13, -12);
			c.lineTo(19, -25); c.quadraticCurveTo(21, -30, 26, -28); c.lineTo(35, -22); c.quadraticCurveTo(36, -18, 31, -18);
			c.lineTo(26, -18); c.quadraticCurveTo(22, -6, 18, 3); c.quadraticCurveTo(12, 9, 0, 6); c.quadraticCurveTo(-10, 5, -15, 8);
			c.quadraticCurveTo(-20, 7, -19, -1); c.fill();
			c.strokeStyle = colours.edge; c.lineWidth = 1.2;		// light on the back
			c.beginPath(); c.moveTo(-19, -3); c.quadraticCurveTo(-17, -9, -6, -8); c.quadraticCurveTo(8, -8, 13, -12); c.lineTo(19, -25); c.quadraticCurveTo(21, -30, 26, -28); c.stroke();
			line(3, colours.antler, [-19, -4], [-23, -8]);		// tail
			line(2, colours.deer, [20, -28], [15, -31]);		// ear
			for (const [dx, width] of [[0, 1.7], [4, 1.3]]) {		// antlers
				c.strokeStyle = colours.antler; c.lineWidth = width;
				c.beginPath(); c.moveTo(22 + dx, -29); c.quadraticCurveTo(14 + dx, -36, 17 + dx, -47);
				c.moveTo(18 + dx, -36); c.lineTo(10 + dx, -40); c.moveTo(17 + dx, -41); c.lineTo(23 + dx, -46); c.stroke();
			}
			line(2.2, colours.trim, [14, -12], [19, 2]);		// harness
			if (isFirst) {		// the red nose
				const g = c.createRadialGradient(35, -20, 0, 35, -20, 15);
				g.addColorStop(0, "rgba(255,70,50,.75)"); g.addColorStop(1, "rgba(255,70,50,0)");
				c.fillStyle = g; c.fillRect(20, -35, 30, 30);
				c.fillStyle = "#ff5a45"; c.beginPath(); c.arc(35, -20, 2.8, 0, TAU); c.fill();
			}
			c.restore();
		}

		function sleigh(x, y0) {
			c.save(); c.translate(x, y0);
			c.fillStyle = colours.sack;		// the sack with presents
			c.beginPath(); c.moveTo(-36, -8); c.quadraticCurveTo(-46, -38, -24, -40); c.quadraticCurveTo(-2, -40, -6, -8); c.fill();
			c.fillStyle = "#7fae7a"; c.fillRect(-34, -48, 11, 11); c.fillStyle = colours.trim; c.fillRect(-30, -48, 2.5, 11);
			c.fillStyle = "#6f9fd0"; c.fillRect(-20, -45, 9, 8);
			c.fillStyle = colours.suit;		// Santa
			c.beginPath(); c.moveTo(-6, -4); c.quadraticCurveTo(-8, -34, 6, -36); c.quadraticCurveTo(20, -34, 19, -4); c.fill();
			line(6, colours.suit, [9, -27], [20, -20], [30, -23]);
			c.fillStyle = "#e9edf5"; c.beginPath(); c.arc(31, -23, 3.4, 0, TAU); c.fill();
			c.fillStyle = "#e8b999"; c.beginPath(); c.arc(9, -41, 7, 0, TAU); c.fill();
			c.fillStyle = "#e9edf5"; c.beginPath(); c.ellipse(12, -35, 7.5, 7, .3, 0, TAU); c.fill();		// beard
			c.fillStyle = "#e8b999"; c.beginPath(); c.arc(12, -41, 4, 0, TAU); c.fill();
			c.fillStyle = colours.suit; c.beginPath(); c.moveTo(1, -44); c.quadraticCurveTo(4, -58, -9, -56); c.quadraticCurveTo(10, -66, 17, -46); c.fill();
			line(4, "#e9edf5", [1, -44], [17, -46]);
			c.fillStyle = "#e9edf5"; c.beginPath(); c.arc(-9, -55, 3.4, 0, TAU); c.fill();
			c.fillStyle = colours.sleigh;		// the sleigh itself
			c.beginPath(); c.moveTo(-46, -24); c.quadraticCurveTo(-36, -22, -34, -12); c.quadraticCurveTo(0, -4, 28, -12); c.quadraticCurveTo(38, -16, 40, -28);
			c.quadraticCurveTo(50, -26, 47, -12); c.quadraticCurveTo(42, 8, 20, 9); c.lineTo(-26, 9); c.quadraticCurveTo(-44, 6, -46, -24); c.fill();
			c.strokeStyle = colours.trim; c.lineWidth = 2;
			c.beginPath(); c.moveTo(-46, -24); c.quadraticCurveTo(-36, -22, -34, -12); c.quadraticCurveTo(0, -4, 28, -12); c.quadraticCurveTo(38, -16, 40, -28); c.stroke();
			line(2.4, colours.trim, [-22, 9], [-24, 18]); line(2.4, colours.trim, [18, 9], [20, 18]);
			c.lineWidth = 3; c.beginPath(); c.moveTo(-44, 18); c.lineTo(38, 18); c.quadraticCurveTo(56, 17, 54, 4); c.stroke();		// runners
			c.restore();
		}

		return { canvas, fps: 30, draw(age) {
			const x = -length + age * speed;
			if (x > W + 10 * U) return false;
			const progress = age * speed / (W + length);
			// A slow arc over the sky, with the nose up at first and down at the end
			const top = y - H * .035 * Math.sin(progress * Math.PI) + 5 * U * Math.sin(age * 1.3);
			const tilt = -.09 * Math.cos(progress * Math.PI);
			canvas.style.transform = toLeft
				? `translate(${W - x - length}px, ${top}px) rotate(${-tilt}rad) scaleX(-1)`
				: `translate(${x}px, ${top}px) rotate(${tilt}rad)`;

			c.clearRect(0, 0, w, h);
			c.lineCap = c.lineJoin = "round";
			for (let i = 0; i < 26; i++) {		// the glitter it leaves behind
				const life = (age * .45 + i * .618) % 1;
				c.globalAlpha = (1 - life) * (.35 + .65 * Math.abs(Math.sin(age * 5 + i * 2)));
				c.fillStyle = i % 3 ? "#ffe2a3" : "#dfeaff";
				c.beginPath(); c.arc(132 - life * 125, 112 + 11 * Math.sin(i * 5.1) + life * 16, 1 + 1.1 * (1 - life), 0, TAU); c.fill();
			}
			c.globalAlpha = 1;
			const back = 100 + 2 * Math.sin(age * 2);
			const spots = Array.from({ length: DEER }, (_, i) => [262 + i * 62, 88 - i * 3 + 2 * Math.sin(age * 2 - i * .8)]);
			line(1.5, colours.trim, [221, back - 13], ...spots.map(([px, py]) => [px + 17, py - 4]));		// the trace
			line(1.2, colours.trim, [201, back - 23], [spots[0][0] + 20, spots[0][1] - 16]);		// the reins
			sleigh(170, back);
			for (const [i, [px, py]] of spots.entries()) deer(px, py, age * 8 - i * 1.1, i === DEER - 1);
			return true;
		} };
	}

	return { sleigh: makeSleigh }[name]();
}

// Used by another file on the page. This line is for tools that load the file with require()
if (typeof module !== "undefined") module.exports = createVisitor;
