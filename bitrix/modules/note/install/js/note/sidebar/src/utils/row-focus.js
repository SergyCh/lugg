import { Event } from 'main.core';

// A row moved from the keyboard is rebuilt where it landed - and not once: the request, the local
// patch and the reload of the two branches each throw the element away and draw it anew. Every time
// the focus falls to the body, and the focus monitor of the platform puts it back where it was
// before the move, which is not where the row is now. So the row is taken back for as long as it is
// still being rebuilt, and the first thing the reader does themselves ends that.
const HOLD_MS = 2500;

export function restoreRowFocus(selector: string): void
{
	const deadline = performance.now() + HOLD_MS;
	let stopped = false;

	const stop = () => {
		stopped = true;
		Event.unbind(document, 'keydown', stop, true);
		Event.unbind(document, 'pointerdown', stop, true);
	};

	Event.bind(document, 'keydown', stop, true);
	Event.bind(document, 'pointerdown', stop, true);

	const seek = () => {
		if (stopped)
		{
			return;
		}

		const link = document.querySelector(selector);
		if (link && document.activeElement !== link)
		{
			link.focus();
		}

		if (performance.now() >= deadline)
		{
			stop();

			return;
		}

		requestAnimationFrame(seek);
	};

	seek();
}
