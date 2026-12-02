
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const W = canvas.width;
const H = canvas.height;

const scoreUI = document.getElementById("score");
const livesUI = document.getElementById("lives");
const timerUI = document.getElementById("timer");
const levelUI = document.getElementById("level");
const dashFill = document.getElementById("dashFill");
const overlay = document.getElementById("overlay");

const startBtn = document.getElementById("startBtn");
const restartBtn = document.getElementById("restartBtn");

const keys = {};

let gameState = "menu";
let level = 1;
let score = 0;
let lives = 3;
let elapsed = 0;
let remaining = 75;

let lastTime = 0;

let player;
let enemies = [];
let blockers = [];
let particles = [];

const PLAYER_SPEED = 230;
const DASH_SPEED = 850;
const DASH_DURATION = 0.19;
const DASH_COOLDOWN = 0.85;

// INPUT

window.addEventListener("keydown", e => {
    const key = e.key.toLowerCase();

    if ([" ", "arrowup", "arrowdown",
        "arrowleft", "arrowright"].includes(key)) {
        e.preventDefault();
    }

    keys[key] = true;

    if (key === " " && gameState === "playing") {
        activateDash();
    }

    if (key === "enter" && gameState !== "playing") {
        startGame();
    }
});

window.addEventListener("keyup", e => {
    keys[e.key.toLowerCase()] = false;
});

startBtn.addEventListener("click", startGame);
restartBtn.addEventListener("click", restartGame);

// PLAYER

function createPlayer() {
    return {
        x: W / 2,
        y: H / 2,
        r: 14,

        dx: 0,
        dy: -1,

        dashTime: 0,
        cooldown: 0,
        invincible: 0
    };
}

// LEVEL SETUP

function createEnemies() {
    enemies = [];

    const positions = level === 1
        ? [
            [150, 140],
            [800, 140],
            [160, 460],
            [800, 460],
            [480, 100]
        ]
        : [
            [120, 110],
            [840, 110],
            [120, 490],
            [840, 490],
            [480, 100],
            [480, 500],
            [280, 300],
            [680, 300]
        ];

    positions.forEach(pos => {
        enemies.push({
            x: pos[0],
            y: pos[1],
            r: 15,
            speed: level === 1 ? 45 : 75,
            alive: true
        });
    });
}

function createBlockers() {
    blockers = [];

    if (level === 1) return;

    blockers.push({
        x: 300,
        y: 200,
        w: 160,
        h: 22,
        baseX: 300,
        baseY: 200,
        range: 180,
        speed: 1.2,
        phase: 0,
        axis: "x"
    });

    blockers.push({
        x: 600,
        y: 390,
        w: 22,
        h: 150,
        baseX: 600,
        baseY: 390,
        range: 120,
        speed: 1.6,
        phase: 2,
        axis: "y"
    });

    blockers.push({
        x: 250,
        y: 430,
        w: 130,
        h: 22,
        baseX: 250,
        baseY: 430,
        range: 130,
        speed: 1.4,
        phase: 4,
        axis: "x"
    });
}

function setupLevel() {
    player = createPlayer();

    createEnemies();
    createBlockers();

    elapsed = 0;
    remaining = 75;

    levelUI.textContent = level;
    updateHUD();
}

// GAME START

function startGame() {
    level = 1;
    score = 0;
    lives = 3;

    setupLevel();

    gameState = "playing";

    overlay.classList.add("hidden");

    lastTime = performance.now();
    updateHUD();
}

function restartGame() {
    startGame();
}

// DASH MECHANIC

function activateDash() {
    if (player.cooldown > 0 || player.dashTime > 0) {
        return;
    }

    let dx = 0;
    let dy = 0;

    if (keys["w"] || keys["arrowup"]) dy--;
    if (keys["s"] || keys["arrowdown"]) dy++;
    if (keys["a"] || keys["arrowleft"]) dx--;
    if (keys["d"] || keys["arrowright"]) dx++;

    if (dx === 0 && dy === 0) {
        dx = player.dx;
        dy = player.dy;
    }

    const length = Math.hypot(dx, dy) || 1;

    player.dx = dx / length;
    player.dy = dy / length;

    player.dashTime = DASH_DURATION;
    player.cooldown = DASH_COOLDOWN;

    createParticles(player.x, player.y, "#ff45a0", 12);
}

// PARTICLES

function createParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
        particles.push({
            x,
            y,
            dx: (Math.random() - 0.5) * 250,
            dy: (Math.random() - 0.5) * 250,
            life: 0.5 + Math.random() * 0.4,
            color
        });
    }
}

// COLLISION

function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

function circleRectCollision(circle, rect) {
    const closestX = Math.max(
        rect.x,
        Math.min(circle.x, rect.x + rect.w)
    );

    const closestY = Math.max(
        rect.y,
        Math.min(circle.y, rect.y + rect.h)
    );

    return Math.hypot(
        circle.x - closestX,
        circle.y - closestY
    ) < circle.r;
}

// UPDATE GAME

function update(dt) {
    if (gameState !== "playing") return;

    elapsed += dt;

    if (level === 2) {
        remaining -= dt;

        if (remaining <= 0) {
            remaining = 0;
            endGame(false);
            return;
        }
    }

    const p = player;

    p.cooldown = Math.max(0, p.cooldown - dt);
    p.dashTime = Math.max(0, p.dashTime - dt);
    p.invincible = Math.max(0, p.invincible - dt);

    // PLAYER INPUT

    let mx = 0;
    let my = 0;

    if (keys["w"] || keys["arrowup"]) my--;
    if (keys["s"] || keys["arrowdown"]) my++;
    if (keys["a"] || keys["arrowleft"]) mx--;
    if (keys["d"] || keys["arrowright"]) mx++;

    if (mx || my) {
        const len = Math.hypot(mx, my);

        mx /= len;
        my /= len;

        if (p.dashTime <= 0) {
            p.dx = mx;
            p.dy = my;
        }
    }

    const speed = p.dashTime > 0
        ? DASH_SPEED
        : PLAYER_SPEED;

    if (p.dashTime > 0) {
        mx = p.dx;
        my = p.dy;
    }

    // UPDATE BLOCKERS

    for (const b of blockers) {
        if (b.axis === "x") {
            b.x = b.baseX +
                Math.sin(elapsed * b.speed + b.phase) * b.range;
        } else {
            b.y = b.baseY +
                Math.sin(elapsed * b.speed + b.phase) * b.range;
        }
    }

    // PLAYER MOVEMENT

    const oldX = p.x;
    const oldY = p.y;

    p.x += mx * speed * dt;
    p.y += my * speed * dt;

    p.x = Math.max(p.r, Math.min(W - p.r, p.x));
    p.y = Math.max(p.r, Math.min(H - p.r, p.y));

    // BLOCKER COLLISION

    for (const b of blockers) {
        if (circleRectCollision(p, b)) {
            p.x = oldX;
            p.y = oldY;

            if (p.dashTime > 0) {
                p.dashTime = 0;
            }
        }
    }

    // ENEMY AI AND COLLISION

    for (const e of enemies) {
        if (!e.alive) continue;

        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const len = Math.hypot(dx, dy) || 1;

        const movement = level === 1 ? 0.65 : 1;

        e.x += (dx / len) * e.speed * dt * movement;
        e.y += (dy / len) * e.speed * dt * movement;

        const dist = distance(p, e);

        if (dist < p.r + e.r) {

            // DEFEAT ONLY DURING DASH

            if (p.dashTime > 0) {
                e.alive = false;

                score += 100;

                createParticles(
                    e.x,
                    e.y,
                    "#ffdb65",
                    25
                );
            }

            // NORMAL CONTACT COSTS A LIFE

            else if (p.invincible <= 0) {
                lives--;

                p.invincible = 1.1;

                createParticles(
                    p.x,
                    p.y,
                    "#ff4242",
                    15
                );

                const knockback = Math.max(dist, 1);

                p.x += (dx / knockback) * -35;
                p.y += (dy / knockback) * -35;

                if (lives <= 0) {
                    endGame(false);
                    return;
                }
            }
        }
    }

    // PARTICLES

    particles = particles.filter(particle => {
        particle.x += particle.dx * dt;
        particle.y += particle.dy * dt;
        particle.life -= dt;

        return particle.life > 0;
    });

    // LEVEL COMPLETION

    if (enemies.every(e => !e.alive)) {
        if (level === 1) {
            level = 2;
            setupLevel();
        } else {
            endGame(true);
        }
    }

    updateHUD();
}

// HUD

function updateHUD() {
    scoreUI.textContent = score;

    livesUI.textContent =
        "♥ ".repeat(Math.max(0, lives)).trim();

    timerUI.textContent = level === 1
        ? formatTime(elapsed)
        : formatTime(remaining);

    dashFill.style.width =
        (1 - player.cooldown / DASH_COOLDOWN) * 100 + "%";
}

function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);

    return (
        String(m).padStart(2, "0") +
        ":" +
        String(s).padStart(2, "0")
    );
}

// WIN / LOSE

function endGame(won) {
    gameState = won ? "won" : "lost";

    overlay.classList.remove("hidden");

    document.getElementById("overlayTitle").textContent =
        won ? "CITY CLEARED!" : "GAME OVER";

    document.getElementById("overlaySubtitle").textContent =
        won ? "YOU ARE THE DASH HUNTER" : "THE STREETS WON";

    document.getElementById("overlayDescription").innerHTML =
        (won
            ? "You conquered Sunset City!<br>Both levels completed."
            : "Your run has ended.<br>Try again and master your dash."
        ) +
        "<br><br>FINAL SCORE: " + score;

    startBtn.textContent = "PLAY AGAIN";
}

// BACKGROUND

function drawBackground() {
    // SKY

    const sky = ctx.createLinearGradient(0, 0, 0, H);

    sky.addColorStop(0, "#161a3c");
    sky.addColorStop(0.45, "#a43d70");
    sky.addColorStop(1, "#ef9267");

    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // SUN

    const sun = ctx.createRadialGradient(
        480, 150, 10,
        480, 150, 110
    );

    sun.addColorStop(0, "#fff1a3");
    sun.addColorStop(0.7, "#ff8b83");
    sun.addColorStop(1, "#ff5e9b00");

    ctx.fillStyle = sun;

    ctx.beginPath();
    ctx.arc(480, 150, 110, 0, Math.PI * 2);
    ctx.fill();

    // BUILDINGS

    const buildings = [
        [0, 170, 90, 220],
        [100, 210, 100, 180],
        [220, 190, 80, 200],
        [320, 225, 100, 160],
        [440, 190, 80, 200],
        [550, 210, 100, 180],
        [680, 165, 100, 225],
        [800, 205, 90, 185],
        [900, 180, 60, 210]
    ];

    buildings.forEach((b, i) => {
        ctx.fillStyle = i % 2
            ? "#25294a"
            : "#171e3b";

        ctx.fillRect(b[0], b[1], b[2], b[3]);

        ctx.fillStyle = "#ffcf8790";

        for (
            let x = b[0] + 12;
            x < b[0] + b[2] - 5;
            x += 22
        ) {
            for (
                let y = b[1] + 15;
                y < b[1] + b[3] - 5;
                y += 25
            ) {
                ctx.fillRect(x, y, 7, 9);
            }
        }
    });

    // GROUND

    ctx.fillStyle = "#252d3d";
    ctx.fillRect(0, 290, W, 310);

    // ROAD

    ctx.fillStyle = "#343545";
    ctx.fillRect(0, 345, W, 155);

    // ROAD MARKINGS

    ctx.setLineDash([35, 25]);

    ctx.strokeStyle = "#f9d77a";
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(0, 422);
    ctx.lineTo(W, 422);
    ctx.stroke();

    ctx.setLineDash([]);

    // SIDEWALK

    ctx.fillStyle = "#596071";

    ctx.fillRect(0, 335, W, 10);
    ctx.fillRect(0, 500, W, 10);

    // PALM TREES

    drawPalm(65, 325);
    drawPalm(890, 325);
    drawPalm(65, 535);
    drawPalm(890, 535);

    // STREET SIGN

    ctx.fillStyle = "#ff4e9b";
    ctx.font = "bold 13px Orbitron";

    ctx.fillText("SUNSET BLVD", 390, 570);

    // DISTRICT

    ctx.fillStyle = "#ffffff30";
    ctx.font = "bold 11px Inter";

    ctx.fillText(
        level === 1
            ? "TRAINING DISTRICT"
            : "DOWNTOWN DISTRICT",
        18,
        25
    );
}

// PALM TREES

function drawPalm(x, y) {
    ctx.strokeStyle = "#22243b";
    ctx.lineWidth = 8;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 4, y - 60);
    ctx.stroke();

    for (let i = 0; i < 7; i++) {
        const angle = (Math.PI * 2 / 7) * i;

        ctx.strokeStyle = "#183e40";
        ctx.lineWidth = 5;

        ctx.beginPath();

        ctx.moveTo(x + 4, y - 60);

        ctx.quadraticCurveTo(
            x + Math.cos(angle) * 28,
            y - 85 + Math.sin(angle) * 20,
            x + Math.cos(angle) * 55,
            y - 65 + Math.sin(angle) * 35
        );

        ctx.stroke();
    }
}

// PLAYER RENDERING

function drawPlayer() {
    const p = player;

    if (
        p.invincible > 0 &&
        Math.floor(elapsed * 15) % 2 === 0
    ) {
        return;
    }

    ctx.save();

    // DASH TRAIL

    if (p.dashTime > 0) {
        ctx.shadowColor = "#ff3d9b";
        ctx.shadowBlur = 35;

        ctx.strokeStyle = "#ff65b3";
        ctx.lineWidth = 7;

        ctx.beginPath();

        ctx.moveTo(
            p.x - p.dx * 45,
            p.y - p.dy * 45
        );

        ctx.lineTo(p.x, p.y);
        ctx.stroke();
    }

    // SHADOW

    ctx.shadowBlur = 0;
    ctx.fillStyle = "#080b18a0";

    ctx.beginPath();

    ctx.ellipse(
        p.x,
        p.y + 12,
        17,
        7,
        0,
        0,
        Math.PI * 2
    );

    ctx.fill();

    // BODY

    ctx.fillStyle = p.dashTime > 0
        ? "#ffb0d5"
        : "#ff4e9b";

    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();

    // HEAD DETAIL

    ctx.fillStyle = "#fff";

    ctx.beginPath();

    ctx.arc(
        p.x + p.dx * 6,
        p.y + p.dy * 6,
        5,
        0,
        Math.PI * 2
    );

    ctx.fill();

    ctx.restore();
}

// ENEMY RENDERING

function drawEnemies() {
    enemies.forEach(e => {
        if (!e.alive) return;

        ctx.save();

        ctx.shadowColor = "#ff3d48";
        ctx.shadowBlur = 16;

        ctx.fillStyle = "#dc354f";

        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = "#fff";

        ctx.beginPath();

        ctx.arc(e.x - 5, e.y - 3, 3, 0, Math.PI * 2);
        ctx.arc(e.x + 5, e.y - 3, 3, 0, Math.PI * 2);

        ctx.fill();

        ctx.restore();
    });
}

// BLOCKER RENDERING

function drawBlockers() {
    blockers.forEach(b => {
        ctx.save();

        ctx.fillStyle = "#202a42";
        ctx.strokeStyle = "#00e5ff";
        ctx.lineWidth = 2;

        ctx.shadowColor = "#00e5ff";
        ctx.shadowBlur = 15;

        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeRect(b.x, b.y, b.w, b.h);

        ctx.restore();
    });
}

// PARTICLE RENDERING

function drawParticles() {
    particles.forEach(p => {
        ctx.globalAlpha = Math.min(1, p.life * 2);

        ctx.fillStyle = p.color;

        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.globalAlpha = 1;
}

// MAIN RENDER

function draw() {
    drawBackground();

    drawBlockers();
    drawEnemies();
    drawParticles();

    if (player) {
        drawPlayer();
    }

    if (
        gameState === "playing" &&
        player.dashTime > 0
    ) {
        ctx.fillStyle = "#ffb2d5";
        ctx.font = "bold 14px Orbitron";

        ctx.fillText("DASH ACTIVE!", 20, 55);
    }
}

// GAME LOOP

function loop(timestamp) {
    const dt = Math.min(
        (timestamp - lastTime) / 1000,
        0.033
    );

    lastTime = timestamp;

    update(dt);
    draw();

    requestAnimationFrame(loop);
}

// INITIALIZATION

setupLevel();

gameState = "menu";

requestAnimationFrame(timestamp => {
    lastTime = timestamp;
    loop(timestamp);
});
