/**
 * @module stafftrack/ajax/base
 */
jn.define('stafftrack/ajax/base', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');

	/**
	 * @class BaseAjax
	 * @abstract
	 */
	class BaseAjax
	{
		/**
		 * @abstract
		 * @return {String}
		 */
		getEndpoint()
		{
			throw new Error('Abstract method must be implemented in child class');
		}

		/**
		 * @param {String} action
		 * @param {Object|null} ajaxParams
		 * @return {Promise<Object,void>}
		 */
		fetch(action, ajaxParams = null)
		{
			return new Promise((resolve) => {
				const endpoint = `${this.getEndpoint()}.${action}`;

				// eslint-disable-next-line no-undef
				new RunActionExecutor(endpoint, ajaxParams)
					.setHandler((result) => resolve(result))
					.call(false)
					.catch((error) => {
						console.error(error);

						const failureAnswer = this.getTransportFailureAnswer();
						if (failureAnswer)
						{
							resolve(failureAnswer);
						}
					})
				;
			});
		}

		/**
		 * A transport failure never reaches the handler. A transport that answers it here lets its
		 * callers tell a failure from an answer; the others keep the promise pending, as before.
		 * @return {Object|null}
		 */
		getTransportFailureAnswer()
		{
			return null;
		}
	}

	module.exports = { BaseAjax };
});