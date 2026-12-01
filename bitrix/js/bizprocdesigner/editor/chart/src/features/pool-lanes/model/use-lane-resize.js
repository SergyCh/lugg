/**
 * The gesture that changes the height of a lane by dragging its boundary.
 *
 * The boundary above the lane `boundaryIndex` belongs to the lane above it: dragging it moves that
 * one edge, so the lane above takes the whole delta and the lanes below keep their heights. The pool
 * grows by the same delta and its top edge never moves - a pool growing upwards would push its own
 * neighbours around. The activities standing in the lanes below the boundary move with them, one
 * hanging over the bottom edge included, so a shrink never takes an activity out of the pool.
 *
 * Nothing is written while the drag lasts: the frames publish the line of the future boundary and
 * leave the model alone, so the history takes one step for the whole gesture and Escape leaves no
 * trace at all. On the release the pool is re-read from the model the way a deletion and a rename
 * re-read it: over a gesture it can be deleted, undone or reloaded from the draft, and a write built
 * on the copy taken at the press would overwrite that.
 */

import { Event } from 'main.core';
import { KEY_TOKEN, isKeyboardBusyByOverlay, useBlockDiagram, useCanvas, useHistory } from 'ui.block-diagram';
import { onBeforeUnmount, ref, type Ref, toValue } from 'ui.vue3';

import { diagramStore as useDiagramStore } from '../../../entities/blocks';
import { type Block, type BlockId } from '../../../shared/types';
import { LANE_MIN } from '../constants';
import { createAutoPan } from '../lib/auto-pan';
import { insertLineY, lanesWithHeights } from '../lib/pool-geometry';
import { currentLane, standingIdsFrom, withReconciledLanes } from '../lib/pool-lane-content';
import { canEditPoolLanes } from './can-edit-pool-lanes';

// Shift asks for snapping, as in every gesture of the canvas, and the hold is read from the input
// state rather than off the event: a frame of the panning carries no event of its own, so a key
// pressed over a motionless pointer would go unnoticed. The engine keeps `useSnapModifier` to itself
// and `KEY_TOKEN` names only Space and Escape, so the token is spelled out here; it is the one
// ui/block-diagram/src/composables/snap-modifier.js reads.
const SNAP_MODIFIER_TOKEN = 'shift';

export type ResizedBoundary = {
	blockId: BlockId,
	boundaryIndex: number,
};

export type UseLaneResize = {
	+previewY: Ref<?number>,
	+resizedBoundary: Ref<?ResizedBoundary>,
	+startResize: (event: MouseEvent, pool: Block, boundaryIndex: number) => void,
};

type LaneResizeChanges = {
	pool: Block,
	updates: Array<Block>,
};

// One gesture at a time on the canvas, so the line and the boundary it belongs to live beside the
// feature: the handle starts the gesture, the pool draws the line, and neither owns it.
const previewY: Ref<?number> = ref(null);
const resizedBoundary: Ref<?ResizedBoundary> = ref(null);
let active = null;

/** The end of the gesture, whatever path got here: the subscriptions, the key and the frames go too. */
function finishGesture(): void
{
	if (active === null)
	{
		return;
	}

	const { detach, claimFrameId } = active;
	active = null;
	if (claimFrameId !== null)
	{
		cancelAnimationFrame(claimFrameId);
	}
	detach();
	previewY.value = null;
	resizedBoundary.value = null;
}

/**
 * The subscriptions of a live gesture, taken the way the engine takes its own
 * (`ui/install/js/ui/block-diagram/src/composables/gesture/`): the pointer stream on the window and
 * not on the document, because a `mouseup` dispatched on the window never travels down to it and a
 * gesture that misses its release stays live over the whole page; and beside the stream the
 * cancellations that come from outside it - a pointer the browser took away and a window that lost
 * focus. Escape is a claim of the input state and is taken where the gesture starts.
 */
function bindGestureHandlers(
	onMove: (event: MouseEvent) => void,
	onUp: () => void,
	cancel: () => void,
): () => void
{
	const onCancel = (): void => cancel();

	Event.bind(window, 'mousemove', onMove);
	Event.bind(window, 'mouseup', onUp);
	Event.bind(document, 'pointercancel', onCancel);
	Event.bind(window, 'blur', onCancel);

	return (): void => {
		Event.unbind(window, 'mousemove', onMove);
		Event.unbind(window, 'mouseup', onUp);
		Event.unbind(document, 'pointercancel', onCancel);
		Event.unbind(window, 'blur', onCancel);
	};
}

/**
 * Escape belongs to the gesture for as long as it lives, and a layer above the canvas holding the
 * keyboard keeps the key for itself. The window of a lane name is such a layer, and the press that
 * starts the gesture is the very press that closes it: the window outlives that press by its closing
 * animation, so the key is not there to take at the start. The claim is asked for again on every
 * frame while the gesture lives, whether the pointer moves or not, and lands the frame after the
 * layer lets go. The loop stops once the key is held or the gesture ends, so the gesture ends up with
 * one claim and one release.
 */
function claimEscape(inputState: Object): void
{
	if (active === null || active.releaseKey !== null)
	{
		return;
	}

	if (isKeyboardBusyByOverlay())
	{
		active.claimFrameId = requestAnimationFrame((): void => claimEscape(inputState));

		return;
	}

	active.claimFrameId = null;
	active.releaseKey = inputState.onExclusive(KEY_TOKEN.ESCAPE, finishGesture);
}

/**
 * What a finished gesture leaves in the model, decided away from the gesture itself: the pool with
 * the lane above the boundary grown by the delta, and the blocks the boundary took down with it.
 * A line standing exactly on the boundary changes nothing and is answered with nothing - and that is
 * decided before the floor is applied, so a press that never moved stays a press that wrote nothing
 * even over a lane already standing under the floor.
 *
 * The floor itself is read off the pool the write goes to: the one the gesture measured at the press
 * belongs to a boundary that may have moved since, and a line left under the current floor would
 * write a lane shorter than `LANE_MIN`.
 */
function laneResizeChanges(
	pool: Block,
	boundaryIndex: number,
	blocks: Array<Block>,
	line: number,
): ?LaneResizeChanges
{
	const lineY = insertLineY(pool, boundaryIndex);
	const floorY = insertLineY(pool, boundaryIndex - 1) + LANE_MIN;
	const delta = line === lineY ? 0 : Math.max(line, floorY) - lineY;
	if (delta === 0)
	{
		return null;
	}

	const lanes = lanesWithHeights(pool);
	lanes[boundaryIndex - 1].height += delta;

	// Decided against the pool as it stands, not the resized one built below: an activity the change
	// only now puts under the boundary was never in the lanes below it and has nowhere to move from.
	const shifted = standingIdsFrom(pool, boundaryIndex, blocks);
	const updates = blocks
		.filter((block) => shifted.has(block.id))
		.map((block) => ({ ...block, position: { ...block.position, y: block.position.y + delta } }))
	;
	const resizedPool = {
		...pool,
		dimensions: { ...pool.dimensions, height: pool.dimensions.height + delta },
		node: { ...pool.node, poolLanes: lanes },
	};

	return { pool: withReconciledLanes(resizedPool, blocks, updates), updates };
}

export function useLaneResize(): UseLaneResize
{
	const {
		blocks,
		canvasRef,
		inputState,
		snapValue,
		transformMouseEventToPoint,
		updateBlock,
	} = useBlockDiagram();
	const { panBy } = useCanvas();
	const { makeSnapshot } = useHistory();
	const store = useDiagramStore();
	// The composable answers in every handle and in the pool itself, so the gesture remembers the call
	// that started it: a handle unmounted by a change of the lane count must not end somebody's drag.
	const owner = {};

	// Derived anew from the last screen position of the pointer every time it is asked: the canvas
	// slides under a motionless cursor while the panning runs, and the line has to follow the cursor.
	function moveLine(): void
	{
		const point = transformMouseEventToPoint(active.event);
		const y = snapValue(Math.round(point.y), inputState.isPressed(SNAP_MODIFIER_TOKEN));

		previewY.value = Math.max(y, active.minY);
	}

	/**
	 * One write of the whole gesture, in a single synchronous tick with the pool first. Nothing is
	 * awaited between the writes: the history snapshot is deferred to the next tick and has to see
	 * them as one step. The refusal of a write is answered by `saveDraftWithStatus()`, not here.
	 */
	async function commit(): Promise<void>
	{
		const gesture = active;
		const line = previewY.value;

		finishGesture();

		if (!gesture || line === null || !canEditPoolLanes())
		{
			return;
		}

		const current = currentLane(toValue(blocks) ?? [], gesture.pool, gesture.boundaryIndex);
		// The pool may be gone, and the lane the boundary belongs to may have become the first one:
		// there is no boundary above that one, so there is nothing to write.
		if (!current || current.index === 0)
		{
			return;
		}

		const changes = laneResizeChanges(current.pool, current.index, toValue(blocks) ?? [], line);
		if (!changes)
		{
			return;
		}

		updateBlock(changes.pool);
		changes.updates.forEach((block) => updateBlock(block));

		makeSnapshot();

		await store.saveDraftWithStatus();
	}

	function startResize(event: MouseEvent, pool: Block, boundaryIndex: number): void
	{
		if (event.button !== 0 || !canEditPoolLanes())
		{
			return;
		}

		// A gesture whose release never arrived is still open when this press comes, and taking it down
		// here is the only way left: a refusal instead would lock every handle of the schema.
		finishGesture();

		// The press belongs to the gesture alone: reaching the pool it would start a drag of the
		// whole block under a cursor that means to move one boundary.
		event.stopPropagation();

		const autoPan = createAutoPan(
			(dxScreen: number, dyScreen: number): void => {
				panBy(dxScreen, dyScreen);
				moveLine();
			},
			(): ?DOMRect => toValue(canvasRef)?.getBoundingClientRect() ?? null,
		);

		const onMouseMove = (moveEvent: MouseEvent): void => {
			active.event = moveEvent;
			moveLine();
			autoPan.update(moveEvent);
		};

		const onMouseUp = (): void => {
			void commit();
		};

		const unbindHandlers = bindGestureHandlers(onMouseMove, onMouseUp, finishGesture);

		const gesture = {
			owner,
			pool,
			boundaryIndex,
			event,
			// The floor of the line while the gesture lasts - the write derives its own against the
			// pool it goes to. Upwards the lane is free to grow and the pool follows.
			minY: insertLineY(pool, boundaryIndex - 1) + LANE_MIN,
			// Null until the key is free to take, which may be later than this press.
			releaseKey: null,
			// The pending frame of the claim while a layer above the canvas still holds the key.
			claimFrameId: null,
			detach: (): void => {
				unbindHandlers();
				gesture.releaseKey?.();
				autoPan.stop();
			},
		};

		active = gesture;

		resizedBoundary.value = { blockId: pool.id, boundaryIndex };
		// The line opens on the boundary itself, so a press that never moved writes nothing.
		previewY.value = insertLineY(pool, boundaryIndex);
		autoPan.start(event);
		claimEscape(inputState);
	}

	// A gesture torn down with its own handle would leave the line drawn and the state of the feature
	// locked; a gesture held by another one is none of this call's business.
	onBeforeUnmount(() => {
		if (active?.owner === owner)
		{
			finishGesture();
		}
	});

	return { previewY, resizedBoundary, startResize };
}
