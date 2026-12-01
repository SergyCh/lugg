// A point as the sender queued it: the shape of the request, kept whole so a restart of the JS
// context sends exactly what was made. The map reads the same records and adds nothing of its own.
declare type OutboxPoint = {
	// the kind of the check-in as the server numbers it; every point of the queue is an automatic one
	entityType: number,
	latitude: number,
	longitude: number,
	// whole seconds of UTC, the way the point was made and the way it is sent
	dateCreate: number,
	// the event of the machine the point carries: ENTER, LEAVE or MOVING_POINT
	description: string,
};
