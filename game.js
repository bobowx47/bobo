// 游戏常量
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const PLAYER_WIDTH = 50;
const PLAYER_HEIGHT = 50;
const ENEMY_WIDTH = 40;
const ENEMY_HEIGHT = 40;
const BULLET_WIDTH = 5;
const BULLET_HEIGHT = 15;
const PLAYER_SPEED = 5;
const ENEMY_SPEED = 2;
const BULLET_SPEED = 8;
const ENEMY_SPAWN_RATE = 0.02;
const BULLET_COOLDOWN = 200;

// 对象池管理
class ObjectPool {
    constructor(createFn, maxSize = 100) {
        this.createFn = createFn;
        this.maxSize = maxSize;
        this.pool = [];
    }
    
    get() {
        if (this.pool.length > 0) {
            return this.pool.pop();
        }
        return this.createFn();
    }
    
    release(obj) {
        if (this.pool.length < this.maxSize) {
            this.pool.push(obj);
        }
    }
}

// 游戏状态
let gameState = {
    isPlaying: false,
    isPaused: false,
    score: 0,
    lives: 3,
    level: 1,
    lastBulletTime: 0,
    enemies: [],
    bullets: [],
    particles: [],
    keys: {},
    backgroundOffset: 0,
    stars: [],
    // 对象池
    bulletPool: null,
    particlePool: null,
    enemyPool: null
};

// 初始化星星背景
function initStars() {
    for (let i = 0; i < 100; i++) {
        gameState.stars.push({
            x: Math.random() * CANVAS_WIDTH,
            y: Math.random() * CANVAS_HEIGHT,
            size: Math.random() * 2 + 1,
            speed: Math.random() * 0.5 + 0.1
        });
    }
}

// 玩家对象
let player = {
    x: CANVAS_WIDTH / 2 - PLAYER_WIDTH / 2,
    y: CANVAS_HEIGHT - PLAYER_HEIGHT - 20,
    width: PLAYER_WIDTH,
    height: PLAYER_HEIGHT,
    speed: PLAYER_SPEED
};

// 获取DOM元素
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');
const restartBtn = document.getElementById('restartBtn');
const gameOverDiv = document.getElementById('gameOver');
const finalScoreSpan = document.getElementById('finalScore');
const playAgainBtn = document.getElementById('playAgainBtn');
const scoreSpan = document.getElementById('score');
const livesSpan = document.getElementById('lives');
const levelSpan = document.getElementById('level');

// 获取音频元素
const bgMusic = document.getElementById('bgMusic');
const shootSound = document.getElementById('shootSound');
const explosionSound = document.getElementById('explosionSound');
const hitSound = document.getElementById('hitSound');
const gameOverSound = document.getElementById('gameOverSound');

// 音效播放函数
function playSound(sound) {
    try {
        // 检查音频元素是否有有效的src
        if (sound.src && sound.src !== window.location.href) {
            sound.currentTime = 0;
            sound.play().catch(e => {
                console.log('音效播放失败:', e);
            });
        }
    } catch (e) {
        console.log('音效播放失败:', e);
    }
}

function stopSound(sound) {
    try {
        if (sound.src && sound.src !== window.location.href) {
            sound.pause();
            sound.currentTime = 0;
        }
    } catch (e) {
        console.log('音效停止失败:', e);
    }
}

// 背景音乐播放函数（添加了更健壮的错误处理）
function playBackgroundMusic() {
    try {
        if (bgMusic.src && bgMusic.src !== window.location.href) {
            bgMusic.play().catch(e => {
                console.log('背景音乐播放失败:', e);
            });
        }
    } catch (e) {
        console.log('背景音乐播放失败:', e);
    }
}

// 绘制背景
function drawBackground() {
    // 绘制深空背景
    const gradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    gradient.addColorStop(0, '#000011');
    gradient.addColorStop(0.5, '#000033');
    gradient.addColorStop(1, '#000055');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    
    // 绘制星星
    for (const star of gameState.stars) {
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.random() * 0.8 + 0.2})`;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
        ctx.fill();
    }
    
    // 绘制星云效果
    ctx.fillStyle = 'rgba(100, 100, 255, 0.1)';
    ctx.beginPath();
    ctx.arc(CANVAS_WIDTH / 4, CANVAS_HEIGHT / 3, 100, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = 'rgba(255, 100, 100, 0.1)';
    ctx.beginPath();
    ctx.arc(CANVAS_WIDTH * 3 / 4, CANVAS_HEIGHT * 2 / 3, 150, 0, Math.PI * 2);
    ctx.fill();
    
    // 绘制行星效果
    ctx.fillStyle = 'rgba(255, 200, 100, 0.3)';
    ctx.beginPath();
    ctx.arc(CANVAS_WIDTH * 2 / 3, CANVAS_HEIGHT / 4, 20, 0, Math.PI * 2);
    ctx.fill();
    
    // 绘制光环
    ctx.strokeStyle = 'rgba(255, 200, 100, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(CANVAS_WIDTH * 2 / 3, CANVAS_HEIGHT / 4, 30, 0, Math.PI * 2);
    ctx.stroke();
}

// 更新背景
function updateBackground() {
    // 更新星星位置（缓慢移动）
    for (const star of gameState.stars) {
        star.y += star.speed;
        if (star.y > CANVAS_HEIGHT) {
            star.y = 0;
            star.x = Math.random() * CANVAS_WIDTH;
        }
    }
}

// 初始化游戏
function initGame() {
    // 创建对象池
    gameState.bulletPool = new ObjectPool(() => ({
        x: 0,
        y: 0,
        width: BULLET_WIDTH,
        height: BULLET_HEIGHT,
        speed: BULLET_SPEED,
        active: false
    }), 200);
    
    gameState.enemyPool = new ObjectPool(() => ({
        x: 0,
        y: 0,
        width: ENEMY_WIDTH,
        height: ENEMY_HEIGHT,
        speed: ENEMY_SPEED,
        active: false
    }), 100);
    
    gameState.particlePool = new ObjectPool(() => ({
        x: 0,
        y: 0,
        color: '#ff0000',
        size: 2,
        speedX: 0,
        speedY: 0,
        life: 30,
        maxLife: 30,
        active: false
    }), 500);
    
    // 重置游戏状态
    gameState.isPlaying = false;
    gameState.isPaused = false;
    gameState.score = 0;
    gameState.lives = 3;
    gameState.level = 1;
    gameState.lastBulletTime = 0;
    gameState.enemies = [];
    gameState.bullets = [];
    gameState.particles = [];
    gameState.keys = {};
    gameState.backgroundOffset = 0;
    gameState.stars = [];
    
    // 初始化星星
    initStars();
    
    // 重置玩家位置
    player.x = CANVAS_WIDTH / 2 - PLAYER_WIDTH / 2;
    player.y = CANVAS_HEIGHT - PLAYER_HEIGHT - 20;
    
    // 更新UI
    updateUI();
    
    // 隐藏游戏结束界面
    gameOverDiv.classList.add('hidden');
    
    // 清空画布
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    
    // 绘制背景和初始玩家
    drawBackground();
    drawPlayer();
}

// 更新UI
function updateUI() {
    scoreSpan.textContent = gameState.score;
    livesSpan.textContent = gameState.lives;
    levelSpan.textContent = gameState.level;
}

// 绘制玩家飞机
function drawPlayer() {
    // 绘制飞机主体（三角形机身）
    ctx.fillStyle = '#00ffff';
    ctx.beginPath();
    ctx.moveTo(player.x + player.width / 2, player.y);
    ctx.lineTo(player.x, player.y + player.height * 0.7);
    ctx.lineTo(player.x + player.width, player.y + player.height * 0.7);
    ctx.closePath();
    ctx.fill();
    
    // 绘制飞机底部（机翼）
    ctx.fillStyle = '#00aaff';
    ctx.beginPath();
    ctx.moveTo(player.x - 10, player.y + player.height * 0.5);
    ctx.lineTo(player.x + player.width + 10, player.y + player.height * 0.5);
    ctx.lineTo(player.x + player.width / 2, player.y + player.height);
    ctx.closePath();
    ctx.fill();
    
    // 绘制驾驶舱
    ctx.fillStyle = '#ffff00';
    ctx.beginPath();
    ctx.arc(player.x + player.width / 2, player.y + player.height * 0.3, 8, 0, Math.PI * 2);
    ctx.fill();
    
    // 绘制引擎喷射效果
    ctx.fillStyle = '#ff6600';
    ctx.beginPath();
    ctx.moveTo(player.x + player.width / 2 - 8, player.y + player.height);
    ctx.lineTo(player.x + player.width / 2 + 8, player.y + player.height);
    ctx.lineTo(player.x + player.width / 2 + 4, player.y + player.height + 15);
    ctx.lineTo(player.x + player.width / 2 - 4, player.y + player.height + 15);
    ctx.closePath();
    ctx.fill();
    
    ctx.fillStyle = '#ff0000';
    ctx.beginPath();
    ctx.moveTo(player.x + player.width / 2 - 4, player.y + player.height + 10);
    ctx.lineTo(player.x + player.width / 2 + 4, player.y + player.height + 10);
    ctx.lineTo(player.x + player.width / 2 + 2, player.y + player.height + 20);
    ctx.lineTo(player.x + player.width / 2 - 2, player.y + player.height + 20);
    ctx.closePath();
    ctx.fill();
    
    // 绘制机翼装饰
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(player.x + 5, player.y + player.height * 0.5 - 2, 8, 4);
    ctx.fillRect(player.x + player.width - 13, player.y + player.height * 0.5 - 2, 8, 4);
}

// 绘制敌人
function drawEnemy(enemy) {
    // 绘制敌人主体（六边形）
    ctx.fillStyle = '#ff0000';
    ctx.beginPath();
    ctx.moveTo(enemy.x + enemy.width / 2, enemy.y);
    ctx.lineTo(enemy.x + enemy.width, enemy.y + enemy.height / 3);
    ctx.lineTo(enemy.x + enemy.width, enemy.y + enemy.height * 2 / 3);
    ctx.lineTo(enemy.x + enemy.width / 2, enemy.y + enemy.height);
    ctx.lineTo(enemy.x, enemy.y + enemy.height * 2 / 3);
    ctx.lineTo(enemy.x, enemy.y + enemy.height / 3);
    ctx.closePath();
    ctx.fill();
    
    // 绘制敌人细节
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(enemy.x + enemy.width / 3, enemy.y + enemy.height / 3, 4, 0, Math.PI * 2);
    ctx.arc(enemy.x + enemy.width * 2 / 3, enemy.y + enemy.height / 3, 4, 0, Math.PI * 2);
    ctx.fill();
    
    // 绘制敌人炮管
    ctx.fillStyle = '#888888';
    ctx.fillRect(enemy.x + enemy.width / 2 - 2, enemy.y + enemy.height, 4, 10);
    
    // 绘制敌人翅膀
    ctx.fillStyle = '#ff4444';
    ctx.beginPath();
    ctx.moveTo(enemy.x, enemy.y + enemy.height / 2);
    ctx.lineTo(enemy.x - 10, enemy.y + enemy.height / 2 - 10);
    ctx.lineTo(enemy.x - 5, enemy.y + enemy.height / 2);
    ctx.closePath();
    ctx.fill();
    
    ctx.beginPath();
    ctx.moveTo(enemy.x + enemy.width, enemy.y + enemy.height / 2);
    ctx.lineTo(enemy.x + enemy.width + 10, enemy.y + enemy.height / 2 - 10);
    ctx.lineTo(enemy.x + enemy.width + 5, enemy.y + enemy.height / 2);
    ctx.closePath();
    ctx.fill();
}

// 绘制子弹
function drawBullet(bullet) {
    // 绘制子弹主体
    ctx.fillStyle = '#00ff00';
    ctx.beginPath();
    ctx.moveTo(bullet.x + bullet.width / 2, bullet.y);
    ctx.lineTo(bullet.x, bullet.y + bullet.height);
    ctx.lineTo(bullet.x + bullet.width, bullet.y + bullet.height);
    ctx.closePath();
    ctx.fill();
    
    // 绘制子弹发光效果
    const gradient = ctx.createLinearGradient(bullet.x, bullet.y, bullet.x, bullet.y + bullet.height);
    gradient.addColorStop(0, 'rgba(0, 255, 0, 0.8)');
    gradient.addColorStop(0.5, 'rgba(0, 255, 0, 0.5)');
    gradient.addColorStop(1, 'rgba(0, 255, 0, 0.2)');
    
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(bullet.x - 3, bullet.y - 3);
    ctx.lineTo(bullet.x + bullet.width + 3, bullet.y - 3);
    ctx.lineTo(bullet.x + bullet.width + 6, bullet.y + bullet.height + 3);
    ctx.lineTo(bullet.x - 6, bullet.y + bullet.height + 3);
    ctx.closePath();
    ctx.fill();
    
    // 绘制子弹尾迹
    ctx.fillStyle = 'rgba(0, 255, 0, 0.3)';
    ctx.fillRect(bullet.x - 1, bullet.y + bullet.height, bullet.width + 2, 10);
}

// 生成敌人
function spawnEnemy() {
    if (Math.random() < ENEMY_SPAWN_RATE * gameState.level) {
        const enemy = gameState.enemyPool.get();
        enemy.x = Math.random() * (CANVAS_WIDTH - ENEMY_WIDTH);
        enemy.y = -ENEMY_HEIGHT;
        enemy.speed = ENEMY_SPEED + Math.random() * 2;
        enemy.active = true;
        gameState.enemies.push(enemy);
    }
}

// 更新敌人位置
function updateEnemies() {
    for (let i = gameState.enemies.length - 1; i >= 0; i--) {
        const enemy = gameState.enemies[i];
        enemy.y += enemy.speed;
        
        // 检查敌人是否飞出屏幕
        if (enemy.y > CANVAS_HEIGHT) {
            enemy.active = false;
            gameState.enemyPool.release(enemy);
            gameState.enemies.splice(i, 1);
            // 敌人飞出屏幕，减少生命值
            gameState.lives--;
            updateUI();
            playSound(hitSound);
            checkGameOver();
        }
        
        // 检查敌人是否与玩家碰撞
        if (checkCollision(player, enemy)) {
            // 创建爆炸效果
            createExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, '#ff6600');
            enemy.active = false;
            gameState.enemyPool.release(enemy);
            gameState.enemies.splice(i, 1);
            gameState.lives--;
            updateUI();
            playSound(explosionSound);
            playSound(hitSound);
            checkGameOver();
        }
    }
}

// 更新子弹位置
function updateBullets() {
    for (let i = gameState.bullets.length - 1; i >= 0; i--) {
        const bullet = gameState.bullets[i];
        bullet.y -= bullet.speed;
        
        // 检查子弹是否飞出屏幕
        if (bullet.y < -BULLET_HEIGHT) {
            bullet.active = false;
            gameState.bulletPool.release(bullet);
            gameState.bullets.splice(i, 1);
            continue;
        }
        
        // 检查子弹是否击中敌人
        for (let j = gameState.enemies.length - 1; j >= 0; j--) {
            const enemy = gameState.enemies[j];
            if (checkCollision(bullet, enemy)) {
                // 创建爆炸效果
                createExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2);
                bullet.active = false;
                enemy.active = false;
                gameState.bulletPool.release(bullet);
                gameState.enemyPool.release(enemy);
                gameState.bullets.splice(i, 1);
                gameState.enemies.splice(j, 1);
                gameState.score += 10 * gameState.level;
                updateUI();
                playSound(explosionSound);
                checkLevelUp();
                break;
            }
        }
    }
}

// 发射子弹
function fireBullet() {
    const now = Date.now();
    if (now - gameState.lastBulletTime > BULLET_COOLDOWN) {
        const bullet = gameState.bulletPool.get();
        bullet.x = player.x + player.width / 2 - BULLET_WIDTH / 2;
        bullet.y = player.y;
        bullet.speed = BULLET_SPEED;
        bullet.active = true;
        gameState.bullets.push(bullet);
        gameState.lastBulletTime = now;
        
        // 播放射击音效
        playSound(shootSound);
    }
}

// 检查碰撞
function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

// 更新玩家位置
function updatePlayer() {
    if (gameState.keys['ArrowLeft'] || gameState.keys['a'] || gameState.keys['A']) {
        player.x = Math.max(0, player.x - player.speed);
    }
    if (gameState.keys['ArrowRight'] || gameState.keys['d'] || gameState.keys['D']) {
        player.x = Math.min(CANVAS_WIDTH - player.width, player.x + player.speed);
    }
    if (gameState.keys['ArrowUp'] || gameState.keys['w'] || gameState.keys['W']) {
        player.y = Math.max(0, player.y - player.speed);
    }
    if (gameState.keys['ArrowDown'] || gameState.keys['s'] || gameState.keys['S']) {
        player.y = Math.min(CANVAS_HEIGHT - player.height, player.y + player.speed);
    }
    if (gameState.keys[' ']) {
        fireBullet();
    }
}

// 检查游戏结束
function checkGameOver() {
    if (gameState.lives <= 0) {
        gameState.isPlaying = false;
        finalScoreSpan.textContent = gameState.score;
        gameOverDiv.classList.remove('hidden');
        startBtn.disabled = false;
        pauseBtn.disabled = true;
        restartBtn.disabled = true;
        
        // 停止背景音乐，播放游戏结束音效
        bgMusic.pause();
        playSound(gameOverSound);
    }
}

// 检查升级
function checkLevelUp() {
    const newLevel = Math.floor(gameState.score / 1000) + 1;
    if (newLevel > gameState.level) {
        gameState.level = newLevel;
        updateUI();
        // 播放升级音效
        playSound(hitSound);
    }
}

// 粒子系统
function createParticle(x, y, color, size, speedX, speedY, life) {
    const particle = gameState.particlePool.get();
    particle.x = x;
    particle.y = y;
    particle.color = color;
    particle.size = size;
    particle.speedX = speedX;
    particle.speedY = speedY;
    particle.life = life;
    particle.maxLife = life;
    particle.active = true;
    return particle;
}

// 更新粒子
function updateParticles() {
    for (let i = gameState.particles.length - 1; i >= 0; i--) {
        const particle = gameState.particles[i];
        particle.x += particle.speedX;
        particle.y += particle.speedY;
        particle.life--;
        
        if (particle.life <= 0) {
            particle.active = false;
            gameState.particlePool.release(particle);
            gameState.particles.splice(i, 1);
        }
    }
}

// 绘制粒子
function drawParticles() {
    for (const particle of gameState.particles) {
        const alpha = particle.life / particle.maxLife;
        ctx.fillStyle = particle.color.replace(')', `, ${alpha})`).replace('rgb', 'rgba');
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fill();
    }
}

// 创建爆炸效果
function createExplosion(x, y, color = '#ff0000') {
    for (let i = 0; i < 20; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 5 + 2;
        const size = Math.random() * 3 + 1;
        const speedX = Math.cos(angle) * speed;
        const speedY = Math.sin(angle) * speed;
        const life = Math.random() * 30 + 20;
        
        const particle = createParticle(x, y, color, size, speedX, speedY, life);
        gameState.particles.push(particle);
    }
}

// 游戏主循环
function gameLoop() {
    if (!gameState.isPlaying || gameState.isPaused) {
        return;
    }
    
    // 清空画布
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    
    // 更新和绘制背景
    updateBackground();
    drawBackground();
    
    // 生成敌人
    spawnEnemy();
    
    // 更新游戏对象
    updatePlayer();
    updateEnemies();
    updateBullets();
    updateParticles();
    
    // 绘制游戏对象
    gameState.enemies.forEach(drawEnemy);
    gameState.bullets.forEach(drawBullet);
    drawPlayer();
    drawParticles();
    
    // 继续游戏循环
    requestAnimationFrame(gameLoop);
}

// 开始游戏
function startGame() {
    if (!gameState.isPlaying) {
        gameState.isPlaying = true;
        gameState.isPaused = false;
        startBtn.disabled = true;
        pauseBtn.disabled = false;
        restartBtn.disabled = false;
        
        // 播放背景音乐
        playBackgroundMusic();
        
        gameLoop();
    }
}

// 暂停游戏
function pauseGame() {
    if (gameState.isPlaying) {
        gameState.isPaused = !gameState.isPaused;
        pauseBtn.textContent = gameState.isPaused ? '继续' : '暂停';
        
        // 暂停/继续背景音乐
        if (gameState.isPaused) {
            if (bgMusic.src && bgMusic.src !== window.location.href) {
                bgMusic.pause();
            }
        } else {
            playBackgroundMusic();
        }
        
        if (!gameState.isPaused) {
            gameLoop();
        }
    }
}

// 重新开始游戏
function restartGame() {
    // 暂停背景音乐
    if (bgMusic.src && bgMusic.src !== window.location.href) {
        bgMusic.pause();
        bgMusic.currentTime = 0;
    }
    
    initGame();
    startGame();
}

// 游戏结束后再玩一次
function playAgain() {
    gameOverDiv.classList.add('hidden');
    
    // 暂停背景音乐
    if (bgMusic.src && bgMusic.src !== window.location.href) {
        bgMusic.pause();
        bgMusic.currentTime = 0;
    }
    
    initGame();
    startGame();
}

// 事件监听器
startBtn.addEventListener('click', startGame);
pauseBtn.addEventListener('click', pauseGame);
restartBtn.addEventListener('click', restartGame);
playAgainBtn.addEventListener('click', playAgain);

// 键盘事件监听
document.addEventListener('keydown', (e) => {
    gameState.keys[e.key] = true;
    // 防止空格键滚动页面
    if (e.key === ' ') {
        e.preventDefault();
    }
});

document.addEventListener('keyup', (e) => {
    gameState.keys[e.key] = false;
});

// 初始化游戏
initGame();