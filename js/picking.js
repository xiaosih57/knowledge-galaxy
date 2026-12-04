/* =========================================================
   射线拾取（加固版）
   - 指针位移 / 时长 / 按钮类型多重判定，避免把拖拽当成点击
   - 先用收缩 10% 的包围球做粗筛，再做精确网格相交，降低边缘误点
   - 多次拾取做最小间隔限流，防止连点堆积弹窗
   - 悬停高亮节流刷新，离开画布时立即还原
   ========================================================= */
(function () {
  'use strict';

  var KS = window.KS;
  var CONFIG = KS.CONFIG;
  var LIMITS = CONFIG.LIMITS;
  var U = KS.Utils;
  var E = KS.Errors;

  var sceneApi = null;
  var loaderApi = null;
  var uiApi = null;
  var renderer = null;
  var camera = null;
  var raycaster = null;
  var listeners = [];
  var enabled = true;

  var downInfo = null;
  var lastPickTime = 0;
  var lastHoverAt = 0;
  var hoveredId = null;

  var _ndc = null;
  var _sphere = null;
  var _worldPos = null;

  function addListener(target, type, handler, options) {
    target.addEventListener(type, handler, options);
    listeners.push({ target: target, type: type, handler: handler, options: options });
  }

  function init(scene, loader, ui) {
    sceneApi = scene;
    loaderApi = loader;
    uiApi = ui;

    renderer = sceneApi.getRenderer();
    camera = sceneApi.getCamera();
    if (!renderer || !camera) throw new Error('拾取模块缺少渲染器或相机');

    raycaster = new THREE.Raycaster();
    raycaster.near = 0.5;
    raycaster.far = LIMITS.MAX_CAMERA_DISTANCE * 2;
    _ndc = new THREE.Vector2();
    _sphere = new THREE.Sphere(new THREE.Vector3(), 1);
    _worldPos = new THREE.Vector3();

    var canvas = renderer.domElement;
    canvas.style.touchAction = 'none';

    addListener(canvas, 'pointerdown', onPointerDown);
    addListener(canvas, 'pointerup', onPointerUp);
    addListener(canvas, 'pointercancel', onPointerCancel);
    addListener(canvas, 'pointerleave', onPointerLeave);

    var hoverHandler = U.throttle(function (event) {
      if (!enabled) return;
      var entry = performRaycast(event.clientX, event.clientY);
      var id = entry ? entry.data.id : null;
      if (id !== hoveredId) {
        hoveredId = id;
        loaderApi.setHover(id);
        canvas.style.cursor = id ? 'pointer' : 'grab';
      }
    }, 80);
    addListener(canvas, 'pointermove', hoverHandler);
  }

  function onPointerDown(event) {
    if (!enabled) return;
    if (!event.isPrimary) return;
    if (event.button !== 0) return;
    downInfo = {
      x: event.clientX,
      y: event.clientY,
      time: performance.now(),
      pointerId: event.pointerId
    };
  }

  function onPointerUp(event) {
    if (!enabled || !downInfo) return;
    if (event.pointerId !== downInfo.pointerId) return;

    var start = downInfo;
    downInfo = null;

    var now = performance.now();
    var dx = event.clientX - start.x;
    var dy = event.clientY - start.y;
    var moved = Math.sqrt(dx * dx + dy * dy);

    // 判定为点击：位移足够小、时长足够短、间隔足够大
    if (moved > LIMITS.PICK_MOVE_TOLERANCE) return;
    if (now - start.time > LIMITS.PICK_MAX_DURATION) return;
    if (now - lastPickTime < LIMITS.PICK_MIN_INTERVAL) return;

    lastPickTime = now;
    var entry = performRaycast(event.clientX, event.clientY);
    if (!entry) return;

    hideHover(); // 打开详情前清除悬停高亮，避免弹窗关闭后残留放大状态

    try {
      var summary = loaderApi.getSummary();
      uiApi.openDetail(entry.data, {
        related: loaderApi.getRelated(entry.data.id),
        packName: summary ? summary.name : '冻结预置包'
      });
    } catch (err) {
      E.report('pick-open-detail', err);
    }
  }

  function onPointerCancel() {
    downInfo = null;
    hideHover();
  }

  function onPointerLeave() {
    downInfo = null;
    hideHover();
  }

  function hideHover() {
    if (hoveredId !== null) {
      hoveredId = null;
      try { loaderApi.setHover(null); } catch (err) { /* ignore */ }
    }
    if (renderer && renderer.domElement) {
      renderer.domElement.style.cursor = 'grab';
    }
  }

  /**
   * 在屏幕坐标处执行拾取。
   * @returns {object|null} 命中的节点 entry
   */
  function performRaycast(clientX, clientY) {
    if (!raycaster || !camera || !loaderApi) return null;

    var rect = sceneApi.getCanvasRect();
    if (!rect || rect.width < 1 || rect.height < 1) return null;

    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    if (!isFinite(_ndc.x) || !isFinite(_ndc.y)) return null;
    if (Math.abs(_ndc.x) > 1.05 || Math.abs(_ndc.y) > 1.05) return null;

    var scene = sceneApi.getScene();
    if (!scene) return null;
    scene.updateMatrixWorld();

    raycaster.setFromCamera(_ndc, camera);

    var entries = loaderApi.getEntries();
    var best = null;
    var bestDistance = Infinity;

    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i];
      if (!entry || !entry.mesh) continue;
      if (entry.hidden) continue; // 阶段二：分组隐藏的星球不参与拾取，防止“看不见却点得到”

      entry.mesh.getWorldPosition(_worldPos);

      // 第一步：包围球粗筛（半径收缩 10%，牺牲少量边缘区域换取更低的误点率）
      _sphere.center.copy(_worldPos);
      _sphere.radius = Math.max(0.05, entry.radiusScale * 0.9);
      if (!raycaster.ray.intersectsSphere(_sphere)) continue;

      // 第二步：精确网格相交，只接受最近的命中
      var hits = raycaster.intersectObject(entry.mesh, false);
      if (hits.length > 0 && hits[0].distance < bestDistance) {
        bestDistance = hits[0].distance;
        best = entry;
      }
    }

    return best;
  }

  function getHoveredId() {
    return hoveredId;
  }

  function dispose() {
    for (var i = 0; i < listeners.length; i++) {
      var item = listeners[i];
      try { item.target.removeEventListener(item.type, item.handler, item.options); } catch (err) { /* ignore */ }
    }
    listeners = [];
    downInfo = null;
    hoveredId = null;
    sceneApi = null;
    loaderApi = null;
    uiApi = null;
    renderer = null;
    camera = null;
    raycaster = null;
    _ndc = null;
    _sphere = null;
    _worldPos = null;
  }

  window.KS.Picking = {
    init: init,
    pickAt: performRaycast,
    pickNodeIdAt: function (x, y) {
      var entry = performRaycast(x, y);
      return entry ? entry.data.id : null;
    },
    getHoveredId: getHoveredId,
    dispose: dispose
  };
})();
