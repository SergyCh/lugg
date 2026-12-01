import { Type } from 'main.core';
import 'pull.client';
import { type AddressByCheckInId } from 'stafftrack.route-view';

const MODULE_ID = 'stafftrack';

const CHECK_IN_ADD = 'check_in_add';
const CHECK_IN_BATCH_ADD = 'check_in_batch_add';
const CHECK_IN_ADDRESS_RESOLVED = 'check_in_address_resolved';

export const ROUTE_DAY_CHANGE_DELAY_MS = 1000;
export const ROUTE_ADDRESS_BATCH_MS = 300;
export const ROUTE_WATCH_EXTEND_MS = 60000;

export type RoutePullUnsubscribe = () => void;

export type RoutePullClient = {
	subscribe: (subscription: {
		moduleId: string,
		command: string,
		callback: (params: unknown) => void,
	}) => RoutePullUnsubscribe,
	extendWatch: (tag: string) => void,
};

type PullHost = { PULL?: RoutePullClient };

const pageClient = (): RoutePullClient | null => (globalThis.BX as PullHost)?.PULL ?? null;

export type RoutePullOptions = {
	employeeId: number,
	pullTag: string,
	onDayChanged: () => void,
	onAddresses: (addresses: AddressByCheckInId) => void,
	client?: RoutePullClient | null,
};

const asRecord = (value: unknown): Record<string, unknown> => (
	Type.isPlainObject(value) ? value as Record<string, unknown> : {}
);

function userIdOfCheckIn(checkIn: unknown): number
{
	return Number(asRecord(checkIn).userId);
}

function checkInUserIds(params: unknown): number[]
{
	const push = asRecord(params);
	const batch = Array.isArray(push.checkIns) ? push.checkIns : [];
	const ids = batch.map((checkIn) => userIdOfCheckIn(checkIn));

	ids.push(userIdOfCheckIn(push.checkIn), Number(push.userId), Number(asRecord(push.user).id));

	return ids.filter((id) => Number.isInteger(id) && id > 0);
}

function resolvedAddresses(params: unknown): AddressByCheckInId | null
{
	if (!Type.isPlainObject(params))
	{
		return null;
	}

	const addresses: AddressByCheckInId = {};
	let resolved = false;

	Object.entries(params as Record<string, unknown>).forEach(([checkInId, address]) => {
		if (Type.isStringFilled(address))
		{
			addresses[checkInId] = address as string;
			resolved = true;
		}
	});

	return resolved ? addresses : null;
}

export class RoutePull
{
	#employeeId: number;
	#pullTag: string;
	#onDayChanged: () => void;
	#onAddresses: (addresses: AddressByCheckInId) => void;
	#client: RoutePullClient | null;
	#unsubscribes: RoutePullUnsubscribe[] = [];
	#dayChangeTimer: number | null = null;
	#addressTimer: number | null = null;
	#addressBatch: AddressByCheckInId = {};
	#watchTimer: number | null = null;

	constructor(options: RoutePullOptions)
	{
		this.#employeeId = options.employeeId;
		this.#pullTag = options.pullTag;
		this.#onDayChanged = options.onDayChanged;
		this.#onAddresses = options.onAddresses;
		this.#client = options.client === undefined ? pageClient() : options.client;

		this.#listen();
		this.#extendWatch();
	}

	destroy(): void
	{
		this.#unsubscribes.forEach((unsubscribe) => unsubscribe());
		this.#unsubscribes = [];

		if (this.#dayChangeTimer !== null)
		{
			clearTimeout(this.#dayChangeTimer);
			this.#dayChangeTimer = null;
		}

		if (this.#addressTimer !== null)
		{
			clearTimeout(this.#addressTimer);
			this.#addressTimer = null;
			this.#addressBatch = {};
		}

		if (this.#watchTimer !== null)
		{
			clearInterval(this.#watchTimer);
			this.#watchTimer = null;
		}
	}

	#listen(): void
	{
		const client = this.#client;

		if (client === null)
		{
			return;
		}

		[CHECK_IN_ADD, CHECK_IN_BATCH_ADD].forEach((command) => {
			this.#unsubscribes.push(client.subscribe({
				moduleId: MODULE_ID,
				command,
				callback: this.#handleCheckIn,
			}));
		});

		this.#unsubscribes.push(client.subscribe({
			moduleId: MODULE_ID,
			command: CHECK_IN_ADDRESS_RESOLVED,
			callback: this.#handleAddresses,
		}));
	}

	#extendWatch(): void
	{
		if (this.#client === null || !Type.isStringFilled(this.#pullTag))
		{
			return;
		}

		this.#client.extendWatch(this.#pullTag);
		this.#watchTimer = setInterval(() => this.#client?.extendWatch(this.#pullTag), ROUTE_WATCH_EXTEND_MS);
	}

	#handleCheckIn = (params: unknown): void => {
		if (!checkInUserIds(params).includes(this.#employeeId))
		{
			return;
		}

		if (this.#dayChangeTimer !== null)
		{
			clearTimeout(this.#dayChangeTimer);
		}

		this.#dayChangeTimer = setTimeout(() => {
			this.#dayChangeTimer = null;
			this.#onDayChanged();
		}, ROUTE_DAY_CHANGE_DELAY_MS);
	};

	#handleAddresses = (params: unknown): void => {
		const addresses = resolvedAddresses(params);

		if (addresses === null)
		{
			return;
		}

		Object.assign(this.#addressBatch, addresses);

		if (this.#addressTimer !== null)
		{
			return;
		}

		this.#addressTimer = setTimeout(() => {
			const batch = this.#addressBatch;

			this.#addressTimer = null;
			this.#addressBatch = {};
			this.#onAddresses(batch);
		}, ROUTE_ADDRESS_BATCH_MS);
	};
}
