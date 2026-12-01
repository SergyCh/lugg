/**
 * @module stafftrack/layout/check-in-v3/inline-form/src/files-button
 */
jn.define('stafftrack/layout/check-in-v3/inline-form/src/files-button', (require, exports, module) => {
	const { Icon } = require('ui-system/blocks/icon');
	const { withTheme } = require('layout/ui/fields/theme');
	const { InlinePreviewAction } = require('stafftrack/layout/check-in-v3/inline-form/src/inline-view');

	/**
	 * @param {{ field: object }} props
	 */
	const FilesButtonTheme = ({ field }) => {
		const value = field.getValue();
		const count = field.isEmpty() || !Array.isArray(value) ? 0 : value.length;
		const hasFiles = count > 0;

		return InlinePreviewAction({
			testId: `${field.testId}-${hasFiles ? 'attached' : 'empty'}`,
			icon: Icon.ATTACH,
			isActive: hasFiles,
			onClick: field.getContentClickHandler(),
			counter: hasFiles ? count : null,
		});
	};

	/**
	 * @param {Function} FileFieldClass
	 * @return {function(object): object}
	 */
	const createFilesButtonField = (FileFieldClass) => {
		class FilesButtonFieldClass extends FileFieldClass
		{
			async onAddFile(addedFiles)
			{
				this.isChangeQueued = false;
				this.props.onFilesAddingChange?.(true);

				try
				{
					await super.onAddFile(addedFiles);
				}
				finally
				{
					this.props.onFilesAddingChange?.(false, this.isChangeQueued);
				}
			}

			async resolveICloudFiles(files)
			{
				const resolvedFiles = await super.resolveICloudFiles(files);
				this.isChangeQueued = false;

				return resolvedFiles;
			}

			handleChange(...values)
			{
				this.isChangeQueued = true;

				return super.handleChange(...values);
			}
		}

		return withTheme(FilesButtonFieldClass, FilesButtonTheme);
	};

	module.exports = { createFilesButtonField };
});
