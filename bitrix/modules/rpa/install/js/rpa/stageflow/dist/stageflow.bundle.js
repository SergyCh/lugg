this.BX = this.BX || {};
(function (exports,main_core,rpa_manager) {
	'use strict';

	function _templateObject2() {
	  var data = babelHelpers.taggedTemplateLiteral(["<div \n\t\t\t\t\tclass=\"rpa-stageflow-stage\" \n\t\t\t\t\tdata-stage-id=\"", "\" \n\t\t\t\t\tonmouseenter=\"", "\" \n\t\t\t\t\tonmouseleave=\"", "\"\n\t\t\t\t\tonclick=\"", "\"\n\t\t\t\t>\n\t\t\t\t<div class=\"rpa-stageflow-stage-item\">\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t</div>"]);

	  _templateObject2 = function _templateObject2() {
	    return data;
	  };

	  return data;
	}

	function _templateObject() {
	  var data = babelHelpers.taggedTemplateLiteral(["<div style=\"border-image: ", ";\" class=\"rpa-stageflow-stage-item-text\">", "</div>"]);

	  _templateObject = function _templateObject() {
	    return data;
	  };

	  return data;
	}
	var Stage =
	/*#__PURE__*/
	function () {
	  function Stage(_ref) {
	    var id = _ref.id,
	        name = _ref.name,
	        color = _ref.color,
	        backgroundColor = _ref.backgroundColor,
	        isFilled = _ref.isFilled,
	        events = _ref.events;
	    babelHelpers.classCallCheck(this, Stage);
	    babelHelpers.defineProperty(this, "backgroundImage", 'url(data:image/svg+xml;charset=US-ASCII,%3Csvg%20width%3D%2216px%22%20height%3D%2232px%22%20viewBox%3D%220%200%2016%2032%22%20version%3D%221.1%22%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20xmlns%3Axlink%3D%22http%3A//www.w3.org/1999/xlink%22%3E%3Cdefs%3E%3Cpath%20d%3D%22M0%2C2.99610022%20C0%2C1.34139976%201.3355407%2C0%202.99805158%2C0%20L6.90478569%2C0%20C8.56056385%2C0%2010.3661199%2C1.25756457%2010.9371378%2C2.80757311%20L16%2C16.5505376%20L11.0069874%2C29.2022189%20C10.3971821%2C30.7473907%208.56729657%2C32%206.90478569%2C32%20L2.99805158%2C32%20C1.34227341%2C32%200%2C30.6657405%200%2C29.0038998%20L0%2C2.99610022%20Z%22%20id%3D%22Bg%22/%3E%3C/defs%3E%3Cg%20id%3D%22Bar%22%20stroke%3D%22none%22%20fill-rule%3D%22evenodd%22%3E%3Cmask%20fill%3D%22white%22%20id%3D%22mask%22%3E%3Cuse%20xlink%3Ahref%3D%22%23Bg%22/%3E%3C/mask%3E%3Cuse%20fill%3D%22#COLOR2#%22%20xlink%3Ahref%3D%22%23Bg%22/%3E%3Cpolygon%20id%3D%22Ln%22%20fill%3D%22#COLOR1#%22%20mask%3D%22url%28%23mask%29%22%20points%3D%220%2030%2016%2030%2016%2032%200%2032%22/%3E%3C/g%3E%3C/svg%3E) 3 10 3 3 fill repeat');
	    this.id = id;
	    this.name = name;
	    this.color = color;
	    this.backgroundColor = backgroundColor;
	    this.isFilled = isFilled;
	    this.events = events;
	  }

	  babelHelpers.createClass(Stage, [{
	    key: "getId",
	    value: function getId() {
	      return this.id;
	    }
	  }, {
	    key: "getName",
	    value: function getName() {
	      return this.name;
	    }
	  }, {
	    key: "getColor",
	    value: function getColor() {
	      return this.color;
	    }
	  }, {
	    key: "render",
	    value: function render() {
	      if (this.node) {
	        this.textNode.style.backgroundImage = this.getBackgroundImage();
	      } else {
	        this.textNode = main_core.Tag.render(_templateObject(), this.getBackgroundImage(), this.getName());
	        this.node = main_core.Tag.render(_templateObject2(), this.getId(), this.onMouseEnter.bind(this), this.onMouseLeave.bind(this), this.onClick.bind(this), this.textNode);
	      }

	      this.textNode.style.color = rpa_manager.Manager.calculateTextColor('#' + this.color);
	      return this.node;
	    }
	  }, {
	    key: "getBackgroundImage",
	    value: function getBackgroundImage() {
	      var color = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : null;
	      var isFilled = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : null;

	      if (!color) {
	        color = this.getColor();
	      }

	      if (main_core.Type.isNull(isFilled)) {
	        isFilled = this.isFilled;
	      }

	      var image = this.backgroundImage.replace('#COLOR1#', encodeURIComponent('#' + color));

	      if (isFilled) {
	        image = image.replace('#COLOR2#', encodeURIComponent('#' + color));
	      } else {
	        image = image.replace('#COLOR2#', encodeURIComponent('#' + this.backgroundColor));
	      }

	      return image;
	    }
	  }, {
	    key: "onMouseEnter",
	    value: function onMouseEnter() {
	      if (main_core.Type.isFunction(this.events.onMouseEnter)) {
	        this.events.onMouseEnter(this);
	      }
	    }
	  }, {
	    key: "onMouseLeave",
	    value: function onMouseLeave() {
	      if (main_core.Type.isFunction(this.events.onMouseLeave)) {
	        this.events.onMouseLeave(this);
	      }
	    }
	  }, {
	    key: "onClick",
	    value: function onClick() {
	      if (main_core.Type.isFunction(this.events.onClick)) {
	        this.events.onClick(this);
	      }
	    }
	  }, {
	    key: "addBackLight",
	    value: function addBackLight(color) {
	      if (this.textNode) {
	        this.textNode.style.borderImage = this.getBackgroundImage(color, true);
	        this.textNode.style.color = rpa_manager.Manager.calculateTextColor('#' + color);
	      }
	    }
	  }, {
	    key: "removeBackLight",
	    value: function removeBackLight() {
	      if (this.textNode) {
	        this.textNode.style.borderImage = this.getBackgroundImage();
	        this.textNode.style.color = rpa_manager.Manager.calculateTextColor('#' + this.color);
	      }
	    }
	  }], [{
	    key: "create",
	    value: function create(data) {
	      if (main_core.Type.isPlainObject(data) && data.id && data.name && data.color && data.backgroundColor) {
	        data.id = main_core.Text.toInteger(data.id);
	        data.name = data.name.toString();
	        data.color = data.color.toString();
	        data.backgroundColor = data.backgroundColor.toString();

	        if (!main_core.Type.isPlainObject(data.events)) {
	          data.events = {};
	        }

	        if (!main_core.Type.isBoolean(data.isFilled)) {
	          data.isFilled = false;
	        }

	        if (data.id > 0) {
	          return new Stage(data);
	        }
	      }

	      return null;
	    }
	  }]);
	  return Stage;
	}();

	function _templateObject$1() {
	  var data = babelHelpers.taggedTemplateLiteral(["<div class=\"rpa-stageflow-container\"></div>"]);

	  _templateObject$1 = function _templateObject() {
	    return data;
	  };

	  return data;
	}
	var Chart =
	/*#__PURE__*/
	function () {
	  function Chart(params) {
	    var stages = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : [];
	    babelHelpers.classCallCheck(this, Chart);
	    babelHelpers.defineProperty(this, "currentStage", 0);
	    babelHelpers.defineProperty(this, "isActive", false);

	    if (main_core.Type.isPlainObject(params)) {
	      if (main_core.Type.isString(params.backgroundColor) && params.backgroundColor.length === 6) {
	        this.backgroundColor = params.backgroundColor;
	      }

	      if (params.currentStage) {
	        this.currentStage = main_core.Text.toInteger(params.currentStage);
	      }

	      if (main_core.Type.isBoolean(params.isActive)) {
	        this.isActive = params.isActive;
	      }

	      if (main_core.Type.isFunction(params.onStageChange)) {
	        this.onStageChange = params.onStageChange;
	      }
	    }

	    if (main_core.Type.isArray(stages)) {
	      this.fillStages(stages);
	    }

	    if (!this.currentStage && this.stages.length > 0) {
	      this.currentStage = this.stages.keys().next().value;
	    }
	  }

	  babelHelpers.createClass(Chart, [{
	    key: "setCurrentStageId",
	    value: function setCurrentStageId(stageId) {
	      var _this = this;

	      this.currentStage = main_core.Text.toInteger(stageId);
	      var isFilled = this.currentStage > 0;
	      this.stages.forEach(function (stage) {
	        stage.isFilled = isFilled;

	        if (!isFilled) {
	          stage.removeBackLight();
	        } else {
	          stage.addBackLight(stage.getColor());
	        }

	        if (isFilled && stage.getId() === _this.currentStage) {
	          isFilled = false;
	        }

	        stage.render();
	      });
	      return this;
	    }
	  }, {
	    key: "fillStages",
	    value: function fillStages(stages) {
	      var _this2 = this;

	      var isFilled = this.currentStage > 0;
	      this.stages = new Map();
	      stages.forEach(function (data) {
	        data.isFilled = isFilled;
	        data.backgroundColor = _this2.backgroundColor;
	        data.events = {
	          onMouseEnter: _this2.onStageMouseHover.bind(_this2),
	          onMouseLeave: _this2.onStageMouseLeave.bind(_this2),
	          onClick: _this2.onStageClick.bind(_this2)
	        };
	        var stage = Stage.create(data);

	        if (stage) {
	          _this2.stages.set(stage.getId(), stage);
	        }

	        if (isFilled && stage.getId() === _this2.currentStage) {
	          isFilled = false;
	        }
	      });
	    }
	  }, {
	    key: "getStages",
	    value: function getStages() {
	      return this.stages;
	    }
	  }, {
	    key: "getStageById",
	    value: function getStageById(id) {
	      return this.stages.get(id);
	    }
	  }, {
	    key: "render",
	    value: function render() {
	      var container = this.renderContainer();
	      this.getStages().forEach(function (stage) {
	        container.appendChild(stage.render());
	      });
	      return container;
	    }
	  }, {
	    key: "renderContainer",
	    value: function renderContainer() {
	      if (this.container) {
	        main_core.Dom.clean(this.container);
	        return this.container;
	      }

	      this.container = main_core.Tag.render(_templateObject$1());
	      return this.container;
	    }
	  }, {
	    key: "onStageMouseHover",
	    value: function onStageMouseHover(stage) {
	      if (!this.isActive) {
	        return;
	      }

	      var _iteratorNormalCompletion = true;
	      var _didIteratorError = false;
	      var _iteratorError = undefined;

	      try {
	        for (var _iterator = this.stages[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true) {
	          var _step$value = babelHelpers.slicedToArray(_step.value, 2),
	              id = _step$value[0],
	              currentStage = _step$value[1];

	          currentStage.addBackLight(stage.getColor());

	          if (id === stage.getId()) {
	            break;
	          }
	        }
	      } catch (err) {
	        _didIteratorError = true;
	        _iteratorError = err;
	      } finally {
	        try {
	          if (!_iteratorNormalCompletion && _iterator.return != null) {
	            _iterator.return();
	          }
	        } finally {
	          if (_didIteratorError) {
	            throw _iteratorError;
	          }
	        }
	      }
	    }
	  }, {
	    key: "onStageMouseLeave",
	    value: function onStageMouseLeave(stage) {
	      if (!this.isActive) {
	        return;
	      }

	      var _iteratorNormalCompletion2 = true;
	      var _didIteratorError2 = false;
	      var _iteratorError2 = undefined;

	      try {
	        for (var _iterator2 = this.stages[Symbol.iterator](), _step2; !(_iteratorNormalCompletion2 = (_step2 = _iterator2.next()).done); _iteratorNormalCompletion2 = true) {
	          var _step2$value = babelHelpers.slicedToArray(_step2.value, 2),
	              id = _step2$value[0],
	              currentStage = _step2$value[1];

	          currentStage.removeBackLight();

	          if (id === stage.getId()) {
	            break;
	          }
	        }
	      } catch (err) {
	        _didIteratorError2 = true;
	        _iteratorError2 = err;
	      } finally {
	        try {
	          if (!_iteratorNormalCompletion2 && _iterator2.return != null) {
	            _iterator2.return();
	          }
	        } finally {
	          if (_didIteratorError2) {
	            throw _iteratorError2;
	          }
	        }
	      }
	    }
	  }, {
	    key: "onStageClick",
	    value: function onStageClick(stage) {
	      if (!this.isActive) {
	        return;
	      }

	      if (stage.getId() !== this.currentStage && main_core.Type.isFunction(this.onStageChange)) {
	        this.onStageChange(stage);
	      }
	    }
	  }]);
	  return Chart;
	}();

	var StageFlow = {
	  Chart: Chart,
	  Stage: Stage
	};

	exports.StageFlow = StageFlow;

}((this.BX.Rpa = this.BX.Rpa || {}),BX,BX.Rpa));
//# sourceMappingURL=stageflow.bundle.js.map
