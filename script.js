document.addEventListener('DOMContentLoaded', () => {
    const csvInput = document.getElementById('csvFile');
    const fileNameDisplay = document.getElementById('fileName');
    const startBtn = document.getElementById('startBtn');
    const resetBtn = document.getElementById('resetBtn');
    const seatGrid = document.getElementById('seatGrid');
    const spinSound = document.getElementById('spinSound');
    const successSound = document.getElementById('successSound');

    let students = [];
    const TOTAL_SEATS = 30;

    // Initialize Empty Seats
    function initSeats() {
        seatGrid.innerHTML = '';
        for (let i = 0; i < TOTAL_SEATS; i++) {
            const seat = document.createElement('div');
            seat.className = 'seat';
            seat.dataset.index = i;
            seat.textContent = (i + 1) + '번';
            seatGrid.appendChild(seat);
        }
    }

    initSeats();

    // File Upload Handler
    csvInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            fileNameDisplay.textContent = file.name;
            parseCSV(file);
        }
    });

    function parseCSV(file) {
        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: function (results) {
                console.log("Parsed Results:", results.data);
                if (validateData(results.data)) {
                    students = processStudentData(results.data);
                    startBtn.disabled = false;
                    alert(`${students.length}명의 학생 데이터가 로드되었습니다.`);
                } else {
                    alert('CSV 형식이 올바르지 않거나 데이터가 부족합니다.');
                    startBtn.disabled = true;
                }
            },
            error: function (err) {
                alert('파일을 읽는 중 오류가 발생했습니다: ' + err.message);
            }
        });
    }

    function validateData(data) {
        if (!data || data.length === 0) return false;
        // Basic validation: check if '이름' column exists
        if (!data[0].hasOwnProperty('이름')) return false;
        return true;
    }

    function processStudentData(data) {
        // Fill up to 30 students with placeholders if needed
        let processed = data.map(row => ({
            name: row['이름'],
            preferred: row['선호학생'] ? row['선호학생'].split('|') : [],
            avoid: row['기피학생'] ? row['기피학생'].split('|') : []
        }));

        while (processed.length < TOTAL_SEATS) {
            processed.push({ name: '빈자리', preferred: [], avoid: [] });
        }

        // If more than 30, slice (or handle error) - for now slice
        if (processed.length > TOTAL_SEATS) {
            processed = processed.slice(0, TOTAL_SEATS);
            alert(`학생 수가 30명을 초과하여 앞의 30명만 포함됩니다.`);
        }

        return processed;
    }

    // Start Button Handler
    startBtn.addEventListener('click', async () => {
        startBtn.disabled = true;
        csvInput.disabled = true;

        // 1. Calculate Optimized Arrangement
        const arrangement = optimizeArrangement(students);

        // 2. Play Rolling Animation
        await playRollingAnimation(arrangement);

        // 3. Finish
        confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 }
        });
        successSound.play();
    });

    // Reset Button Handler
    resetBtn.addEventListener('click', () => {
        if (confirm('정말 초기화 하시겠습니까?')) {
            window.location.reload();
        }
    });

    // --- Algorithm Section: Simulated Annealing ---
    function optimizeArrangement(studentList) {
        if (studentList.length === 0) return [];

        let currentArrangement = [...studentList];
        shuffleArray(currentArrangement);

        // Configuration
        const INITIAL_TEMP = 1000;
        const FINAL_TEMP = 1;
        const COOLING_RATE = 0.995;
        const ITERATIONS = 10000;

        let currentScore = calculateScore(currentArrangement);
        let bestArrangement = [...currentArrangement];
        let bestScore = currentScore;

        let temp = INITIAL_TEMP;

        for (let i = 0; i < ITERATIONS; i++) {
            // Create a neighbor by swapping two random students
            let neighbor = [...currentArrangement];
            const idx1 = Math.floor(Math.random() * TOTAL_SEATS);
            const idx2 = Math.floor(Math.random() * TOTAL_SEATS);

            [neighbor[idx1], neighbor[idx2]] = [neighbor[idx2], neighbor[idx1]];

            const neighborScore = calculateScore(neighbor);

            // Acceptance probability
            if (acceptanceProbability(currentScore, neighborScore, temp) > Math.random()) {
                currentArrangement = neighbor;
                currentScore = neighborScore;

                if (currentScore > bestScore) {
                    bestScore = currentScore;
                    bestArrangement = [...currentArrangement];
                }
            }

            temp *= COOLING_RATE;
            if (temp < FINAL_TEMP) break;
        }

        console.log(`Optimization Completed. Best Score: ${bestScore}`);
        return bestArrangement;
    }

    function acceptanceProbability(currentScore, newScore, temperature) {
        if (newScore > currentScore) return 1.0;
        // If new score is worse, accept with probability exp((new - old) / temp)
        // Since we want to MAXIMIZE score, delta is (new - old).
        return Math.exp((newScore - currentScore) / temperature);
    }

    function calculateScore(arrangement) {
        let score = 0;
        const rows = 5;
        const cols = 6;

        for (let i = 0; i < arrangement.length; i++) {
            const student = arrangement[i];
            if (student.name === '빈자리') continue; // Don't calculate for empty seats acting as students

            // Get coordinates
            const r = Math.floor(i / cols);
            const c = i % cols;

            // Check neighbors (8 directions)
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    if (dr === 0 && dc === 0) continue;

                    const nr = r + dr;
                    const nc = c + dc;

                    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
                        const neighborIndex = nr * cols + nc;
                        const neighbor = arrangement[neighborIndex];

                        if (neighbor.name === '빈자리') continue;

                        // Check Preference (+10)
                        if (student.preferred.includes(neighbor.name)) {
                            score += 10;
                        }

                        // Check Avoidance (-50) to heavily penalize
                        if (student.avoid.includes(neighbor.name)) {
                            score -= 50;
                        }
                    }
                }
            }
        }
        return score;
    }

    function shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
    }

    // --- Animation Section ---
    async function playRollingAnimation(finalArrangement) {
        const seats = document.querySelectorAll('.seat');

        spinSound.currentTime = 0;
        spinSound.play();

        const delay = (ms) => new Promise(res => setTimeout(res, ms));

        // Use a loop to reveal seats
        for (let i = 0; i < TOTAL_SEATS; i++) {
            const seat = seats[i];
            const student = finalArrangement[i];

            // Highlight current processing seat more distinctly
            seat.scrollIntoView({ behavior: 'smooth', block: 'center' });
            seat.classList.add('rolling');

            // Random flickering of names before settling
            let flickerCount = 5; // Reduced for speed since we have 30 seats
            for (let j = 0; j < flickerCount; j++) {
                seat.textContent = students[Math.floor(Math.random() * students.length)].name;
                await delay(30);
            }

            seat.classList.remove('rolling');
            seat.classList.add('assigned');
            seat.textContent = student.name;

            // Add Tooltip data
            if (student.name !== '빈자리') {
                const tooltip = document.createElement('div');
                tooltip.className = 'tooltip';
                tooltip.innerHTML = `
                    <strong>${student.name}</strong><br>
                    ❤️ 선호: ${student.preferred.join(', ') || '-'}<br>
                    💔 기피: ${student.avoid.join(', ') || '-'}
                `;
                seat.appendChild(tooltip);
            }

            // Small pause between seats
            await delay(50);
        }

        spinSound.pause();
    }
});
