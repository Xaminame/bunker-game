const socket = io();
let myId = null;
let isHost = false;
let roomCode = null;
let myCard = null;

socket.on('connect', () => { myId = socket.id; });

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

// Обновление списка игроков
socket.on('players-update', (players) => {
    const list = document.getElementById('players-list');
    list.innerHTML = '';
    players.forEach(p => {
        const li = document.createElement('li');
        if (p.isHost) li.classList.add('host');
        li.innerHTML = `<span>${p.name}${p.id === myId ? ' (ты)' : ''}</span>`;
        list.appendChild(li);
    });
    document.getElementById('player-count').textContent = players.length;
    
    // Показываем кнопку старта только хосту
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
    socket.emit('start-game');
}

// Получили свою карту
socket.on('your-card', (card) => {
    myCard = card;
});

// Игра стартовала
socket.on('game-started', ({ apocalypse, bunker }) => {
    document.getElementById('apocalypse-text').textContent = apocalypse;
    document.getElementById('bunker-text').textContent = bunker;
    
    // Показываем свою карту
    const content = document.getElementById('my-card-content');
    content.innerHTML = `
        <div class="trait"><span class="trait-label">Профессия:</span> ${myCard.profession}</div>
        <div class="trait"><span class="trait-label">Здоровье:</span> ${myCard.health}</div>
        <div class="trait"><span class="trait-label">Хобби:</span> ${myCard.hobby}</div>
        <div class="trait"><span class="trait-label">Факт:</span> ${myCard.fact}</div>
        <div class="trait"><span class="trait-label">Фобия:</span> ${myCard.phobia}</div>
        <div class="trait"><span class="trait-label">Багаж:</span> ${myCard.item}</div>
    `;
    showScreen('screen-conditions');
});

function markReady() {
    socket.emit('player-ready');
}

// Переход к обсуждению
socket.on('phase-change', (phase) => {
    if (phase === 'discussion') {
        showScreen('screen-discussion');
        // Запрашиваем список игроков для голосования
        socket.emit('get-players-for-vote');
    }
});

// Хост отправляет список для голосования
socket.on('vote-list', (players) => {
    const list = document.getElementById('vote-list');
    list.innerHTML = '';
    players.forEach(p => {
        if (p.id === myId) return; // Не голосуем за себя
        const li = document.createElement('li');
        li.innerHTML = `
            <span>${p.name}</span>
            <button class="vote-btn" onclick="vote('${p.id}')">Исключить</button>
        `;
        list.appendChild(li);
    });
});

function vote(targetId) {
    if (confirm('Ты уверен? Этот человек останется за дверью бункера.')) {
        socket.emit('vote', targetId);
    }
}

// Добавляем обработчик для запроса списка голосования
socket.on('connect', () => {
    socket.on('get-players-for-vote', () => {}); // заглушка
});

// На сервере добавим обработчик (нужно дописать в server.js)
// Но для простоты — при phase-change хост шлёт список всем

socket.on('player-kicked', ({ name, card, remaining }) => {
    document.getElementById('kicked-name').textContent = name;
    document.getElementById('kicked-card').innerHTML = `
        <div class="trait"><span class="trait-label">Профессия:</span> ${card.profession}</div>
        <div class="trait"><span class="trait-label">Здоровье:</span> ${card.health}</div>
        <div class="trait"><span class="trait-label">Хобби:</span> ${card.hobby}</div>
        <div class="trait"><span class="trait-label">Факт:</span> ${card.fact}</div>
        <div class="trait"><span class="trait-label">Фобия:</span> ${card.phobia}</div>
        <div class="trait"><span class="trait-label">Багаж:</span> ${card.item}</div>
    `;
    document.getElementById('remaining-count').textContent = `Осталось в бункере: ${remaining}`;
    showScreen('screen-result');
});
