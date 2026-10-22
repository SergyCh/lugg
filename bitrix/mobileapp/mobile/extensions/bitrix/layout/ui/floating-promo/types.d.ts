type FloatingPromoSlotParams = {
	collapse: () => void;
};

type FloatingPromoSlot = (params: FloatingPromoSlotParams) => object;

type FloatingPromoCollapsedSize = {
	width: number;
	height: number;
};

type FloatingPromoProps = {
	testId: string;
	expanded: FloatingPromoSlot;
	collapsed: FloatingPromoSlot;
	/** Own size of the collapsed slot: the card shrinks onto this frame and the slot grows into it. */
	collapsedSize: FloatingPromoCollapsedSize;
	onCollapsed?: () => void;
	/**
	 * Height of the layer at rest: the frames of the collapse transition are not reported, and the height
	 * the layer settles at is reported by the transition itself, not by a layout event of its own. That
	 * last report is marked `settled` - it is the only one that goes down on purpose.
	 */
	onLayout?: (params: { height: number, settled?: boolean }) => void;
	safeArea?: boolean;
	style?: Partial<ElementStyle>;
};

type FloatingPromoState = {
	/** The card is on the stage: it holds the height of the layer until the collapsed state settles. */
	expandedMounted: boolean;
	/** The card is still visible, so it owns the taps over its own frame. */
	expandedVisible: boolean;
	/** The card is pinned to the size it was measured at; dropped while a resized layer is measured again. */
	measured: boolean;
};

declare function FloatingPromo(props: FloatingPromoProps): LayoutComponent<FloatingPromoProps, FloatingPromoState>;

export {
	FloatingPromo,
	FloatingPromoCollapsedSize,
	FloatingPromoProps,
	FloatingPromoSlot,
	FloatingPromoSlotParams,
	FloatingPromoState,
};
