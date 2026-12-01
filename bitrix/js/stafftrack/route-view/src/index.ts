export { buildRouteSegments, distanceMeters } from './lib/route-segmenter';
export type { RouteCoords, RoutePoint as RouteTrackPoint, RouteSegment } from './lib/route-segmenter';

export { buildRouteLayers } from './lib/route-layers';
export type { RouteLayerOptions, RouteLayerPaint, RouteLayerSpec } from './lib/route-layers';

export { stackRoutePoints, STACK_RADIUS_METERS } from './lib/route-stacker';
export type { RouteMarker, RouteStack, RouteStackItem } from './lib/route-stacker';

export { getRoutePointMarkerId, getRouteStackMarkerId } from './lib/marker-ids';
export type { NumberedRouteMarker } from './lib/marker-ids';

export { projectPoint, projectionFraction, interpolatePoint } from './lib/route-projection';
export type { RouteProjection } from './lib/route-projection';

export { buildStackDiscs, DiscKind } from './lib/stack-discs';
export type { RouteStackDisc } from './lib/stack-discs';

export { smoothPath } from './lib/path-smoothing';

export { buildRouteAssets } from './lib/route-assets';
export type {
	RouteAssets,
	RouteAssetsOptions,
	RouteEmployee,
	RouteMapLayerSpec,
	RouteMarkerAsset,
	RouteMarkerData,
} from './lib/route-assets';

export { buildHeadingCandidates, ROUTE_HEADINGS_LAYER_ID } from './lib/route-headings';
export type { HeadingCandidate, RouteHeadingLayerSpec } from './lib/route-headings';

export { collectRouteBounds } from './lib/route-bounds';

export { withActiveMarker } from './lib/route-selection';

export { formatDateInZone, formatTimeInZone, zoneOffsetOfCheckIn } from 'stafftrack.zone-time';
export type { ZonedCheckIn } from 'stafftrack.zone-time';

export {
	buildRoutePoints,
	countSignificantEvents,
	dayZoneOffset,
	routeDistanceMeters,
	MarkerKind,
	RoutePointKind,
} from './lib/route-points';
export type {
	DayMarker,
	DayTiming,
	DayTrackPoint,
	RoutePoint,
	RoutePointOptions,
} from './lib/route-points';

export { formatGapDuration, formatTimeOffset, isVisibleGap, roundGapMinutes } from './lib/gap-duration';

export { formatDistance } from './lib/distance-text';

export { headerDayLabel } from './lib/header-date';

export { resolveAddressText, AddressState, ADDRESS_WAIT_MS } from './lib/address-text';
export type { AddressRow, AddressText } from './lib/address-text';

export { resolveDotVariant, isFinishRow, DotVariant } from './lib/dot-variant';
export type { DotRow } from './lib/dot-variant';

export { buildTimelineRows, buildTimelineSummary, checkInIdOf, GapState } from './lib/timeline-rows';
export type { TimelineDay, TimelineRow, TimelineSummary } from './lib/timeline-rows';

export { patchAddresses } from './lib/address-patch';
export type { AddressByCheckInId, PatchedDay } from './lib/address-patch';

export { pathShareAt, mixHexColors } from './lib/path-share';
export type { ShareTrackPoint } from './lib/path-share';

export { buildDayGradientPlan, dayColorAt, railShares } from './lib/day-gradient';
export type { DayColors, DayGradientPlanItem, GradientStops, RailRow } from './lib/day-gradient';

export {
	HEADING_SETTLE_MS,
	LIGHT_MAP_PALETTE,
	ROUTE_APPEAR_DROP_MS,
	ROUTE_APPEAR_DROP_SETTLE_MS,
	ROUTE_APPEAR_FIT_WAIT_MS,
	ROUTE_APPEAR_GROW_TOTAL_MS,
	ROUTE_APPEAR_MIN_SEGMENT_MS,
	ROUTE_FULLY_VISIBLE_MARGIN_PX,
	ROUTE_GROW_ANIMATION_MS,
} from './const/design';
export type { MapPalette } from './const/design';
