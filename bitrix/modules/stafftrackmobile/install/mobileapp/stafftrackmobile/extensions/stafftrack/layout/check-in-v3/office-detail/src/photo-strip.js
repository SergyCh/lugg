/**
 * @module stafftrack/layout/check-in-v3/office-detail/src/photo-strip
 */
jn.define('stafftrack/layout/check-in-v3/office-detail/src/photo-strip', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { SafeImage } = require('layout/ui/safe-image');
	const { Text6 } = require('ui-system/typography/text');
	const { MediaGallery } = require('media-gallery');
	const { Color, Component, Corner, Indent } = require('tokens');
	const { Type } = require('type');
	const { withCurrentDomain } = require('utils/url');
	const { Loc } = require('loc');
	const { PerfPoint } = require('debug/prism');
	const { createTestIdGenerator } = require('utils/test');

	const PREVIEW_WIDTH = 250;
	const PREVIEW_HEIGHT = 190;
	const SINGLE_PREVIEW_WIDTH = '100%';
	const COUNTER_BACKGROUND_OPACITY = 0.6;

	class PhotoStrip extends PureComponent
	{
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'photos',
				context: this,
			});
		}

		render()
		{
			const photos = this.#getPhotos();

			if (photos.length === 0)
			{
				return null;
			}

			if (photos.length === 1)
			{
				return View(
					{
						testId: this.getTestId(),
						style: {
							height: PREVIEW_HEIGHT,
						},
					},
					this.#renderPreview(photos[0], 0, true, SINGLE_PREVIEW_WIDTH),
					this.#renderCounter(photos.length),
				);
			}

			return View(
				{
					testId: this.getTestId(),
					style: {
						height: PREVIEW_HEIGHT,
					},
				},
				ScrollView(
					{
						horizontal: true,
						showsHorizontalScrollIndicator: false,
						style: {
							height: PREVIEW_HEIGHT,
						},
					},
					View(
						{
							style: {
								flexDirection: 'row',
							},
						},
						...photos.map((photo, index) => this.#renderPreview(photo, index, index === photos.length - 1)),
					),
				),
				this.#renderCounter(photos.length),
			);
		}

		#renderPreview(photo, index, isLast, width = PREVIEW_WIDTH)
		{
			return SafeImage({
				testId: this.getTestId(`item-${index}`),
				uri: withCurrentDomain(photo.previewUrl || photo.url),
				resizeMode: 'cover',
				withShimmer: true,
				wrapperStyle: {
					width,
					height: PREVIEW_HEIGHT,
					marginRight: isLast ? 0 : Indent.S.toNumber(),
					borderRadius: Corner.M.toNumber(),
					overflow: 'hidden',
					backgroundColor: Color.bgContentSecondary.toHex(),
				},
				style: {
					width,
					height: PREVIEW_HEIGHT,
				},
				onClick: () => this.#openGallery(index),
			});
		}

		#renderCounter(count)
		{
			return View(
				{
					testId: this.getTestId('counter'),
					style: {
						position: 'absolute',
						right: Component.paddingLr.toNumber(),
						bottom: Indent.S.toNumber(),
						paddingHorizontal: Indent.S.toNumber(),
						paddingVertical: Indent.XS2.toNumber(),
						borderRadius: Corner.S.toNumber(),
						backgroundColor: Color.baseBlackFixed.toHex(COUNTER_BACKGROUND_OPACITY),
					},
				},
				Text6({
					testId: this.getTestId('counter-value'),
					text: Loc.getMessagePlural('M_STAFFTRACK_OFFICE_DETAIL_PHOTOS_COUNT', count, {
						'#COUNT#': String(count),
					}),
					color: Color.baseWhiteFixed,
				}),
			);
		}

		#openGallery(selectedIndex)
		{
			const items = this.#getPhotos().map((photo, index) => ({
				id: String(photo.id ?? index),
				type: 'image',
				url: withCurrentDomain(photo.url),
				previewUrl: withCurrentDomain(photo.previewUrl || photo.url),
				default: index === selectedIndex,
			}));

			const point = new PerfPoint('StaffTrack Office Photos Open', `${items.length} photos`).start();

			void MediaGallery.open(items)
				.catch(console.error)
				.finally(() => point.end())
			;
		}

		#getPhotos()
		{
			const { photos } = this.props;

			if (!Type.isArrayFilled(photos))
			{
				return [];
			}

			return photos.filter((photo) => Type.isStringFilled(photo?.url));
		}
	}

	PhotoStrip.defaultProps = {
		photos: [],
	};

	module.exports = { PhotoStrip };
});
