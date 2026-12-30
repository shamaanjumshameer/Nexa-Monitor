const MAX_POINTS = 20;
const labels = [];
const voltageData = [];
const currentData = [];

// Built-in Web Audio API Alarm (no MP3 file needed)
let audioCtx = null;

function playDangerAlarm() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === "suspended") {
        audioCtx.resume();
    }

    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.type = "square";
    oscillator.frequency.value = 880;
    gainNode.gain.value = 0.2;

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.start();
    setTimeout(() => oscillator.stop(), 400);
}

// Unlock browser audio on first click anywhere on the page
document.addEventListener("click", () => {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}, { once: true });

// Strictly Voltage & Current Rules
function determineStatus(volt, curr) {
    if (curr === null || curr === undefined) {
        return "NORMAL";
    }
    if (curr >= 2.090 || curr < 2.033) {
        return "DANGER";
    }
    if (curr <= 2.063) {
        return "NORMAL";
    }
    return "WARNING";
}

// Initialize Live Chart
const ctx = document.getElementById("powerChart").getContext("2d");
const powerChart = new Chart(ctx, {
    type: "line",
    data: {
        labels: labels,
        datasets: [
            {
                label: "Voltage (V)",
                data: voltageData,
                borderColor: "#facc15",
                backgroundColor: "rgba(250, 204, 21, 0.15)",
                borderWidth: 3,
                tension: 0.35,
                fill: true
            },
            {
                label: "Current (A)",
                data: currentData,
                borderColor: "#34d399",
                backgroundColor: "rgba(52, 211, 153, 0.15)",
                borderWidth: 3,
                tension: 0.35,
                fill: true
            }
        ]
    },
    options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        scales: {
            x: {
                ticks: { color: "#94a3b8" },
                grid: { color: "rgba(148, 163, 184, 0.1)" }
            },
            y: {
                ticks: { color: "#94a3b8" },
                grid: { color: "rgba(148, 163, 184, 0.15)" },
                beginAtZero: true
            }
        },
        plugins: {
            legend: {
                labels: { color: "#e2e8f0", font: { size: 13, weight: "bold" } }
            }
        }
    }
});

async function updateDashboard() {
    try {
        const response = await fetch("/sensor-data");
        const data = await response.json();

        const temp = data.temperature !== null && data.temperature !== undefined ? Number(data.temperature) : null;
        const hum = data.humidity !== null && data.humidity !== undefined ? Number(data.humidity) : null;
        const volt = data.voltage !== null && data.voltage !== undefined ? Number(data.voltage) : null;
        const curr = data.current !== null && data.current !== undefined ? Number(data.current) : null;

        // Update Sensor Cards
        document.getElementById("temperature").textContent = temp !== null ? temp.toFixed(1) + " °C" : "-- °C";
        document.getElementById("humidity").textContent = hum !== null ? hum.toFixed(1) + " %" : "-- %";
        document.getElementById("adc").textContent = data.adc !== null && data.adc !== undefined ? data.adc : "--";
        document.getElementById("voltage").textContent = volt !== null ? volt.toFixed(3) + " V" : "-- V";
        document.getElementById("current").textContent = curr !== null ? curr.toFixed(3) + " A" : "-- A";

        // Update Machine Condition Badge & Trigger Alarm on DANGER
        const statusEl = document.getElementById("status");
        const state = data.status ? data.status.toUpperCase() : determineStatus(volt, curr);
        statusEl.textContent = state;
        statusEl.className = "";

        if (state === "NORMAL") {
            statusEl.classList.add("normal");
        } else if (state === "WARNING") {
            statusEl.classList.add("warning");
        } else if (state === "DANGER") {
            statusEl.classList.add("danger");
            playDangerAlarm();
        }

        // Update Live Chart
        if (volt !== null || curr !== null) {
            const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
            labels.push(now);
            voltageData.push(volt);
            currentData.push(curr);

            if (labels.length > MAX_POINTS) {
                labels.shift();
                voltageData.shift();
                currentData.shift();
            }
            powerChart.update();
        }

    } catch (error) {
        console.error("Dashboard update failed:", error);
    }
}

updateDashboard();
setInterval(updateDashboard, 2000);


