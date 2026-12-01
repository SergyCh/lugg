/* eslint-disable */
type ZonedCheckIn = {
	time?: number | null;
	dateCreate?: string | null;
};

declare namespace BX.Stafftrack.ZoneTime {
	function zoneOffsetOfCheckIn(checkIn: ZonedCheckIn | null | undefined): number | null;

	function formatTimeInZone(timestampSec: number | null | undefined, offsetSec: number | null | undefined): string;

	function formatDateInZone(timestampSec: number | null | undefined, offsetSec: number | null | undefined): string;
}
