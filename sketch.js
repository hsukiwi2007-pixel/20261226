let viewSize = 78; // 攝影機距離（僅滑鼠滾輪縮放）
let angleY = Math.PI / 4; // 水平視角
let pitchAngle = Math.PI / 4; // 俯仰角
let isRotating = false;
let lastMouseX = 0;
let dragMoved = false;

let showSetupBox = true;
let nicknameInput;
let playerConfig = { nickname: '旅人', shirtColor: '#4ea8de', hairColor: '#3b281e', hasHat: true, hasBackpack: true, hasPig: true };
const shirtChoices = ['#4ea8de', '#ff595e', '#8ac926', '#ffca3a', '#9b5de5'];
const hairChoices = ['#2b1d16', '#6f4e37', '#d4a373', '#ff7aa2', '#1f2937'];

// 五國國小三年級常識四選一題庫
const COUNTRY_QUIZZES = {
  Japan: {
    name: '日本',
    q: '日本最有名、像圓錐一樣漂亮的山叫什麼名字？',
    options: ['富士山', '玉山', '珠穆朗瑪峰', '阿爾卑斯山'],
    answer: 0,
    hint: '提示：它的名字裡有「富士」兩個字喔！'
  },
  Korea: {
    name: '韓國',
    q: '韓國傳統美食中，常把白菜加辣椒醃製的是哪一種？',
    options: ['壽司', '泡菜', '咖哩', '可頌'],
    answer: 1,
    hint: '提示：吃烤肉或拌飯時很常配它！'
  },
  Egypt: {
    name: '埃及',
    q: '埃及最著名的古代三角形大建築叫做什麼？',
    options: ['艾菲爾鐵塔', '金字塔', '魚尾獅', '鳥居'],
    answer: 1,
    hint: '提示：蓋在沙漠裡，是法老王的陵墓。'
  },
  Singapore: {
    name: '新加坡',
    q: '新加坡最有名的吉祥物是哪一種動物？',
    options: ['無尾熊', '魚尾獅', '熊貓', '企鵝'],
    answer: 1,
    hint: '提示：身體像魚、頭像獅子。'
  },
  France: {
    name: '法國',
    q: '法國巴黎最知名的鐵塔叫什麼名字？',
    options: ['東京鐵塔', '艾菲爾鐵塔', '台北101', '比薩斜塔'],
    answer: 1,
    hint: '提示：位在法國首都巴黎市中心。'
  }
};

// 集章狀態：null 未作答, true 答對(✓), false 答錯(✕)
const stampStatus = { Japan: null, Korea: null, Egypt: null, Singapore: null, France: null };
let activeQuiz = null;
let dismissedCountry = null;

// 特效狀態
let dragonEffectTimer = 0;
let dragonEffectDuration = 4.6; // 拉長一點，讓「先轉圈、再衝螢幕」更完整
let carnivalEffectTimer = 0;
let confettiList = [];
let audioCtx = null;

function playDragonRoarSound() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;

    const roarOsc = audioCtx.createOscillator();
    const roarFilter = audioCtx.createBiquadFilter();
    const roarGain = audioCtx.createGain();
    roarOsc.type = 'sawtooth';
    roarOsc.frequency.setValueAtTime(145, now);
    roarOsc.frequency.exponentialRampToValueAtTime(265, now + 0.55);
    roarOsc.frequency.exponentialRampToValueAtTime(58, now + 2.1);

    roarFilter.type = 'lowpass';
    roarFilter.frequency.setValueAtTime(1400, now);
    roarFilter.frequency.exponentialRampToValueAtTime(240, now + 2.1);

    roarGain.gain.setValueAtTime(0.001, now);
    roarGain.gain.linearRampToValueAtTime(0.28, now + 0.35);
    roarGain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);

    roarOsc.connect(roarFilter);
    roarFilter.connect(roarGain);
    roarGain.connect(audioCtx.destination);
    roarOsc.start(now);
    roarOsc.stop(now + 2.25);

    const bufferSize = Math.floor(audioCtx.sampleRate * 1.4);
    const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuffer;
    const bandpass = audioCtx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(740, now);
    bandpass.Q.setValueAtTime(1.6, now);
    const noiseGain = audioCtx.createGain();
    noiseGain.gain.setValueAtTime(0.001, now);
    noiseGain.gain.linearRampToValueAtTime(0.16, now + 0.45);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);

    noise.connect(bandpass);
    bandpass.connect(noiseGain);
    noiseGain.connect(audioCtx.destination);
    noise.start(now);
    noise.stop(now + 1.45);

    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const bell = audioCtx.createOscillator();
      const bellGain = audioCtx.createGain();
      bell.type = 'triangle';
      const t0 = now + 0.14 + idx * 0.08;
      bell.frequency.setValueAtTime(freq, t0);
      bellGain.gain.setValueAtTime(0.001, t0);
      bellGain.gain.linearRampToValueAtTime(0.08, t0 + 0.03);
      bellGain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.85);
      bell.connect(bellGain);
      bellGain.connect(audioCtx.destination);
      bell.start(t0);
      bell.stop(t0 + 0.9);
    });
  } catch (e) {}
}

function playCarnivalFanfareSound() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  } catch (e) {}
}

function setup() {
  const cnv = createCanvas(windowWidth, windowHeight);
  cnv.style('position', 'fixed'); cnv.style('top', '0'); cnv.style('left', '0');
  cnv.style('pointer-events', 'none'); cnv.style('z-index', '10');

  initScene(windowWidth, windowHeight);
  camera.fov = 45; camera.updateProjectionMatrix();

  nicknameInput = createInput(playerConfig.nickname);
  nicknameInput.attribute('maxlength', '10');
  nicknameInput.style('position', 'fixed'); nicknameInput.style('z-index', '20');
  nicknameInput.style('padding', '6px 10px'); nicknameInput.style('border-radius', '8px');
  nicknameInput.style('border', '1px solid #ffd166'); nicknameInput.style('background', 'rgba(20,12,38,0.9)');
  nicknameInput.style('color', '#fff'); nicknameInput.style('font-size', '13px');

  for (let i = 0; i < 90; i++) {
    confettiList.push({
      x: random(width), y: random(-height, 0), vy: random(2, 6), vx: random(-1.5, 1.5),
      c: color(random(FIREWORK_PALETTE.map(h => '#' + h.toString(16).padStart(6, '0'))))
    });
  }
  updateHud();
}

function updateHud() {
  const hud = document.getElementById('hud');
  if (!hud) return;
  const mark = (k) => stampStatus[k] === true ? '✓' : (stampStatus[k] === false ? '✕' : '○');
  const allDone = Object.values(stampStatus).every(v => v === true);
  hud.innerHTML =
    `<strong>慶典之夜・五國群島 3D 遊樂園</strong><br>` +
    `日本 ${mark('Japan')} ｜ 韓國 ${mark('Korea')} ｜ 埃及 ${mark('Egypt')} ｜ 新加坡 ${mark('Singapore')} ｜ 法國 ${mark('France')}<br>` +
    (allDone ? `<span style="color:#ffd166;font-weight:bold;">🎉 五國集章全部完成！嘉年華慶典啟動！</span>` : `走到五國發光集章柱作答（每題 15 秒，逾時給提示不扣分）`);
}

function getSetupBoxRect() {
  const w = 292, h = 296;
  return { x: width - w - 18, y: 18, w, h };
}

function draw() {
  clear();
  const dt = deltaTime * 0.001;
  const time = millis() * 0.001;
  updateScene(time);
  updateSceneFog(viewSize);

  camera.position.set(
    viewSize * Math.cos(pitchAngle) * Math.sin(angleY),
    viewSize * Math.sin(pitchAngle),
    viewSize * Math.cos(pitchAngle) * Math.cos(angleY)
  );
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);

  if (!showSetupBox && !activeQuiz) {
    const nearCountry = checkNearbyStampStation();
    if (nearCountry && nearCountry !== dismissedCountry && stampStatus[nearCountry] !== true) {
      activeQuiz = { country: nearCountry, startMs: millis(), showHint: false, feedback: '' };
    } else if (!nearCountry) {
      dismissedCountry = null;
    }
  }

  if (activeQuiz && !activeQuiz.feedback) {
    const elapsed = (millis() - activeQuiz.startMs) / 1000;
    if (elapsed >= 15) activeQuiz.showHint = true;
  }

  if (showSetupBox) {
    drawCharacterSetupBox();
  } else if (nicknameInput) {
    nicknameInput.hide();
  }

  if (activeQuiz) drawQuizModal();
  if (dragonEffectTimer > 0) {
    dragonEffectTimer = max(0, dragonEffectTimer - dt);
    const progress = 1 - dragonEffectTimer / dragonEffectDuration;
    drawGoldenDragonEffect(time, progress);
  }
  if (carnivalEffectTimer > 0) {
    carnivalEffectTimer = max(0, carnivalEffectTimer - dt);
    drawCarnivalEffect(time);
  }
}

function drawQuizModal() {
  const data = COUNTRY_QUIZZES[activeQuiz.country];
  const elapsed = (millis() - activeQuiz.startMs) / 1000;
  const remain = max(0, ceil(15 - elapsed));
  const w = 440, h = 330, x = (width - w) / 2, y = (height - h) / 2;

  push();
  fill(20, 12, 42, 240); stroke('#ffd166'); strokeWeight(2.5);
  rect(x, y, w, h, 20);

  noStroke(); fill('#ffd166'); textAlign(LEFT, TOP); textSize(18); textStyle(BOLD);
  text(`🌍 ${data.name}集章考題（剩餘 ${remain} 秒）`, x + 22, y + 18);

  fill('#ffffff'); textSize(15); textStyle(NORMAL);
  text(data.q, x + 22, y + 54, w - 44, 52);

  data.options.forEach((opt, i) => {
    const oy = y + 112 + i * 40;
    fill(46, 30, 78, 230); stroke('rgba(255,209,102,0.5)'); strokeWeight(1.2);
    rect(x + 22, oy, w - 44, 34, 10);
    noStroke(); fill('#fff'); textSize(14);
    text(`${['A', 'B', 'C', 'D'][i]}. ${opt}`, x + 34, oy + 9);
  });

  if (activeQuiz.showHint) {
    fill('#00f5d4'); textSize(12);
    text(data.hint + '（不扣分）', x + 22, y + 276);
  }
  if (activeQuiz.feedback) {
    fill(activeQuiz.feedback.includes('✓') ? '#8ac926' : '#ff595e'); textSize(14); textStyle(BOLD);
    text(activeQuiz.feedback, x + 22, y + 298);
  }
  pop();
}

function getDragonChargeDepth(progress) {
  // 0.0~0.38: 盤旋轉圈蓄力；0.38~0.78: 猛衝出螢幕；0.78~1.0: 貼近掠過消散
  if (progress < 0.38) {
    const t = progress / 0.38;
    return lerp(0.32, 0.46, sin(t * PI) * 0.5 + t * 0.5);
  }
  if (progress < 0.78) {
    const t = (progress - 0.38) / 0.40;
    const smooth = t * t * (3 - 2 * t);
    return lerp(0.46, 1.0, smooth);
  }
  const t = (progress - 0.78) / 0.22;
  return lerp(1.0, 0.62, t);
}

function getDragonSpinePoint(t, time, progress) {
  const headDepth = getDragonChargeDepth(progress);
  const chargeFactor = constrain((progress - 0.38) / 0.40, 0, 1);
  const smoothCharge = chargeFactor * chargeFactor * (3 - 2 * chargeFactor);

  // 轉圈階段：完整繞中心盤旋；衝刺階段：逐漸拉直並推向螢幕中央
  const orbitAngle = time * 3.1 - t * 4.2;
  const orbitRx = min(width, height) * 0.34 * (1 - t * 0.14) * (1 - smoothCharge * 0.62);
  const orbitRy = min(height, width) * 0.18 * (1 - smoothCharge * 0.55);

  const orbitX = width * 0.5 + cos(orbitAngle) * orbitRx;
  const orbitY = height * 0.56 + sin(orbitAngle) * orbitRy - (1 - t) * 72 * (1 - smoothCharge * 0.5);

  const surgeX = width * 0.54 - t * width * 0.32 * headDepth + sin(time * 6 - t * 5) * 24 * headDepth;
  const surgeY = height * 0.52 + cos(time * 5 - t * 4.2) * 32 * headDepth + t * 48 * headDepth;

  const depth = constrain(headDepth - t * 0.66, 0.16, 1.05);
  return {
    x: lerp(orbitX, surgeX, smoothCharge),
    y: lerp(orbitY, surgeY, smoothCharge),
    depth
  };
}

function drawGoldenDragonEffect(time, progress) {
  push();
  const headDepth = getDragonChargeDepth(progress);
  const shake = headDepth > 0.76 ? (headDepth - 0.76) * 34 : 0;
  translate(random(-shake, shake), random(-shake, shake));

  // 衝出螢幕時的速度線與金色光爆
  if (headDepth > 0.58) {
    const alpha = map(headDepth, 0.58, 1.0, 0, 155);
    stroke(255, 224, 102, alpha);
    strokeWeight(2.5);
    const cx = width * 0.5, cy = height * 0.5;
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * TWO_PI + time * 0.6;
      const r1 = min(width, height) * 0.24;
      const r2 = max(width, height) * 0.78;
      line(cx + cos(ang) * r1, cy + sin(ang) * r1, cx + cos(ang) * r2, cy + sin(ang) * r2);
    }
  }

  const segments = 34;
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    pts.push(getDragonSpinePoint(i / segments, time, progress));
  }

  for (let i = segments; i >= 1; i--) {
    const t = i / segments;
    const p = pts[i];
    const prev = pts[i - 1];
    const scale = lerp(0.38, 2.45, pow(p.depth, 1.25));
    const thickness = lerp(30, 5, t) * scale;

    const finAngle = atan2(prev.y - p.y, prev.x - p.x) + HALF_PI;
    push();
    translate(p.x, p.y);
    rotate(finAngle);
    noStroke();
    fill(255, 90, 60, 215);
    triangle(-6 * scale, 0, 6 * scale, 0, 0, -thickness * 0.65);
    pop();

    stroke(i % 2 === 0 ? '#ff9f1c' : '#ffd166');
    strokeWeight(thickness);
    strokeCap(ROUND);
    line(prev.x, prev.y, p.x, p.y);

    if (i === 7 || i === 18) {
      const dir = atan2(prev.y - p.y, prev.x - p.x);
      [-1, 1].forEach((side) => {
        push();
        translate(p.x, p.y);
        rotate(dir + side * 1.15);
        stroke('#ffe066');
        strokeWeight(4.5 * scale);
        line(0, 0, 20 * scale, 0);
        stroke('#fff8d6');
        strokeWeight(2.4 * scale);
        line(20 * scale, 0, 30 * scale, -7 * scale);
        line(20 * scale, 0, 32 * scale, 0);
        line(20 * scale, 0, 30 * scale, 7 * scale);
        pop();
      });
    }
  }

  // 龍頭（先轉圈蓄力，再破框衝出）
  const head = pts[0];
  const neck = pts[2];
  const headScale = lerp(0.48, 2.6, pow(head.depth, 1.25));
  const headAngle = atan2(head.y - neck.y, head.x - neck.x) + sin(time * 8) * 0.08;
  const jawOpen = 0.18 + abs(sin(time * 11)) * 0.28;

  push();
  translate(head.x, head.y);
  scale(headScale);
  rotate(headAngle);

  noFill();
  stroke(255, 235, 150, 170);
  strokeWeight(4);
  circle(-14, 0, 92 + sin(time * 18) * 10);

  stroke('#fff3b0'); strokeWeight(3); noFill();
  bezier(8, -10, 32, -36 + sin(time * 14) * 12, 60, -28, 82, -14 + cos(time * 14) * 10);
  bezier(8, 10, 32, 36 + cos(time * 14) * 12, 60, 28, 82, 14 + sin(time * 14) * 10);

  stroke('#ffd166'); strokeWeight(6);
  line(-8, -12, -32, -40);
  line(-22, -28, -38, -26);
  line(-8, 12, -32, 40);
  line(-22, 28, -38, 26);

  fill('#ffd166'); stroke('#b85d00'); strokeWeight(2.5);
  beginShape();
  vertex(-22, -20);
  vertex(30, -16);
  vertex(48, -6);
  vertex(38, 4);
  vertex(-18, 8);
  endShape(CLOSE);

  push();
  translate(-10, 8);
  rotate(jawOpen);
  fill('#f4a226');
  beginShape();
  vertex(-8, 0);
  vertex(34, 0);
  vertex(26, 14);
  vertex(-10, 11);
  endShape(CLOSE);
  fill('#ffffff'); noStroke();
  triangle(8, 0, 12, -8, 16, 0);
  triangle(20, 0, 24, -7, 28, 0);
  pop();

  fill('#ff2a55'); stroke('#fff3b0'); strokeWeight(2);
  ellipse(10, -8, 14, 9);
  fill('#fff'); noStroke();
  circle(12, -8, 4);
  pop();

  push();
  noStroke(); fill('#ffd166'); textAlign(CENTER, CENTER); textSize(34); textStyle(BOLD);
  const label = progress < 0.38 ? '🐉 金龍盤旋蓄力中...' : '🐉 金龍破框・答對啦！✓';
  text(label, width / 2, height * 0.15);
  pop();
  pop();
}

function drawCarnivalEffect(time) {
  push();
  for (const cf of confettiList) {
    cf.y += cf.vy; cf.x += cf.vx + sin(time * 3 + cf.y * 0.02) * 0.8;
    if (cf.y > height) { cf.y = -20; cf.x = random(width); }
    noStroke(); fill(cf.c);
    rect(cf.x, cf.y, 12, 7, 2);
  }
  const cx = width / 2, cy = height * 0.24;
  fill(24, 14, 42, 220); stroke('#ffd166'); strokeWeight(3);
  rect(cx - 240, cy - 44, 480, 88, 22);
  noStroke(); fill('#ffd166'); textAlign(CENTER, CENTER); textSize(28); textStyle(BOLD);
  text('🎪 五國集章大滿貫・嘉年華！🎉', cx, cy);
  pop();
}

function drawCharacterSetupBox() {
  const box = getSetupBoxRect();
  nicknameInput.show(); nicknameInput.position(box.x + 92, box.y + 44); nicknameInput.size(box.w - 112, 22);

  push();
  fill(24, 14, 42, 232); stroke(255, 209, 102); strokeWeight(2);
  rect(box.x, box.y, box.w, box.h, 18);

  noStroke(); fill('#ffd166'); textSize(15); textStyle(BOLD); text('角色設定', box.x + 16, box.y + 28);
  fill('#f5f0ff'); textSize(12); textStyle(NORMAL);
  text('暱稱：', box.x + 16, box.y + 60); text('上衣：', box.x + 16, box.y + 98); text('髮色：', box.x + 16, box.y + 136);

  shirtChoices.forEach((hex, i) => {
    fill(hex); stroke(playerConfig.shirtColor === hex ? '#fff' : 'rgba(255,255,255,0.25)');
    strokeWeight(playerConfig.shirtColor === hex ? 3 : 1); circle(box.x + 92 + i * 36, box.y + 94, 24);
  });
  hairChoices.forEach((hex, i) => {
    fill(hex); stroke(playerConfig.hairColor === hex ? '#fff' : 'rgba(255,255,255,0.25)');
    strokeWeight(playerConfig.hairColor === hex ? 3 : 1); circle(box.x + 92 + i * 36, box.y + 132, 24);
  });

  drawTogglePill(box.x + 16, box.y + 166, 82, '帽子', playerConfig.hasHat);
  drawTogglePill(box.x + 105, box.y + 166, 82, '背包', playerConfig.hasBackpack);
  drawTogglePill(box.x + 194, box.y + 166, 82, '小豬', playerConfig.hasPig);

  fill('#ffb74d'); stroke('#fff0c8'); strokeWeight(1.5); rect(box.x + 16, box.y + 228, box.w - 32, 44, 12);
  fill('#1c1030'); noStroke(); textAlign(CENTER, CENTER); textSize(16); textStyle(BOLD); text('開始玩', box.x + box.w / 2, box.y + 250);
  pop();
}

function drawTogglePill(x, y, w, label, active) {
  fill(active ? color(78, 168, 222, 230) : color(55, 42, 78, 190));
  stroke(active ? '#ffd166' : 'rgba(255,255,255,0.25)'); strokeWeight(1.5);
  rect(x, y, w, 34, 10);
  fill('#fff'); noStroke(); textAlign(CENTER, CENTER); textSize(13); text((active ? '✓ ' : '') + label, x + w / 2, y + 17);
}

function mousePressed() {
  if (activeQuiz) {
    const w = 440, h = 330, x = (width - w) / 2, y = (height - h) / 2;
    const data = COUNTRY_QUIZZES[activeQuiz.country];
    for (let i = 0; i < 4; i++) {
      const oy = y + 112 + i * 40;
      if (mouseX >= x + 22 && mouseX <= x + w - 22 && mouseY >= oy && mouseY <= oy + 34) {
        if (i === data.answer) {
          stampStatus[activeQuiz.country] = true;
          activeQuiz.feedback = '✓ 答對了！獲得金龍加持！';
          dragonEffectTimer = dragonEffectDuration;
          playDragonRoarSound();
          updateHud();
          const allDone = Object.values(stampStatus).every(v => v === true);
          if (allDone) {
            carnivalEffectTimer = 6.5;
            setTimeout(() => playCarnivalFanfareSound(), 650);
          }
          setTimeout(() => { dismissedCountry = activeQuiz.country; activeQuiz = null; }, 700);
        } else {
          stampStatus[activeQuiz.country] = false;
          activeQuiz.feedback = '✕ 答錯了，再試一次看看！';
          updateHud();
        }
        return;
      }
    }
    return;
  }

  if (showSetupBox) {
    const box = getSetupBoxRect();
    if (mouseX >= box.x && mouseX <= box.x + box.w && mouseY >= box.y && mouseY <= box.y + box.h) {
      shirtChoices.forEach((hex, i) => { if (dist(mouseX, mouseY, box.x + 92 + i * 36, box.y + 94) <= 14) playerConfig.shirtColor = hex; });
      hairChoices.forEach((hex, i) => { if (dist(mouseX, mouseY, box.x + 92 + i * 36, box.y + 132) <= 14) playerConfig.hairColor = hex; });
      if (mouseY >= box.y + 166 && mouseY <= box.y + 200) {
        if (mouseX >= box.x + 16 && mouseX <= box.x + 98) playerConfig.hasHat = !playerConfig.hasHat;
        if (mouseX >= box.x + 105 && mouseX <= box.x + 187) playerConfig.hasBackpack = !playerConfig.hasBackpack;
        if (mouseX >= box.x + 194 && mouseX <= box.x + 276) playerConfig.hasPig = !playerConfig.hasPig;
      }
      if (mouseX >= box.x + 16 && mouseX <= box.x + box.w - 16 && mouseY >= box.y + 228 && mouseY <= box.y + 272) {
        playerConfig.nickname = (nicknameInput.value() || '旅人').trim() || '旅人';
        spawnPlayerCharacter(playerConfig);
        showSetupBox = false; nicknameInput.hide();
      }
      return;
    }
  }

  if (mouseButton === RIGHT || mouseButton === LEFT) { isRotating = true; lastMouseX = mouseX; dragMoved = false; }
}

function mouseDragged() {
  if (isRotating) {
    const dx = mouseX - lastMouseX;
    if (Math.abs(dx) > 2) dragMoved = true;
    angleY -= dx * 0.008; lastMouseX = mouseX;
  }
}

function mouseReleased() {
  if (mouseButton === LEFT && !dragMoved && !showSetupBox && !activeQuiz) {
    setPlayerDestinationFromScreen((mouseX / width) * 2 - 1, -(mouseY / height) * 2 + 1);
  }
  isRotating = false;
}

function mouseWheel(event) {
  viewSize = constrain(viewSize + event.delta * 0.05, 24, 210);
  return false;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  camera.aspect = windowWidth / windowHeight; camera.updateProjectionMatrix();
  renderer.setSize(windowWidth, windowHeight);
}