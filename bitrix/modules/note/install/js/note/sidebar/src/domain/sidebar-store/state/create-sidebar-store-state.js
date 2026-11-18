import { reactive, ref } from 'ui.vue3';

export class SidebarStoreState
{
	constructor()
	{
		this.collections = ref([]);
		this.collectionsLoading = ref(false);
		this.collectionsCursor = ref(null);
		this.collectionsHasNextPage = ref(true);
		this.globalPermissions = reactive({
			canEditCollections: false,
			canEditGlobalPermissions: false,
			canImport: false,
			canImportWiki: false,
			hasManageableCollection: false,
		});
		this.selectedCollectionId = ref(null);
		this.selectedDocId = ref(null);
		this.selectedSharedView = ref(false);
		this.selectedArchiveView = ref(false);
		this.selectedRecycleBinView = ref(false);
		this.expandedDocs = reactive({});
		this.docsByParent = reactive({});
		this.docsLoadingByParent = reactive({});
		this.docsHasNextPageByParent = reactive({});
		this.docsOffsetByParent = reactive({});
		this.docsCursorByParent = reactive({});
		this.docsHydratedByParent = reactive({});
		this.docsStaleByParent = reactive({});
		this.docsRequestByParent = {};

		// Accessible-tree ("Shared with me") section — a branch namespace parallel to docsByParent,
		// keyed via sharedKey/sharedRootKey. The expanded flag lives here (not in feature uiState)
		// because the pull handler must read it to honour the lazy-load / mark-stale contract.
		this.sharedSectionExpanded = ref(false);
		this.sharedLoading = ref(false);
		this.sharedHydrated = ref(false);
		this.sharedStale = ref(false);
		// Bumped by every invalidation. A read that started before the bump must not report the
		// section fresh: its response predates the change that marked it stale. Plain counter —
		// nothing renders it.
		this.sharedStaleToken = 0;
		this.sharedHasNextPage = ref(false);
		this.sharedCursor = ref(null);
		this.sharedContainers = ref([]);
		this.sharedDocsByParent = reactive({});
		// Per-branch loading/cursor bookkeeping for the nested levels, mirroring docs*ByParent.
		// Root branches are excluded: they arrive with the section page and paginate globally.
		this.sharedDocsLoadingByParent = reactive({});
		this.sharedDocsHasNextPageByParent = reactive({});
		this.sharedDocsCursorByParent = reactive({});
		this.sharedDocsHydratedByParent = reactive({});
		this.sharedDocsRequestByParent = {};
		// Per-container disclosure, keyed by collectionId. Empty = every container collapsed by
		// default (mirrors the regular collection list), so the branch is revealed on demand.
		this.sharedExpandedContainers = reactive({});
		this.sharedRequest = null;
	}
}
