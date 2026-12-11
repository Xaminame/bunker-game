const socket = io();
let myId = null;
let isHost = false;
let roomCode = null;
let myCard = null;

socket.on('connect', () => {
    myId = socket.id;
    console.log('✅ Подключился, ID:', myId);
});

function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
}

function createRoom() {
    const name = document.getElementById('name-input').value.trim();
    if (!name) return alert('Введи имя!');
    socket.emit('create-room', name, (res) => {
        roomCode = res.code;
        isHost = true;
        enterLobby();
    });
}

function joinRoom() {
    const name = document.getElementById('name-input').value.trim();
    const code = document.getElementById('code-input').value.trim();
    if (!name || !code) return alert('Введи имя и код!');
    socket.emit('join-room', { code, name }, (res) => {
        if (res.error) return alert(res.error);
        roomCode = code;
        enterLobby();
    });
}

function enterLobby() {
    document.getElementById('room-code').textContent = roomCode;
    showScreen('screen-lobby');
}

socket.on('players-update', (players) => {
    console.log('👥 Игроки:', players);
    const list = document.getElementById('players-list');
    list.innerHTML = '';
    players.forEach(p => {
        const li = document.createElement('li');
        if (p.isHost) li.classList.add('host');
        li.textContent = p.name + (p.id === myId ? ' (ты)' : '');
        list.appendChild(li);
    });
    document.getElementById('player-count').textContent = players.length;
    
    const startBtn = document.getElementById('start-btn');
    const waitingText = document.getElementById('waiting-text');
    if (isHost) {
        startBtn.style.display = 'block';
        waitingText.style.display = 'none';
    } else {
        startBtn.style.display = 'none';
        waitingText.style.display = 'block';
    }
});

function startGame() {
    console.log('🎮 Запуск игры...');
    socket.emit('start-game');
}

socket.on('error', (msg) => {
    alert(msg);
});

socket.on('your-card', (card) => {
    console.log('🎴 Получил карту:', card);
    myCard = card;
});

socket.on('game-started', ({ catastrophe, target }) => {
    console.log('🌍 Катастрофа:', catastrophe);
    document.getElementById('catastrophe-name').textContent = catastrophe.name;
    document.getElementById('catastrophe-desc').textContent = catastrophe.desc;
    document.getElementById('time-text').textContent = catastrophe.time;
    document.getElementById('target-count').textContent = target;
    showScreen('screen-conditions');
});

function showMyCard() {
    if (!myCard) {
        alert('Карта ещё не получена!');
        return;
    }
    console.log('👁️ Показываю карту:', myCard);
    const content = document.getElementById('my-card-content');
    content.innerHTML = `
        <div class="trait">
            <span class="trait-label">👤 Пол</span>
            <span>${myCard.gender}</span>
        </div>
        <div class="trait">
            <span class="trait-label">🎂 Возраст</span>
            <span>${myCard.age} лет</span>
        </div>
        <div class="trait">
            <span class="trait-label">👷 Профессия</span>
            <span>${myCard.profession} (${myCard.profExp} лет стажа)</span>
        </div>
        <div class="trait">
            <span class="trait-label">🩺 Здоровье</span>
            <span>${myCard.health}</span>
        </div>
        <div class="trait">
            <span class="trait-label">🎨 Хобби</span>
            <span>${myCard.hobby} (${myCard.hobbyExp} лет)</span>
        </div>
        <div class="trait">
            <span class="trait-label">🤫 Факт</span>
            <span>${myCard.fact}</span>
        </div>
        <div class="trait">
            <span class="trait-label">😱 Фобия</span>
            <span>${myCard.phobia}</span>
        </div>
        <div class="trait">
            <span class="trait-label">🎒 Багаж</span>
            <span>${myCard.item}</span>
        </div>
    `;
    showScreen('screen-my-card');
}

function backToConditions() {
    showScreen('screen-conditions');
}
