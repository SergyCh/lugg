declare type TrackPoint = {
	lat: number,
	lon: number,
	// an epoch in milliseconds, and the only time the stage has: it never reads the clock
	time: number,
	// absent or null is what the receiver reports when it has nothing to report, not a claim of a bad fix
	accuracyMeters?: number | null,
	// meters per second; absent, null or negative is a speed the receiver could not measure, and not a
	// claim of a standing employee - a corner is then vouched for by the strict limit of the pair
	speed?: number | null,
};

declare type TrackSimplifierProps = {
	// the diagnostic journal, injected and optional: without it the stage works silently. The stage only
	// ever records a stage and an outcome, both values of the frozen lists of the journal
	telemetry?: { record: (stage: string, outcome: string) => void } | null,
};
