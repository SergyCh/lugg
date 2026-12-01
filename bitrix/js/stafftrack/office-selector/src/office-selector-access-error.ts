export const OFFICE_SELECTOR_NETWORK_ERROR = 'NETWORK_ERROR';

export class OfficeSelectorAccessError extends Error
{
	readonly code: string;

	constructor(code: string)
	{
		super(`Office selector is unavailable: ${code}`);
		this.name = 'OfficeSelectorAccessError';
		this.code = code;
	}
}
