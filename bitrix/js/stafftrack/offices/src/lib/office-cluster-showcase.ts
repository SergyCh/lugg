import 'main.polyfill.intersectionobserver';

import { ClusterCycle, isMotionReduced } from './office-cluster-cycle';

export {
	OFFICE_SHOWCASE_HOLD_MS,
	OFFICE_SHOWCASE_TURN_MS,
	OFFICE_SHOWCASE_RETURN_MS,
	OFFICE_SHOWCASE_REST_MS,
} from './office-cluster-cycle';

const SHOWCASE_SELECTOR = '.stafftrack-offices-cluster .map-cluster-icon--showcase';
const SLOT_SELECTOR = '.map-cluster-avatar';
const STOWED_SELECTOR = '.map-cluster-stowed';

export const OFFICE_SHOWCASE_STAGGER_MS = 700;
export const OFFICE_SHOWCASE_STAGGER_SLOTS = 5;
export const OFFICE_SHOWCASE_MAX_RUNNING = 3;

export class OfficeClusterShowcase
{
	#container: HTMLElement | null = null;
	#mutationObserver: MutationObserver | null = null;
	#intersectionObserver: IntersectionObserver | null = null;
	#cycles: Map<HTMLElement, ClusterCycle> = new Map();
	#scanQueued: boolean = false;
	#foundCount: number = 0;

	observe(container: HTMLElement): void
	{
		if (this.#container !== null)
		{
			return;
		}

		this.#container = container;
		this.#mutationObserver = new MutationObserver(this.#queueScan);
		this.#mutationObserver.observe(container, { childList: true, subtree: true });
		this.#intersectionObserver = new IntersectionObserver(this.#handleIntersection, { root: container });
		this.#scan();
	}

	dispose(): void
	{
		this.#mutationObserver?.disconnect();
		this.#mutationObserver = null;
		this.#intersectionObserver?.disconnect();
		this.#intersectionObserver = null;
		this.#cycles.forEach((cycle) => cycle.stop());
		this.#cycles.clear();
		this.#container = null;
		this.#scanQueued = false;
	}

	#queueScan = (): void => {
		if (this.#scanQueued)
		{
			return;
		}

		this.#scanQueued = true;
		queueMicrotask(() => {
			if (!this.#scanQueued)
			{
				return;
			}

			this.#scanQueued = false;
			this.#scan();
		});
	};

	#scan(): void
	{
		if (this.#container === null)
		{
			return;
		}

		this.#cycles.forEach((cycle) => {
			if (!cycle.icon.isConnected)
			{
				this.#release(cycle);
			}
		});

		this.#container.querySelectorAll<HTMLElement>(SHOWCASE_SELECTOR).forEach((icon) => {
			if (!this.#cycles.has(icon))
			{
				this.#track(icon);
			}
		});

		this.#startWaiting();
	}

	#track(icon: HTMLElement): void
	{
		const members = [
			...icon.querySelectorAll<HTMLElement>(SLOT_SELECTOR),
			...icon.querySelectorAll<HTMLElement>(STOWED_SELECTOR),
		];

		if (members.length < 2 || this.#intersectionObserver === null)
		{
			return;
		}

		const startDelay = (this.#foundCount % OFFICE_SHOWCASE_STAGGER_SLOTS) * OFFICE_SHOWCASE_STAGGER_MS;

		this.#foundCount++;
		this.#cycles.set(icon, new ClusterCycle(icon, members, startDelay, this.#handleHalt));
		this.#intersectionObserver.observe(icon);
	}

	#release(cycle: ClusterCycle): void
	{
		cycle.stop();
		this.#intersectionObserver?.unobserve(cycle.icon);
		this.#cycles.delete(cycle.icon);
	}

	#handleHalt = (cycle: ClusterCycle): void => {
		if (!cycle.icon.isConnected)
		{
			this.#release(cycle);
		}

		this.#startWaiting();
	};

	#handleIntersection = (records: IntersectionObserverEntry[]): void => {
		records.forEach((record) => {
			const cycle = this.#cycles.get(record.target as HTMLElement);
			if (!cycle)
			{
				return;
			}

			cycle.visible = record.isIntersecting;
			if (!cycle.visible)
			{
				cycle.stop();
			}
		});

		this.#startWaiting();
	};

	#startWaiting(): void
	{
		if (this.#container === null || isMotionReduced())
		{
			return;
		}

		let running = [...this.#cycles.values()].filter((cycle) => cycle.running).length;

		this.#cycles.forEach((cycle) => {
			if (running >= OFFICE_SHOWCASE_MAX_RUNNING || cycle.running || !cycle.visible || !cycle.icon.isConnected)
			{
				return;
			}

			running++;
			cycle.start();
		});
	}
}
