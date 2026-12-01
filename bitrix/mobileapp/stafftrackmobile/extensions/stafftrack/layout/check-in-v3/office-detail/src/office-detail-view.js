/**
 * @module stafftrack/layout/check-in-v3/office-detail/src/office-detail-view
 */
jn.define('stafftrack/layout/check-in-v3/office-detail/src/office-detail-view', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { Box } = require('ui-system/layout/box');
	const { StatusBlock } = require('ui-system/blocks/status-block');
	const { Text4 } = require('ui-system/typography/text');
	const { Line } = require('utils/skeleton');
	const { Color, Component, Indent } = require('tokens');
	const { Loc } = require('loc');
	const { PerfPoint } = require('debug/prism');
	const { createTestIdGenerator } = require('utils/test');
	const { Icon } = require('assets/icons');
	const { IconView } = require('ui-system/blocks/icon');
	const { PopupMenu } = require('ui-system/popups/popup-menu');
	const { requireLazy } = require('require-lazy');
	const { showErrorToast, showToast } = require('toast');
	const {
		loadOffice,
		loadOfficeEmployees,
		deleteOffice,
		LoadOfficeOutcomeKind,
		requestOfficeAccess,
		RequestAccessOutcomeKind,
	} = require('stafftrack/layout/check-in-v3/office-detail/src/api');
	const {
		runOfficeDeleteFlow,
		OfficeDeleteFlowOutcomeKind,
	} = require('stafftrack/layout/check-in-v3/office-detail/src/office-delete');
	const { OfficeHeader } = require('stafftrack/layout/check-in-v3/office-detail/src/office-header');
	const { EmployeeList } = require('stafftrack/layout/check-in-v3/office-detail/src/employee-list');
	const { NoAccessBlock } = require('stafftrack/layout/check-in-v3/office-detail/src/no-access-block');
	const { AddressBlock } = require('stafftrack/layout/check-in-v3/office-detail/src/address-block');
	const { DescriptionBlock } = require('stafftrack/layout/check-in-v3/office-detail/src/description-block');
	const { PhotoStrip } = require('stafftrack/layout/check-in-v3/office-detail/src/photo-strip');
	const { openWorkingHoursSheet } = require('stafftrack/layout/check-in-v3/office-detail/src/working-hours-sheet');

	const OFFICE_FORM_EXTENSION = 'stafftrack:layout/check-in-v3/office-form';
	const USER_PROFILE_EXTENSION = 'user-profile';
	const MORE_BUTTON_TEST_ID = 'office-detail-more-button';
	const MENU_TEST_ID = 'office-detail-menu';
	const MENU_EDIT_ACTION_ID = 'edit';
	const MENU_DELETE_ACTION_ID = 'delete';
	const PULL_EVENT = 'onPullEvent-stafftrack';
	const OFFICE_DELETE_COMMAND = 'office_delete';
	const OFFICE_LOAD_PERF_POINT = 'Office Load';
	const FORM_LOAD_PERF_POINT = 'Form Load';
	const FORM_LOADED_PERF_STATUS = 'loaded';
	const FORM_LOAD_FAILED_PERF_STATUS = 'failed';
	const SHEET_OPEN_PERF_POINT = 'Sheet Open';
	const SHEET_OPENED_PERF_STATUS = 'opened';
	const SHEET_REJECTED_PERF_STATUS = 'rejected';
	const PROFILE_ANALYTICS_SECTION = 'stafftrack_office-detail';
	const ACCESS_UPDATE_COMMAND = 'office_access_update';
	const NO_ACCESS_REQUEST_STATUS = 'none';
	const SCREEN_TOP_GAP = 80;
	const SHEET_HEIGHT_TOLERANCE = 1;
	const MORE_BUTTON_SIZE = 32;
	const MORE_ICON_SIZE = 24;
	const MORE_BUTTON_BACKING_OPACITY = 0.6;

	/**
	 * @param {{ id: number }[]} employees
	 * @return {number}
	 */
	const lastUserId = (employees) => employees.reduce((last, employee) => Math.max(last, employee.id), 0);

	/**
	 * @param {object} office
	 * @return {boolean}
	 */
	function hasMoreEmployees(office)
	{
		return office.isEmployeeListAvailable === true && office.assignedCount > (office.employees ?? []).length;
	}

	function getVisibleEmployees(office, pinnedEmployee = null)
	{
		if (office.isEmployeeListAvailable !== true)
		{
			return { employees: [], showNoAccess: true };
		}

		if (pinnedEmployee)
		{
			return { employees: [pinnedEmployee], showNoAccess: false };
		}

		return { employees: office.employees ?? [], showNoAccess: false };
	}

	/**
	 * @param {object} office
	 * @return {boolean}
	 */
	function hasOfficePhotos(office)
	{
		return (office?.photos ?? []).some((photo) => typeof photo?.url === 'string' && photo.url !== '');
	}

	/**
	 * @param {?object} office
	 * @return {boolean}
	 */
	function hasOfficeDescription(office)
	{
		return typeof office?.description === 'string' && office.description.trim() !== '';
	}

	/**
	 * @param {?object} office
	 * @return {boolean}
	 */
	function hasOfficeMenu(office)
	{
		return Boolean(office) && (office.canEdit === true || office.canDelete === true);
	}

	/**
	 * @param {{ contentHeight: number, chromeHeight: number, screenHeight?: number }} sizes
	 * @return {number}
	 */
	function getFittedSheetHeight({ contentHeight, chromeHeight, screenHeight })
	{
		const fittedHeight = Math.ceil(contentHeight + chromeHeight);

		return screenHeight > 0 ? Math.min(fittedHeight, screenHeight - SCREEN_TOP_GAP) : fittedHeight;
	}

	class OfficeDetailView extends PureComponent
	{
		#isEditOpening = false;
		#isDeleteOpening = false;
		#isHoursOpening = false;
		#deletionRequest = null;
		#isClosed = false;
		#isUnmounted = false;
		#isRequestingAccess = false;
		#loadToken = 0;
		#employeesCursor = 0;
		#employeesRequest = null;
		#sheetHeight = 0;
		#chromeHeight = null;
		#hasResizedSheet = false;
		#areaHeight = 0;
		#topHeight = 0;
		#staffHeight = 0;
		#listAreaHeight = 0;
		#blocksAboveHeight = 0;
		#descriptionLineBottom = 0;
		#moreButtonRef = null;

		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({ prefix: 'office-detail' });
			this.#sheetHeight = props.sheetHeight ?? 0;

			this.state = {
				isLoading: true,
				office: null,
				// the sheet opens on an office anew, so the description starts folded; a reread keeps it open
				isDescriptionExpanded: false,
				headerRevision: 0,
				areaHeight: 0,
				isRequestingAccess: false,
				hasMoreEmployees: false,
			};
		}

		async componentDidMount()
		{
			BX.addCustomEvent(PULL_EVENT, this.#handlePull);

			const { officeId } = this.props;
			const point = new PerfPoint('StaffTrack Office Detail Open', `office ${officeId}`).start();

			point.startPoint('Office Load');
			const outcome = await this.#readLatestOffice();
			point.endPoint('Office Load', { itemsCount: outcome?.office?.employees?.length ?? 0 });

			if (outcome)
			{
				this.#applyLoadOutcome(outcome);
			}

			point.end();
		}

		componentWillUnmount()
		{
			this.#isUnmounted = true;
			BX.removeCustomEvent(PULL_EVENT, this.#handlePull);
		}

		/**
		 * @returns {Promise<LoadOfficeOutcome|null>} null when a later read has been started meanwhile
		 */
		async #readLatestOffice()
		{
			this.#loadToken += 1;
			const token = this.#loadToken;
			const outcome = await loadOffice(this.props.officeId);

			return token === this.#loadToken ? outcome : null;
		}

		async #rereadOffice()
		{
			const outcome = await this.#readLatestOffice();

			if (outcome && !this.#isUnmounted)
			{
				this.#applyLoadOutcome(outcome);
			}
		}

		async #requestAccess()
		{
			if (this.#isRequestingAccess)
			{
				return;
			}

			this.#isRequestingAccess = true;
			this.setState({ isRequestingAccess: true });

			const outcome = await requestOfficeAccess(this.props.officeId);

			if (!this.#isActive())
			{
				return;
			}

			this.#isRequestingAccess = false;
			this.setState({ isRequestingAccess: false });
			this.#applyRequestAccessOutcome(outcome);
		}

		/**
		 * @param {RequestAccessOutcome} outcome
		 */
		#applyRequestAccessOutcome(outcome)
		{
			const { layoutWidget } = this.props;

			switch (outcome.kind)
			{
				case RequestAccessOutcomeKind.sent:
					// reads started before the answer are older than the card it brings
					this.#loadToken += 1;
					this.#applyLoadOutcome({ kind: LoadOfficeOutcomeKind.loaded, office: outcome.office });
					showToast(
						{ message: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_ACCESS_REQUEST_SENT') },
						layoutWidget,
					);
					break;
				case RequestAccessOutcomeKind.stale:
					void this.#rereadOffice();
					break;
				case RequestAccessOutcomeKind.notFound:
					this.#closeAsDeleted();
					break;
				default:
					showErrorToast({}, layoutWidget);
					break;
			}
		}

		#handlePull = (command, params) => {
			if (Number(params?.officeId) !== Number(this.props.officeId))
			{
				return;
			}

			if (command === ACCESS_UPDATE_COMMAND)
			{
				void this.#rereadOffice();

				return;
			}

			// the answer to the own request tells the outcome, with the office of transfer
			if (command === OFFICE_DELETE_COMMAND && !this.#deletionRequest)
			{
				this.#closeAsDeleted();
			}
		};

		/**
		 * @param {LoadOfficeOutcome} outcome
		 */
		#applyLoadOutcome(outcome)
		{
			if (outcome.kind === LoadOfficeOutcomeKind.notFound)
			{
				this.#closeAsDeleted();

				return;
			}

			// a failed reread keeps the card on screen rather than replacing it with an error
			if (outcome.kind === LoadOfficeOutcomeKind.error && this.state.office)
			{
				return;
			}

			const office = outcome.office ?? null;

			this.#loadToken += 1;
			this.#employeesCursor = lastUserId(office?.employees ?? []);
			this.#employeesRequest = null;
			this.setState({
				isLoading: false,
				office,
				hasMoreEmployees: office ? hasMoreEmployees(office) : false,
				headerRevision: this.state.headerRevision + 1,
			});
			this.#restoreSheetHeight();
		}

		#loadMoreEmployees = async () => {
			if (this.#employeesRequest || !this.state.hasMoreEmployees)
			{
				return;
			}

			const token = this.#loadToken;
			const request = loadOfficeEmployees(this.props.officeId, this.#employeesCursor);
			this.#employeesRequest = request;
			const page = await request;

			if (this.#employeesRequest === request)
			{
				this.#employeesRequest = null;
			}

			if (!this.#isActive() || token !== this.#loadToken || !page)
			{
				return;
			}

			const { office } = this.state;
			const employees = [...(office.employees ?? []), ...page.employees];

			this.#employeesCursor = Math.max(page.nextAfterUserId, lastUserId(employees));
			this.setState({ office: { ...office, employees }, hasMoreEmployees: page.hasMore });
		};

		#showMenu()
		{
			const { office } = this.state;
			const actions = [];

			if (office?.canEdit === true)
			{
				actions.push({
					id: MENU_EDIT_ACTION_ID,
					testId: MENU_TEST_ID,
					title: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_MENU_EDIT'),
					icon: Icon.EDIT,
					onItemSelected: () => this.#openEditForm(),
				});
			}

			if (office?.canDelete === true)
			{
				actions.push({
					id: MENU_DELETE_ACTION_ID,
					testId: MENU_TEST_ID,
					title: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_MENU_DELETE'),
					icon: Icon.TRASHCAN,
					isDestructive: true,
					onItemSelected: () => this.#openDeletion(),
				});
			}

			new PopupMenu(actions).show({ target: this.#moreButtonRef });
		}

		async #openEditForm()
		{
			if (this.#isEditOpening)
			{
				return;
			}

			this.#isEditOpening = true;

			const point = new PerfPoint('StaffTrack Office Edit Open', `office ${this.props.officeId}`).start();

			try
			{
				await this.#readAndOpenEditForm(point);
			}
			finally
			{
				point.end();
				this.#isEditOpening = false;
			}
		}

		/**
		 * @param {PerfPoint} point
		 */
		async #readAndOpenEditForm(point)
		{
			const { officeId, layoutWidget } = this.props;

			point.startPoint(OFFICE_LOAD_PERF_POINT);
			const outcome = await loadOffice(officeId);
			point.endPoint(OFFICE_LOAD_PERF_POINT, { status: outcome.kind });

			if (this.#isUnmounted)
			{
				return;
			}

			if (outcome.kind === LoadOfficeOutcomeKind.error)
			{
				showErrorToast({}, layoutWidget);

				return;
			}

			this.#applyLoadOutcome(outcome);

			if (outcome.kind !== LoadOfficeOutcomeKind.loaded || !outcome.office.canEdit)
			{
				return;
			}

			let OfficeForm = null;

			try
			{
				point.startPoint(FORM_LOAD_PERF_POINT);
				// Without the loader: its indicator stays over a sheet opened right after the load on iOS.
				OfficeForm = (await requireLazy(OFFICE_FORM_EXTENSION, false))?.OfficeForm ?? null;
			}
			finally
			{
				point.endPoint(FORM_LOAD_PERF_POINT, {
					status: OfficeForm ? FORM_LOADED_PERF_STATUS : FORM_LOAD_FAILED_PERF_STATUS,
				});
			}

			if (this.#isUnmounted)
			{
				return;
			}

			if (!OfficeForm)
			{
				showErrorToast({}, layoutWidget);

				return;
			}

			let widget = null;

			try
			{
				point.startPoint(SHEET_OPEN_PERF_POINT);
				widget = await OfficeForm.openInBottomSheet({
					mode: 'edit',
					office: outcome.office,
					parentWidget: layoutWidget,
					onOfficeUpdated: (office) => this.#onOfficeUpdated(office),
					onOfficeGone: () => this.#closeAsDeleted(),
					reloadOffice: () => loadOffice(officeId),
				});
			}
			finally
			{
				point.endPoint(SHEET_OPEN_PERF_POINT, {
					status: widget ? SHEET_OPENED_PERF_STATUS : SHEET_REJECTED_PERF_STATUS,
				});
			}
		}

		/**
		 * @param {OfficeEditCard} [office] the saved card; without it the card is read anew
		 */
		async #onOfficeUpdated(office)
		{
			this.props.onOfficeChanged?.();

			if (office)
			{
				this.#applyLoadOutcome({ kind: LoadOfficeOutcomeKind.loaded, office });

				return;
			}

			const outcome = await loadOffice(this.props.officeId);

			if (!this.#isUnmounted)
			{
				this.#applyLoadOutcome(outcome);
			}
		}

		async #openDeletion()
		{
			if (this.#isDeleteOpening || this.#deletionRequest)
			{
				return;
			}

			// held for the whole flow: a second tap while the selector is being loaded starts no second flow
			this.#isDeleteOpening = true;

			try
			{
				await this.#readAndRunDeletion();
			}
			finally
			{
				this.#isDeleteOpening = false;
			}
		}

		async #readAndRunDeletion()
		{
			const { officeId, layoutWidget } = this.props;
			const outcome = await loadOffice(officeId);

			if (!this.#isActive())
			{
				return;
			}

			if (outcome.kind === LoadOfficeOutcomeKind.error)
			{
				showErrorToast({}, layoutWidget);

				return;
			}

			this.#applyLoadOutcome(outcome);

			if (outcome.kind !== LoadOfficeOutcomeKind.loaded)
			{
				return;
			}

			if (outcome.office.canDelete !== true)
			{
				this.#showDeletionDenied();

				return;
			}

			const deletion = await runOfficeDeleteFlow({
				office: outcome.office,
				parentWidget: layoutWidget,
				requestDeletion: (targetOfficeId) => this.#requestDeletion(targetOfficeId),
				isActive: () => this.#isActive(),
			});

			if (this.#isActive())
			{
				this.#applyDeletionOutcome(deletion);
			}
		}

		/**
		 * A card closed by a push of the deletion is still mounted for a while.
		 *
		 * @return {boolean}
		 */
		#isActive()
		{
			return !this.#isClosed && !this.#isUnmounted;
		}

		/**
		 * One request per card: a repeated call while it is on the way gets the same answer.
		 *
		 * @param {number} targetOfficeId
		 * @return {Promise<object>}
		 */
		#requestDeletion(targetOfficeId)
		{
			if (!this.#deletionRequest)
			{
				const request = deleteOffice(this.props.officeId, targetOfficeId);
				this.#deletionRequest = request;
				void request.then(() => {
					this.#deletionRequest = null;
				});
			}

			return this.#deletionRequest;
		}

		/**
		 * @param {{ kind: string, target?: ?{ id: number, title: string }, movedCount?: ?number }} deletion
		 */
		#applyDeletionOutcome(deletion)
		{
			switch (deletion.kind)
			{
				case OfficeDeleteFlowOutcomeKind.deleted:
					this.#closeWithMessage(this.#getDeletedMessage(deletion), {
						isAnswered: Number.isInteger(deletion.movedCount),
					});
					break;
				case OfficeDeleteFlowOutcomeKind.gone:
					this.#closeAsDeleted();
					break;
				case OfficeDeleteFlowOutcomeKind.denied:
					this.#showDeletionDenied();
					void this.#rereadOffice();
					break;
				case OfficeDeleteFlowOutcomeKind.failed:
					showErrorToast(
						{ message: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_DELETE_ERROR') },
						this.props.layoutWidget,
					);
					break;
				default:
					break;
			}
		}

		/**
		 * @param {{ target?: ?{ id: number, title: string }, movedCount?: ?number }} deletion
		 * @return {string}
		 */
		#getDeletedMessage({ target, movedCount })
		{
			if (target && movedCount > 0)
			{
				// the title goes in last, so a placeholder in it is not replaced
				return Loc.getMessagePlural('M_STAFFTRACK_OFFICE_DETAIL_DELETE_DONE_MOVED', movedCount, {
					'#COUNT#': movedCount,
					'#TARGET#': target.title,
				});
			}

			return Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_DELETED');
		}

		#showDeletionDenied()
		{
			showErrorToast(
				{ message: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_DELETE_ACCESS_DENIED') },
				this.props.layoutWidget,
			);
		}

		#closeAsDeleted()
		{
			this.#closeWithMessage(Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_DELETED'));
		}

		/**
		 * A push, a reread and an answer may all find the office gone: the card closes and explains once.
		 * The answer to the own request lets the tab drop the office alone; a deletion found any other way
		 * may come with changes the tab has missed, so it reads everything anew.
		 *
		 * @param {string} message
		 * @param {{ isAnswered?: boolean }} [options]
		 */
		#closeWithMessage(message, { isAnswered = false } = {})
		{
			if (this.#isClosed)
			{
				return;
			}

			this.#isClosed = true;

			const { officeId, layoutWidget, parentWidget, onOfficeChanged, onOfficeDeleted } = this.props;

			showToast({ message }, parentWidget);
			layoutWidget.close();

			if (isAnswered && onOfficeDeleted)
			{
				onOfficeDeleted(officeId);

				return;
			}

			onOfficeChanged?.();
		}

		render()
		{
			return Box(
				{
					testId: this.getTestId(),
				},
				View(
					{
						style: {
							flex: 1,
						},
					},
					this.#renderContent(),
				),
				this.#renderMenuButton(),
			);
		}

		#renderMenuButton()
		{
			const { isLoading, office } = this.state;

			if (isLoading || !hasOfficeMenu(office))
			{
				return null;
			}

			const hasPhotos = hasOfficePhotos(office);

			return View(
				{
					testId: MORE_BUTTON_TEST_ID,
					ref: (ref) => {
						this.#moreButtonRef = ref;
					},
					style: {
						position: 'absolute',
						top: Indent.M.toNumber(),
						right: Component.paddingLr.toNumber(),
						width: MORE_BUTTON_SIZE,
						height: MORE_BUTTON_SIZE,
						borderRadius: MORE_BUTTON_SIZE / 2,
						alignItems: 'center',
						justifyContent: 'center',
						...(hasPhotos ? { backgroundColor: Color.baseBlackFixed.toHex(MORE_BUTTON_BACKING_OPACITY) } : {}),
					},
					onClick: () => this.#showMenu(),
				},
				IconView({
					icon: Icon.MORE,
					size: MORE_ICON_SIZE,
					color: hasPhotos ? Color.baseWhiteFixed : Color.base2,
				}),
			);
		}

		#renderContent()
		{
			const { isLoading, office, headerRevision, areaHeight } = this.state;

			if (isLoading)
			{
				return this.#renderLoading();
			}

			if (!office)
			{
				return this.#renderError();
			}

			const { employees, showNoAccess } = getVisibleEmployees(office, this.props.pinnedEmployee);

			if (!showNoAccess && employees.length > 0)
			{
				const canLoadMore = this.state.hasMoreEmployees && !this.props.pinnedEmployee;

				// The blocks above the staff scroll with it as its header: an expanded description would push a list
				// under fixed blocks off the sheet. The rows lie on the white of the block of the staff.
				return View(
					{
						style: {
							flex: 1,
							backgroundColor: Color.bgContentPrimary.toHex(),
						},
						onLayout: this.#handleListAreaLayout,
					},
					new EmployeeList({
						testId: this.getTestId(),
						employees,
						onItemClick: this.#openEmployeeProfile,
						onLoadMore: canLoadMore ? this.#loadMoreEmployees : null,
						headerKey: String(headerRevision),
						renderHeader: ({ testId }) => View(
							{
								style: {
									backgroundColor: Color.bgContentSecondary.toHex(),
								},
							},
							this.#renderOfficeBlock(office, true),
							this.#renderStaffHead(office.assignedCount, testId),
						),
					}),
				);
			}

			return View(
				{
					testId: this.getTestId('area'),
					style: {
						flex: 1,
						backgroundColor: Color.bgContentSecondary.toHex(),
					},
					onLayout: this.#handleAreaLayout,
				},
				ScrollView(
					{
						style: {
							flex: 1,
						},
					},
					// The block of the staff stands in the middle of the room the blocks above leave in the area. A
					// scrolled content does not stretch by itself, and a stretched one tells nothing of its own height,
					// so the sheet is fitted to the two parts of it measured apart. The head of the white block of the
					// staff goes with the part above, its rest stretches to the bottom of the area.
					View(
						{
							testId: this.getTestId('content'),
							style: {
								minHeight: areaHeight,
							},
						},
						View(
							{
								testId: this.getTestId('content-top'),
								onLayout: this.#handleTopLayout,
							},
							this.#renderOfficeBlock(office),
							this.#renderStaffHead(office.assignedCount),
						),
						View(
							{
								style: {
									flexGrow: 1,
									justifyContent: 'center',
									backgroundColor: Color.bgContentPrimary.toHex(),
								},
							},
							View(
								{
									testId: this.getTestId('content-staff'),
									onLayout: this.#handleStaffLayout,
								},
								this.#renderEmployeeBlock(employees, showNoAccess),
							),
						),
					),
				),
			);
		}

		/**
		 * The white block of the office: the photos, the title, the address and the description after it. Over the
		 * list of the staff the block tells where the first line of the description ends: the sheet is fitted to it.
		 *
		 * @param {object} office
		 * @param {boolean} [isListHeader]
		 * @return {object}
		 */
		#renderOfficeBlock(office, isListHeader = false)
		{
			const blocksAbove = [
				new PhotoStrip({
					testId: this.getTestId(),
					photos: office.photos ?? [],
				}),
				new OfficeHeader({
					testId: this.getTestId(),
					title: office.title,
					workingHours: office.workingHours,
					hasPhotos: hasOfficePhotos(office),
					hasMenu: hasOfficeMenu(office),
					onWorkingHoursClick: this.#openWorkingHours,
				}),
				new AddressBlock({
					testId: this.getTestId(),
					address: office.address,
					layoutWidget: this.props.layoutWidget,
				}),
			];

			return View(
				{
					style: {
						backgroundColor: Color.bgContentPrimary.toHex(),
						paddingBottom: Indent.XL3.toNumber(),
					},
				},
				...(isListHeader ? [View({ onLayout: this.#handleBlocksAboveLayout }, ...blocksAbove)] : blocksAbove),
				// Left out rather than drawn empty: a component whose render turns from a view to null keeps its view
				hasOfficeDescription(office) ? new DescriptionBlock({
					testId: this.getTestId(),
					description: office.description,
					isExpanded: this.state.isDescriptionExpanded,
					onExpand: this.#expandDescription,
					...(isListHeader ? { onFirstLineLayout: this.#handleDescriptionLineLayout } : {}),
				}) : null,
			);
		}

		/**
		 * The head of the white block of the staff, apart from the gray gap above it.
		 *
		 * @param {?number} assignedCount
		 * @param {string} [testId]
		 * @return {object}
		 */
		#renderStaffHead(assignedCount, testId)
		{
			return View(
				{
					...(testId ? { testId } : {}),
					style: {
						backgroundColor: Color.bgContentPrimary.toHex(),
						marginTop: Component.cardListGap.toNumber(),
					},
				},
				this.#renderAssignedCount(assignedCount),
			);
		}

		#expandDescription = () => {
			this.setState({
				isDescriptionExpanded: true,
				headerRevision: this.state.headerRevision + 1,
			});
		};

		#openWorkingHours = async (status) => {
			if (this.#isHoursOpening)
			{
				return;
			}

			this.#isHoursOpening = true;

			try
			{
				await openWorkingHoursSheet({ status, parentWidget: this.props.layoutWidget });
			}
			catch (error)
			{
				console.error(error);
			}
			finally
			{
				this.#isHoursOpening = false;
			}
		};

		#handleAreaLayout = ({ height }) => {
			this.#areaHeight = height;

			if (height !== this.state.areaHeight)
			{
				this.setState({ areaHeight: height });
			}

			this.#fitSheetToContent();
		};

		#handleTopLayout = ({ height }) => {
			this.#topHeight = height;
			this.#fitSheetToContent();
		};

		#handleStaffLayout = ({ height }) => {
			this.#staffHeight = height;
			this.#fitSheetToContent();
		};

		#handleListAreaLayout = ({ height }) => {
			this.#listAreaHeight = height;
			this.#fitSheetToDescriptionLine();
		};

		#handleBlocksAboveLayout = ({ height }) => {
			this.#blocksAboveHeight = height;
			this.#fitSheetToDescriptionLine();
		};

		#handleDescriptionLineLayout = ({ bottom }) => {
			this.#descriptionLineBottom = bottom;
			this.#fitSheetToDescriptionLine();
		};

		/**
		 * The sheet is fitted to the folded description: an expanded one is scrolled to, the sheet does not grow by itself.
		 */
		#fitSheetToContent()
		{
			if (this.state.isDescriptionExpanded)
			{
				return;
			}

			if (this.#sheetHeight <= 0 || this.#areaHeight <= 0 || this.#topHeight <= 0 || this.#staffHeight <= 0)
			{
				return;
			}

			this.#growSheetToHold(this.#topHeight + this.#staffHeight, this.#areaHeight);
		}

		/**
		 * Over the list of the staff the sheet is fitted to the first line of the folded description alone: the rest
		 * of it and the staff are reached by scrolling, so the half sheet rises no higher than the line needs.
		 */
		#fitSheetToDescriptionLine()
		{
			if (this.state.isDescriptionExpanded || !hasOfficeDescription(this.state.office))
			{
				return;
			}

			if (
				this.#sheetHeight <= 0
				|| this.#listAreaHeight <= 0
				|| this.#blocksAboveHeight <= 0
				|| this.#descriptionLineBottom <= 0
			)
			{
				return;
			}

			this.#growSheetToHold(this.#blocksAboveHeight + this.#descriptionLineBottom, this.#listAreaHeight);
		}

		/**
		 * @param {number} contentHeight what the area under the sheet chrome has to show
		 * @param {number} areaHeight the area as it is now
		 */
		#growSheetToHold(contentHeight, areaHeight)
		{
			// Until the card resizes the sheet, the height around the area is read anew: the first frames of an opening
			// sheet come at another height. Once resized, the area follows the animation, and the height is kept.
			if (!this.#hasResizedSheet)
			{
				this.#chromeHeight = this.#sheetHeight - areaHeight;
			}

			const fittedHeight = getFittedSheetHeight({
				contentHeight,
				chromeHeight: this.#chromeHeight,
				screenHeight: device?.screen?.height,
			});

			if (fittedHeight <= this.#sheetHeight + SHEET_HEIGHT_TOLERANCE)
			{
				return;
			}

			this.#resizeSheet(fittedHeight);
		}

		#restoreSheetHeight()
		{
			const { sheetHeight = 0 } = this.props;

			// the sheet does not move under an expanded description: a reread of the office changes nothing there
			if (this.state.isDescriptionExpanded)
			{
				return;
			}

			if (this.#sheetHeight > sheetHeight)
			{
				this.#resizeSheet(sheetHeight);
			}
		}

		#resizeSheet(height)
		{
			this.#sheetHeight = height;
			this.#hasResizedSheet = true;

			const { layoutWidget } = this.props;
			layoutWidget.setBottomSheetParams({ mediumPositionHeight: height });
			layoutWidget.setBottomSheetHeight(height);
		}

		#renderAssignedCount(assignedCount)
		{
			return Text4({
				testId: this.getTestId('assigned-count'),
				text: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_ASSIGNED_COUNT', {
					'#COUNT#': String(assignedCount ?? 0),
				}),
				color: Color.base3,
				style: {
					marginHorizontal: Component.paddingLr.toNumber(),
					marginTop: Indent.XL2.toNumber(),
					marginBottom: Indent.M.toNumber(),
				},
			});
		}

		#renderEmployeeBlock(employees, showNoAccess)
		{
			if (showNoAccess)
			{
				return new NoAccessBlock({
					testId: this.getTestId(),
					requestStatus: this.state.office?.accessRequestStatus ?? NO_ACCESS_REQUEST_STATUS,
					isSending: this.state.isRequestingAccess === true,
					onRequest: () => this.#requestAccess(),
				});
			}

			const canLoadMore = this.state.hasMoreEmployees && !this.props.pinnedEmployee;

			return new EmployeeList({
				testId: this.getTestId(),
				employees,
				onItemClick: this.#openEmployeeProfile,
				onLoadMore: canLoadMore ? this.#loadMoreEmployees : null,
			});
		}

		#openEmployeeProfile = async ({ employee }) => {
			const UserProfile = (await requireLazy(USER_PROFILE_EXTENSION))?.UserProfile;

			if (this.#isUnmounted)
			{
				return;
			}

			void UserProfile?.open({
				ownerId: employee.id,
				parentWidget: this.props.layoutWidget,
				analyticsSection: PROFILE_ANALYTICS_SECTION,
			});
		};

		#renderLoading()
		{
			return View(
				{
					testId: this.getTestId('loading'),
					style: {
						paddingHorizontal: Component.paddingLr.toNumber(),
						paddingTop: Indent.XL.toNumber(),
					},
				},
				Line(180, 20),
				Line(120, 14, Indent.M.toNumber()),
			);
		}

		#renderError()
		{
			return StatusBlock({
				testId: this.getTestId('error'),
				title: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_ERROR_TITLE'),
				description: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_ERROR_DESCRIPTION'),
			});
		}
	}

	module.exports = { OfficeDetailView, getVisibleEmployees, hasOfficePhotos };
});
