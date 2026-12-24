/* LEDLAS3D：雷大光電三款產品的簡化 3D 模型（Three.js r128，全域 THREE）。
   用法：
     const g = LEDLAS3D.build('laser' | 'gain' | 'psu');   // 回傳 THREE.Group，已置中，最長邊約 3 單位
     LEDLAS3D.setExplode(g, t);        // t 0..1，爆炸圖（laser：上蓋升起露出共振腔；gain：外殼板展開；psu：上蓋升起）
     LEDLAS3D.env(renderer, scene, {tint:0xffffff, intensity:1}); // 攝影棚環境反射（金屬才會好看）
     LEDLAS3D.lights(scene, {key:0xffffff, rim:0x88aaff, ambient:0.5});
     LEDLAS3D.lineArt(g, {fill:0xffffff, line:0x1b2a4a, keepTextures:false}); // 轉成線稿/藍圖風
     LEDLAS3D.beam(length, color)      // 加法混合的雷射光束（沿 +X），回傳 Group
     LEDLAS3D.shadow(w, d, color, opacity) // 產品下方的柔邊接觸陰影平面
     LEDLAS3D.build('conv532' | 'conv266') // 波長轉換盒（綠 / 紫，與雷射頭同材質、同端面尺寸、下有金屬墊塊）。
        // wrap.userData.inPort / outPort：進光孔與出光孔（wrap 區域座標）。對齊做法：把轉換盒放在與雷射頭同一個父物件、同旋轉，
        // conv.position = laser.position + laser.userData.aperture + (gap,0,0) - conv.userData.inPort（gap 約 0.25），第二個盒子接在第一個的 outPort 後面。
     LEDLAS3D.table(size, {color, rim})    // 光學桌面（螺孔陣列，邊緣淡出），放在墊塊底部的高度
   材質：外殼是 MeshPhysicalMaterial（material.userData.finish === 'anodized'），不鏽鋼件 finish === 'steel'；
         一定要先呼叫 env() 才有反射。建議 renderer.toneMapping = ACESFilmicToneMapping、toneMappingExposure 約 1.0–1.25。
   座標：laser / gain 的長軸是 X，出光方向 +X；psu 的前面板朝 +Z；Y 朝上。
   名稱：g.getObjectByName('beam')（laser 內部光束）、'rod'（晶棒）、'leds'（LED 顆粒群組）、'lid'、'screen'。 */
(function (root) {
  var T = root.THREE, L = {};

  function tex(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c); t.anisotropy = 8; return t;
  }
  function logoTex(fg, tag) {
    return tex(1024, 320, function (x, w, h) {
      if (tag) x.setTransform(1, 0, 0, 0.86, 0, 0);
      x.clearRect(0, 0, w, h); x.strokeStyle = fg; x.fillStyle = fg; x.lineCap = 'round';
      x.lineWidth = 9; x.beginPath(); x.arc(150, 170, 92, 0, 6.2832); x.stroke();
      x.lineWidth = 7;
      for (var i = 0; i < 9; i++) { var a = -Math.PI + i * Math.PI / 8; x.beginPath(); x.moveTo(150 + Math.cos(a) * 44, 165 + Math.sin(a) * 44); x.lineTo(150 + Math.cos(a) * 66, 165 + Math.sin(a) * 66); x.stroke(); }
      x.beginPath(); x.arc(150, 165, 24, 0, 6.2832); x.fill(); x.fillRect(138, 186, 24, 26);
      x.save(); x.transform(1, 0, -0.28, 1, 70, 0);
      x.font = '900 190px "Arial Black", "Helvetica Neue", Arial, sans-serif'; x.textBaseline = 'middle';
      x.fillText('LEDlas', 250, 178, 720); x.restore();
      x.lineWidth = 8; x.beginPath(); x.moveTo(250, 236); x.lineTo(1000, 84); x.stroke();
      if (tag) { x.save(); x.transform(1, 0, -0.2, 1, 60, 0); x.font = 'italic 700 50px Georgia, "Times New Roman", serif'; x.textBaseline = 'alphabetic'; x.fillText('Laser Technology Redefined', 268, 306, 700); x.restore(); }
    });
  }
  function warnTex() {
    return tex(256, 128, function (x, w, h) {
      x.fillStyle = '#f5d400'; x.fillRect(0, 0, w, h); x.strokeStyle = '#111'; x.lineWidth = 8; x.strokeRect(6, 6, w - 12, h - 12);
      x.fillStyle = '#111'; x.font = 'bold 22px Arial'; x.fillText('CAUTION', 24, 40);
      for (var i = 0; i < 4; i++) x.fillRect(24, 54 + i * 16, 208 - i * 22, 7);
    });
  }
  function triTex() {
    return tex(128, 128, function (x) {
      x.clearRect(0, 0, 128, 128); x.fillStyle = '#f5d400'; x.strokeStyle = '#111'; x.lineWidth = 9; x.lineJoin = 'round';
      x.beginPath(); x.moveTo(64, 10); x.lineTo(120, 114); x.lineTo(8, 114); x.closePath(); x.fill(); x.stroke();
      x.lineWidth = 4; for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4; x.beginPath(); x.moveTo(64, 78); x.lineTo(64 + Math.cos(a) * 24, 78 + Math.sin(a) * 24); x.stroke(); }
    });
  }
  function perfTex() {
    var t = tex(128, 128, function (x) {
      x.fillStyle = '#17181b'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#020203';
      for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) { x.beginPath(); x.arc(c * 32 + (r % 2 ? 16 : 0) + 8, r * 32 + 16, 9, 0, 6.2832); x.fill(); }
    });
    t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  function screenTex() {
    return tex(512, 320, function (x, w, h) {
      var g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#0a1626'); g.addColorStop(1, '#0d2740'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = '#6fd3ff'; x.font = 'bold 30px Arial'; x.fillText('QCW  600 A', 28, 52);
      x.strokeStyle = '#6fd3ff'; x.lineWidth = 4; x.beginPath();
      var pts = [28, 230, 110, 230, 110, 120, 200, 120, 200, 230, 290, 230, 290, 120, 380, 120, 380, 230, 480, 230];
      x.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.stroke();
      x.fillStyle = '#ffffff'; x.font = '22px Arial'; x.fillText('120 V   750 us   1000 Hz', 28, 288);
    });
  }

  var _grain = null, _brush = null;
  function grainTex() { if (_grain) return _grain; _grain = tex(256, 256, function (x) { var d = x.createImageData(256, 256); for (var i = 0; i < d.data.length; i += 4) { var v = 170 + Math.random() * 85; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); }); _grain.wrapS = _grain.wrapT = T.RepeatWrapping; _grain.repeat.set(6, 6); return _grain; }
  function brushTex() { if (_brush) return _brush; _brush = tex(256, 256, function (x) { x.fillStyle = '#b4b4b4'; x.fillRect(0, 0, 256, 256); for (var i = 0; i < 900; i++) { var v = 120 + Math.random() * 135; x.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.5)'; x.lineWidth = Math.random() * 1.2 + 0.2; var y = Math.random() * 256; x.beginPath(); x.moveTo(0, y); x.lineTo(256, y + (Math.random() - 0.5) * 3); x.stroke(); } }); _brush.wrapS = _brush.wrapT = T.RepeatWrapping; _brush.repeat.set(2, 2); return _brush; }
  /* 陽極處理鋁：細顆粒、帶一層薄亮膜 */
  function ANO(color, o) { o = o || {}; var m = new T.MeshPhysicalMaterial({ color: color, metalness: o.m == null ? 0.82 : o.m, roughness: o.r == null ? 0.46 : o.r, roughnessMap: grainTex(), bumpMap: grainTex(), bumpScale: 0.0025, clearcoat: o.cc == null ? 0.35 : o.cc, clearcoatRoughness: 0.38, envMapIntensity: o.env == null ? 1.15 : o.env }); m.userData.finish = 'anodized'; return m; }
  /* 噴砂陽極（參考宣傳片）：高金屬感、細顆粒、柔和反光 */
  function SATIN(color) { color = new T.Color(color).multiplyScalar(1.15); var gt = grainTex(); var m = new T.MeshPhysicalMaterial({ color: color, metalness: 0.9, roughness: 0.44, roughnessMap: gt, bumpMap: gt, bumpScale: 0.0018, clearcoat: 0.22, clearcoatRoughness: 0.45, envMapIntensity: 1.5, vertexColors: true }); m.userData.finish = 'anodized'; return m; }
  function SILVER() { var m = new T.MeshStandardMaterial({ color: 0xc2c7ce, metalness: 1, roughness: 0.44, envMapIntensity: 1.1 }); m.userData.finish = 'steel'; return m; }
  /* 拉絲不鏽鋼 */
  function STEEL(color) { var m = new T.MeshStandardMaterial({ color: color == null ? 0xd4d7dc : color, metalness: 1, roughness: 0.34, roughnessMap: brushTex(), envMapIntensity: 1.3 }); m.userData.finish = 'steel'; return m; }
  function rshape(w, h, r) { var s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
  /* 圓角方塊：w(X) h(Y) d(Z)，r 是圓角半徑 */
  function rbox(w, h, d, r, mat, x, y, z) {
    var b = Math.min(r, 0.03), g = new T.ExtrudeGeometry(rshape(w - 2 * b, h - 2 * b, Math.max(r - b, 0.005)), { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 5 });
    g.translate(0, 0, -(d - 2 * b) / 2); var m = new T.Mesh(g, mat); m.position.set(x || 0, y || 0, z || 0); return m;
  }
  function M(color, o) { o = o || {}; return new T.MeshStandardMaterial({ color: color, metalness: o.m == null ? 0.5 : o.m, roughness: o.r == null ? 0.45 : o.r, emissive: o.e || 0x000000, emissiveIntensity: o.ei == null ? 1 : o.ei, transparent: !!o.t, opacity: o.o == null ? 1 : o.o }); }
  function box(w, h, d, mat, x, y, z) { var m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function cyl(r, len, mat, axis, x, y, z, seg) {
    var m = new T.Mesh(new T.CylinderGeometry(r, r, len, seg || 32), mat);
    if (axis === 'x') m.rotation.z = Math.PI / 2; else if (axis === 'z') m.rotation.x = Math.PI / 2;
    m.position.set(x || 0, y || 0, z || 0); return m;
  }
  function plane(w, h, map, o) {
    o = o || {};
    var mat = new T.MeshBasicMaterial({ map: map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    if (o.std) mat = new T.MeshStandardMaterial({ map: map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.2 });
    var m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.userData.keep = true; return m;
  }
  function ex(obj, x, y, z) { obj.userData.ex = new T.Vector3(x, y, z); return obj; }
  function grp(name) { var g = new T.Group(); if (name) g.name = name; return g; }
  var _sock; function screws(parent, mat, list, axis, r) { _sock = _sock || new T.MeshStandardMaterial({ color: 0x050506, metalness: 0.6, roughness: 0.6 }); list.forEach(function (p) { parent.add(cyl(r || 0.028, 0.025, mat, axis, p[0], p[1], p[2], 16)); parent.add(cyl((r || 0.028) * 0.52, 0.028, _sock, axis, p[0], p[1], p[2], 6)); }); }

  /* ---------- 雷射頭 QL-E1064-8100（藍色陽極外殼） ---------- */
  function laser() {
    var g = grp('laser');
    var blue = ANO(0x1b2f8c, { r: 0.5, cc: 0.28 }), steel = STEEL(), dark = M(0x101114, { m: 0.4, r: 0.6 }), inner = ANO(0x16181d, { cc: 0.1 });
    var black = ANO(0x14161b, { cc: 0.18, r: 0.5 }), cap = ANO(0x262a33, { cc: 0.2, r: 0.42 }), brass = M(0xc9a24a, { m: 1, r: 0.28 }), rubber = M(0x0a0b0d, { m: 0, r: 0.85 });
    var glass = new T.MeshPhysicalMaterial({ color: 0xcfeeff, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.34, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.4, depthWrite: false });
    var coat = new T.MeshPhysicalMaterial({ color: 0x6a4cff, metalness: 0.6, roughness: 0.08, transparent: true, opacity: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.2, depthWrite: false });
    var lens = new T.MeshPhysicalMaterial({ color: 0x121c4a, metalness: 0.35, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.4 });
    var LX = 3.0, H = 0.66, W = 0.77, t = 0.045, fx = LX / 2, yF = -H / 2 + t + 0.02;
    g.add(box(LX - 0.1, t, W - 0.1, blue, 0, -H / 2 + t / 2, 0));                      // 底板
    var ring = rshape(LX, W, 0.07); ring.holes.push(rshape(LX - 2 * t, W - 2 * t, 0.03));      // 圓角外殼（中空）
    var rg = new T.ExtrudeGeometry(ring, { depth: H - 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2, curveSegments: 6 });
    rg.rotateX(-Math.PI / 2); rg.translate(0, -H / 2 + 0.01, 0); g.add(new T.Mesh(rg, blue));
    // 內部光學底板：黑色陽極鋁，帶螺孔格點
    var ht = tex(256, 256, function (x) { x.fillStyle = '#1b1e25'; x.fillRect(0, 0, 256, 256); for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { var cx = 32 + i * 64, cy = 32 + j * 64, gr = x.createRadialGradient(cx, cy, 1, cx, cy, 9); gr.addColorStop(0, '#000'); gr.addColorStop(0.6, '#050608'); gr.addColorStop(0.85, '#4a5262'); gr.addColorStop(1, '#1b1e25'); x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, 9, 0, 6.2832); x.fill(); } });
    ht.wrapS = ht.wrapT = T.RepeatWrapping; ht.repeat.set(5.5, 1.3);
    var fl = new T.Mesh(new T.PlaneGeometry(LX - 2 * t, W - 2 * t), new T.MeshStandardMaterial({ map: ht, metalness: 0.75, roughness: 0.42, envMapIntensity: 1.1 })); fl.rotation.x = -Math.PI / 2; fl.position.y = yF - 0.004; fl.userData.keep = true; g.add(fl);
    g.add(box(LX - 2 * t, 0.02, W - 2 * t, inner, 0, yF - 0.016, 0));
    // 上蓋（含下緣密封墊）
    var lid = grp('lid'); lid.position.y = H / 2 + 0.045;
    var lidm = rbox(LX + 0.02, W + 0.02, 0.09, 0.075, blue); lidm.rotation.x = -Math.PI / 2; lid.add(lidm);
    lid.add(box(LX - 0.04, 0.02, W - 0.04, rubber, 0, -0.05, 0));
    var sl = []; [-1.42, -0.47, 0.47, 1.42].forEach(function (x) { sl.push([x, 0.05, W / 2 - 0.055], [x, 0.05, -W / 2 + 0.055]); });
    screws(lid, steel, sl, 'y', 0.022);
    var lt = plane(1.25, 0.39, logoTex('#98a1b4')); lt.rotation.x = -Math.PI / 2; lt.position.set(-0.55, 0.047, 0.0); lid.add(lt);
    var wl = plane(0.46, 0.23, warnTex()); wl.rotation.x = -Math.PI / 2; wl.position.set(0.92, 0.047, 0.08); lid.add(wl);
    g.add(ex(lid, 0, 1.05, 0));
    var ls = plane(1.7, 0.53, logoTex('#98a1b4')); ls.position.set(-0.35, -0.01, W / 2 + 0.012); g.add(ls);
    var lb = plane(1.7, 0.53, logoTex('#98a1b4')); lb.rotation.y = Math.PI; lb.position.set(0.35, -0.01, -W / 2 - 0.012); g.add(lb);
    // 出光端：法蘭、鏡筒、鍍膜窗片
    var by = 0.02, bz = -0.05;
    var fp = rbox(0.4, 0.4, 0.05, 0.03, steel, fx + 0.03, by, bz); fp.rotation.y = Math.PI / 2; g.add(fp);
    g.add(cyl(0.125, 0.024, STEEL(0xaeb2b8), 'x', fx + 0.058, by, bz)); g.add(cyl(0.104, 0.03, black, 'x', fx + 0.06, by, bz));
    g.add(cyl(0.084, 0.034, lens, 'x', fx + 0.06, by, bz)); g.add(cyl(0.078, 0.036, coat, 'x', fx + 0.06, by, bz));
    screws(g, steel, [[fx + 0.056, by + 0.15, bz + 0.15], [fx + 0.056, by + 0.15, bz - 0.15], [fx + 0.056, by - 0.15, bz + 0.15], [fx + 0.056, by - 0.15, bz - 0.15]], 'x', 0.024);
    var tr = plane(0.15, 0.15, triTex()); tr.rotation.y = Math.PI / 2; tr.position.set(fx + 0.012, 0.13, W / 2 - 0.1); g.add(tr);
    // 底部固定座：前後各一塊帶長孔的不鏽鋼夾座，加四角墊塊
    [1, -1].forEach(function (sx) {
      g.add(rbox(0.26, 0.07, 0.46, 0.02, steel, sx * (fx + 0.06), -H / 2 - 0.035, 0));
      [0.13, -0.13].forEach(function (z) { g.add(cyl(0.036, 0.074, rubber, 'y', sx * (fx + 0.11), -H / 2 - 0.035, z, 20)); g.add(cyl(0.03, 0.03, steel, 'y', sx * (fx + 0.11), -H / 2 + 0.003, z, 6)); });
      [0.25, -0.25].forEach(function (z) { g.add(rbox(0.26, 0.1, 0.18, 0.02, steel, sx * (fx - 0.34), -H / 2 - 0.04, z)); });
    });
    // 後端面板：冷卻水接頭、訊號接頭、狀態燈
    var rp = rbox(0.6, 0.46, 0.03, 0.03, steel, -fx - 0.012, 0.0, 0); rp.rotation.y = Math.PI / 2; g.add(rp);
    [-0.17, 0.0].forEach(function (z) { g.add(cyl(0.058, 0.035, brass, 'x', -fx - 0.04, -0.1, z, 6)); g.add(cyl(0.038, 0.13, brass, 'x', -fx - 0.09, -0.1, z, 20)); g.add(cyl(0.044, 0.02, brass, 'x', -fx - 0.13, -0.1, z, 20)); });
    g.add(cyl(0.075, 0.05, STEEL(0xaeb2b8), 'x', -fx - 0.045, 0.08, -0.1)); g.add(cyl(0.054, 0.06, dark, 'x', -fx - 0.05, 0.08, -0.1)); g.add(cyl(0.085, 0.014, black, 'x', -fx - 0.032, 0.08, -0.1, 6));
    g.add(cyl(0.05, 0.04, STEEL(0xaeb2b8), 'x', -fx - 0.04, 0.09, 0.14)); g.add(cyl(0.03, 0.07, brass, 'x', -fx - 0.05, 0.09, 0.14, 16));
    g.add(cyl(0.016, 0.02, new T.MeshStandardMaterial({ color: 0x3adf6b, emissive: 0x3adf6b, emissiveIntensity: 1.6 }), 'x', -fx - 0.03, -0.12, 0.2, 12));
    screws(g, dark, [[-fx - 0.03, 0.18, -0.25], [-fx - 0.03, 0.18, 0.25], [-fx - 0.03, -0.18, -0.25], [-fx - 0.03, -0.18, 0.25]], 'x', 0.018);

    // 內部共振腔：全反射鏡、Q 開關、LED 泵浦模組（密封，只看外觀）、輸出鏡
    var cav = grp('cavity');
    function mount(x, dir) {                                  // 兩軸調整鏡架
      cav.add(box(0.2, 0.03, 0.4, steel, x, yF + 0.015, bz)); cav.add(box(0.07, by - 0.18 - yF, 0.2, black, x, (by - 0.18 + yF) / 2, bz));
      var pl = rbox(0.38, 0.38, 0.05, 0.035, black, x, by, bz); pl.rotation.y = Math.PI / 2; cav.add(pl);
      var p2 = rbox(0.38, 0.38, 0.035, 0.035, cap, x - dir * 0.07, by, bz); p2.rotation.y = Math.PI / 2; cav.add(p2);
      cav.add(cyl(0.125, 0.07, steel, 'x', x + dir * 0.02, by, bz)); cav.add(cyl(0.104, 0.075, glass, 'x', x + dir * 0.02, by, bz)); cav.add(cyl(0.1, 0.004, coat, 'x', x + dir * 0.06, by, bz));
      [[0.135, 0.135], [-0.135, 0.135], [0.135, -0.135]].forEach(function (c) { cav.add(cyl(0.028, 0.11, brass, 'x', x - dir * 0.12, by + c[0], bz + c[1], 16)); cav.add(cyl(0.04, 0.03, brass, 'x', x - dir * 0.17, by + c[0], bz + c[1], 14)); });
    }
    mount(-1.25, 1); mount(1.1, -1);
    // Q 開關（普克爾斯盒）：黑色圓筒、黃銅端環、高壓接頭
    var qx = 0.62;
    cav.add(box(0.34, by - 0.13 - yF, 0.3, steel, qx, (by - 0.13 + yF) / 2, bz)); cav.add(cyl(0.14, 0.36, black, 'x', qx, by, bz));
    [1, -1].forEach(function (s) { cav.add(cyl(0.146, 0.035, brass, 'x', qx + s * 0.18, by, bz)); cav.add(cyl(0.07, 0.04, glass, 'x', qx + s * 0.185, by, bz)); cav.add(cyl(0.066, 0.042, coat, 'x', qx + s * 0.186, by, bz)); });
    cav.add(cyl(0.035, 0.07, brass, 'y', qx, by + 0.16, bz, 16)); cav.add(cyl(0.022, 0.05, dark, 'y', qx, by + 0.21, bz, 12)); cav.add(cyl(0.028, 0.06, brass, 'y', qx + 0.08, by + 0.15, bz, 12));
    // 泵浦模組：黑色陽極鋁密封外殼
    var mx = -0.42;
    cav.add(rbox(1.08, 0.34, 0.4, 0.04, black, mx, by, bz));
    [1, -1].forEach(function (s) { cav.add(rbox(0.07, 0.38, 0.44, 0.03, cap, mx + s * 0.57, by, bz)); cav.add(cyl(0.075, 0.03, steel, 'x', mx + s * 0.615, by, bz)); cav.add(cyl(0.055, 0.05, M(0xd7a8ff, { m: 0, r: 0.1, e: 0x7a3cff, ei: 0.45 }), 'x', mx + s * 0.62, by, bz)); cav.add(box(0.12, by - 0.17 - yF, 0.42, steel, mx + s * 0.4, (by - 0.17 + yF) / 2, bz)); });
    var ms = []; [-0.45, 0, 0.45].forEach(function (x) { ms.push([mx + x, by + 0.172, bz + 0.15], [mx + x, by + 0.172, bz - 0.15]); }); screws(cav, steel, ms, 'y', 0.02);
    var ml = plane(0.56, 0.175, logoTex('#aab1bf')); ml.rotation.x = -Math.PI / 2; ml.position.set(mx, by + 0.174, bz); cav.add(ml);
    // 冷卻水管：模組側面 → 沿側壁 → 後端接頭
    var hose = new T.MeshPhysicalMaterial({ color: 0x2f8fff, metalness: 0, roughness: 0.25, transparent: true, opacity: 0.82, clearcoat: 0.6 });
    function tube(pts, r, mat) { var c = new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); })); cav.add(new T.Mesh(new T.TubeGeometry(c, 48, r, 10, false), mat)); }
    var zw = W / 2 - t - 0.045;
    [[-0.38, -0.17, 0.02], [0.38, 0.0, -0.1]].forEach(function (p) {
      cav.add(cyl(0.036, 0.06, brass, 'y', mx + p[0], by + 0.2, bz, 6));
      tube([[mx + p[0], by + 0.22, bz], [mx + p[0] - 0.04, by + 0.27, bz + 0.12], [mx + p[0] - 0.14, by + 0.2, zw], [mx - 0.75, p[2] + 0.1, zw], [-1.3, p[2] - 0.08, zw - 0.02], [-fx + t + 0.03, -0.1, p[1] + 0.02], [-fx + t, -0.1, p[1]]], 0.024, hose);
    });
    // Q 開關高壓線：沿另一側壁到後端接頭
    tube([[qx, by + 0.23, bz], [qx - 0.03, by + 0.28, bz - 0.12], [qx - 0.15, by + 0.2, -zw], [0.0, 0.1, -zw], [-1.25, 0.1, -zw], [-fx + t + 0.04, 0.09, 0.1], [-fx + t, 0.09, 0.14]], 0.015, M(0xd23a2a, { m: 0, r: 0.5 }));
    tube([[qx + 0.05, by + 0.23, bz], [qx + 0.03, by + 0.27, bz - 0.12], [qx - 0.1, by + 0.16, -zw + 0.01], [0.0, 0.05, -zw + 0.01], [-1.25, 0.06, -zw + 0.01], [-fx + t + 0.04, 0.08, -0.08], [-fx + t, 0.08, -0.1]], 0.012, M(0x15171b, { m: 0, r: 0.6 }));
    // 腔內光束與光子流
    var beam = cyl(0.022, 2.85, new T.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false }), 'x', 0.2, by, bz, 12);
    beam.name = 'beam'; beam.userData.keep = true; cav.add(beam);
    var ph = L.photons(2.3, 0xff5a4a, { n: 420, rad: 0.05, both: true, speed: 0.5, size: 0.035 }); ph.name = 'cavPhotons'; ph.position.set(-1.2, by, bz); cav.add(ph);
    g.add(cav);
    g.userData.aperture = new T.Vector3(fx + 0.055, by, bz);
    return g;
  }


  /* ---------- 真實 CAD 外觀（LEDLAS_REAL：由原廠 3D 檔轉出的精簡網格；增益模組只含外殼） ---------- */
  function creaseGeo(pos, idx, cosT) {
    var nv = pos.length / 3, nf = idx.length / 3, fn = new Float32Array(nf * 3), fu = new Float32Array(nf * 3), cnt = new Uint32Array(nv + 1), f, k, a, b, c;
    for (f = 0; f < nf; f++) {
      a = idx[f * 3] * 3; b = idx[f * 3 + 1] * 3; c = idx[f * 3 + 2] * 3;
      var ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      fn[f * 3] = nx; fn[f * 3 + 1] = ny; fn[f * 3 + 2] = nz; fu[f * 3] = nx / l; fu[f * 3 + 1] = ny / l; fu[f * 3 + 2] = nz / l;
      cnt[idx[f * 3] + 1]++; cnt[idx[f * 3 + 1] + 1]++; cnt[idx[f * 3 + 2] + 1]++;
    }
    for (k = 0; k < nv; k++) cnt[k + 1] += cnt[k];
    var fill = new Uint32Array(nv), adj = new Uint32Array(nf * 3);
    for (f = 0; f < nf; f++) for (k = 0; k < 3; k++) { a = idx[f * 3 + k]; adj[cnt[a] + fill[a]++] = f; }
    var P = new Float32Array(nf * 9), N = new Float32Array(nf * 9), U = new Float32Array(nf * 6);
    for (f = 0; f < nf; f++) for (k = 0; k < 3; k++) {
      a = idx[f * 3 + k]; var sx = fn[f * 3], sy = fn[f * 3 + 1], sz = fn[f * 3 + 2];
      for (var q = cnt[a]; q < cnt[a + 1]; q++) { var h = adj[q]; if (h !== f && fu[h * 3] * fu[f * 3] + fu[h * 3 + 1] * fu[f * 3 + 1] + fu[h * 3 + 2] * fu[f * 3 + 2] > cosT) { sx += fn[h * 3]; sy += fn[h * 3 + 1]; sz += fn[h * 3 + 2]; } }
      var l2 = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1, o = f * 9 + k * 3;
      P[o] = pos[a * 3]; P[o + 1] = pos[a * 3 + 1]; P[o + 2] = pos[a * 3 + 2]; N[o] = sx / l2; N[o + 1] = sy / l2; N[o + 2] = sz / l2;
      var ax = Math.abs(fu[f * 3]), ay = Math.abs(fu[f * 3 + 1]), az = Math.abs(fu[f * 3 + 2]), w = (f * 3 + k) * 2;
      if (ax >= ay && ax >= az) { U[w] = P[o + 2]; U[w + 1] = P[o + 1]; } else if (ay >= az) { U[w] = P[o]; U[w + 1] = P[o + 2]; } else { U[w] = P[o]; U[w + 1] = P[o + 1]; }
    }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); return g;
  }
  function shade(geo, y0, hh, hx) {
    var p = geo.attributes.position, c = new Float32Array(p.count * 3);
    for (var i = 0; i < p.count; i++) { var v = 0.6 + 0.5 * (p.getY(i) + y0) / hh + 0.12 * p.getX(i) / hx; v = Math.max(0.22, Math.min(1.15, v)); var t = Math.max(0, (v - 0.7) / 0.45); c[i * 3] = v * (1 + 0.9 * t); c[i * 3 + 1] = v * (1 + 0.45 * t); c[i * 3 + 2] = v; }
    geo.setAttribute('color', new T.BufferAttribute(c, 3)); return geo;
  }
  var _rl; function realLogo() { if (_rl) return _rl; var im = new Image(); _rl = new T.Texture(im); _rl.encoding = T.sRGBEncoding; _rl.anisotropy = 8; im.onload = function () { _rl.needsUpdate = true; }; im.src = root.LEDLAS_LOGO; return _rl; }
  function realLaser() {
    var D = root.LEDLAS_REAL, g = grp('laser'), s = atob(D.b64), u8 = new Uint8Array(s.length), i;
    for (i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
    var navy = SATIN(0x0a1a50);                       // 外殼：噴砂陽極深藍，細顆粒＋柔和漸層反光
    var mats = {
      navy: navy, lid: navy,
      alu: SILVER(),
      steel: new T.MeshStandardMaterial({ color: 0xc9ccd2, metalness: 1, roughness: 0.3, envMapIntensity: 1.15 }),
      black: ANO(0x14161b, { cc: 0.12, r: 0.56 }),
      mod: ANO(0x101115, { cc: 0.08, r: 0.6, env: 0.55 }),
      rod: new T.MeshPhysicalMaterial({ color: 0xd9e6f2, metalness: 0, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6 })
    };
    mats.mod.side = T.DoubleSide; mats.black.side = T.DoubleSide;
    var lid = grp('lid');
    D.parts.forEach(function (p) {
      var q = new Int16Array(u8.buffer, p.vo, p.vn * 3), pos = new Float32Array(q.length);
      for (var k = 0; k < q.length; k++) pos[k] = q[k] / 32767 * 2;
      var idx = p.w === 4 ? new Uint32Array(u8.buffer, p.io, p.ic) : new Uint16Array(u8.buffer, p.io, p.ic);
      var geo = creaseGeo(pos, idx, 0.82); if (p.r === 'navy' || p.r === 'lid') shade(geo, 0, 0.37, 1.44);
      var m = new T.Mesh(geo, mats[p.r] || mats.steel); m.name = 'real_' + p.r;
      (p.r === 'lid' ? lid : g).add(m);
    });
    var topY = 0.374, sideZ = 0.4175, ap = D.ap;
    var LG = !!root.LEDLAS_LOGO, lgh = LG ? 0.2733 : 0.3125;
    var lt = plane(1.0, LG ? 0.273 : 0.31, LG ? realLogo() : logoTex('#c3c9d3')); lt.rotation.x = -Math.PI / 2; lt.position.set(-0.6, topY + 0.003, 0.0); lid.add(lt);
    var wl = plane(0.4, 0.2, warnTex()); wl.rotation.x = -Math.PI / 2; wl.position.set(0.75, topY + 0.003, 0.08); lid.add(wl);
    g.add(ex(lid, 0, 1.05, 0));
    var ls = plane(1.6, 1.6 * lgh, LG ? realLogo() : logoTex('#c3c9d3', true)); ls.position.set(-0.3, -0.02, sideZ + 0.004); g.add(ls);
    var lb = plane(1.6, 1.6 * lgh, LG ? realLogo() : logoTex('#c3c9d3', true)); lb.rotation.y = Math.PI; lb.position.set(0.3, -0.02, -sideZ - 0.004); g.add(lb);
    var tr = plane(0.17, 0.17, triTex()); tr.rotation.y = Math.PI / 2; tr.position.set(1.4388 + 0.004, ap[1], ap[2] - 0.3); g.add(tr);
    var lm = plane(0.5, root.LEDLAS_LOGO ? 0.137 : 0.156, root.LEDLAS_LOGO ? realLogo() : logoTex('#8e96a6')); lm.position.set(-0.45, 0.03, 0.2965); g.add(lm);   // 模組外殼字樣
    // 出光口：AR 鍍膜視窗（青綠反光，不用紫色）
    var win = new T.MeshPhysicalMaterial({ color: 0x0b1a24, metalness: 0.4, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.6 });
    var coat = new T.MeshPhysicalMaterial({ color: 0x3a56ff, metalness: 0.7, roughness: 0.06, transparent: true, opacity: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.4, depthWrite: false });
    g.add(cyl(0.056, 0.012, win, 'x', ap[0] - 0.012, ap[1], ap[2], 40)); g.add(cyl(0.052, 0.014, coat, 'x', ap[0] - 0.012, ap[1], ap[2], 40));
    // 後端紅色防水接頭（方形法蘭座＋紅色防塵蓋），裝在後端板的圓孔
    (function () {
      var u = 3 / 476, cx = -1.4464, cy = 0.1916, cz = -0.2527, X = function (d) { return cx - d * u; };
      var cs = new T.MeshStandardMaterial({ color: 0xc4c8cf, metalness: 1, roughness: 0.26, envMapIntensity: 1.1 });
      var red = new T.MeshStandardMaterial({ color: 0xb3161a, metalness: 0, roughness: 0.48 });
      g.add(box(1.2 * u, 30 * u, 30 * u, red, X(-0.6), cy, cz));
      g.add(box(3 * u, 30 * u, 30 * u, cs, X(1.5), cy, cz));
      g.add(box(2 * u, 4 * u, 12 * u, cs, X(4), cy + 15.5 * u, cz));
      g.add(cyl(11 * u, 20 * u, cs, 'x', X(13), cy, cz, 48));
      g.add(cyl(12.6 * u, 9 * u, red, 'x', X(19.5), cy, cz, 48));
      g.add(box(17 * u, 1.2 * u, 6 * u, red, X(11.5), cy - 13.2 * u, cz));
      [1, -1].forEach(function (a) { [1, -1].forEach(function (b) { g.add(cyl(1.9 * u, 0.3 * u, red, 'x', X(3.1), cy + b * 12 * u, cz + a * 9.5 * u, 16)); }); });
    })();
    // 腔內光束與光子流
    var cav = ex(grp('cavity'), 0, 0, 0), x0 = -1.2;
    var beam = cyl(0.016, ap[0] - x0, new T.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false }), 'x', (ap[0] + x0) / 2, ap[1], ap[2], 12);
    beam.name = 'beam'; beam.userData.keep = true; cav.add(beam);
    var ph = L.photons(ap[0] - x0 - 0.1, 0xff5a4a, { n: 420, rad: 0.04, both: true, speed: 0.5, size: 0.03 }); ph.name = 'cavPhotons'; ph.position.set(x0, ap[1], ap[2]); cav.add(ph);
    g.add(cav);
    g.userData.aperture = new T.Vector3(ap[0] + 0.01, ap[1], ap[2]);
    return g;
  }

  /* ---------- LED 泵浦增益模組 M-1064-B8120（黑色） ---------- */
  function gain() {
    var g = grp('gain');
    var blk = ANO(0x131418, { r: 0.5, cc: 0.25 }), steel = STEEL(), rubber = M(0x0b0b0d, { m: 0.1, r: 0.62 }), pcb = M(0xb87333, { m: 0.9, r: 0.3 });
    var S = 0.95, LB = 1.9, t = 0.06;
    // 外殼板（內部構造屬機密，不建模）
    var leds = grp('leds'); g.add(leds);
    [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(function (d, i) {
      var dz = d[0], dy = d[1], panel = grp('panel' + i);
      var w = dy ? S : t, h = dy ? t : S - 2 * t;
      panel.add(box(LB, dy ? t : S - 2 * t, dy ? S : t, blk));
      panel.position.set(0, dy * (S / 2 - t / 2), dz * (S / 2 - t / 2));
      if (dz === 1) { var lg = plane(1.6, 0.5, logoTex('#e6e8ec', true)); lg.position.set(0, 0, t / 2 + 0.003); panel.add(lg); }
      if (dz === -1) { var lg2 = plane(1.6, 0.5, logoTex('#e6e8ec', true)); lg2.rotation.y = Math.PI; lg2.position.set(0, 0, -t / 2 - 0.003); panel.add(lg2); }
      if (dy === 1) { screws(panel, steel, [[-0.85, t / 2, 0.38], [-0.85, t / 2, -0.38], [0.85, t / 2, 0.38], [0.85, t / 2, -0.38], [0, t / 2, 0.38], [0, t / 2, -0.38]], 'y', 0.03); }
      g.add(ex(panel, 0, dy * 0.85, dz * 0.85));
    });
    var rod = cyl(0.065, LB + 0.1, new T.MeshStandardMaterial({ color: 0xe2b8ff, emissive: 0x8a3dff, emissiveIntensity: 0.55, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.92 }), 'x');
    rod.name = 'rod'; g.add(rod);
    var tube = cyl(0.13, LB, M(0xbfe6ff, { m: 0, r: 0.05, t: 1, o: 0.16 }), 'x'); tube.material.depthWrite = false; tube.userData.keep = true; g.add(tube);
    // 前端蓋（法蘭）
    var front = grp('front'); front.position.x = -LB / 2 - 0.13;
    var fb = rbox(S, S, 0.26, 0.05, blk); fb.rotation.y = Math.PI / 2; front.add(fb);
    front.add(cyl(0.3, 0.06, blk, 'x', -0.16, 0, 0)); front.add(cyl(0.12, 0.07, M(0x24262b, { m: 0.7, r: 0.3 }), 'x', -0.165, 0, 0)); front.add(cyl(0.065, 0.075, rubber, 'x', -0.17, 0, 0));
    var bl = []; for (var i = 0; i < 6; i++) { var a = i * Math.PI / 3 + 0.5; bl.push([-0.195, Math.cos(a) * 0.22, Math.sin(a) * 0.22]); }
    screws(front, rubber, bl, 'x', 0.028);
    screws(front, steel, [[-0.135, 0.4, 0.4], [-0.135, 0.4, -0.4], [-0.135, -0.4, 0.4], [-0.135, -0.4, -0.4], [-0.135, 0, 0.42], [-0.135, 0, -0.42]], 'x', 0.03);
    front.add(cyl(0.11, 0.2, rubber, 'z', 0.02, -0.2, S / 2 + 0.1)); front.add(cyl(0.135, 0.07, rubber, 'z', 0.02, -0.2, S / 2 + 0.21)); front.add(cyl(0.075, 0.075, M(0x000000, { m: 0, r: 1 }), 'z', 0.02, -0.2, S / 2 + 0.212));
    g.add(ex(front, -0.55, 0, 0));
    // 後端蓋（不鏽鋼＋接頭）
    var rear = grp('rear'); rear.position.x = LB / 2 + 0.2;
    var rb = rbox(S, S, 0.4, 0.05, steel); rb.rotation.y = Math.PI / 2; rear.add(rb);
    rear.add(box(0.26, 0.26, 0.05, M(0x9a9da3, { m: 0.9, r: 0.3 }), 0, 0.22, S / 2 + 0.025)); rear.add(cyl(0.12, 0.2, rubber, 'z', 0, 0.22, S / 2 + 0.14));
    rear.add(cyl(0.11, 0.2, rubber, 'z', 0, -0.22, S / 2 + 0.1)); rear.add(cyl(0.135, 0.07, rubber, 'z', 0, -0.22, S / 2 + 0.21)); rear.add(cyl(0.075, 0.075, M(0x000000, { m: 0, r: 1 }), 'z', 0, -0.22, S / 2 + 0.212));
    rear.add(cyl(0.065, 0.03, rubber, 'x', 0.2, 0, 0));
    g.add(ex(rear, 0.55, 0, 0));
    return g;
  }

  /* ---------- 高功率 QCW 電源供應器（3U 機架） ---------- */
  function psu() {
    var g = grp('psu');
    var blk = ANO(0x17181b, { m: 0.6, r: 0.62, cc: 0.08 }), blk2 = ANO(0x0e0f11, { m: 0.7, r: 0.5, cc: 0.3 }), steel = STEEL();
    var W = 2.6, H = 0.66, D = 2.2;
    g.add(box(W, H - 0.04, D, blk, 0, -0.02, 0));
    var lid = grp('lid'); lid.position.y = H / 2 - 0.02;
    lid.add(box(W, 0.04, D, blk));
    var pt = perfTex(); pt.repeat.set(26, 9);
    var perf = new T.Mesh(new T.PlaneGeometry(W - 0.5, 0.75), new T.MeshStandardMaterial({ map: pt, metalness: 0.5, roughness: 0.5 })); perf.rotation.x = -Math.PI / 2; perf.position.set(0, 0.022, 0.5); perf.userData.keep = true; lid.add(perf);
    g.add(ex(lid, 0, 0.9, 0));
    [1, -1].forEach(function (s) { var p2 = perfTex(); p2.repeat.set(14, 4); var sp = new T.Mesh(new T.PlaneGeometry(1.4, 0.4), new T.MeshStandardMaterial({ map: p2, metalness: 0.5, roughness: 0.5 })); sp.rotation.y = s * Math.PI / 2; sp.position.set(s * (W / 2 + 0.002), 0, -0.2); sp.userData.keep = true; g.add(sp); });
    // 內部（上蓋升起時看得到）
    g.add(box(1.0, 0.36, 0.9, M(0x2a2d33, { m: 0.7, r: 0.4 }), -0.6, -0.1, -0.4)); g.add(box(0.9, 0.3, 0.6, M(0x1e5a3a, { m: 0.2, r: 0.6 }), 0.6, -0.14, 0.3));
    for (var i = 0; i < 4; i++) g.add(cyl(0.16, 0.4, M(0x2447a8, { m: 0.6, r: 0.35 }), 'y', 0.35 + i * 0.36 - (i > 1 ? 0.72 : 0), -0.08, i > 1 ? -0.75 : -0.38));
    // 前面板
    var fz = D / 2;
    g.add(rbox(W + 0.42, H, 0.05, 0.03, blk2, 0, 0, fz + 0.02));
    [1, -1].forEach(function (s) {
      var h = new T.Mesh(new T.TorusGeometry(0.2, 0.032, 10, 24, Math.PI), blk2); h.rotation.z = Math.PI / 2;
      var hg = new T.Group(); hg.add(h); hg.rotation.y = Math.PI / 2; hg.position.set(s * (W / 2 + 0.11), 0, fz + 0.04); g.add(hg);
    });
    g.add(box(0.98, 0.5, 0.02, M(0x050608, { m: 0.3, r: 0.08 }), -0.72, 0, fz + 0.045));
    var sc = plane(0.9, 0.44, screenTex(), { std: true }); sc.name = 'screen'; sc.position.set(-0.72, 0, fz + 0.057); g.add(sc);
    g.add(cyl(0.05, 0.07, blk, 'z', 0.0, 0.0, fz + 0.07));
    [0xff4a3a, 0x3adf6b, 0xffc93a].forEach(function (c, i) { g.add(cyl(0.014, 0.02, new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.5 }), 'z', 0.16, 0.07 - i * 0.07, fz + 0.045, 10)); });
    g.add(cyl(0.11, 0.03, M(0x2a2b2f, { m: 0.6, r: 0.4 }), 'z', 0.5, -0.03, fz + 0.05)); g.add(cyl(0.085, 0.09, M(0xd21f2b, { m: 0.2, r: 0.35, e: 0x5a0008 }), 'z', 0.5, -0.03, fz + 0.1));
    g.add(cyl(0.075, 0.03, steel, 'z', 0.92, -0.03, fz + 0.05)); g.add(cyl(0.045, 0.06, M(0x8a8d93, { m: 0.9, r: 0.3 }), 'z', 0.92, -0.03, fz + 0.07));
    screws(g, steel, [[W / 2 + 0.16, 0.26, fz + 0.045], [W / 2 + 0.16, -0.26, fz + 0.045], [-W / 2 - 0.16, 0.26, fz + 0.045], [-W / 2 - 0.16, -0.26, fz + 0.045]], 'z', 0.03);
    return g;
  }


  /* ---------- 波長轉換盒（放在雷射頭出光口前；端面與雷射頭端面同尺寸，光孔位置與出光口對齊，不在正中） ---------- */
  function labelTex(txt) {
    return tex(512, 200, function (x) { x.clearRect(0, 0, 512, 200); x.fillStyle = '#f2f5fb'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.font = '900 120px "Arial Black", "Helvetica Neue", Arial, sans-serif'; x.fillText(txt, 256, 92, 480); x.font = '700 44px Arial, sans-serif'; x.fillText('nm', 256, 168); });
  }
  /* 波長轉換盒（真實模型風格）：霧面深藍方盒、薄上蓋、銀色腳座、黑色出光口板＋鍍膜視窗 */
  function convReal(color, txt) {
    var g = grp('conv'), u = 3 / 476, D = 0.83, W = 0.832, H = 0.742, lt = 5 * u, py = 0.028, pz = 0.117;
    var navy = SATIN(color), alu = SILVER(), black = alu;
    var dot = new T.MeshStandardMaterial({ color: 0x0c0e14, metalness: 0.6, roughness: 0.5 });
    var win = new T.MeshPhysicalMaterial({ color: 0x0b1a24, metalness: 0.4, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.6 });
    var coat = new T.MeshPhysicalMaterial({ color: 0x3a56ff, metalness: 0.7, roughness: 0.06, transparent: true, opacity: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.4, depthWrite: false });
    var bd = box(D, H - lt - 0.002, W, navy, 0, -lt / 2 - 0.001, 0); shade(bd.geometry, 0, 0.37, 0.6); g.add(bd);
    var lid = grp('lid'); lid.position.y = H / 2 - lt / 2; var lb0 = box(D, lt, W, navy); shade(lb0.geometry, 0.36, 0.37, 0.6); lid.add(lb0);
    [1, -1].forEach(function (a) { [1, -1].forEach(function (b) { lid.add(cyl(0.012, 0.004, dot, 'y', a * (D / 2 - 0.035), lt / 2, b * (W / 2 - 0.035), 14)); }); });
    g.add(lid);
    [1, -1].forEach(function (sx) {
      g.add(box(2 * u, 46 * u, 45 * u, black, sx * (D / 2 + u), py, pz));
      g.add(cyl(0.056, 0.006, win, 'x', sx * (D / 2 + 2 * u), py, pz, 40)); g.add(cyl(0.052, 0.008, coat, 'x', sx * (D / 2 + 2 * u), py, pz, 40));
      [1, -1].forEach(function (a) { [1, -1].forEach(function (b) { g.add(cyl(0.011, 0.004, alu, 'x', sx * (D / 2 + 2 * u), py + a * 0.12, pz + b * 0.115, 12)); }); });
      g.add(box(44 * u, 13 * u, 170 * u, alu, sx * (D / 2 - 24 * u), -H / 2 - 6.5 * u, 0));       // 前後腳座
    });
    var t = labelTex(txt), l1 = plane(0.5, 0.195, t); l1.position.set(0, 0, W / 2 + 0.004); g.add(l1);
    var l2 = plane(0.5, 0.195, t); l2.rotation.y = Math.PI; l2.position.set(0, 0, -W / 2 - 0.004); g.add(l2);
    g.userData.inPort = new T.Vector3(-D / 2 - 0.02, py, pz); g.userData.outPort = new T.Vector3(D / 2 + 0.02, py, pz);
    return g;
  }
  function conv(color, txt) {
    if (root.LEDLAS_REAL) return convReal(color === 0x178a45 ? 0x0a5a2c : 0x3b1c8c, txt);
    var g = grp('conv');
    var body = ANO(color), steel = STEEL(), dark = M(0x101114, { m: 0.4, r: 0.6 });
    var RL = !!root.LEDLAS_REAL, D = RL ? 0.83 : 0.77, H = RL ? 0.742 : 0.66, W = RL ? 0.83 : 0.77, py = RL ? 0.028 : 0.02, pz = RL ? 0.117 : -0.05, fh = RL ? 0.08 : 0.14;
    var bg = new T.ExtrudeGeometry(rshape(D, W, 0.07), { depth: H - 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2, curveSegments: 6 });
    bg.rotateX(-Math.PI / 2); bg.translate(0, -H / 2 + 0.01, 0); g.add(new T.Mesh(bg, body));
    var lid = grp('lid'); lid.position.y = H / 2 + 0.045;
    var lidm = rbox(D + 0.02, W + 0.02, 0.09, 0.075, body); lidm.rotation.x = -Math.PI / 2; lid.add(lidm);
    screws(lid, steel, [[D / 2 - 0.08, 0.05, W / 2 - 0.06], [D / 2 - 0.08, 0.05, -W / 2 + 0.06], [-D / 2 + 0.08, 0.05, W / 2 - 0.06], [-D / 2 + 0.08, 0.05, -W / 2 + 0.06]], 'y');
    g.add(lid);
    [1, -1].forEach(function (sx) {
      var fp = rbox(0.34, 0.34, 0.04, 0.035, steel, sx * (D / 2 + 0.022), py, pz); fp.rotation.y = Math.PI / 2; g.add(fp);
      g.add(cyl(0.1, 0.02, STEEL(0xaeb2b8), 'x', sx * (D / 2 + 0.045), py, pz)); g.add(cyl(0.072, 0.03, M(0x0c1020, { m: 0.2, r: 0.05 }), 'x', sx * (D / 2 + 0.046), py, pz));
      screws(g, dark, [[sx * (D / 2 + 0.045), py + 0.13, pz + 0.13], [sx * (D / 2 + 0.045), py + 0.13, pz - 0.13], [sx * (D / 2 + 0.045), py - 0.13, pz + 0.13], [sx * (D / 2 + 0.045), py - 0.13, pz - 0.13]], 'x', 0.022);
    });
    [1, -1].forEach(function (sx) { g.add(rbox(0.18, fh, RL ? 1.07 : 0.62, 0.02, steel, sx * (D / 2 - 0.15), -H / 2 - fh / 2, 0)); });   // 前後各一塊墊塊
    var lt = labelTex(txt);
    var l1 = plane(0.5, 0.195, lt); l1.position.set(0, 0.0, W / 2 + 0.012); g.add(l1);
    var l2 = plane(0.5, 0.195, lt); l2.rotation.y = Math.PI; l2.position.set(0, 0.0, -W / 2 - 0.012); g.add(l2);
    g.userData.inPort = new T.Vector3(-D / 2 - 0.05, py, pz); g.userData.outPort = new T.Vector3(D / 2 + 0.05, py, pz);
    return g;
  }
  /* 光學桌：深色陽極桌面＋螺孔陣列，邊緣淡出。回傳 Mesh（水平放置，自己設 position.y） */
  L.table = function (size, o) {
    o = o || {}; size = size || 16;
    var t = tex(256, 256, function (x) { x.fillStyle = o.color || '#15181f'; x.fillRect(0, 0, 256, 256); var gr = x.createRadialGradient(128, 128, 2, 128, 128, 15); gr.addColorStop(0, '#000'); gr.addColorStop(0.55, '#020203'); gr.addColorStop(0.8, o.rim || '#3a4252'); gr.addColorStop(1, o.color || '#15181f'); x.fillStyle = gr; x.beginPath(); x.arc(128, 128, 15, 0, 6.2832); x.fill(); });
    t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(size / 0.5, size / 0.5);
    var a = tex(256, 256, function (x) { var g = x.createRadialGradient(128, 128, 20, 128, 128, 128); g.addColorStop(0, '#fff'); g.addColorStop(0.6, '#888'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });
    var m = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshStandardMaterial({ map: t, alphaMap: a, transparent: true, metalness: 0.85, roughness: 0.42, envMapIntensity: 0.9, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.userData.keep = true; m.name = 'table'; return m;
  };
  L.build = function (kind) {
    var g = kind === 'gain' ? gain() : kind === 'psu' ? psu() : kind === 'conv532' ? conv(0x178a45, '532') : kind === 'conv266' ? conv(0x5b2fc0, '266') : (root.LEDLAS_REAL ? realLaser() : laser());
    g.traverse(function (o) { if (o.userData.ex) o.userData.base = o.position.clone(); });
    var wrap = new T.Group(); wrap.name = kind; wrap.add(g);
    var bb = new T.Box3().setFromObject(g), c = bb.getCenter(new T.Vector3()); g.position.sub(c);
    wrap.userData.kind = kind; wrap.userData.size = bb.getSize(new T.Vector3());
    if (g.userData.aperture) wrap.userData.aperture = g.userData.aperture.clone().sub(c);
    if (g.userData.inPort) { wrap.userData.inPort = g.userData.inPort.clone().sub(c); wrap.userData.outPort = g.userData.outPort.clone().sub(c); }
    return wrap;
  };
  L.setExplode = function (g, t) {
    g.traverse(function (o) { if (o.userData.ex) o.position.copy(o.userData.base).addScaledVector(o.userData.ex, t); });
  };
  L.env = function (renderer, scene, o) {
    o = o || {};
    var s = new T.Scene(), tint = new T.Color(o.tint == null ? 0xffffff : o.tint), k = o.intensity == null ? 1 : o.intensity;
    s.add(new T.Mesh(new T.SphereGeometry(20, 16, 12), new T.MeshBasicMaterial({ color: new T.Color(o.base == null ? 0x0b0c10 : o.base), side: T.BackSide })));
    function soft(w, h, x, y, z, c) { var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
    var rim = new T.Color(o.rim == null ? 0xffffff : o.rim);
    soft(16, 7, 0, 13, 3, tint.clone().multiplyScalar(2.6 * k));            // 頂部大柔光箱
    soft(5, 12, -13, 4, 7, tint.clone().multiplyScalar(1.9 * k));           // 左前條燈
    soft(3, 12, 13, 3, 5, tint.clone().multiplyScalar(1.2 * k));            // 右前窄條燈
    soft(7, 9, 11, 3, -9, rim.clone().multiplyScalar(2.2 * k));             // 右後輪廓光
    soft(7, 9, -11, 3, -9, rim.clone().multiplyScalar(1.3 * k));            // 左後輪廓光
    soft(30, 1.2, 0, 0.3, -16, tint.clone().multiplyScalar(0.9 * k));       // 地平線亮帶
    soft(14, 5, 0, -8, 6, tint.clone().multiplyScalar(0.25 * k));           // 地面反光
    var p = new T.PMREMGenerator(renderer), rt = p.fromScene(s, 0.02); scene.environment = rt.texture; p.dispose(); return rt.texture;
  };
  L.lights = function (scene, o) {
    o = o || {};
    var a = new T.HemisphereLight(0xffffff, o.ground == null ? 0x222233 : o.ground, o.ambient == null ? 0.5 : o.ambient);
    var k = new T.DirectionalLight(o.key == null ? 0xffffff : o.key, o.keyI == null ? 1.1 : o.keyI); k.position.set(3, 5, 4);
    var r = new T.DirectionalLight(o.rim == null ? 0x88aaff : o.rim, o.rimI == null ? 0.8 : o.rimI); r.position.set(-4, 2, -4);
    scene.add(a, k, r); return { ambient: a, key: k, rim: r };
  };
  L.lineArt = function (g, o) {
    o = o || {};
    var fill = new T.MeshBasicMaterial({ color: o.fill == null ? 0xffffff : o.fill, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    var lm = new T.LineBasicMaterial({ color: o.line == null ? 0x1b2a4a : o.line }), todo = [];
    g.traverse(function (m) { if (m.isMesh) todo.push(m); });
    todo.forEach(function (m) {
      if (m.userData.keep) { if (!o.keepTextures) m.visible = m.name === 'beam' ? true : !!o.keepTextures; return; }
      if (m.material.userData && m.material.userData.led && o.led != null) m.material = new T.MeshBasicMaterial({ color: o.led });
      else if (m.name === 'rod' && o.rod != null) m.material = new T.MeshBasicMaterial({ color: o.rod });
      else m.material = fill;
      var e = new T.LineSegments(new T.EdgesGeometry(m.geometry, 30), lm); e.userData.edge = true; m.add(e);
    });
  };
  /* 接觸陰影：放在產品下方的柔邊暗圈（深色或淺色底都可用），回傳 Mesh，自己設 position.y */
  L.shadow = function (w, d, color, opacity) {
    var t = tex(256, 256, function (x) { var g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });
    var m = new T.Mesh(new T.PlaneGeometry(w || 4.6, d || 2.8), new T.MeshBasicMaterial({ color: color == null ? 0x000000 : color, alphaMap: t, transparent: true, opacity: opacity == null ? 0.55 : opacity, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.userData.keep = true; return m;
  };
  /* 光子流：沿 +x 流動的粒子與柔霧。uniforms：uT 時間、uA 亮度、uScale = 畫布高(px) / (2·tan(fov/2)) */
  L.photons = function (len, color, o) {
    o = o || {};
    var n = o.n || 2400, rad = o.rad || 0.16, N = n, seed = new Float32Array(N * 4), aux = new Float32Array(N * 2), pos = new Float32Array(N * 3);
    for (var i = 0; i < N; i++) {
      var big = Math.random() < (o.cloud == null ? 0.16 : o.cloud);
      seed[i * 4] = Math.random(); seed[i * 4 + 1] = Math.random() * 6.2832; seed[i * 4 + 2] = big ? 0.4 + Math.random() * 1.6 : Math.pow(Math.random(), 1.6);
      seed[i * 4 + 3] = (o.speed || 0.045) * (0.5 + Math.random()) * (o.both && Math.random() < 0.5 ? -1 : 1) * (big ? 0.35 : 1);
      aux[i * 2] = (o.size || 0.05) * (big ? 5 + Math.random() * 6 : 0.5 + Math.random() * 1.2); aux[i * 2 + 1] = big ? 0.07 : 0.35 + Math.random() * 0.65;
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('seed', new T.BufferAttribute(seed, 4)); geo.setAttribute('aux', new T.BufferAttribute(aux, 2));
    geo.boundingSphere = new T.Sphere(new T.Vector3(len / 2, 0, 0), len);
    var mat = new T.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uA: { value: 1 }, uLen: { value: len }, uRad: { value: rad }, uScale: { value: 900 }, uCol: { value: new T.Color(color) } },
      vertexShader: 'attribute vec4 seed; attribute vec2 aux; uniform float uT,uLen,uRad,uScale; varying float vA;\nvoid main(){ float u=fract(seed.x+uT*seed.w); float ang=seed.y+uT*0.5+u*9.0; float r=uRad*seed.z*(0.75+0.25*sin(u*23.0+seed.y*3.0+uT));\nvec4 mv=modelViewMatrix*vec4(u*uLen,cos(ang)*r,sin(ang)*r,1.0); gl_PointSize=max(1.0,aux.x*uScale/-mv.z); vA=aux.y*smoothstep(0.0,0.03,u)*smoothstep(1.0,0.93,u); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 uCol; uniform float uA; varying float vA;\nvoid main(){ float d=length(gl_PointCoord-0.5)*2.0; float a=smoothstep(1.0,0.0,d); a*=a; gl_FragColor=vec4(mix(uCol,vec3(1.0),a*a*0.7),a*vA*uA); }',
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false
    });
    var p = new T.Points(geo, mat); p.frustumCulled = false; p.userData.keep = true; p.name = 'photons'; return p;
  };
  L.beam = function (len, color) {
    var g = new T.Group(); g.name = 'extBeam';
    [[0.012, 1, 0xffffff], [0.03, 0.55, color], [0.07, 0.22, color], [0.14, 0.08, color]].forEach(function (l) {
      var m = new T.Mesh(new T.CylinderGeometry(l[0], l[0], len, 16, 1, true), new T.MeshBasicMaterial({ color: l[2], transparent: true, opacity: l[1], blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
      m.rotation.z = Math.PI / 2; m.position.x = len / 2; g.add(m);
    });
    return g;
  };
  root.LEDLAS3D = L;
})(window);
