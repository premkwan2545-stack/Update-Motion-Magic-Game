let video, handpose;
let predictions = [];

let baseW = 640;
let baseH = 480;

let palmX = 0;
let palmY = 0;

let score = 0;
let wrongCount = 0;
let currentStep = 0;
let gameState = "start";

let balls = [];
let images = [];
let startImage;

let maxTime = 25;
let timeLeft = 25;
let timerStart = 0;

let holdBallIndex = null;
let holdStartTime = 0;
let holdDuration = 2000;

let popupText = "";
let popupType = "";
let popupStart = 0;
let popupDuration = 1500;

let confetti = [];
let questionOrder = [];

let bgm, tickSound, correctSound, wrongSound, finishSound;
let audioStarted = false;
let tickPlaying = false;
let finishPlayed = false;

let answerLocked = false;
let timeoutLocked = false;

let thaiLetters = [
  "ก","ข","ฃ","ค","ฅ","ฆ","ง","จ","ฉ","ช","ซ","ฌ",
  "ญ","ฎ","ฏ","ฐ","ฑ","ฒ","ณ","ด","ต","ถ","ท","ธ",
  "น","บ","ป","ผ","ฝ","พ","ฟ","ภ","ม","ย","ร","ล",
  "ว","ศ","ษ","ส","ห","ฬ","อ","ฮ"
];

function preload() {
  startImage = loadImage("start.png");

  for (let i = 1; i <= 44; i++) {
    images.push(loadImage(nf(i, 2) + ".png"));
  }

  bgm = loadSound("bgm.mp3");
  tickSound = loadSound("tick.mp3");
  correctSound = loadSound("correct.mp3");
  wrongSound = loadSound("wrong.mp3");
  finishSound = loadSound("finish.mp3");
}

function setup() {
  createCanvas(windowWidth, windowHeight);

  video = createCapture(VIDEO);
  video.size(640, 480);
  video.hide();

  handpose = ml5.handpose(video, function() {
    console.log("Handpose พร้อม");
  });

  handpose.on("predict", function(results) {
    predictions = results;
  });

  resetGame();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function sx(v) {
  return v * width / baseW;
}

function sy(v) {
  return v * height / baseH;
}

function resetGame() {
  score = 0;
  wrongCount = 0;
  currentStep = 0;
  finishPlayed = false;
  answerLocked = false;
  timeoutLocked = false;
  popupText = "";
  popupType = "";
  confetti = [];

  questionOrder = [];
  for (let i = 0; i < 44; i++) {
    questionOrder.push(i);
  }
  shuffle(questionOrder, true);

  createBalls();
  resetHold();
  resetTimer();
}

function resetTimer() {
  timerStart = millis();
  timeLeft = maxTime;
}

function getQuestionIndex() {
  return questionOrder[currentStep];
}

function mousePressed() {
  if (gameState === "start") {
    let buttonY = height / 2 + sy(40) + sin(frameCount * 0.08) * sy(8);

    if (
      mouseX > width / 2 - sx(150) &&
      mouseX < width / 2 + sx(150) &&
      mouseY > buttonY - sy(50) &&
      mouseY < buttonY + sy(50)
    ) {
      startAudio();
      gameState = "play";
      resetTimer();
    }
    return;
  }

  if (gameState === "over") {
    let buttonY = height / 2 + sy(95) + sin(frameCount * 0.08) * sy(8);

    if (
      mouseX > width / 2 - sx(150) &&
      mouseX < width / 2 + sx(150) &&
      mouseY > buttonY - sy(50) &&
      mouseY < buttonY + sy(50)
    ) {
      resetGame();
      startAudio();
      gameState = "play";
    }
    return;
  }

  startAudio();
}

function startAudio() {
  userStartAudio();
  audioStarted = true;

  if (bgm) {
    bgm.setVolume(0.25);
    setTimeout(function() {
      if (!bgm.isPlaying() && gameState === "play") {
        bgm.loop();
      }
    }, 300);
  }

  if (tickSound) tickSound.setVolume(0.35);
  if (correctSound) correctSound.setVolume(0.8);
  if (wrongSound) wrongSound.setVolume(0.8);
  if (finishSound) finishSound.setVolume(0.9);
}
function draw() {
  if (gameState === "start") {
    drawStartScreen();
    drawCredit();
    return;
  }

  if (gameState === "over") {
    showGameOver();
    drawCredit();
    return;
  }

  if (currentStep >= 44) {
    gameState = "over";
    return;
  }

  background(220);
  updateTimer();

  push();
  translate(width, 0);
  scale(-1, 1);
  image(video, 0, 0, width, height);
  pop();

  drawTopPanel();
  updatePalmPoint();
  drawBalls();

  if (!answerLocked && !timeoutLocked) {
    checkHoldAnswer();
  }

  updateConfetti();
  drawPopup();

  drawCredit();
}
function updateTimer() {
  if (answerLocked || timeoutLocked) return;

  let elapsed = floor((millis() - timerStart) / 1000);
  timeLeft = maxTime - elapsed;
  timeLeft = constrain(timeLeft, 0, maxTime);

  if (timeLeft <= 0) {
    timeoutLocked = true;
    wrongCount++;
    stopTick();
    resetHold();

    showPopup("⏰หมดเวลาแล้ว ลองใหม่นะ😊", "timeout");
    if (wrongSound && audioStarted) wrongSound.play();

    setTimeout(function() {
      timeoutLocked = false;
      nextQuestion();
      resetTimer();
    }, 1200);
  }
}

function drawTopPanel() {
  let panelH = sy(220);

  // พื้นหลังแถบบนสีขาว
  fill(255, 255, 255, 245);
  noStroke();
  rect(0, 0, width, panelH, 0, 0, sy(18), sy(18));

  // กล่องคะแนน / ข้อ
  drawInfoBox(
  sx(18),
  sy(22),
  sx(130),
  sy(45),
  "⭐ คะแนน",
  score
);

drawInfoBox(
  sx(18),
  sy(78),
  sx(130),
  sy(45),
  "⭐ ข้อ",
  (currentStep + 1) + "/44"
);

  // รูปโจทย์ใหญ่ขึ้น
  let img = images[getQuestionIndex()];
  if (img) {
    imageMode(CENTER);
    image(img, width / 2, sy(95), sx(240), sy(190));
    imageMode(CORNER);
  }

  // นาฬิกาขนาดเล็ก มุมขวาบน
  drawEmojiTimer(width - sx(52), sy(55), sy(24), timeLeft);
}

function drawInfoBox(x, y, w, h, label, value) {
  drawingContext.shadowBlur = 8;
  drawingContext.shadowColor = "rgba(255,170,0,0.5)";

  fill(255, 245, 205);
  stroke(255, 160, 30);
  strokeWeight(sy(4));
  rect(x, y, w, h, sy(20));

  drawingContext.shadowBlur = 0;

  noStroke();
  fill(80, 40, 0);
  textAlign(CENTER, CENTER);
  textSize(sy(15));
  text(label + " : " + value, x + w / 2, y + h / 2);
}

function drawEmojiTimer(x, y, r, value) {
  let progress = value / maxTime;
  progress = constrain(progress, 0, 1);

  push();

  // เงาเบา ๆ
  drawingContext.shadowBlur = 10;
  drawingContext.shadowColor = "#FFD54F";

  // พื้นหลังวงกลมเล็ก
  fill(255, 250, 220);
  stroke(255, 230, 120);
  strokeWeight(sy(3));
  circle(x, y, r * 2 + sy(10));

  // วงพื้นหลัง
  noFill();
  stroke(230, 220, 170);
  strokeWeight(sy(6));
  circle(x, y, r * 2);

  // วงนับถอยหลัง
  if (value > 15) {
    stroke(0, 210, 100);
  } else if (value > 7) {
    stroke(255, 180, 0);
  } else {
    stroke(255, 70, 70);
  }

  strokeWeight(sy(6));
  arc(
    x,
    y,
    r * 2,
    r * 2,
    -HALF_PI,
    -HALF_PI + TWO_PI * progress
  );

  drawingContext.shadowBlur = 0;

  // อิโมจินาฬิกา
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(r * 0.95);
  text("⏰", x, y + sy(1));

  pop();
}

function updatePalmPoint() {
  if (predictions.length > 0) {
    let hand = predictions[0];

    let p0 = hand.landmarks[0];
    let p5 = hand.landmarks[5];
    let p9 = hand.landmarks[9];
    let p13 = hand.landmarks[13];
    let p17 = hand.landmarks[17];

    let targetX =
      width -
      ((p0[0] + p5[0] + p9[0] + p13[0] + p17[0]) / 5) *
      width / video.width;

    let targetY =
      ((p0[1] + p5[1] + p9[1] + p13[1] + p17[1]) / 5) *
      height / video.height;

    palmX = lerp(palmX, targetX, 0.25);
    palmY = lerp(palmY, targetY, 0.25);

    drawingContext.shadowBlur = 18;
    drawingContext.shadowColor = "red";
    fill(255, 0, 0);
    noStroke();
    circle(palmX, palmY, sy(38));
    drawingContext.shadowBlur = 0;
  }
}

function createBalls() {
  balls = [];
  if (currentStep >= 44) return;

  let correct = thaiLetters[getQuestionIndex()];
  let choices = [correct];

  while (choices.length < 3) {
    let randomLetter = random(thaiLetters);
    if (!choices.includes(randomLetter)) {
      choices.push(randomLetter);
    }
  }

  shuffle(choices, true);

  for (let i = 0; i < 3; i++) {
    balls.push({
      x: 150 + i * 170,
      y: 390,
      letter: choices[i]
    });
  }
}

function drawBalls() {
  let colors = [
    color(255, 105, 180),
    color(90, 200, 255),
    color(255, 220, 60)
  ];

  for (let i = 0; i < balls.length; i++) {
    let b = balls[i];
    let floatY = sin(frameCount * 0.05 + i * 1.5) * sy(8);

    let x = sx(b.x);
    let y = sy(b.y) + floatY;

    stroke(230);
    strokeWeight(sy(2));
    line(x, y + sy(70), x, height);

    drawingContext.shadowBlur = 15;
    drawingContext.shadowColor = "rgba(255,255,255,0.8)";

    fill(colors[i]);
    stroke(255);
    strokeWeight(sy(5));
    ellipse(x, y, sx(112), sy(132));

    drawingContext.shadowBlur = 0;

    noStroke();
    fill(255, 255, 255, 120);
    ellipse(x - sx(25), y - sy(35), sx(25), sy(35));

    fill(colors[i]);
    triangle(
      x - sx(12), y + sy(60),
      x + sx(12), y + sy(60),
      x, y + sy(85)
    );

    fill(255);
    stroke(255, 170, 40);
    strokeWeight(sy(4));
    circle(x, y, sy(68));

    noStroke();
    fill(0);
    textAlign(CENTER, CENTER);
    textSize(sy(44));
    text(b.letter, x, y - sy(2));
  }
}

function checkHoldAnswer() {
  if (predictions.length === 0) {
    stopTick();
    resetHold();
    return;
  }

  let touchingIndex = null;
  let touchingY = 0;

  for (let i = 0; i < balls.length; i++) {
    let b = balls[i];
    let floatY = sin(frameCount * 0.05 + i * 1.5) * sy(8);
    let x = sx(b.x);
    let y = sy(b.y) + floatY;

    if (dist(palmX, palmY, x, y) < sy(78)) {
      touchingIndex = i;
      touchingY = y;
      break;
    }
  }

  if (touchingIndex === null) {
    stopTick();
    resetHold();
    return;
  }

  if (holdBallIndex !== touchingIndex) {
    stopTick();
    holdBallIndex = touchingIndex;
    holdStartTime = millis();
    startTick();
  }

  let holdTime = millis() - holdStartTime;
  let progress = constrain(holdTime / holdDuration, 0, 1);

  drawProgressCircle({ x: sx(balls[touchingIndex].x), y: touchingY }, progress);

  if (progress >= 1) {
    answerLocked = true;
    stopTick();
    checkAnswer(balls[touchingIndex]);
    resetHold();
  }
}

function drawProgressCircle(ball, progress) {
  noFill();
  stroke(0, 220, 80);
  strokeWeight(sy(9));
  arc(ball.x, ball.y, sx(140), sy(150), -HALF_PI, -HALF_PI + TWO_PI * progress);
  noStroke();
}

function checkAnswer(ball) {
  let correct = thaiLetters[getQuestionIndex()];

  if (ball.letter === correct) {
    score++;
    if (correctSound && audioStarted) correctSound.play();

    showPopup("ถูกต้อง เก่งมาก! 🎉", "correct");
    createConfetti();

    setTimeout(function() {
      nextQuestion();
      answerLocked = false;
      resetTimer();
    }, 1000);
  } else {
    wrongCount++;
    if (wrongSound && audioStarted) wrongSound.play();

    showPopup("เกือบถูกแล้ว 😭", "wrong");

    setTimeout(function() {
      nextQuestion();
      answerLocked = false;
      resetTimer();
    }, 1000);
  }
}

function nextQuestion() {
  stopTick();
  currentStep++;
  resetHold();

  if (currentStep < 44) {
    createBalls();
  } else {
    gameState = "over";
  }
}

function resetHold() {
  holdBallIndex = null;
  holdStartTime = 0;
}

function startTick() {
  if (tickSound && audioStarted && !tickPlaying) {
    tickSound.loop();
    tickPlaying = true;
  }
}

function stopTick() {
  if (tickSound && tickPlaying) {
    tickSound.stop();
    tickPlaying = false;
  }
}

function showPopup(textValue, typeValue) {
  popupText = textValue;
  popupType = typeValue;
  popupStart = millis();
}

function drawPopup() {
  if (popupText === "") return;

  let elapsed = millis() - popupStart;

  if (elapsed > popupDuration) {
    popupText = "";
    return;
  }

  let scaleSize = map(elapsed, 0, 200, 0.5, 1.1);
  scaleSize = constrain(scaleSize, 0.5, 1.1);

  push();
  translate(width / 2, height / 2);
  scale(scaleSize);
  rectMode(CENTER);

  if (popupType === "correct") {
    fill(255, 255, 220);
    stroke(255, 180, 0);
    strokeWeight(sy(5));
    rect(0, 0, sx(450), sy(130), sy(25));

    noStroke();
    textAlign(CENTER, CENTER);
    textSize(sy(80));
    text("🎉", 0, -sy(20));

    fill(0);
    textSize(sy(30));
    text("ถูกต้อง เก่งมาก!", 0, sy(45));
  }

  else if (popupType === "wrong") {
    fill(255, 220, 220);
    stroke(255, 80, 80);
    strokeWeight(sy(5));
    rect(0, 0, sx(450), sy(130), sy(25));

    noStroke();
    fill(120, 0, 0);
    textAlign(CENTER, CENTER);
    textSize(sy(80));
    text("😭", 0, -sy(20));

    textSize(sy(30));
    text("เกือบถูกแล้ว", 0, sy(45));
  }

  else if (popupType === "timeout") {
    fill(255, 245, 210);
    stroke(255, 150, 60);
    strokeWeight(sy(5));
    rect(0, 0, sx(520), sy(140), sy(25));

    noStroke();
    fill(120, 60, 0);
    textAlign(CENTER, CENTER);
    textSize(sy(70));
    text("⏰", 0, -sy(35));

    textSize(sy(28));
    text("หมดเวลาแล้ว ลองใหม่นะ😊", 0, sy(35));
  }

  pop();
  rectMode(CORNER);
}

function createConfetti() {
  confetti = [];

  for (let i = 0; i < 25; i++) {
    confetti.push({
      x: width / 2,
      y: height / 2,
      vx: random(-5, 5),
      vy: random(-7, 2),
      size: random(sy(6), sy(12)),
      life: 50,
      r: random(100, 255),
      g: random(100, 255),
      b: random(100, 255)
    });
  }
}

function updateConfetti() {
  for (let i = confetti.length - 1; i >= 0; i--) {
    let c = confetti[i];

    c.x += c.vx;
    c.y += c.vy;
    c.vy += 0.2;
    c.life--;

    fill(c.r, c.g, c.b);
    noStroke();
    rect(c.x, c.y, c.size, c.size);

    if (c.life <= 0) {
      confetti.splice(i, 1);
    }
  }
}

function drawStartScreen() {
  background(255);

  if (startImage) {
    image(startImage, 0, 0, width, height);
  }

  drawGameButton("🎮 เริ่มเกม", height / 2 + sy(40));
}

function showGameOver() {
  stopTick();

  if (!finishPlayed) {
    finishPlayed = true;
    if (bgm && audioStarted) bgm.stop();
    if (finishSound && audioStarted) finishSound.play();
  }

  background(255);

  if (startImage) {
    image(startImage, 0, 0, width, height);
  }

  let percent = (score / 44) * 100;
  let levelText = "";

  if (percent >= 90) {
    levelText = "🏆 ยอดเยี่ยมมาก";
  } else if (percent >= 80) {
    levelText = "🌟 ดีมาก";
  } else if (percent >= 70) {
    levelText = "😊 ดี";
  } else {
    levelText = "💪 พยายามอีกนิด";
  }

  fill(255, 255, 255, 235);
  stroke(255, 170, 60);
  strokeWeight(sy(5));
  rectMode(CENTER);
  rect(width / 2, sy(170), sx(470), sy(225), sy(30));

  noStroke();
  fill(80, 40, 0);
  textAlign(CENTER, CENTER);

  textSize(sy(40));
  text("🎉 จบเกมแล้ว 🎉", width / 2, sy(90));

  textSize(sy(28));
  text("คะแนน " + score + " / 44", width / 2, sy(140));

  textSize(sy(24));
  text("คิดเป็น " + nf(percent, 0, 2) + "%", width / 2, sy(180));

  textSize(sy(26));
  fill(255, 120, 0);
  text(levelText, width / 2, sy(220));

  drawGameButton("🎮 เล่นใหม่", height / 2 + sy(105));

  rectMode(CORNER);
}

function drawGameButton(label, centerY) {
  let bounceY = centerY + sin(frameCount * 0.08) * sy(8);
  let pulse = 1 + sin(frameCount * 0.08) * 0.04;

  let hover =
    mouseX > width / 2 - sx(150) &&
    mouseX < width / 2 + sx(150) &&
    mouseY > bounceY - sy(50) &&
    mouseY < bounceY + sy(50);

  if (hover) pulse += 0.05;

  push();
  translate(width / 2, bounceY);
  scale(pulse);
  rectMode(CENTER);

  drawingContext.shadowBlur = 35;
  drawingContext.shadowColor = "#FFD700";

  noStroke();
  fill(180, 90, 0);
  rect(0, sy(10), sx(300), sy(95), sy(42));

  fill(255, 215, 80);
  stroke(255, 140, 0);
  strokeWeight(sy(6));
  rect(0, 0, sx(300), sy(95), sy(42));

  drawingContext.shadowBlur = 0;

  noStroke();
  fill(80, 40, 0);
  textAlign(CENTER, CENTER);
  textSize(sy(38));
  text(label, 0, 0);

  pop();
  rectMode(CORNER);
}
function drawCredit() {
  fill(120);
  noStroke();
  textAlign(RIGHT, BOTTOM);
  textSize(sy(12));

  text(
    "พัฒนาโดย ครูปริยากร แสงแสน",
    width - sx(10),
    height - sy(10)
  );
}