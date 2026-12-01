/**
 * @module stafftrack/layout/check-in-v3/office-detail/src/api
 */
jn.define('stafftrack/layout/check-in-v3/office-detail/src/api', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');

	const OFFICE_PRESENCES = new Set(['present', 'absent', 'unknown']);

	// `get` answers with the legacy code, the actions added since with the code of the domain
	const OFFICE_NOT_FOUND_CODES = new Set(['OFFICE_NOT_FOUND', 'STAFFTRACK_OFFICE_NOT_FOUND']);

	// the card was read before the request was decided on or before the access was granted
	const ACCESS_REQUEST_STALE_CODES = new Set([
		'STAFFTRACK_OFFICE_ACCESS_REQUEST_PENDING',
		'STAFFTRACK_OFFICE_ACCESS_ALREADY_AVAILABLE',
	]);

	const NETWORK_ERROR = 'NETWORK_ERROR';

	const LoadOfficeOutcomeKind = {
		loaded: 'loaded',
		notFound: 'notFound',
		error: 'error',
	};

	const RequestAccessOutcomeKind = {
		sent: 'sent',
		stale: 'stale',
		notFound: 'notFound',
		error: 'error',
	};

	/**
	 * @param {?OfficeActionResponse} response
	 * @return {string[]}
	 */
	const readErrorCodes = (response) => {
		const errors = Array.isArray(response?.errors) ? response.errors : [];

		return errors.map((error) => error?.code);
	};

	const DeleteOfficeOutcomeKind = {
		deleted: 'deleted',
		notFound: 'notFound',
		targetNotFound: 'targetNotFound',
		invalidTarget: 'invalidTarget',
		accessDenied: 'accessDenied',
		refused: 'refused',
		unknown: 'unknown',
	};

	const DELETE_REFUSAL_KINDS = new Map([
		['STAFFTRACK_OFFICE_NOT_FOUND', DeleteOfficeOutcomeKind.notFound],
		['STAFFTRACK_OFFICE_TRANSFER_TARGET_NOT_FOUND', DeleteOfficeOutcomeKind.targetNotFound],
		['STAFFTRACK_OFFICE_INVALID_TRANSFER_TARGET', DeleteOfficeOutcomeKind.invalidTarget],
		['STAFFTRACK_OFFICE_ACCESS_DENIED', DeleteOfficeOutcomeKind.accessDenied],
	]);

	/**
	 * @param {?OfficeActionResponse} response
	 * @return {LoadOfficeOutcome}
	 */
	const readLoadOfficeOutcome = (response) => {
		if (response?.status === 'success' && response.data?.office)
		{
			return {
				kind: LoadOfficeOutcomeKind.loaded,
				office: response.data.office,
			};
		}

		if (readErrorCodes(response).some((code) => OFFICE_NOT_FOUND_CODES.has(code)))
		{
			return { kind: LoadOfficeOutcomeKind.notFound };
		}

		return { kind: LoadOfficeOutcomeKind.error };
	};

	/**
	 * @param {?OfficeActionResponse} response
	 * @return {RequestAccessOutcome}
	 */
	const readRequestAccessOutcome = (response) => {
		if (response?.status === 'success' && response.data?.office)
		{
			return {
				kind: RequestAccessOutcomeKind.sent,
				office: response.data.office,
			};
		}

		const codes = readErrorCodes(response);

		if (codes.some((code) => ACCESS_REQUEST_STALE_CODES.has(code)))
		{
			return { kind: RequestAccessOutcomeKind.stale };
		}

		if (codes.some((code) => OFFICE_NOT_FOUND_CODES.has(code)))
		{
			return { kind: RequestAccessOutcomeKind.notFound };
		}

		return { kind: RequestAccessOutcomeKind.error };
	};

	/**
	 * @param {number} officeId
	 * @return {Promise<LoadOfficeOutcome>}
	 */
	function loadOffice(officeId)
	{
		return new Promise((resolve) => {
			void new RunActionExecutor('stafftrack.Office.get', { officeId })
				.setHandler((response) => resolve(readLoadOfficeOutcome(response)))
				.call()
				.catch(() => resolve({ kind: LoadOfficeOutcomeKind.error }))
			;
		});
	}

	/**
	 * @param {number} officeId
	 * @param {number} afterUserId
	 * @return {Promise<?{ employees: object[], nextAfterUserId: number, hasMore: boolean }>}
	 */
	function loadOfficeEmployees(officeId, afterUserId)
	{
		return new Promise((resolve) => {
			void new RunActionExecutor('stafftrack.Office.listEmployees', { officeId, afterUserId })
				.setHandler((response) => {
					const employees = response?.data?.employees;
					if (response?.status !== 'success' || !Array.isArray(employees))
					{
						resolve(null);

						return;
					}

					const nextAfterUserId = Number(response.data.nextAfterUserId);

					resolve({
						employees: employees.filter((employee) => Number.isInteger(employee?.id) && employee.id > 0),
						nextAfterUserId: Number.isInteger(nextAfterUserId) ? nextAfterUserId : afterUserId,
						hasMore: response.data.hasMore === true,
					});
				})
				.call()
				.catch(() => resolve(null))
			;
		});
	}

	/**
	 * @param {number} officeId
	 * @return {Promise<RequestAccessOutcome>}
	 */
	function requestOfficeAccess(officeId)
	{
		return new Promise((resolve) => {
			void new RunActionExecutor('stafftrack.Office.requestAccess', { officeId })
				.setHandler((response) => resolve(readRequestAccessOutcome(response)))
				.call()
				.catch(() => resolve({ kind: RequestAccessOutcomeKind.error }))
			;
		});
	}

	/**
	 * A lost answer says nothing of whether the office is gone: the caller reads the office again.
	 *
	 * @param {?OfficeActionResponse} response
	 * @return {{ kind: string, targetOfficeId?: ?number, movedCount?: number }}
	 */
	const readDeleteOfficeOutcome = (response) => {
		const data = response?.data;
		if (response?.status === 'success' && data && typeof data === 'object')
		{
			const targetOfficeId = Number(data.targetOfficeId);
			const movedCount = Number(data.movedCount);

			return {
				kind: DeleteOfficeOutcomeKind.deleted,
				targetOfficeId: Number.isInteger(targetOfficeId) && targetOfficeId > 0 ? targetOfficeId : null,
				movedCount: Number.isInteger(movedCount) && movedCount > 0 ? movedCount : 0,
			};
		}

		const codes = (Array.isArray(response?.errors) ? response.errors : [])
			.map((error) => error?.code)
			.filter((code) => typeof code === 'string' && code !== '')
		;
		const refusalCode = codes.find((code) => DELETE_REFUSAL_KINDS.has(code));
		if (refusalCode)
		{
			return { kind: DELETE_REFUSAL_KINDS.get(refusalCode) };
		}

		if (codes.length === 0 || codes.includes(NETWORK_ERROR))
		{
			return { kind: DeleteOfficeOutcomeKind.unknown };
		}

		return { kind: DeleteOfficeOutcomeKind.refused };
	};

	/**
	 * @param {number} officeId
	 * @param {number} [targetOfficeId] the office the whole staff moves to; none without a transfer
	 * @return {Promise<{ kind: string, targetOfficeId?: ?number, movedCount?: number }>}
	 */
	function deleteOffice(officeId, targetOfficeId = 0)
	{
		const params = { id: officeId };
		if (targetOfficeId > 0)
		{
			params.targetOfficeId = targetOfficeId;
		}

		return new Promise((resolve) => {
			void new RunActionExecutor('stafftrack.Office.delete', params)
				.setHandler((response) => resolve(readDeleteOfficeOutcome(response)))
				.call()
				.catch(() => resolve({ kind: DeleteOfficeOutcomeKind.unknown }))
			;
		});
	}

	function getOfficeDirectory()
	{
		return new Promise((resolve) => {
			void new RunActionExecutor('stafftrack.Office.list', {})
				.setHandler((response) => {
					if (response?.status !== 'success' || !response.data)
					{
						resolve(null);

						return;
					}

					resolve({
						offices: response.data.offices || [],
						canCreate: Boolean(response.data.canCreate),
					});
				})
				.call()
				.catch(() => resolve(null))
			;
		});
	}

	function getOfficeList()
	{
		return getOfficeDirectory().then((directory) => directory?.offices ?? null);
	}

	function normalizeSearchMatch({ employee, office })
	{
		return {
			employee: {
				...employee,
				presence: OFFICE_PRESENCES.has(employee.presence) ? employee.presence : null,
			},
			office: office ?? null,
		};
	}

	/**
	 * @param {string} query
	 * @return {Promise<?{ employees: object[], hasDismissed: boolean }>}
	 */
	function searchEmployees(query)
	{
		return new Promise((resolve) => {
			void new RunActionExecutor('stafftrack.Office.searchEmployees', { query })
				.setHandler((response) => {
					const employees = response?.data?.employees;
					if (response?.status !== 'success' || !Array.isArray(employees))
					{
						resolve(null);

						return;
					}

					resolve({
						employees: employees
							.filter((match) => Number.isFinite(match?.employee?.id))
							.map((match) => normalizeSearchMatch(match)),
						hasDismissed: response.data.hasDismissed === true,
					});
				})
				.call()
				.catch(() => resolve(null))
			;
		});
	}

	module.exports = {
		loadOffice,
		loadOfficeEmployees,
		deleteOffice,
		getOfficeDirectory,
		getOfficeList,
		searchEmployees,
		requestOfficeAccess,
		LoadOfficeOutcomeKind,
		DeleteOfficeOutcomeKind,
		RequestAccessOutcomeKind,
	};
});
