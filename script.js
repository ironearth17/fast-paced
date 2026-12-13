
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const waveDisplay = document.getElementById("wave");
const killsDisplay = document.getElementById("kills");
const levelDisplay = document.getElementById("level");
const healthBar = document.getElementById("healthBar");

const startScreen = document.getElementById("startScreen");
const upgradeScreen = document.getElementById("upgradeScreen");
const gameOverScreen = document.getElementById("gameOverScreen");

let width, height;
let running = false;
let gameOver = false;
let paused = false;

let keys = {};
let mouse = { x: 0, y: 0, down: false };

let player;
let enemies = [];
let bullets = [];
let particles = [];

let wave = 1;
let kills = 0;
let level = 1;
let xp = 0;
let xpNeeded = 5;
let spawnTimer = 0;
let enemiesToSpawn = 0;
let lastTime = 0;

let upgrades = [
    { name: "Swift Hands", description: "Increase attack speed.", apply: () => player.fireRate *= 0.8 },
    { name: "Heavy Blows", description: "Increase projectile damage.", apply: () => player.damage += 1 },
    { name: "Vitality", description: "Restore 30 health.", apply: () => player.health = Math.min(player.maxHealth, player.health + 30) },
    { name: "Fleet Foot", description: "Increase movement speed.", apply: () => player.speed += 35 },
    { name: "Reinforced", description: "Increase maximum health.", apply: () => { player.maxHealth += 25; player.health += 25; } },
    { name: "Sharpshooter", description: "Increase projectile speed.", apply: () => player.bulletSpeed += 100 }
];

function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    width = rect.width;
    height = rect.height;

    canvas.width = width * dpr;
    canvas.height = height * dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (player) {
        player.x = Math.min(width - 20, Math.max(20, player.x));
        player.y = Math.min(height - 20, Math.max(20, player.y));
    }
}

window.addEventListener("resize", resize);
resize();

function createPlayer() {
    return {
        x: width / 2,
        y: height / 2,
        radius: 13,
        speed: 230,
        health: 100,
        maxHealth: 100,
        damage: 2,
        fireRate: 0.25,
        bulletSpeed: 650,
        fireCooldown: 0
    };
}

function startGame() {
    player = createPlayer();

    enemies = [];
    bullets = [];
    particles = [];

    wave = 1;
    kills = 0;
    level = 1;
    xp = 0;
    xpNeeded = 5;

    spawnTimer = 0;
    enemiesToSpawn = 5;

    gameOver = false;
    paused = false;
    running = true;

    waveDisplay.textContent = wave;
    killsDisplay.textContent = kills;
    levelDisplay.textContent = level;

    healthBar.style.width = "100%";

    startScreen.classList.add("hidden");
    upgradeScreen.classList.add("hidden");
    gameOverScreen.classList.add("hidden");

    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
}

function spawnEnemy() {
    const side = Math.floor(Math.random() * 4);
    let x, y;

    if (side === 0) { x = Math.random() * width; y = -20; }
    if (side === 1) { x = width + 20; y = Math.random() * height; }
    if (side === 2) { x = Math.random() * width; y = height + 20; }
    if (side === 3) { x = -20; y = Math.random() * height; }

    const heavy = wave >= 3 && Math.random() < 0.2;

    enemies.push({
        x,
        y,
        radius: heavy ? 18 : 11,
        speed: heavy ? 48 + wave * 2 : 75 + wave * 4,
        health: heavy ? 7 + wave : 2 + Math.floor(wave / 3),
        damage: heavy ? 22 : 12,
        color: heavy ? "#c17a53" : "#9c6658",
        attackCooldown: 0
    });
}

function shoot() {
    if (player.fireCooldown > 0) return;

    const angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

    bullets.push({
        x: player.x + Math.cos(angle) * 16,
        y: player.y + Math.sin(angle) * 16,
        vx: Math.cos(angle) * player.bulletSpeed,
        vy: Math.sin(angle) * player.bulletSpeed,
        radius: 4,
        damage: player.damage,
        life: 1.5
    });

    player.fireCooldown = player.fireRate;
}

function createParticles(x, y, color, amount = 8) {
    for (let i = 0; i < amount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 30 + Math.random() * 150;

        particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0.4 + Math.random() * 0.4,
            maxLife: 0.8,
            radius: 1 + Math.random() * 3,
            color
        });
    }
}

function update(dt) {
    if (!running || paused) return;

    let dx = 0;
    let dy = 0;

    if (keys["w"] || keys["arrowup"]) dy--;
    if (keys["s"] || keys["arrowdown"]) dy++;
    if (keys["a"] || keys["arrowleft"]) dx--;
    if (keys["d"] || keys["arrowright"]) dx++;

    const length = Math.hypot(dx, dy) || 1;

    player.x += (dx / length) * player.speed * dt;
    player.y += (dy / length) * player.speed * dt;

    player.x = Math.max(player.radius, Math.min(width - player.radius, player.x));
    player.y = Math.max(player.radius, Math.min(height - player.radius, player.y));

    player.fireCooldown -= dt;

    if (mouse.down) shoot();

    spawnTimer -= dt;

    if (enemiesToSpawn > 0 && spawnTimer <= 0) {
        spawnEnemy();
        enemiesToSpawn--;
        spawnTimer = Math.max(0.25, 0.9 - wave * 0.035);
    }

    if (enemiesToSpawn === 0 && enemies.length === 0) {
        wave++;
        waveDisplay.textContent = wave;
        enemiesToSpawn = 5 + wave * 3;
        spawnTimer = 1.5;
    }

    for (const enemy of enemies) {
        const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);

        enemy.x += Math.cos(angle) * enemy.speed * dt;
        enemy.y += Math.sin(angle) * enemy.speed * dt;

        enemy.attackCooldown -= dt;

        const distance = Math.hypot(player.x - enemy.x, player.y - enemy.y);

        if (distance < player.radius + enemy.radius && enemy.attackCooldown <= 0) {
            player.health -= enemy.damage;
            enemy.attackCooldown = 0.8;
            createParticles(player.x, player.y, "#c17a53", 5);
        }
    }

    for (const bullet of bullets) {
        bullet.x += bullet.vx * dt;
        bullet.y += bullet.vy * dt;
        bullet.life -= dt;

        for (const enemy of enemies) {
            if (enemy.health <= 0) continue;

            const distance = Math.hypot(bullet.x - enemy.x, bullet.y - enemy.y);

            if (distance < bullet.radius + enemy.radius) {
                enemy.health -= bullet.damage;
                bullet.life = 0;
                createParticles(bullet.x, bullet.y, "#d5a46e", 4);

                if (enemy.health <= 0) {
                    kills++;
                    xp++;
                    killsDisplay.textContent = kills;
                    createParticles(enemy.x, enemy.y, enemy.color, 12);
                }

                break;
            }
        }
    }

    bullets = bullets.filter(b =>
        b.life > 0 &&
        b.x > -20 && b.x < width + 20 &&
        b.y > -20 && b.y < height + 20
    );

    enemies = enemies.filter(enemy => enemy.health > 0);

    for (const particle of particles) {
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.life -= dt;
        particle.vx *= 0.97;
        particle.vy *= 0.97;
    }

    particles = particles.filter(p => p.life > 0);

    if (xp >= xpNeeded) {
        xp -= xpNeeded;
        xpNeeded += 4;
        levelUp();
    }

    player.health = Math.max(0, player.health);
    healthBar.style.width = (player.health / player.maxHealth * 100) + "%";

    if (player.health <= 0) endGame();
}

function levelUp() {
    paused = true;
    level++;
    levelDisplay.textContent = level;

    const choices = [...upgrades].sort(() => Math.random() - 0.5).slice(0, 3);
    const container = document.getElementById("upgradeOptions");

    container.innerHTML = "";

    choices.forEach(upgrade => {
        const card = document.createElement("div");
        card.className = "upgrade-card";
        card.innerHTML = `<h3>${upgrade.name}</h3><p>${upgrade.description}</p>`;

        card.addEventListener("click", () => {
            upgrade.apply();
            upgradeScreen.classList.add("hidden");
            paused = false;
            lastTime = performance.now();
            requestAnimationFrame(gameLoop);
        });

        container.appendChild(card);
    });

    upgradeScreen.classList.remove("hidden");
}

/*

let x = 0;

function animate() {
  // 1. Erase the entire canvas
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 2. Draw the square at its new position
  ctx.fillStyle = "orange";
  ctx.fillRect(x, 100, 40, 40);

  // 3. Update position and loop smoothly
  x += 2;
  requestAnimationFrame(animate);
}

animate();

*/

function draw() {
    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = "#191a17";
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "rgba(220, 210, 180, 0.035)";
    ctx.lineWidth = 1;

    for (let x = 0; x < width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
    }

    for (let y = 0; y < height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
    }

    for (const particle of particles) {
        ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
        ctx.fillStyle = particle.color;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.globalAlpha = 1;

    for (const bullet of bullets) {
        ctx.fillStyle = "#e2b77e";
        ctx.shadowBlur = 12;
        ctx.shadowColor = "#d9a568";

        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
    }

    for (const enemy of enemies) {
        ctx.fillStyle = enemy.color;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#e0a17a";
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = "#271b19";
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, 3, 0, Math.PI * 2);
        ctx.fill();
    }
//ctx.fillStyle = ;
//ctx.fillRect(0, -4, 22, 8);
    if (player) {
        const angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(angle);
        
        

        ctx.restore();

        ctx.fillStyle = "#d8d2c0";
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#a58a62";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = "#393a32";
        ctx.beginPath();
        ctx.arc(player.x, player.y, 5, 0, Math.PI * 2);
        ctx.fill();
    }
}

function gameLoop(timestamp) {
    if (!running || gameOver || paused) return;

    const dt = Math.min((timestamp - lastTime) / 1000, 0.04);
    lastTime = timestamp;

    update(dt);
    draw();

    if (!paused && !gameOver) requestAnimationFrame(gameLoop);
}

function endGame() {
    gameOver = true;
    running = false;

    document.getElementById("finalStats").textContent =
        `Waves survived: ${wave}  ·  Eliminations: ${kills}`;

    gameOverScreen.classList.remove("hidden");
}

window.addEventListener("keydown", e => {
    keys[e.key.toLowerCase()] = true;

    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
        e.preventDefault();
    }
});

window.addEventListener("keyup", e => {
    keys[e.key.toLowerCase()] = false;
});

canvas.addEventListener("mousemove", e => {
    const rect = canvas.getBoundingClientRect();

    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
});

canvas.addEventListener("mousedown", () => mouse.down = true);
window.addEventListener("mouseup", () => mouse.down = false);

document.getElementById("startBtn").addEventListener("click", startGame);
document.getElementById("restartBtn").addEventListener("click", startGame);

draw();
