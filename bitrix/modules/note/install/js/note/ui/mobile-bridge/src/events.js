// The second and only other copy of the names of the bridge: the first lives in the shell, in
// `note/install/mobileapp/note/extensions/note/kb/src/const.js`. A third copy anywhere would let the
// two halves drift apart without a word.
export const NoteBridgeEvent = Object.freeze({
	// page -> shell
	PAGE_READY: 'note:page:ready',
	NAVIGATION_STATE: 'note:navigation:state',
	LINK_OPEN: 'note:link:open',
	FILE_OPEN: 'note:file:open',
	FILE_PICK: 'note:file:pick',
	FILE_TEXT_PICK: 'note:file:text:pick',
	FILE_UPLOAD_CANCEL: 'note:file:upload:cancel',

	// shell -> page
	NAVIGATION_BACK: 'note:navigation:back',
	THEME: 'note:theme',
	FILE_PICKED: 'note:file:picked',
	FILE_TEXT_PICKED: 'note:file:text:picked',
	FILE_UPLOAD_PROGRESS: 'note:file:upload:progress',
	FILE_UPLOAD_DONE: 'note:file:upload:done',
	FILE_UPLOAD_FAILED: 'note:file:upload:failed',
});
