/**
 * @module note/kb/src/const
 */
jn.define('note/kb/src/const', (require, exports, module) => {
	// One list for both halves of the bridge: the page holds the second and only other copy of these
	// names. Direction comes from the white list of the bridge, not from the order here.
	const NoteKbEvent = Object.freeze({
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

	// The theme of the app travels twice: in the address of the first frame and in the event of every
	// return of the app from the background. Both halves read the known values from here.
	const NoteKbTheme = Object.freeze({
		LIGHT: 'light',
		DARK: 'dark',
	});

	const THEME_QUERY_PARAM = 'theme';

	/**
	 * @param {*} value theme as the app reports it
	 * @return {string} empty string when the value is none of the known ones
	 */
	function toKnownTheme(value)
	{
		return value === NoteKbTheme.LIGHT || value === NoteKbTheme.DARK ? value : '';
	}

	module.exports = { NoteKbEvent, NoteKbTheme, THEME_QUERY_PARAM, toKnownTheme };
});
