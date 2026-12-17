// The player, scroll, previews and the exporter all ask for a pose by time.
// The same functions run in Node sweeps and in the offline document.
export function createFigurePose({ times, figures, motions }) {
	const clamp = t => Math.min(1, Math.max(0, t));
	const mix = (a, b, t) => a + (b - a) * t;
	const phase = (t, start, end) => {
		const f = clamp((t - start) / (end - start));
		return f * f * (3 - 2 * f);
	};
	const begin = i => mix(times[i - 1], times[i], motions[i].start);
	function frame(time, reduced = false) {
		const i = Math.max(0, times.findLastIndex(start => start <= time));
		const figure = figures[i];
		const next = i + 1;
		if (reduced || !motions?.[next] || time <= begin(next)) return { figure };
		return { figure, next, progress: clamp((time - begin(next)) / (times[next] - begin(next))) };
	}

	// An adjacent click plays only the move, without the reading hold.
	// A reversal starts at the exact rendered pose. A distant jump lands
	// immediately instead of flashing every chapter along the way.
	function travel(time, target) {
		if (!Number.isInteger(target) || target < 0 || target >= times.length) return null;
		const next = target + Number(times[target] < time);
		if (!motions?.[next]) return null;
		const at = Math.min(time, times.at(-1));
		if (at < times[next - 1] || at > times[next]) return null;
		const from = Math.max(begin(next), at);
		const to = target === next ? times[next] : begin(next);
		return Math.abs(to - from) < .00001 ? null : { from, to };
	}

	function path(track, f) {
		const { a, b, via, bow, closed } = track;
		const lift = 4 * f * (1 - f);
		const level = via === 'level' ? lift * lift : 0;
		const y = (a.points[1] + b.points[1]) / 2;
		let d = '';
		for (let i = 0; i < a.points.length; i += 2) {
			const px = mix(a.points[i], b.points[i], f);
			const py = mix(mix(a.points[i + 1], b.points[i + 1], f), y, level) + bow * lift;
			d += (i ? 'L' : 'M') + px.toFixed(2) + ' ' + py.toFixed(2);
		}
		return d + (closed ? 'Z' : '');
	}
	return { frame, travel, path, phase };
}
