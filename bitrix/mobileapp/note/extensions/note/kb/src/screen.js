/**
 * @module note/kb/src/screen
 */
jn.define('note/kb/src/screen', (require, exports, module) => {
	const AppTheme = require('apptheme');
	const { Color } = require('tokens');
	const { Type } = require('type');
	const { PureComponent } = require('layout/pure-component');
	const { SpinnerLoader } = require('layout/ui/loaders/spinner');
	const { inAppUrl } = require('in-app-url');
	const { createTestIdGenerator } = require('utils/test');
	const { NoteKbEvent, toKnownTheme } = require('note/kb/src/const');
	const { parseIncoming } = require('note/kb/src/bridge');
	const { NoteKbNavState } = require('note/kb/src/nav-state');
	const { showFilePicker } = require('note/kb/src/file-picker');
	const { openAttachment } = require('note/kb/src/file-viewer');
	const { parsePickedFiles } = require('note/kb/src/picked-files');
	const { NoteKbUploads } = require('note/kb/src/uploads');
	const {
		readTextFile,
		readDiskTextFile,
		isMarkdownFileName,
		TEXT_FILE_UNREADABLE,
		TEXT_FILE_WRONG_TYPE,
	} = require('note/kb/src/text-file');
	const { isPortalUrl, toViewerFileName } = require('note/kb/url-guard');

	const TEST_ID_PREFIX = 'note-kb-screen';

	// The platform has no event of a change of the theme: the return of the app from the background is
	// the only occasion to read it again.
	const APP_ACTIVE_EVENT = 'onAppActive';

	const LOADER_SPINNER_SIZE = 32;

	// The page says it is ready from the constructor of its app, before the first draw, so a
	// placeholder lifted on the report alone uncovers a page still building itself. The pause covers
	// that, and it is a pause and not a wait for a second report: the page has no word for "drawn".
	const PAGE_READY_DELAY = 500;

	// A page that will never report itself — a load that failed, a script that threw before the app was
	// built — must not leave the reader behind a spinner for good. Well above any first load worth
	// waiting out, so a slow page is never cut short; what shows when it runs out is whatever the web
	// view has, which is where the screen stood before the placeholder.
	const PAGE_READY_TIMEOUT = 20000;

	/**
	 * @extends {PureComponent<NoteKbScreenProps, NoteKbScreenState>}
	 */
	class NoteKbScreen extends PureComponent
	{
		/**
		 * @param {NoteKbScreenProps} props
		 */
		constructor(props)
		{
			super(props);

			// The page has not drawn itself yet, and the placeholder stands in its place until it has.
			// That is the only thing the render depends on, and so the only thing kept in the state:
			// everything else the shell remembers lives in fields of its own.
			this.state = { pageReady: false };

			this.webViewRef = null;
			this.pageReadyTimer = null;
			this.pageReadyFallbackTimer = null;
			this.navState = new NoteKbNavState({ title: props.title });
			this.uploads = new NoteKbUploads({
				onProgress: (uploadId, progress) => this.sendWebViewEvent(
					NoteKbEvent.FILE_UPLOAD_PROGRESS,
					{ uploadId, progress },
				),
				onDone: (uploadId, file) => this.sendWebViewEvent(
					NoteKbEvent.FILE_UPLOAD_DONE,
					{ uploadId, file },
				),
				onFailed: (uploadId, message) => this.sendWebViewEvent(
					NoteKbEvent.FILE_UPLOAD_FAILED,
					{ uploadId, message },
				),
			});
			this.getTestId = createTestIdGenerator({ prefix: TEST_ID_PREFIX });
		}

		componentDidMount()
		{
			this.updateNavigationBar();

			// The system button and the swipe from the edge of the screen. The arrow of the bar is the
			// third source and leads into the very same handler: three ways back that behave
			// differently are three defects.
			this.getWidget()?.setBackButtonHandler?.(() => {
				this.handleBackPress();

				return true;
			});

			BX.addCustomEvent(APP_ACTIVE_EVENT, this.handleAppActive);

			this.pageReadyFallbackTimer = setTimeout(() => this.showPage(), PAGE_READY_TIMEOUT);
		}

		componentWillUnmount()
		{
			BX.removeCustomEvent(APP_ACTIVE_EVENT, this.handleAppActive);
			this.uploads.destroy();
			// A screen that is already gone must not be written into when a timer runs out.
			this.clearPageReadyTimers();
		}

		/**
		 * The pause runs from the FIRST report and is never restarted: the page reports itself ready
		 * again as the reader walks the base, and a placeholder coming back over a section already being
		 * read would be a loading that is not happening.
		 */
		schedulePageReady()
		{
			if (this.state.pageReady || this.pageReadyTimer !== null)
			{
				return;
			}

			this.pageReadyTimer = setTimeout(() => this.showPage(), PAGE_READY_DELAY);
		}

		showPage()
		{
			this.clearPageReadyTimers();

			if (this.state.pageReady)
			{
				return;
			}

			this.setState({ pageReady: true });
		}

		clearPageReadyTimers()
		{
			clearTimeout(this.pageReadyTimer);
			clearTimeout(this.pageReadyFallbackTimer);
			this.pageReadyTimer = null;
			this.pageReadyFallbackTimer = null;
		}

		getWidget()
		{
			return this.props.layout ?? null;
		}

		updateNavigationBar()
		{
			// The bar belongs to the screen, but the widget drawing it is native and its types lag behind
			// it, so the bar is built through optional calls.
			const widget = this.getWidget();

			widget?.setTitle?.({
				text: this.navState.getTitle(),
				type: 'section',
			}, true);
			// The arrow keeps its look whatever the state: what a press does is decided when it
			// happens, out of one state, and an arrow turning into a cross would answer that question
			// a second time.
			widget?.setLeftButtons?.([
				{
					type: 'back',
					testId: this.getTestId('left-button-back'),
					callback: this.handleLeftButtonClick,
				},
			]);
		}

		// The single point all three sources lead to. A page that has said nothing is a page with
		// nowhere to step, and the reader keeps the way out of the screen.
		handleBackPress()
		{
			if (!this.navState.hasLayer() && !this.navState.canGoBack())
			{
				this.getWidget()?.back?.();

				return;
			}

			this.sendWebViewEvent(NoteKbEvent.NAVIGATION_BACK, { pressId: this.navState.takePressId() });
		}

		// An unknown value goes neither into the address nor into the event: the page would fold it into
		// the light theme anyway, and a theme nobody knows is better left unsaid.
		sendTheme()
		{
			const theme = toKnownTheme(AppTheme.id);
			if (theme === '')
			{
				return;
			}

			this.sendWebViewEvent(NoteKbEvent.THEME, { theme });
		}

		sendWebViewEvent(eventType, data = {})
		{
			if (!this.webViewRef || !Type.isFunction(this.webViewRef.sendEvent))
			{
				return;
			}

			this.webViewRef.sendEvent(eventType, Type.isPlainObject(data) ? data : {});
		}

		/**
		 * @param {NoteKbIncomingEvent} command as the bridge parsed it
		 */
		routeCommand({ name, payload })
		{
			switch (name)
			{
				case NoteKbEvent.PAGE_READY:
					this.navState.reset();
					this.updateNavigationBar();
					// A page reloaded inside the web view knows nothing of a change of the theme that
					// happened while it was loading.
					this.sendTheme();
					this.schedulePageReady();
					break;

				case NoteKbEvent.NAVIGATION_STATE:
					this.navState.update(payload);
					break;

				case NoteKbEvent.LINK_OPEN:
					this.openLink(payload.url);
					break;

				case NoteKbEvent.FILE_OPEN:
					this.openFile(payload);
					break;

				case NoteKbEvent.FILE_PICK:
					this.pickFiles(payload);
					break;

				case NoteKbEvent.FILE_TEXT_PICK:
					this.pickTextFile(payload);
					break;

				case NoteKbEvent.FILE_UPLOAD_CANCEL:
					this.uploads.cancel(payload.uploadId);
					break;

				default:
					break;
			}
		}

		// The registry of links of the app, the very dispatcher the chat opens links with: a task, a
		// profile or a folder of Disk opens as a native screen of its own. An outside address is let
		// through — a link of a document must stay openable — and the registry sends it to the browser.
		openLink(url)
		{
			if (!isPortalUrl(url, { allowAbsoluteExternal: true }))
			{
				console.error('[note] kb: a link with a disallowed address is not opened');

				return;
			}

			inAppUrl.open(url);
		}

		// The viewer reads the bytes itself and with the session of the app, so the address stays on
		// the portal strictly. The name is a name and never a place.
		openFile({ url, name })
		{
			if (!isPortalUrl(url))
			{
				console.error('[note] kb: a file with a disallowed address is not opened');

				return;
			}

			openAttachment({ url, name: toViewerFileName(name) });
		}

		// A choice is a one-way notification and never an answer to a request: the page is told what the
		// reader chose, under the very label it asked with, and nothing else is ever sent. Closing the
		// list sends nothing, and a cancel is a notification that never comes — waiting on the close to
		// tell one from the other would sooner or later eat a file that was chosen.
		pickFiles({ pickId, documentId, collectionId, multiple })
		{
			// The options of the receiver are held behind the label of the choice: the shell has no idea
			// of its own of which document is open, and the receiver without the document and its
			// collection refuses by rights.
			const controllerOptions = { documentId };
			if (collectionId > 0)
			{
				controllerOptions.collectionId = collectionId;
			}

			showFilePicker({
				multiple,
				onPick: (rawItems) => {
					const { items, devices } = parsePickedFiles(rawItems);

					// The tiles first and the uploads after: a share of an upload has a tile to land in
					// by the time it is counted.
					this.sendWebViewEvent(NoteKbEvent.FILE_PICKED, { pickId, items });
					for (const file of devices)
					{
						this.uploads.start(file, controllerOptions);
					}
				},
			});
		}

		// Where the body of the chosen file is read from: a file of the device lies on the device, an
		// object of Disk on the portal. The page is told the text either way and never where it came
		// from — an import of markdown is the same import whichever source the reader opened.
		readPickedText(picked, devices)
		{
			if (picked.diskObjectId > 0)
			{
				return readDiskTextFile(picked.diskObjectId);
			}

			const device = devices.find((file) => file.uploadId === picked.uploadId);

			return readTextFile(device?.url ?? '');
		}

		/**
		 * A file the page reads as text rather than attaches: the import of markdown, the one place where
		 * the body of the file is what is wanted and not a link to it.
		 *
		 * The picker of the app has no source of its own for a plain file, so what comes back is a file
		 * of the device, an object of Disk or a photo of the gallery. The first two are both imported;
		 * the photo is refused by its name before anything is read — reading it would carry a megabyte of
		 * bytes across the bridge as a string — and the page says so in the words of the import.
		 */
		pickTextFile({ pickId })
		{
			showFilePicker({
				multiple: false,
				onPick: async (rawItems) => {
					const { items, devices } = parsePickedFiles(rawItems);
					const [picked] = items;
					if (!picked || !isMarkdownFileName(picked.name))
					{
						this.sendWebViewEvent(
							NoteKbEvent.FILE_TEXT_PICKED,
							{ pickId, name: picked?.name ?? '', text: '', error: TEXT_FILE_WRONG_TYPE },
						);

						return;
					}

					try
					{
						const text = await this.readPickedText(picked, devices);
						this.sendWebViewEvent(
							NoteKbEvent.FILE_TEXT_PICKED,
							{ pickId, name: picked.name, text, error: '' },
						);
					}
					catch
					{
						this.sendWebViewEvent(
							NoteKbEvent.FILE_TEXT_PICKED,
							{ pickId, name: picked.name, text: '', error: TEXT_FILE_UNREADABLE },
						);
					}
				},
			});
		}

		render()
		{
			return View(
				{
					testId: this.getTestId(),
					style: {
						flex: 1,
						backgroundColor: Color.bgContentPrimary.toHex(),
					},
				},
				WebView({
					testId: this.getTestId('web-view'),
					style: {
						flex: 1,
						backgroundColor: Color.bgContentPrimary.toHex(),
					},
					data: {
						url: this.props.url,
					},
					ref: this.handleWebViewRef,
					onReceiveEvent: this.handleWebViewEvent,
				}),
				this.renderLoader(),
			);
		}

		/**
		 * The web view draws its own white ground until the document is drawn, and no colour given to it
		 * or to its wrapper changes that, so a layer put behind it would stay behind the white. The
		 * placeholder goes over the view, as the last child of the wrapper, and the view stays mounted
		 * and goes on loading under it: the address is asked for from the first draw and not from the
		 * report of the page.
		 *
		 * @return {?object} nothing once the page has shown itself
		 */
		renderLoader()
		{
			if (this.state.pageReady)
			{
				return null;
			}

			return View(
				{
					testId: this.getTestId('loader'),
					style: {
						position: 'absolute',
						top: 0,
						right: 0,
						bottom: 0,
						left: 0,
						alignItems: 'center',
						justifyContent: 'center',
						backgroundColor: Color.bgContentPrimary.toHex(),
					},
				},
				SpinnerLoader({
					testId: this.getTestId('loader-spinner'),
					size: LOADER_SPINNER_SIZE,
				}),
			);
		}

		handleWebViewRef = (ref) => {
			this.webViewRef = ref;
		};

		// Two halves of one bridge: the page reaches the shell through the event, the shell answers
		// through the ref. Reading an incoming event belongs to the bridge of the screen.
		handleWebViewEvent = (event) => {
			const command = parseIncoming(event);
			if (command)
			{
				this.routeCommand(command);
			}
		};

		handleLeftButtonClick = () => {
			this.handleBackPress();
		};

		handleAppActive = () => {
			this.sendTheme();
		};
	}

	module.exports = { NoteKbScreen };
});
