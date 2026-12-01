import { ajax, Type } from 'main.core';

const LIST_ACTION = 'stafftrack.Office.list';
const GET_ACTION = 'stafftrack.Office.get';
const SEARCH_EMPLOYEES_ACTION = 'stafftrack.Office.searchEmployees';
const LIST_EMPLOYEES_ACTION = 'stafftrack.Office.listEmployees';
const DELETE_ACTION = 'stafftrack.Office.delete';
const REQUEST_ACCESS_ACTION = 'stafftrack.Office.requestAccess';
const OFFICE_NOT_FOUND_CODE = 'OFFICE_NOT_FOUND';
const NETWORK_ERROR_CODE = 'NETWORK_ERROR';
const ACCESS_REQUEST_OFFICE_NOT_FOUND_CODE = 'STAFFTRACK_OFFICE_NOT_FOUND';

// Refusals that only mean the card on screen is out of date, not that the request went wrong
const ACCESS_REQUEST_STALE_CODES = [
	'STAFFTRACK_OFFICE_ACCESS_REQUEST_PENDING',
	'STAFFTRACK_OFFICE_ACCESS_ALREADY_AVAILABLE',
];

export type OfficePresence = 'present' | 'absent' | 'unknown';

export type OfficeAccessRequestStatus = 'none' | 'pending' | 'rejected';

const OFFICE_PRESENCES: ReadonlySet<unknown> = new Set<OfficePresence>(['present', 'absent', 'unknown']);

export type OfficeAddress = {
	value: string,
	latitude: number,
	longitude: number,
};

export type OfficeWorkingHours = {
	from: string,
	to: string,
};

export type OfficePhoto = {
	id: number,
	url: string,
	previewUrl: string,
};

export type OfficeEmployee = {
	id: number,
	name: string,
	avatar: string | null,
	workPosition: string | null,
	presence: OfficePresence,
};

export type Office = {
	id: number,
	title: string,
	address: OfficeAddress,
	geoZoneRadius: number,
	workingHours: OfficeWorkingHours | null,
	photos: OfficePhoto[],
	assignedCount: number,
	isEmployeeListAvailable: boolean,
	employees: OfficeEmployee[],
	canEdit: boolean,
	canDelete: boolean,
	version: string,
	accessRequestStatus?: OfficeAccessRequestStatus | null,
};

export type OfficeEmployeesPage = {
	employees: OfficeEmployee[],
	nextAfterUserId: number,
	hasMore: boolean,
};

export type OfficeReadOutcome =
	| { kind: 'loaded', office: Office }
	| { kind: 'notFound' }
	| { kind: 'failed' }
;

export type AccessRequestOutcome =
	| { kind: 'sent', office: Office }
	| { kind: 'stale' }
	| { kind: 'notFound' }
	| { kind: 'failed' }
;

export type OfficeDeleteResult =
	| { kind: 'deleted', movedCount: number, targetOfficeId: number | null }
	| { kind: 'notFound' }
	| { kind: 'targetNotFound' }
	| { kind: 'invalidTarget' }
	| { kind: 'accessDenied' }
	| { kind: 'refused' }
	| { kind: 'unknown' }
;

const DELETE_REFUSALS: ReadonlyMap<string, OfficeDeleteResult> = new Map([
	['STAFFTRACK_OFFICE_NOT_FOUND', { kind: 'notFound' }],
	['STAFFTRACK_OFFICE_TRANSFER_TARGET_NOT_FOUND', { kind: 'targetNotFound' }],
	['STAFFTRACK_OFFICE_INVALID_TRANSFER_TARGET', { kind: 'invalidTarget' }],
	['STAFFTRACK_OFFICE_ACCESS_DENIED', { kind: 'accessDenied' }],
]);

type ActionFailure = {
	errors?: { code?: string }[],
};

type DeleteAnswer = {
	movedCount?: unknown,
	targetOfficeId?: unknown,
};

export type SearchEmployee = {
	id: number,
	name: string,
	avatar: string | null,
	workPosition: string | null,
	presence: OfficePresence | null,
};

export type EmployeeSearchMatch = {
	employee: SearchEmployee,
	office: { id: number, title: string } | null,
};

export type EmployeeSearchResult = {
	employees: EmployeeSearchMatch[],
	hasDismissed: boolean,
};

export class OfficeApi
{
	#listRequest: Promise<Office[] | null> | null = null;

	getList(): Promise<Office[] | null>
	{
		this.#listRequest ??= this.#requestList().then((offices) => {
			if (offices === null)
			{
				this.#listRequest = null;
			}

			return offices;
		});

		return this.#listRequest;
	}

	rememberOffice(office: Office): void
	{
		this.#patchList((offices) => {
			if (offices.some((item) => item.id === office.id))
			{
				return offices.map((item) => (item.id === office.id ? office : item));
			}

			return [...offices, office];
		});
	}

	forgetOffice(officeId: number): void
	{
		this.#patchList((offices) => offices.filter((item) => item.id !== officeId));
	}

	async getOffice(officeId: number): Promise<OfficeReadOutcome>
	{
		try
		{
			const response = await ajax.runAction(GET_ACTION, { data: { officeId } });
			const office = response?.data?.office;

			return this.#isOffice(office) ? { kind: 'loaded', office } : { kind: 'failed' };
		}
		catch (failure)
		{
			return this.#hasErrorCode(failure, [OFFICE_NOT_FOUND_CODE]) ? { kind: 'notFound' } : { kind: 'failed' };
		}
	}

	async requestAccess(officeId: number): Promise<AccessRequestOutcome>
	{
		try
		{
			const response = await ajax.runAction(REQUEST_ACCESS_ACTION, { data: { officeId } });
			const office = response?.data?.office;
			if (!this.#isOffice(office))
			{
				return { kind: 'failed' };
			}

			this.rememberOffice(office);

			return { kind: 'sent', office };
		}
		catch (failure)
		{
			if (this.#hasErrorCode(failure, ACCESS_REQUEST_STALE_CODES))
			{
				return { kind: 'stale' };
			}

			return this.#hasErrorCode(failure, [ACCESS_REQUEST_OFFICE_NOT_FOUND_CODE])
				? { kind: 'notFound' }
				: { kind: 'failed' }
			;
		}
	}

	async getById(officeId: number): Promise<Office | null>
	{
		const outcome = await this.getOffice(officeId);

		return outcome.kind === 'loaded' ? outcome.office : null;
	}

	async searchEmployees(query: string): Promise<EmployeeSearchResult | null>
	{
		try
		{
			const response = await ajax.runAction(SEARCH_EMPLOYEES_ACTION, { data: { query } });
			const employees = response?.data?.employees;
			if (!Array.isArray(employees))
			{
				return null;
			}

			return {
				employees: employees
					.filter((match) => Number.isFinite(match?.employee?.id))
					.map((match) => this.#normalizeSearchMatch(match)),
				hasDismissed: response.data.hasDismissed === true,
			};
		}
		catch
		{
			return null;
		}
	}

	async listEmployees(officeId: number, afterUserId: number): Promise<OfficeEmployeesPage | null>
	{
		try
		{
			const response = await ajax.runAction(LIST_EMPLOYEES_ACTION, { data: { officeId, afterUserId } });
			const employees = response?.data?.employees;
			if (!Array.isArray(employees))
			{
				return null;
			}

			const nextAfterUserId = Number(response.data.nextAfterUserId);

			return {
				employees: employees.filter((employee) => this.#isOfficeId(employee?.id)),
				nextAfterUserId: Number.isInteger(nextAfterUserId) ? nextAfterUserId : afterUserId,
				hasMore: response.data.hasMore === true,
			};
		}
		catch
		{
			return null;
		}
	}

	async deleteOffice(officeId: number, targetOfficeId: number = 0): Promise<OfficeDeleteResult>
	{
		const data = targetOfficeId > 0 ? { id: officeId, targetOfficeId } : { id: officeId };

		try
		{
			const response = await ajax.runAction(DELETE_ACTION, { data });

			return this.#readDeletion(response?.data);
		}
		catch (failure)
		{
			return this.#readDeleteRefusal(failure);
		}
	}

	async #requestList(): Promise<Office[] | null>
	{
		try
		{
			const response = await ajax.runAction(LIST_ACTION, { data: {} });
			const offices = response?.data?.offices;

			return Array.isArray(offices) ? offices.filter((office) => this.#isOffice(office)) : null;
		}
		catch
		{
			return null;
		}
	}

	// A list asked for earlier, even one still on its way, would otherwise miss the offices changed since
	#patchList(patch: (offices: Office[]) => Office[]): void
	{
		this.#listRequest = this.#listRequest?.then((offices) => (offices === null ? null : patch(offices))) ?? null;
	}

	#hasErrorCode(failure: unknown, codes: ReadonlyArray<unknown>): boolean
	{
		const errors = (failure as ActionFailure | null)?.errors;

		return Type.isArray(errors) && errors.some((error) => codes.includes(error?.code));
	}

	#readDeletion(answer: DeleteAnswer | null | undefined): OfficeDeleteResult
	{
		const movedCount = answer?.movedCount;
		const targetOfficeId = answer?.targetOfficeId;

		if (!Number.isInteger(movedCount) || !(targetOfficeId === null || this.#isOfficeId(targetOfficeId)))
		{
			return { kind: 'unknown' };
		}

		return {
			kind: 'deleted',
			movedCount: movedCount as number,
			targetOfficeId: targetOfficeId as number | null,
		};
	}

	#isOfficeId(value: unknown): value is number
	{
		return Number.isInteger(value) && (value as number) > 0;
	}

	// Without a code of the server the office may be gone as well as kept: the caller reads it again
	#readDeleteRefusal(failure: unknown): OfficeDeleteResult
	{
		const errors = (failure as ActionFailure | null)?.errors;

		if (!Type.isArrayFilled(errors) || errors.some((error) => error?.code === NETWORK_ERROR_CODE))
		{
			return { kind: 'unknown' };
		}

		const refusal = errors.map((error) => DELETE_REFUSALS.get(error?.code ?? '')).find(Boolean);

		return refusal ?? { kind: 'refused' };
	}

	#normalizeSearchMatch(match: EmployeeSearchMatch): EmployeeSearchMatch
	{
		const { employee, office } = match;

		return {
			employee: {
				...employee,
				presence: OFFICE_PRESENCES.has(employee.presence) ? employee.presence : null,
			},
			office: office ?? null,
		};
	}

	#isOffice(office: unknown): office is Office
	{
		return Boolean(office) && Number.isFinite((office as Office).id);
	}
}

export const officeApi = new OfficeApi();
