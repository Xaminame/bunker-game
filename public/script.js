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

socket.on('error', (msg) => alert(msg));

socket.on('your-card', (card) => {
    myCard = card;
});

socket.on('game-started', ({ catastrophe, target }) => {
    document.getElementById('catastrophe-name').textContent = catastrophe.name;
    document.getElementById('catastrophe-desc').textContent = catastrophe.desc;
    document.getElementById('time-text').textContent = catastrophe.time;
    document.getElementById('target-count').textContent = target;
    showScreen('screen-conditions');
});

function showMyCard() {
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

socket.on('phase-change', ({ phase, round, currentPlayerId, currentPlayerName, players }) => {
    if (phase === 'reveal') {
        document.getElementById('round-number').textContent = round;
        document.getElementById('current-player-name').textContent = currentPlayerName;
        
        const isMyTurn = currentPlayerId === myId;
        document.getElementById('my-reveal-controls').style.display = isMyTurn ? 'block' : 'none';
        document.getElementById('waiting-reveal').style.display = isMyTurn ? 'none' : 'block';
        
        if (isMyTurn) renderRevealButtons();
        
        showScreen('screen-reveal');
    } else if (phase === 'vote') {
        document.getElementById('vote-list').innerHTML = '';
        players.forEach(p => {
            if (p.id === myId) return;
            const li = document.createElement('li');
            li.innerHTML = `
                <span>${p.name}</span>
                <button class="vote-btn" onclick="vote('${p.id}')">Исключить</button>
            `;
            document.getElementById('vote-list').appendChild(li);
        });
        document.getElementById('vote-progress').innerHTML = '<p class="hint">Голосование...</p>';
        showScreen('screen-vote');
    }
});

function renderRevealButtons() {
    const container = document.getElementById('reveal-buttons');
    container.innerHTML = '';
    
    const chars = [
        { key: 'gender_age', label: '👤 Пол + Возраст (+ стажи)' },
        { key: 'health', label: '🩺 Здоровье' },
        { key: 'fact', label: '🤫 Факт' },
        { key: 'phobia', label: '😱 Фобия' },
        { key: 'item', label: '🎒 Багаж' }
    ];
    
    chars.forEach(c => {
        const btn = document.createElement('button');
        btn.className = 'reveal-btn';
        btn.textContent = c.label;
        btn.disabled = myCard.revealed[c.key];
        if (myCard.revealed[c.key]) btn.textContent += ' ✓';
        btn.onclick = () => socket.emit('reveal-characteristic', c.key);
        container.appendChild(btn);
    });
}

function skipTurn() {
    socket.emit('skip-turn');
}

socket.on('characteristic-revealed', ({ playerId, charKey, card }) => {
    if (playerId === myId) myCard = card;
    alert(`Характеристика раскрыта!`);
});

socket.on('next-turn', ({ currentPlayerId, currentPlayerName }) => {
    document.getElementById('current-player-name').textContent = currentPlayerName;
    const isMyTurn = currentPlayerId === myId;
    document.getElementById('my-reveal-controls').style.display = isMyTurn ? 'block' : 'none';
    document.getElementById('waiting-reveal').style.display = isMyTurn ? 'none' : 'block';
    if (isMyTurn) renderRevealButtons();
});

function vote(targetId) {
    if (confirm('Ты уверен?')) {
        socket.emit('vote', targetId);
    }
}

socket.on('vote-update', ({ votedCount, total }) => {
    const percent = Math.round((votedCount / total) * 100);
    document.getElementById('vote-progress').innerHTML = `
        <div class="progress-bar">
            <div class="progress-fill" style="width:${percent}%">${votedCount}/${total}</div>
        </div>
    `;
});

socket.on('player-kicked', ({ name, remaining }) => {
    document.getElementById('kicked-name').textContent = name;
    document.getElementById('remaining-count').textContent = `Осталось: ${remaining}`;
    showScreen('screen-result');
});

socket.on('game-end', ({ winners }) => {
    const list = document.getElementById('winners-list');
    list.innerHTML = '';
    winners.forEach(w => {
        const li = document.createElement('li');
        li.innerHTML = `<span>${w.name}${w.id === myId ? ' (ты)' : ''}</span>`;
        list.appendChild(li);
    });
    showScreen('screen-end');
});
