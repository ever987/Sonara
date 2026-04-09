const socket = io();

const rankingElement = document.getElementById('ranking');
const queueElement = document.getElementById('queue-list');
const statusElement = document.getElementById('status');
const currentTrack = document.getElementById('current-track');
const pointsBadge = document.getElementById('my-points');
const usernameLabel = document.getElementById('username-label');

async function refreshRanking() {
    if (!rankingElement) return;

    const res = await fetch('/api/ranking');
    const players = await res.json();
    updateRanking(players);
}

async function refreshQueue() {
    if (!queueElement) return;

    const res = await fetch('/api/queue');
    const queue = await res.json();
    updateQueue(queue);
}

async function refreshProfile() {
    if (!pointsBadge && !usernameLabel) return;

    const res = await fetch('/api/me');
    const user = await res.json();
    if (pointsBadge) pointsBadge.textContent = `${user.points} Pts`;
    if (usernameLabel) usernameLabel.textContent = user.username;
}

function updateRanking(players = []) {
    if (!rankingElement) return;

    rankingElement.innerHTML = players.map((p, i) => `
        <div class="flex justify-between items-center bg-gray-800 p-4 rounded-xl">
            <span>${i + 1}. ${p.username}</span>
            <span class="font-bold text-purple-400">${p.points} pts</span>
        </div>
    `).join('');
}

function updateQueue(queue = []) {
    if (!queueElement) return;

    if (!queue.length) {
        queueElement.innerHTML = '<div class="text-gray-500">No hay canciones en la cola aún.</div>';
        return;
    }

    queueElement.innerHTML = queue.map((item, i) => `
        <div class="bg-gray-800 p-4 rounded-xl">
            <div class="flex justify-between items-center gap-4">
                <div>
                    <p class="font-semibold">${item.title}</p>
                    <p class="text-sm text-gray-400">${item.artist}</p>
                </div>
                <div class="text-right">
                    <span class="text-sm text-gray-400">${item.username}</span>
                    <p class="font-bold text-purple-300">+${item.bid_points} pts</p>
                </div>
            </div>
        </div>
    `).join('');
}

socket.on('queue_updated', (queue) => {
    updateQueue(queue);
    refreshRanking();
});

socket.on('quiz_started', (data) => {
    if (statusElement) {
        statusElement.textContent = `QUIZ EN VIVO (${data.totalQuestions} preguntas)`;
        statusElement.classList.remove('animate-pulse');
    }
    if (currentTrack) {
        currentTrack.textContent = `¡Radio Quiz! Responde ${data.totalQuestions} preguntas...`;
    }
});

socket.on('quiz_answer_submitted', (data) => {
    if (currentTrack && data.isCorrect) {
        currentTrack.textContent = `✅ ${data.username} acertó! +${data.points} pts`;
        setTimeout(() => {
            refreshRanking();
        }, 1000);
    }
});

socket.on('quiz_ended', (data) => {
    if (statusElement) {
        statusElement.textContent = 'QUIZ FINALIZADO';
        statusElement.classList.add('animate-pulse');
    }
    refreshRanking();
});

window.uploadPhoto = async (input) => {
    if (!input.files || !input.files[0]) return;

    const formData = new FormData();
    formData.append('photo', input.files[0]);

    const response = await fetch('/api/upload-photo', {
        method: 'POST',
        body: formData
    });
    const data = await response.json();

    if (!data.success) {
        return alert(data.error || 'No se pudo analizar la imagen.');
    }

    alert(`Vibe detectado: ${data.mood}\nCanción sugerida: ${data.track.title} - ${data.track.artist}`);
    refreshProfile();
    refreshQueue();
};

window.joinQuiz = async () => {
    const res = await fetch('/api/quiz/start', { method: 'POST' });
    const data = await res.json();
    
    if (!data.success) {
        return alert(data.error || 'No se pudo iniciar el quiz');
    }

    displayQuiz(data.quiz);
};

window.submitQuizAnswer = async (questionId, selectedOption) => {
    const res = await fetch('/api/quiz/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId, userAnswer: selectedOption })
    });
    const data = await res.json();

    if (!data.success) {
        return alert(data.error || 'Error al enviar respuesta');
    }

    const answerFeedback = data.isCorrect 
        ? `¡Correcto! +${data.pointsEarned} puntos` 
        : 'Respuesta incorrecta. 0 puntos';
    alert(answerFeedback);
    refreshProfile();
};

window.displayQuiz = (questions) => {
    const main = document.querySelector('main');
    if (!main) return;

    main.innerHTML = '<div id="quiz-container" class="w-full space-y-6 p-6"></div>';
    const quizContainer = document.getElementById('quiz-container');

    questions.forEach((q, idx) => {
        const options = [q.option_a, q.option_b, q.option_c, q.option_d].filter(Boolean);
        const optionsHtml = options.map(opt => `
            <button onclick="submitQuizAnswer(${q.id}, '${opt}')" class="w-full bg-gray-700 hover:bg-purple-600 p-4 rounded-xl text-left transition">
                ${opt}
            </button>
        `).join('');

        quizContainer.innerHTML += `
            <div class="bg-gray-800 p-6 rounded-2xl">
                <h3 class="text-xl font-bold mb-4">Pregunta ${idx + 1}/${questions.length}</h3>
                <p class="text-lg mb-6">${q.question}</p>
                <div class="space-y-3">${optionsHtml}</div>
            </div>
        `;
    });
};

window.openProfile = async () => {
    const res = await fetch('/api/me');
    const user = await res.json();
    alert(`Usuario: ${user.username}\nPuntos: ${user.points}`);
};

window.showSection = async (name) => {
    const main = document.getElementById('main-content');
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.toggle('text-purple-500', btn.dataset.section === name);
        btn.classList.toggle('text-gray-400', btn.dataset.section !== name);
    });

    if (name === 'arena') {
        main.innerHTML = `
            <div id="arena-section" class="space-y-6">
                <button onclick="joinQuiz()" class="w-full bg-blue-600 hover:bg-blue-700 py-6 rounded-2xl text-xl font-black shadow-lg shadow-blue-900/40 transition">¡ENTRAR AL QUIZ!</button>
                <label class="block w-full bg-purple-600 hover:bg-purple-700 py-6 rounded-2xl text-xl font-black text-center cursor-pointer shadow-lg shadow-purple-900/40 transition">
                    📸 ANALIZAR VIBE
                    <input type="file" accept="image/*" class="hidden" onchange="uploadPhoto(this)">
                </label>
            </div>
        `;
    } else if (name === 'search') {
        main.innerHTML = `
            <div class="space-y-4">
                <input type="text" id="search-input" placeholder="Buscar canción o artista..." class="w-full bg-gray-800 p-4 rounded-xl border border-gray-700 focus:outline-none focus:border-purple-500" onkeyup="if(event.key === 'Enter') searchMusic(this.value)">
                <div id="search-results" class="grid gap-4"></div>
            </div>
        `;
    } else if (name === 'favs') {
        main.innerHTML = `<div id="favs-list" class="grid gap-4">Cargando favoritos...</div>`;
        const res = await fetch('/api/favorites');
        const favs = await res.json();
        renderTracks(favs, 'favs-list', false);
    }
};

window.searchMusic = async (query) => {
    const resultsDiv = document.getElementById('search-results');
    if (!query) return;
    resultsDiv.innerHTML = '<p class="text-center animate-pulse">Buscando en iTunes...</p>';
    const res = await fetch(`/api/search-music?q=${query}`);
    const tracks = await res.json();
    renderTracks(tracks, 'search-results', true);
};

window.renderTracks = (tracks, containerId, showAddBtn) => {
    const container = document.getElementById(containerId);
    if (!tracks || !tracks.length) {
        container.innerHTML = '<p class="text-gray-500 text-center py-10">No hay canciones aquí.</p>';
        return;
    }
    container.innerHTML = tracks.map(t => `
        <div class="bg-gray-800 p-4 rounded-xl flex items-center gap-4">
            <img src="${t.cover || t.album_cover}" class="w-16 h-16 rounded-lg object-cover">
            <div class="flex-grow overflow-hidden">
                <p class="font-bold truncate">${t.title || t.track_title}</p>
                <p class="text-sm text-gray-400 truncate">${t.artist || t.artist_name}</p>
            </div>
            ${showAddBtn ? `<button onclick="addToFavorites('${t.title.replace(/'/g, "\\'")}', '${t.artist.replace(/'/g, "\\'")}', '${t.preview}', '${t.cover}')" class="text-2xl">❤️</button>` : ''}
        </div>
    `).join('');
};

window.addToFavorites = async (title, artist, preview, cover) => {
    const res = await fetch('/api/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, artist, preview, cover })
    });
    const data = await res.json();
    if (data.success) alert('¡Guardada en favoritos!');
};

window.addEventListener('DOMContentLoaded', () => {
    refreshProfile();
    refreshRanking();
    refreshQueue();
    setInterval(refreshRanking, 5000);
    setInterval(refreshQueue, 5000);
});
