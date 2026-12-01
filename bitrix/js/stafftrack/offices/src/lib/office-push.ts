import 'pull.client';

const MODULE_ID = 'stafftrack';
const OFFICE_COMMANDS: string[] = ['office_add', 'office_update', 'office_access_update'];
const OFFICE_DELETE_COMMAND = 'office_delete';

export type OfficePullSubscription = {
	moduleId: string,
	command: string,
	callback: (params: unknown) => void,
};

export type OfficePullClient = {
	subscribe: (subscription: OfficePullSubscription) => () => void,
};

export type OfficePushOptions = {
	onOfficeChanged: (officeId: number) => void,
	onOfficeDeleted?: (officeId: number) => void,
	client?: OfficePullClient | null,
};

type PullHost = { PULL?: OfficePullClient };

const pageClient = (): OfficePullClient | null => (globalThis.BX as PullHost)?.PULL ?? null;

function officeIdOf(params: unknown): number | null
{
	const officeId = Number((params as { officeId?: unknown } | null)?.officeId);

	return Number.isInteger(officeId) && officeId > 0 ? officeId : null;
}

export class OfficePush
{
	#onOfficeChanged: (officeId: number) => void;
	#onOfficeDeleted: ((officeId: number) => void) | null;
	#unsubscribes: Array<() => void> = [];

	constructor(options: OfficePushOptions)
	{
		this.#onOfficeChanged = options.onOfficeChanged;
		this.#onOfficeDeleted = options.onOfficeDeleted ?? null;

		const client = options.client === undefined ? pageClient() : options.client;

		if (client === null)
		{
			return;
		}

		this.#unsubscribes = OFFICE_COMMANDS.map((command) => client.subscribe({
			moduleId: MODULE_ID,
			command,
			callback: this.#handlePush,
		}));

		if (this.#onOfficeDeleted !== null)
		{
			this.#unsubscribes.push(client.subscribe({
				moduleId: MODULE_ID,
				command: OFFICE_DELETE_COMMAND,
				callback: this.#handleDeletePush,
			}));
		}
	}

	destroy(): void
	{
		this.#unsubscribes.forEach((unsubscribe) => unsubscribe());
		this.#unsubscribes = [];
	}

	#handlePush = (params: unknown): void => {
		const officeId = officeIdOf(params);

		if (officeId !== null)
		{
			this.#onOfficeChanged(officeId);
		}
	};

	#handleDeletePush = (params: unknown): void => {
		const officeId = officeIdOf(params);

		if (officeId !== null)
		{
			this.#onOfficeDeleted?.(officeId);
		}
	};
}
