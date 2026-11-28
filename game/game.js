// Gobble Dash — The Great Thanksgiving Escape.
// Original canvas game. No network, no external files, no copied art or sound.
// Controls: Space / ArrowUp / click / tap = jump · ArrowDown = duck · P = pause · Enter = start / restart.
(function () {
  'use strict';

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var W = 960, H = 540, GROUND_Y = 470, GOAL_M = 1000;

  var $ = function (id) { return document.getElementById(id); };
  var hudScore = $('hudScore'), hudDist = $('hudDist'), hudLives = $('hudLives'),
      hudFeathers = $('hudFeathers'), hudBest = $('hudBest'),
      titleScreen = $('titleScreen'), helpScreen = $('helpScreen'), endScreen = $('endScreen');

  var state = 'title'; // title | playing | paused | caught | escaped
  var soundOn = true, audioCtx = null;
  var best = 0;
  try { best = parseInt(localStorage.getItem('gobble-best') || '0', 10) || 0; } catch (e) { best = 0; }

  var turkey, farmerGap, obstacles, pickups, particles, clouds, pumpkins,
      distanceM, score, lives, feathers, speed, spawnIn, time, shake, flash, runPhase;

  function reset() {
    turkey = { x: 150, y: GROUND_Y, vy: 0, jumping: false, ducking: false, w: 54, h: 48 };
    farmerGap = 150; obstacles = []; pickups = []; particles = []; clouds = [];
    pumpkins = []; distanceM = 0; score = 0; lives = 3; feathers = 0;
    speed = 265; spawnIn = 420; time = 0; shake = 0; flash = 0; runPhase = 0;
    for (var i = 0; i < 6; i++) clouds.push({ x: Math.random() * W, y: 30 + Math.random() * 110, s: 0.6 + Math.random() * 0.8 });
    for (var j = 0; j < 8; j++) pumpkins.push({ x: Math.random() * W, s: 0.7 + Math.random() * 0.6 });
  }

  function beep(freq, dur, type, vol) {
    if (!soundOn) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.value = vol || 0.08;
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (dur || 0.12));
      o.stop(audioCtx.currentTime + (dur || 0.12));
    } catch (e) { /* sound is optional */ }
  }

  function show(el) { el.classList.remove('hidden'); }
  function hide(el) { el.classList.add('hidden'); }

  function startGame() {
    reset(); state = 'playing';
    hide(titleScreen); hide(helpScreen); hide(endScreen);
    $('titleBest').textContent = best > 0 ? 'Best escape so far: ' + best + ' m — can you beat it?' : '';
    beep(520, 0.12, 'triangle', 0.09); setTimeout(function () { beep(780, 0.14, 'triangle', 0.09); }, 120);
  }

  function endGame(escaped) {
    state = escaped ? 'escaped' : 'caught';
    var d = Math.floor(distanceM);
    if (d > best) { best = d; try { localStorage.setItem('gobble-best', String(best)); } catch (e) {} }
    $('endKicker').textContent = escaped ? 'Freedom tastes better than stuffing' : 'The farmer got you…';
    $('endTitle').textContent = escaped ? 'ESCAPED!' : 'CAUGHT!';
    $('endText').textContent = escaped
      ? 'You slipped through the farm gate and vanished into the moonlit hills. No roast for you this year — happy Thanksgiving, Gobble!'
      : 'Three stumbles, and the farmer closed the gap. The oven is already warm… but every great escape deserves a rematch.';
    $('endStats').innerHTML =
      '<div><span>Distance</span><strong>' + d + ' m</strong></div>' +
      '<div><span>Score</span><strong>' + Math.floor(score) + '</strong></div>' +
      '<div><span>Feathers</span><strong>' + feathers + ' / 3</strong></div>' +
      '<div><span>Best</span><strong>' + best + ' m</strong></div>';
    show(endScreen);
    if (escaped) { beep(523, 0.15, 'triangle', 0.1); setTimeout(function () { beep(659, 0.15, 'triangle', 0.1); }, 150); setTimeout(function () { beep(784, 0.3, 'triangle', 0.1); }, 300); }
    else { beep(180, 0.4, 'sawtooth', 0.06); }
  }

  function jump() {
    if (state !== 'playing') return;
    if (!turkey.jumping) { turkey.vy = -640; turkey.jumping = true; turkey.ducking = false; beep(440, 0.08, 'square', 0.04); }
  }
  function duck(on) { if (state === 'playing') turkey.ducking = on && !turkey.jumping; }

  function spawnObstacle(x) {
    var r = Math.random();
    var kind = r < 0.34 ? 'oven' : r < 0.58 ? 'knife' : r < 0.8 ? 'hay' : 'fence';
    var o = { kind: kind, x: x, passed: false };
    if (kind === 'oven') { o.w = 66; o.h = 92; o.y = GROUND_Y - o.h; }
    if (kind === 'hay') { o.w = 58; o.h = 48; o.y = GROUND_Y - o.h; }
    if (kind === 'fence') { o.w = 52; o.h = 62; o.y = GROUND_Y - o.h; }
    if (kind === 'knife') { o.w = 78; o.h = 16; o.y = GROUND_Y - 58; o.swing = Math.random() * 6.28; }
    obstacles.push(o);
  }
  function spawnPickup(x, kind) {
    pickups.push({ kind: kind, x: x, y: kind === 'feather' ? GROUND_Y - 130 : GROUND_Y - 46, got: false });
  }

  function stumble() {
    lives -= 1; farmerGap -= 62; flash = 10; shake = 12;
    beep(140, 0.25, 'sawtooth', 0.08);
    for (var i = 0; i < 14; i++) particles.push({ x: turkey.x + 20, y: turkey.y - 20, vx: -120 + Math.random() * 240, vy: -160 + Math.random() * 120, life: 0.6, color: '#e8641b' });
    if (lives <= 0 || farmerGap <= 20) endGame(false);
  }

  function update(dt) {
    time += dt; runPhase += dt * (speed / 28);
    var px = speed * dt;
    distanceM += px / 42;
    score += px / 42;
    speed = Math.min(540, 265 + distanceM * 0.22);
    if (farmerGap < 150) farmerGap = Math.min(150, farmerGap + 6 * dt);

    // turkey physics
    if (turkey.jumping) {
      turkey.vy += 1750 * dt; turkey.y += turkey.vy * dt;
      if (turkey.y >= GROUND_Y) { turkey.y = GROUND_Y; turkey.vy = 0; turkey.jumping = false; }
    }

    // spawn
    spawnIn -= px;
    if (spawnIn <= 0) {
      var gap = 560 + Math.random() * 420 - Math.min(220, distanceM * 0.12);
      spawnObstacle(W + 40);
      if (Math.random() < 0.6) spawnPickup(W + 180 + Math.random() * 160, 'corn');
      if (Math.random() < 0.3) spawnPickup(W + 320, 'feather');
      spawnIn = Math.max(430, gap);
    }

    // move world
    var i, o, p;
    for (i = 0; i < obstacles.length; i++) { o = obstacles[i]; o.x -= px; if (o.kind === 'knife') o.swing += dt * 5; }
    for (i = 0; i < pickups.length; i++) { pickups[i].x -= px; }
    for (i = 0; i < clouds.length; i++) { clouds[i].x -= px * 0.12; if (clouds[i].x < -140) { clouds[i].x = W + 40; clouds[i].y = 30 + Math.random() * 110; } }
    for (i = 0; i < pumpkins.length; i++) { pumpkins[i].x -= px * 0.55; if (pumpkins[i].x < -40) pumpkins[i].x = W + 30; }
    obstacles = obstacles.filter(function (ob) { return ob.x + ob.w > -80; });
    pickups = pickups.filter(function (pk) { return pk.x > -40 && !pk.got; });

    // collisions
    var tw = turkey.w, th = turkey.ducking ? 30 : turkey.h;
    var ty = turkey.y - th;
    for (i = 0; i < obstacles.length; i++) {
      o = obstacles[i];
      var oy = o.kind === 'knife' ? o.y + Math.sin(o.swing) * 8 : o.y;
      if (!o.passed && o.x + o.w < turkey.x) { o.passed = true; score += 5; }
      if (turkey.x + tw - 10 > o.x + 6 && turkey.x + 8 < o.x + o.w - 6 && ty + th - 6 > oy + 4 && ty + 6 < oy + o.h - 4) {
        o.x = -9999; stumble();
        if (state !== 'playing') return;
      }
    }
    for (i = 0; i < pickups.length; i++) {
      p = pickups[i];
      var dx = (turkey.x + 27) - p.x, dy = (turkey.y - 24) - p.y;
      if (dx * dx + dy * dy < 42 * 42) {
        p.got = true;
        if (p.kind === 'corn') { score += 10; beep(880, 0.08, 'sine', 0.07); }
        else { score += 25; feathers += 1; beep(1046, 0.12, 'sine', 0.08); if (feathers >= 3 && lives < 3) { lives += 1; feathers = 0; } }
        for (var k = 0; k < 8; k++) particles.push({ x: p.x, y: p.y, vx: -60 + Math.random() * 120, vy: -120 + Math.random() * 80, life: 0.5, color: p.kind === 'corn' ? '#f5b301' : '#ffd94d' });
      }
    }
    for (i = particles.length - 1; i >= 0; i--) {
      particles[i].x += particles[i].vx * dt; particles[i].y += particles[i].vy * dt; particles[i].life -= dt;
      if (particles[i].life <= 0) particles.splice(i, 1);
    }
    if (shake > 0) shake -= 30 * dt;
    if (flash > 0) flash -= 30 * dt;

    if (distanceM >= GOAL_M) { endGame(true); return; }
    updateHud();
  }

  function updateHud() {
    hudScore.textContent = Math.floor(score);
    hudDist.textContent = Math.floor(distanceM) + ' m / ' + GOAL_M + ' m';
    hudLives.textContent = '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, 3 - lives));
    hudFeathers.textContent = feathers + ' / 3';
    hudBest.textContent = Math.max(best, Math.floor(distanceM)) + ' m';
  }

  // ---- drawing ----
  function drawTurkey(x, y, ducking, phase) {
    ctx.save(); ctx.translate(x, y);
    var legSwing = Math.sin(phase) * 8;
    ctx.strokeStyle = '#e8641b'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-6 + legSwing, 0); ctx.moveTo(8, -4); ctx.lineTo(8 - legSwing, 0); ctx.stroke();
    // tail feathers
    ctx.fillStyle = '#8b5a2b';
    for (var i = -2; i <= 2; i++) { ctx.save(); ctx.translate(-22, -26); ctx.rotate(i * 0.42); ctx.beginPath(); ctx.ellipse(0, -14, 7, 18, 0, 0, 6.29); ctx.fill(); ctx.restore(); }
    // body
    ctx.fillStyle = '#7a4a1f'; ctx.beginPath(); ctx.ellipse(0, -22, 26, ducking ? 15 : 20, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#a0662c'; ctx.beginPath(); ctx.ellipse(2, -18, 18, 12, 0, 0, 6.29); ctx.fill();
    // wing
    ctx.fillStyle = '#5d3714'; ctx.beginPath(); ctx.ellipse(-2, -22, 14, 9, -0.3, 0, 6.29); ctx.fill();
    // head + beak + wattle
    ctx.fillStyle = '#7a4a1f'; ctx.beginPath(); ctx.arc(22, ducking ? -26 : -42, 11, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#f5b301'; ctx.beginPath(); ctx.moveTo(31, ducking ? -28 : -44); ctx.lineTo(42, ducking ? -25 : -41); ctx.lineTo(31, ducking ? -23 : -38); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.ellipse(28, ducking ? -20 : -36, 3, 6, 0.2, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(25, ducking ? -30 : -46, 3, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#2b1d0e'; ctx.beginPath(); ctx.arc(26, ducking ? -30 : -46, 1.6, 0, 6.29); ctx.fill();
    ctx.restore();
  }

  function drawFarmer(x, gap) {
    ctx.save(); ctx.translate(x, GROUND_Y);
    var bob = Math.sin(time * 14) * 3;
    ctx.fillStyle = '#3b5b8c'; ctx.fillRect(-14, -52 + bob, 28, 34); // overalls
    ctx.fillStyle = '#f2c89b'; ctx.beginPath(); ctx.arc(0, -60 + bob, 11, 0, 6.29); ctx.fill(); // head
    ctx.fillStyle = '#7a4a1f'; ctx.fillRect(-15, -74 + bob, 30, 8); ctx.fillRect(-8, -84 + bob, 16, 12); // hat
    ctx.strokeStyle = '#2b1d0e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, -20); ctx.lineTo(-14 + Math.sin(time * 14) * 6, 0); ctx.moveTo(8, -20); ctx.lineTo(14 - Math.sin(time * 14) * 6, 0); ctx.stroke();
    ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.arc(20, -38 + bob, 7, 0, 6.29); ctx.fill(); // lantern
    ctx.fillStyle = '#2b1d0e'; ctx.font = 'bold 13px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('FARMER', 0, -94 + bob);
    ctx.restore();
    void gap;
  }

  function drawObstacle(o) {
    ctx.save();
    if (o.kind === 'oven') {
      ctx.fillStyle = '#4a4a52'; ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.fillStyle = '#222228'; ctx.fillRect(o.x + 8, o.y + 14, o.w - 16, 34);
      ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.arc(o.x + o.w / 2, o.y + 31, 9, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#c0392b'; ctx.font = 'bold 12px Trebuchet MS, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('HOT OVEN', o.x + o.w / 2, o.y + o.h - 10);
      ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.moveTo(o.x + 10, o.y); ctx.lineTo(o.x + 20, o.y - 12); ctx.lineTo(o.x + 30, o.y); ctx.closePath(); ctx.fill();
    } else if (o.kind === 'knife') {
      var y = o.y + Math.sin(o.swing) * 8;
      ctx.translate(o.x + o.w / 2, y + 8); ctx.rotate(-0.25);
      ctx.fillStyle = '#c8ccd4'; ctx.beginPath(); ctx.moveTo(-38, -6); ctx.lineTo(28, -8); ctx.lineTo(38, 0); ctx.lineTo(28, 8); ctx.lineTo(-38, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2b1d0e'; ctx.fillRect(-52, -5, 16, 10);
      ctx.fillStyle = '#c0392b'; ctx.font = 'bold 11px Trebuchet MS, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('DUCK!', 0, -14);
    } else if (o.kind === 'hay') {
      ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.arc(o.x + 29, o.y + 26, 26, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#a67c2e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(o.x + 29, o.y + 26, 18, 0, 6.29); ctx.stroke();
      ctx.beginPath(); ctx.arc(o.x + 29, o.y + 26, 9, 0, 6.29); ctx.stroke();
    } else {
      ctx.fillStyle = '#8b5a2b'; ctx.fillRect(o.x, o.y, 8, o.h); ctx.fillRect(o.x + o.w - 8, o.y, 8, o.h);
      ctx.fillRect(o.x, o.y + 8, o.w, 7); ctx.fillRect(o.x, o.y + 30, o.w, 7);
    }
    ctx.restore();
  }

  function draw() {
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    // sky
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#7fb2e8'); sky.addColorStop(0.62, '#f7d774'); sky.addColorStop(1, '#e8b45a');
    ctx.fillStyle = sky; ctx.fillRect(-20, -20, W + 40, H + 40);
    // moon + clouds
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(830, 74, 34, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#e8d28a'; ctx.beginPath(); ctx.arc(818, 66, 28, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    clouds.forEach(function (c) { ctx.beginPath(); ctx.ellipse(c.x, c.y, 52 * c.s, 16 * c.s, 0, 0, 6.29); ctx.ellipse(c.x + 30, c.y + 4, 36 * c.s, 12 * c.s, 0, 0, 6.29); ctx.fill(); });
    // hills + barn
    ctx.fillStyle = '#8fae5f'; ctx.beginPath(); ctx.moveTo(0, 430); ctx.quadraticCurveTo(240, 380, 480, 428); ctx.quadraticCurveTo(720, 468, W, 420); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a33b2e'; ctx.fillRect(660, 340, 120, 92); ctx.fillStyle = '#7e2b20'; ctx.beginPath(); ctx.moveTo(650, 342); ctx.lineTo(720, 292); ctx.lineTo(790, 342); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff6e3'; ctx.fillRect(712, 386, 16, 46); ctx.fillRect(688, 402, 64, 10);
    // ground
    ctx.fillStyle = '#b98a4a'; ctx.fillRect(-20, GROUND_Y, W + 40, H - GROUND_Y);
    ctx.fillStyle = '#8a6a3b'; ctx.fillRect(-20, GROUND_Y, W + 40, 6);
    ctx.fillStyle = '#4c7a34';
    for (var gx = 0; gx < W; gx += 46) { var off = (time * 0 + (gx * 7) % 23); ctx.fillRect(gx + ((time * speed * 0.02) % 46) * 0 - 0, GROUND_Y + 14 + (off % 30), 3, 12); }
    // pumpkins
    pumpkins.forEach(function (pk) {
      ctx.fillStyle = '#e8641b'; ctx.beginPath(); ctx.ellipse(pk.x, GROUND_Y + 22, 16 * pk.s, 12 * pk.s, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#4c7a34'; ctx.fillRect(pk.x - 2, GROUND_Y + 6, 4, 8);
    });
    // gate (goal marker) — drawn ahead, approaches as distance grows
    var gateX = W + 60 - ((GOAL_M - distanceM) * 42 * 0.14);
    if (distanceM > GOAL_M - 260) {
      ctx.fillStyle = '#fff6e3'; ctx.font = 'bold 15px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#7a4a1f'; ctx.fillRect(gateX - 4, GROUND_Y - 120, 8, 120); ctx.fillRect(gateX + 56, GROUND_Y - 120, 8, 120);
      ctx.fillStyle = '#4c7a34'; ctx.fillRect(gateX - 4, GROUND_Y - 120, 68, 16);
      ctx.fillStyle = '#fff6e3'; ctx.fillText('FREEDOM GATE', gateX + 30, GROUND_Y - 128);
    }
    // pickups
    pickups.forEach(function (p) {
      if (p.kind === 'corn') {
        ctx.fillStyle = '#f5b301'; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(0.5); ctx.beginPath(); ctx.ellipse(0, 0, 8, 16, 0, 0, 6.29); ctx.fill(); ctx.restore();
        ctx.fillStyle = '#4c7a34'; ctx.fillRect(p.x - 8, p.y + 12, 16, 4);
      } else {
        ctx.fillStyle = '#ffd94d'; ctx.save(); ctx.translate(p.x, p.y + Math.sin(time * 4 + p.x) * 4); ctx.rotate(-0.4);
        ctx.beginPath(); ctx.ellipse(0, 0, 7, 18, 0, 0, 6.29); ctx.fill(); ctx.restore();
        ctx.fillStyle = '#b8860b'; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, 6.29); ctx.fill();
      }
    });
    // obstacles, farmer, turkey
    obstacles.forEach(drawObstacle);
    if (state === 'playing' || state === 'paused') drawFarmer(turkey.x - farmerGap, farmerGap);
    if (state !== 'title') drawTurkey(turkey.x, turkey.y, turkey.ducking, runPhase);
    // particles
    particles.forEach(function (pt) { ctx.globalAlpha = Math.max(0, pt.life * 1.6); ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, 4, 0, 6.29); ctx.fill(); });
    ctx.globalAlpha = 1;
    // progress bar to freedom
    ctx.fillStyle = 'rgba(43,29,14,.55)'; ctx.fillRect(24, 18, 220, 10);
    ctx.fillStyle = '#f5b301'; ctx.fillRect(24, 18, 220 * Math.min(1, distanceM / GOAL_M), 10);
    ctx.fillStyle = '#fff6e3'; ctx.font = 'bold 12px Trebuchet MS, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('TO FREEDOM  ' + Math.floor(distanceM) + ' / ' + GOAL_M + ' m', 24, 44);
    if (state === 'paused') {
      ctx.fillStyle = 'rgba(43,29,14,.55)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff6e3'; ctx.font = 'bold 44px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('PAUSED', W / 2, H / 2);
    }
    if (flash > 0) { ctx.fillStyle = 'rgba(192,57,43,' + (flash * 0.03) + ')'; ctx.fillRect(-20, -20, W + 40, H + 40); }
    ctx.restore();
  }

  // ---- loop ----
  var last = 0;
  function frame(ts) {
    var dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts;
    if (state === 'playing') update(dt);
    if (state === 'title') { time += dt; clouds.forEach(function (c) { c.x -= 12 * dt; if (c.x < -140) c.x = W + 40; }); }
    draw();
    requestAnimationFrame(frame);
  }

  // ---- wiring ----
  $('startBtn').addEventListener('click', startGame);
  $('restartBtn').addEventListener('click', startGame);
  $('menuBtn').addEventListener('click', function () { reset(); state = 'title'; hide(endScreen); show(titleScreen); $('titleBest').textContent = best > 0 ? 'Best escape so far: ' + best + ' m — can you beat it?' : ''; });
  $('helpBtn').addEventListener('click', function () { hide(titleScreen); show(helpScreen); });
  $('helpCloseBtn').addEventListener('click', function () { hide(helpScreen); show(titleScreen); });
  $('pauseBtn').addEventListener('click', function () {
    if (state === 'playing') { state = 'paused'; $('pauseBtn').textContent = '▶ Resume'; }
    else if (state === 'paused') { state = 'playing'; $('pauseBtn').textContent = '⏸ Pause'; }
  });
  $('soundBtn').addEventListener('click', function () { soundOn = !soundOn; $('soundBtn').textContent = soundOn ? '🔊 Sound on' : '🔇 Sound off'; });
  $('jumpTouch').addEventListener('click', function (e) { e.preventDefault(); jump(); });
  $('duckTouch').addEventListener('mousedown', function (e) { e.preventDefault(); duck(true); });
  $('duckTouch').addEventListener('mouseup', function () { duck(false); });
  canvas.addEventListener('pointerdown', function (e) { e.preventDefault(); if (state === 'playing') jump(); });
  document.addEventListener('keydown', function (e) {
    if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); if (state === 'title') startGame(); else if (state === 'caught' || state === 'escaped') startGame(); else jump(); }
    if (e.code === 'ArrowDown') { e.preventDefault(); duck(true); }
    if (e.code === 'KeyP') { $('pauseBtn').click(); }
    if (e.code === 'Enter' && (state === 'title' || state === 'caught' || state === 'escaped')) startGame();
  });
  document.addEventListener('keyup', function (e) { if (e.code === 'ArrowDown') duck(false); });

  reset();
  $('titleBest').textContent = best > 0 ? 'Best escape so far: ' + best + ' m — can you beat it?' : '';
  updateHud();
  requestAnimationFrame(frame);

  // Test hook (used by the local smoke test only).
  window.__gobble = { getState: function () { return state; }, start: startGame, jump: jump, update: update, getScore: function () { return Math.floor(score); }, getDistance: function () { return distanceM; } };
})();
