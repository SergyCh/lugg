import { Type } from 'main.core';

export const ADDRESS_WAIT_MS = 10000;

export const AddressState = Object.freeze({
	READY: 'ready',
	LOADING: 'loading',
	NOT_LOADED: 'notLoaded',
	UNKNOWN: 'unknown',
});

export type AddressRow = {
	address?: string,
	checkInId?: number | null,
	awaitingAddress?: boolean,
};

export type AddressText = {
	state: string,
	text?: string,
};

const canStillBeNamed = (row: AddressRow | null | undefined): boolean => (
	Number.isFinite(row?.checkInId) && (row?.checkInId as number) > 0
);

export function resolveAddressText(row: AddressRow | null | undefined): AddressText
{
	const address = row?.address;

	if (Type.isStringFilled(address))
	{
		return { state: AddressState.READY, text: address as string };
	}

	if (row?.awaitingAddress === true)
	{
		return { state: AddressState.LOADING };
	}

	return { state: canStillBeNamed(row) ? AddressState.NOT_LOADED : AddressState.UNKNOWN };
}
