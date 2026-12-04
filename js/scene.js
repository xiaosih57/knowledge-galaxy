/* =========================================================
   Three.js 三维底座
   - 场景 / 相机 / 渲染器 / 轨道控制器
   - 相机视距硬边界 + 每帧相机保护（NaN、越界、目标点漂移）
   - 背景粒子系统（性能模式可降级）
   - 渲染循环内单回调隔离：某个回调出错只摘除该回调，不拖垮整帧
   ========================================================= */
(function () {
  'use strict';

  var KS = window.KS;
  var CONFIG = KS.CONFIG;
  var U = KS.Utils;
  var E = KS.Errors;
  var LIMITS = CONFIG.LIMITS;

  var scene = null;
  var camera = null;
  var renderer = null;
  var controls = null;
  var container = null;
  var particles = null;
  var glowTexture = null;

  var frameCallbacks = [];
  var statsListener = null;
  var resizeHandler = null;

  var rafId = 0;
  var running = false;
  var lastTs = 0;
  var frames = 0;
  var fpsStart = 0;
  var fps = 0;
  var renderErrors = 0;
  var perfMode = false;
  var defaultCameraDistance = LIMITS.DEFAULT_CAMERA_DISTANCE; // 阶段九：随目标半径动态缩放的默认视距

  var _projectVec = null;

  /* ------------------------- 初始化 ------------------------- */

  function supportsWebGL() {
    try {
      var canvas = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
    } catch (err) {
      return false;
    }
  }

  function init(el) {
    container = el;
    if (!container) {
      E.report('scene-init', new Error('未找到画布容器'));
      return false;
    }
    if (typeof window.THREE === 'undefined') {
      E.report('scene-init', new Error('Three.js 未加载'));
      return false;
    }
    if (!supportsWebGL()) {
      E.report('scene-init', new Error('当前环境不支持 WebGL'));
      return false;
    }

    scene = new THREE.Scene();
    scene.background = new THREE.Color(CONFIG.COLORS.background);
    scene.fog = new THREE.FogExp2(CONFIG.COLORS.fog, 0.0016);

    camera = new THREE.PerspectiveCamera(50, 1, 0.5, 900);
    _projectVec = new THREE.Vector3();

    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LIMITS.MAX_PIXEL_RATIO));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.setAttribute('aria-label', '三维知识星图渲染画布');
    renderer.domElement.style.cursor = 'grab';
    container.appendChild(renderer.domElement);

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;          // 阻尼：抑制拖拽惯性造成的视角漂移
    controls.dampingFactor = 0.075;
    controls.rotateSpeed = 0.55;
    controls.zoomSpeed = 0.7;
    controls.enablePan = false;             // 阶段一关闭平移，避免目标点被拖离视野
    controls.minDistance = LIMITS.MIN_CAMERA_DISTANCE;
    controls.maxDistance = LIMITS.MAX_CAMERA_DISTANCE;
    controls.minPolarAngle = LIMITS.MIN_POLAR_ANGLE;
    controls.maxPolarAngle = LIMITS.MAX_POLAR_ANGLE;
    controls.target.set(0, 0, 0);

    addLights();
    resetView();
    bindResize();
    buildParticles(LIMITS.MAX_PARTICLES_HIGH);
    start();

    return true;
  }

  function addLights() {
    var hemi = new THREE.HemisphereLight(0x93c5fd, 0x0b1020, 0.72);
    scene.add(hemi);

    var dir = new THREE.DirectionalLight(0xffffff, 0.78); // 阶段1.5：强度 0.92 → 0.78（降 15%）
    dir.position.set(28, 38, 26);
    scene.add(dir);

    var accentA = new THREE.PointLight(0x6366f1, 0.94, 150); // 阶段1.5：强度 1.1 → 0.94（降 15%）
    accentA.position.set(-32, -18, 20);
    scene.add(accentA);

    var accentB = new THREE.PointLight(0x22d3ee, 0.72, 150); // 阶段1.5：强度 0.85 → 0.72（降 15%）
    accentB.position.set(26, -10, -30);
    scene.add(accentB);
  }

  /* ------------------------- 相机 ------------------------- */

  function resetView() {
    if (!camera || !controls) return;
    var d = defaultCameraDistance;
    var dir = new THREE.Vector3(0, 0.34, 0.94).normalize();
    camera.position.copy(dir.multiplyScalar(d));
    controls.target.set(0, 0, 0);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    controls.update();
  }

  /** 阶段九：设置默认视距（载入新星系后按目标半径重置相机），非法值回落基准 46 */
  function setDefaultCameraDistance(distance) {
    var d = Number(distance);
    if (isFinite(d)) {
      defaultCameraDistance = U.clamp(d, LIMITS.MIN_CAMERA_DISTANCE, LIMITS.MAX_CAMERA_DISTANCE, LIMITS.DEFAULT_CAMERA_DISTANCE);
    }
  }

  function getDefaultCameraDistance() {
    return defaultCameraDistance;
  }

  function getCameraDistance() {
    if (!camera || !controls) return 0;
    var d = camera.position.distanceTo(controls.target);
    return isFinite(d) ? d : 0;
  }

  /**
   * 学习闭环：相机聚焦到指定世界坐标（复习顺序点击星球时用）。
   * 保持当前观察方向与视距，仅把目标点移到该坐标，相机随之平移。
   */
  function focusOn(x, y, z) {
    if (!camera || !controls) return false;
    var tx = Number(x);
    var ty = Number(y);
    var tz = Number(z);
    if (!isFinite(tx) || !isFinite(ty) || !isFinite(tz)) return false;

    var offset = camera.position.clone().sub(controls.target);
    var dist = offset.length();
    if (!isFinite(dist) || dist < 0.0001) dist = defaultCameraDistance;

    var dir = offset.normalize();
    controls.target.set(tx, ty, tz);
    camera.position.set(tx, ty, tz).add(dir.multiplyScalar(dist));
    camera.lookAt(tx, ty, tz);
    controls.update();
    return true;
  }

  /**
   * 相机保护：每帧执行。
   * 1. 位置 / 旋转出现 NaN 时强制复位
   * 2. 视距越界时沿视线方向拉回
   * 3. 目标点漂移时限制在安全范围
   */
  function cameraProtection() {
    if (!camera || !controls) return;

    var p = camera.position;
    var t = controls.target;
    if (!U.isFiniteNumber(p.x) || !U.isFiniteNumber(p.y) || !U.isFiniteNumber(p.z) ||
        !U.isFiniteNumber(t.x) || !U.isFiniteNumber(t.y) || !U.isFiniteNumber(t.z)) {
      E.report('camera-guard', new Error('相机参数出现非法值，已自动复位'), { silent: true });
      resetView();
      return;
    }

    // 目标点硬限制（enablePan 已关闭，这里仍做兜底）
    t.x = U.clamp(t.x, -LIMITS.MAX_CAMERA_TARGET, LIMITS.MAX_CAMERA_TARGET, 0);
    t.y = U.clamp(t.y, -LIMITS.MAX_CAMERA_TARGET, LIMITS.MAX_CAMERA_TARGET, 0);
    t.z = U.clamp(t.z, -LIMITS.MAX_CAMERA_TARGET, LIMITS.MAX_CAMERA_TARGET, 0);

    var offset = p.clone().sub(t);
    var dist = offset.length();
    if (!isFinite(dist) || dist < 0.0001) {
      resetView();
      return;
    }
    if (dist < LIMITS.MIN_CAMERA_DISTANCE) {
      camera.position.copy(t).add(offset.setLength(LIMITS.MIN_CAMERA_DISTANCE));
      controls.update();
    } else if (dist > LIMITS.MAX_CAMERA_DISTANCE) {
      camera.position.copy(t).add(offset.setLength(LIMITS.MAX_CAMERA_DISTANCE));
      controls.update();
    }
  }

  /* ------------------------- 背景粒子 ------------------------- */

  function getGlowTexture() {
    if (glowTexture) return glowTexture;
    try {
      var size = 64;
      var canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      var ctx = canvas.getContext('2d');
      var gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      gradient.addColorStop(0, 'rgba(255,255,255,1)');
      gradient.addColorStop(0.35, 'rgba(255,255,255,0.55)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, size, size);
      glowTexture = new THREE.CanvasTexture(canvas);
      return glowTexture;
    } catch (err) {
      E.report('glow-texture', err);
      return null;
    }
  }

  function disposeParticles() {
    if (!particles) return;
    try {
      scene.remove(particles);
      if (particles.geometry) particles.geometry.dispose();
      if (particles.material) particles.material.dispose();
    } catch (err) {
      E.report('particles-dispose', err);
    }
    particles = null;
  }

  function buildParticles(count, opacity) {
    if (!scene) return;
    disposeParticles();

    var total = Math.max(0, Math.min(count, LIMITS.MAX_PARTICLES_HIGH));
    if (total === 0) return;

    // 阶段五：背景粒子不透明度可调（性能模式弱化特效时降低），非法值回落默认高画质值
    var particleOpacity = U.isFiniteNumber(opacity) ? opacity : CONFIG.VISUAL.PARTICLE_OPACITY_HIGH;

    try {
      var positions = new Float32Array(total * 3);
      var colors = new Float32Array(total * 3);
      var palette = [
        new THREE.Color(0x8ea2ff),
        new THREE.Color(0x67e8f9),
        new THREE.Color(0xc7d2fe),
        new THREE.Color(0xf0abfc)
      ];

      for (var i = 0; i < total; i++) {
        // 球壳分布：内层较密、外层较疏，形成纵深
        var radius = 55 + Math.pow(Math.random(), 0.6) * 210;
        var theta = Math.random() * Math.PI * 2;
        var phi = Math.acos(2 * Math.random() - 1);
        positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = radius * Math.cos(phi);
        positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

        var color = palette[Math.floor(Math.random() * palette.length)];
        colors[i * 3] = color.r;
        colors[i * 3 + 1] = color.g;
        colors[i * 3 + 2] = color.b;
      }

      var geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      var material = new THREE.PointsMaterial({
        size: 1.35,
        map: getGlowTexture(),
        transparent: true,
        opacity: particleOpacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexColors: true,
        sizeAttenuation: true
      });

      particles = new THREE.Points(geometry, material);
      particles.frustumCulled = false;
      particles.rotation.set(0, 0, 0);
      scene.add(particles);
    } catch (err) {
      E.report('particles-build', err);
      disposeParticles();
    }
  }

  /* ------------------------- 渲染循环 ------------------------- */

  function start() {
    if (running || !renderer) return;
    running = true;
    lastTs = 0;
    frames = 0;
    fpsStart = 0;
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function loop(ts) {
    if (!running) return;
    rafId = requestAnimationFrame(loop);

    try {
      var dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
      lastTs = ts;

      controls.update();
      cameraProtection();

      if (particles) {
        particles.rotation.y += dt * 0.012;
        particles.rotation.x = Math.sin(ts * 0.00002) * 0.04;
      }

      // 每帧回调逐个隔离：单个回调异常不影响其他模块与渲染主链路
      for (var i = 0; i < frameCallbacks.length; i++) {
        try {
          frameCallbacks[i](dt, ts);
        } catch (err) {
          E.report('frame-callback', err);
          frameCallbacks.splice(i, 1);
          i -= 1;
        }
      }

      renderer.render(scene, camera);

      frames += 1;
      if (!fpsStart) fpsStart = ts;
      if (ts - fpsStart >= 500) {
        var elapsed = ts - fpsStart;
        fps = Math.round((frames * 1000) / elapsed);
        frames = 0;
        fpsStart = ts;
        emitStats();
      }
    } catch (err) {
      renderErrors += 1;
      E.report('render-loop', err);
      // 连续 3 次渲染失败则安全停机，避免错误风暴拖死浏览器
      if (renderErrors >= 3) {
        stop();
        if (KS.UI && typeof KS.UI.setSceneFallback === 'function') {
          KS.UI.setSceneFallback(true, '渲染循环连续异常，已安全停止。请刷新页面或查看自检面板。');
        }
      }
    }
  }

  function emitStats() {
    if (!statsListener || !renderer) return;
    try {
      var info = renderer.info && renderer.info.render ? renderer.info.render : { calls: 0, triangles: 0 };
      statsListener({
        fps: fps,
        distance: getCameraDistance(),
        calls: info.calls || 0,
        triangles: info.triangles || 0,
        perfMode: perfMode
      });
    } catch (err) {
      E.report('stats-listener', err);
    }
  }

  /* ------------------------- 尺寸 / 坐标 ------------------------- */

  function resize() {
    if (!renderer || !container) return;
    try {
      var width = Math.max(1, container.clientWidth || 0);
      var height = Math.max(1, container.clientHeight || 0);
      if (!camera) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    } catch (err) {
      E.report('resize', err);
    }
  }

  function bindResize() {
    var debouncedResize = U.debounce(resize, 90);

    if (typeof ResizeObserver !== 'undefined' && container) {
      try {
        var observer = new ResizeObserver(debouncedResize);
        observer.observe(container);
        resizeHandler = { observer: observer, handler: debouncedResize };
      } catch (err) {
        E.report('resize-observer', err);
      }
    }

    if (!resizeHandler) {
      var handler = function () { debouncedResize(); };
      window.addEventListener('resize', handler);
      resizeHandler = { observer: null, handler: handler };
    }

    resize();
  }

  function unbindResize() {
    if (!resizeHandler) return;
    try {
      if (resizeHandler.observer) {
        resizeHandler.observer.disconnect();
      } else {
        window.removeEventListener('resize', resizeHandler.handler);
      }
    } catch (err) {
      E.report('resize-unbind', err);
    }
    resizeHandler = null;
  }

  /** 世界坐标投影到画布相对坐标（用于 DOM 标签定位） */
  function project(vec3, out) {
    var result = out || { x: 0, y: 0, z: 0, visible: false };
    if (!camera || !container || !vec3) {
      result.visible = false;
      return result;
    }
    camera.updateMatrixWorld();
    _projectVec.copy(vec3).project(camera);
    result.x = (_projectVec.x * 0.5 + 0.5) * (container.clientWidth || 1);
    result.y = (-_projectVec.y * 0.5 + 0.5) * (container.clientHeight || 1);
    result.z = _projectVec.z;
    result.visible = _projectVec.z > -1 && _projectVec.z < 1 &&
      isFinite(result.x) && isFinite(result.y);
    return result;
  }

  function getCanvasRect() {
    if (!renderer) return { left: 0, top: 0, width: 0, height: 0 };
    return renderer.domElement.getBoundingClientRect();
  }

  /* ------------------------- 对外接口 ------------------------- */

  function addFrameCallback(fn) {
    if (typeof fn !== 'function') return function () {};
    frameCallbacks.push(fn);
    return function () {
      var index = frameCallbacks.indexOf(fn);
      if (index >= 0) frameCallbacks.splice(index, 1);
    };
  }

  function setStatsListener(fn) {
    statsListener = typeof fn === 'function' ? fn : null;
  }

  function setPerformanceMode(enabled) {
    perfMode = enabled === true;
    if (renderer) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, perfMode ? 1.25 : LIMITS.MAX_PIXEL_RATIO));
      // 阶段五：弱化特效 —— 性能模式下降低曝光强度，压低后期特效开销与视觉噪声
      renderer.toneMappingExposure = perfMode ? CONFIG.VISUAL.EXPOSURE_LOW : CONFIG.VISUAL.EXPOSURE_HIGH;
    }
    // 阶段五：性能模式同时削减背景粒子数量与不透明度（配合 loader 层的流光隐藏，一键弱化全部特效）
    buildParticles(
      perfMode ? LIMITS.MAX_PARTICLES_LOW : LIMITS.MAX_PARTICLES_HIGH,
      perfMode ? CONFIG.VISUAL.PARTICLE_OPACITY_LOW : CONFIG.VISUAL.PARTICLE_OPACITY_HIGH
    );
    emitStats();
    return perfMode;
  }

  function isPerformanceMode() {
    return perfMode;
  }

  /* 阶段五：答辩演示自动旋转开关（基于 OrbitControls.autoRotate，阻尼下平滑旋转） */
  function setAutoRotate(enabled) {
    if (!controls) return false;
    controls.autoRotate = enabled === true;
    controls.autoRotateSpeed = CONFIG.VISUAL.AUTO_ROTATE_SPEED;
    controls.update();
    return controls.autoRotate;
  }

  function dispose() {
    stop();
    unbindResize();
    frameCallbacks.length = 0;
    statsListener = null;

    try { disposeParticles(); } catch (err) { E.report('scene-dispose', err); }
    if (glowTexture) {
      try { glowTexture.dispose(); } catch (err) { /* ignore */ }
      glowTexture = null;
    }
    if (controls) {
      try { controls.dispose(); } catch (err) { /* ignore */ }
      controls = null;
    }
    if (renderer) {
      try {
        var gl = renderer.getContext();
        renderer.dispose();
        if (gl && gl.getExtension) {
          var lose = gl.getExtension('WEBGL_lose_context');
          if (lose) lose.loseContext();
        }
        if (renderer.domElement && renderer.domElement.parentNode) {
          renderer.domElement.parentNode.removeChild(renderer.domElement);
        }
      } catch (err) {
        E.report('renderer-dispose', err);
      }
      renderer = null;
    }
    scene = null;
    camera = null;
    container = null;
    _projectVec = null;
  }

  window.KS.Scene = {
    init: init,
    start: start,
    stop: stop,
    dispose: dispose,
    resetView: resetView,
    setDefaultCameraDistance: setDefaultCameraDistance,   // 阶段九：动态默认视距
    getDefaultCameraDistance: getDefaultCameraDistance,   // 阶段九：读取当前默认视距
    getCameraDistance: getCameraDistance,
    focusOn: focusOn,
    getScene: function () { return scene; },
    getCamera: function () { return camera; },
    getRenderer: function () { return renderer; },
    getControls: function () { return controls; },
    getGlowTexture: getGlowTexture,
    addFrameCallback: addFrameCallback,
    setStatsListener: setStatsListener,
    setPerformanceMode: setPerformanceMode,
    isPerformanceMode: isPerformanceMode,
    setAutoRotate: setAutoRotate,
    project: project,
    getCanvasRect: getCanvasRect
  };
})();
